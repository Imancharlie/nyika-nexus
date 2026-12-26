import secrets
from datetime import date, timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, F, Max, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from django.http import FileResponse, Http404
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import TZ_REGIONS, User
from common.fields import IsStaff
from community.models import Group, Post
from farm import orders
from farm.models import (
    AppSettings,
    Article,
    Campaign,
    Consultation,
    Expert,
    FarmReport,
    LearningCategory,
    Loan,
    Notification,
    ServicePackage,
    ServiceRequest,
    SprayProduct,
    Testimonial,
    TripGroup,
    notify,
)
from farm.serializers import (
    CampaignSerializer,
    ExpertSerializer,
    LearningCategorySerializer,
    LoanSerializer,
    ServicePackageSerializer,
    SprayProductSerializer,
)
from farm.site import TestimonialSerializer
from farm.team import alert_rules
from integrations.deliver import deliver
from integrations.models import Broadcast, IntegrationSetting, SmsLog
from integrations.payments import check_key
from integrations.push import send_push
from integrations.sms import SmsNotConfigured, check_beem, send_broadcast_async, send_sms
from market.models import Order, OrderItem, OrderRequest, Payment, PaymentMethod, Product
from market.serializers import ProductSerializer
from support.models import SupportTicket, TicketMessage
from support.serializers import TicketMessageSerializer, TicketSerializer

from .extract import ExtractError, read_document
from .serializers import (
    AdminArticleSerializer,
    AdminConsultationSerializer,
    AdminGroupSerializer,
    AdminOrderRequestSerializer,
    AdminOrderSerializer,
    AdminPaymentMethodSerializer,
    AdminPaymentSerializer,
    AdminPostSerializer,
    AdminReportSerializer,
    AdminServiceRequestSerializer,
    AdminTripGroupSerializer,
    AdminUserSerializer,
    AppSettingsSerializer,
    BroadcastSerializer,
    IntegrationSerializer,
    IntegrationUpdateSerializer,
    QuoteSerializer,
    SmsLogSerializer,
)


class StaffMixin:
    permission_classes = [IsStaff]


class RolePermission(IsStaff):
    """Everyone on the team can look; only the roles in `write_roles` can change things."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        roles = getattr(view, "write_roles", ("manager",))
        if request.method in permissions.SAFE_METHODS and not getattr(view, "private", False):
            return True
        return request.user.team_role in roles


class ManagerMixin:
    permission_classes = [RolePermission]
    write_roles = ("manager",)


def _daily(queryset, date_field: str, days: int, value=None) -> list[dict]:
    start = timezone.localdate() - timedelta(days=days - 1)
    rows = (queryset.filter(**{f"{date_field}__date__gte": start})
            .annotate(day=TruncDate(date_field)).values("day")
            .annotate(v=value or Count("id")).order_by("day"))
    by_day = {row["day"]: row["v"] or 0 for row in rows}
    return [{"date": (start + timedelta(days=i)).isoformat(), "value": by_day.get(start + timedelta(days=i), 0)}
            for i in range(days)]


class MetricsView(StaffMixin, APIView):
    def get(self, request):
        now = timezone.now()
        farmers = User.objects.filter(is_staff=False)
        paid = Payment.objects.filter(status="imelipwa")
        return Response({
            "totals": {
                "users": farmers.count(),
                "usersVerified": farmers.filter(phone_verified=True).count(),
                "newUsers7d": farmers.filter(date_joined__gte=now - timedelta(days=7)).count(),
                "activeUsers30d": farmers.filter(last_login__gte=now - timedelta(days=30)).count(),
                "orders": Order.objects.count(),
                "ordersOpen": Order.objects.exclude(status__in=["imefika", "imeghairiwa"]).count(),
                "revenue": paid.aggregate(s=Sum("amount"))["s"] or 0,
                "revenue30d": paid.filter(paid_at__gte=now - timedelta(days=30)).aggregate(s=Sum("amount"))["s"] or 0,
                "paymentsPending": Payment.objects.filter(status="inasubiri").count(),
                "orderRequestsNew": OrderRequest.objects.filter(status="mpya").count(),
                "serviceRequestsPending": ServiceRequest.objects.filter(status="inasubiri").count(),
                "consultationsUnanswered": Consultation.objects.filter(reply="").count(),
                "ticketsOpen": SupportTicket.objects.filter(status="wazi").count(),
                "posts": Post.objects.count(),
                "groups": Group.objects.filter(active=True).count(),
                "products": Product.objects.filter(active=True).count(),
                "lowStock": Product.objects.filter(active=True, stock__lte=5).count(),
            },
            "signups": _daily(farmers, "date_joined", 30),
            "revenueDaily": _daily(paid, "paid_at", 30, Sum("amount")),
            "ordersDaily": _daily(Order.objects.all(), "created_at", 30),
            "ordersByStatus": list(Order.objects.values("status").annotate(count=Count("id")).order_by("-count")),
            "usersByRegion": list(farmers.exclude(region="").values("region").annotate(count=Count("id"))
                                  .order_by("-count")[:10]),
            "topProducts": list(OrderItem.objects.exclude(order__status="imeghairiwa").values("name")
                                .annotate(units=Sum("quantity"), revenue=Sum(F("unit_price") * F("quantity")))
                                .order_by("-units")[:5]),
            "sms": {
                "ready": IntegrationSetting.get("sms").is_ready,
                "sent30d": SmsLog.objects.filter(status="sent", created_at__gte=now - timedelta(days=30)).count(),
                "failed30d": SmsLog.objects.filter(status="failed", created_at__gte=now - timedelta(days=30)).count(),
            },
            "paymentsReady": IntegrationSetting.get("payment").is_ready,
        })


class RegionsView(StaffMixin, APIView):
    def get(self, request):
        return Response(TZ_REGIONS)


class UserAdminViewSet(ManagerMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                       viewsets.GenericViewSet):
    serializer_class = AdminUserSerializer
    search_fields = ["username", "first_name", "last_name", "phone"]
    filterset_fields = ["is_active", "is_staff", "phone_verified", "region"]
    ordering_fields = ["date_joined", "last_login", "username"]
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        return User.objects.annotate(ordersCount=Count("orders")).order_by("-date_joined")

    @action(detail=True, methods=["get"])
    def profile(self, request, pk=None):
        """Everything the team needs to know about one person: who they are, their farms and their work with us."""
        user = self.get_object()
        orders = ServiceRequest.objects.filter(user=user).select_related("package").order_by("-created_at")
        paid = Payment.objects.filter(user=user, status="imelipwa")
        return Response({
            "user": self.get_serializer(user).data,
            "farms": [{"id": f.pk, "name": f.name, "place": f.place, "acres": f.acres, "crops": f.crops,
                       "lat": f.lat, "lng": f.lng} for f in user.farms.all()],
            "orders": [{"pk": o.pk, "id": o.code, "packageName": o.package.name, "packageNameEn": o.package.name_en,
                        "status": o.status, "acres": o.acres, "price": o.price, "farmLocation": o.farm_location,
                        "preferredDate": o.preferred_date, "createdAt": o.created_at} for o in orders[:20]],
            "ordersCount": orders.count(),
            "paidTotal": sum(p.amount for p in paid),
            "reportsCount": FarmReport.objects.filter(user=user).count(),
        })

    def perform_update(self, serializer):
        if serializer.instance == self.request.user and (
                serializer.validated_data.get("is_staff") is False or serializer.validated_data.get("is_active") is False):
            raise ValidationError({"detail": "Huwezi kujiondolea ruhusa zako mwenyewe."})
        if serializer.instance == self.request.user and "role" in serializer.validated_data \
                and serializer.validated_data["role"] != serializer.instance.role:
            raise ValidationError({"detail": "Huwezi kubadilisha jukumu lako mwenyewe."})
        serializer.save()


class OrderAdminViewSet(ManagerMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                        viewsets.GenericViewSet):
    write_roles = ("manager", "finance")
    serializer_class = AdminOrderSerializer
    filterset_fields = ["status", "payment_status"]
    search_fields = ["user__first_name", "user__last_name", "user__phone", "delivery_location"]
    http_method_names = ["get", "patch", "post"]

    def get_queryset(self):
        return Order.objects.select_related("user").prefetch_related("items")

    def perform_update(self, serializer):
        before = serializer.instance.status
        order = serializer.save()
        if order.status != before:
            label = dict(Order.STATUSES)[order.status]
            notify(order.user, "oda", f"Oda {order.code}: {label}", f"Hali ya oda yako sasa ni: {label}.", "/")

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        order = self.get_object()
        payment = order.payments.filter(status="inasubiri").first() or Payment.objects.create(
            user=order.user, order=order, amount=order.total, phone=order.phone,
            description=f"Oda {order.code}", method="manual")
        payment.mark_paid(method="manual")
        order.refresh_from_db()
        return Response(self.get_serializer(order).data)


class OrderRequestAdminViewSet(StaffMixin, mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminOrderRequestSerializer
    filterset_fields = ["status", "category"]
    search_fields = ["product_name", "user__phone", "location"]
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        return OrderRequest.objects.select_related("user")

    def perform_update(self, serializer):
        before = (serializer.instance.status, serializer.instance.admin_reply)
        obj = serializer.save()
        if (obj.status, obj.admin_reply) != before:
            body = obj.admin_reply or f"Hali ya ombi lako sasa ni: {dict(OrderRequest.STATUSES)[obj.status]}."
            notify(obj.user, "oda", f"Ombi la {obj.product_name}", body, "/omba-oda")


class PaymentAdminViewSet(ManagerMixin, viewsets.ReadOnlyModelViewSet):
    write_roles = ("manager", "finance")

    serializer_class = AdminPaymentSerializer
    filterset_fields = ["status", "method"]
    search_fields = ["reference", "provider_reference", "phone", "user__first_name", "user__last_name"]

    def get_queryset(self):
        return Payment.objects.select_related("user", "order")

    @action(detail=True, methods=["get"])
    def proof(self, request, pk=None):
        """The screenshot the farmer sent. Private: only the team sees it."""
        payment = self.get_object()
        if not payment.proof:
            raise Http404
        try:
            return FileResponse(payment.proof.open("rb"))
        except FileNotFoundError:
            raise Http404 from None

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        payment = self.get_object()
        payment.mark_paid(method="manual")
        return Response(self.get_serializer(payment).data)

    @action(detail=True, methods=["post"], url_path="mark-failed")
    def mark_failed(self, request, pk=None):
        payment = self.get_object()
        payment.mark_failed()
        return Response(self.get_serializer(payment).data)


class _ContentViewSet(ManagerMixin, viewsets.ModelViewSet):
    write_roles = ("manager", "agronomist")
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    pagination_class = None


class PaymentMethodAdminViewSet(_ContentViewSet):
    """Where farmers send money. Only a manager may change it."""

    write_roles = ("manager",)
    serializer_class = AdminPaymentMethodSerializer
    queryset = PaymentMethod.objects.all()

    def perform_create(self, serializer):
        last = PaymentMethod.objects.aggregate(n=Max("sort_order"))["n"] or 0
        serializer.save(sort_order=last + 1)

    def perform_destroy(self, instance):
        if instance.kind == "mobile":
            raise ValidationError({"detail": "Njia hii haifutwi. Ifiche badala yake."})
        instance.delete()

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        ids = request.data.get("ids")
        rows = {m.pk: m for m in PaymentMethod.objects.all()}
        if not isinstance(ids, list) or len(ids) != len(rows) or set(map(str, ids)) != set(map(str, rows)):
            raise ValidationError({"detail": "Orodha imebadilika. Fungua ukurasa upya."})
        for place, pk in enumerate(ids, start=1):
            PaymentMethod.objects.filter(pk=pk).update(sort_order=place)
        return Response(self.get_serializer(PaymentMethod.objects.all(), many=True).data)


class ProductAdminViewSet(_ContentViewSet):
    serializer_class = ProductSerializer
    queryset = Product.objects.all()
    filterset_fields = ["category", "active"]
    search_fields = ["name"]


class PackageAdminViewSet(_ContentViewSet):
    write_roles = ("manager",)
    serializer_class = ServicePackageSerializer
    queryset = ServicePackage.objects.all()


class ExpertAdminViewSet(_ContentViewSet):
    serializer_class = ExpertSerializer
    queryset = Expert.objects.all()


class LoanAdminViewSet(_ContentViewSet):
    serializer_class = LoanSerializer
    queryset = Loan.objects.all()


class CategoryAdminViewSet(_ContentViewSet):
    serializer_class = LearningCategorySerializer
    queryset = LearningCategory.objects.all()


class SprayProductAdminViewSet(_ContentViewSet):
    serializer_class = SprayProductSerializer
    queryset = SprayProduct.objects.all()


class TestimonialAdminViewSet(_ContentViewSet):
    write_roles = ("manager",)
    serializer_class = TestimonialSerializer
    queryset = Testimonial.objects.all()


class CampaignAdminViewSet(_ContentViewSet):
    serializer_class = CampaignSerializer
    queryset = Campaign.objects.prefetch_related("groups__requests")
    write_roles = ("manager",)

    @action(detail=True, methods=["post"])
    def announce(self, request, pk=None):
        camp = self.get_object()
        if not camp.live:
            return Response({"detail": "Onyesha kampeni kwa wakulima kwanza."}, status=status.HTTP_400_BAD_REQUEST)
        if camp.announced_at and not request.data.get("again"):
            return Response({"detail": "Kampeni hii imeshatangazwa."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"sent": orders.announce(camp), "smsReady": IntegrationSetting.get("sms").is_ready})


class ArticleAdminViewSet(_ContentViewSet):
    serializer_class = AdminArticleSerializer
    queryset = Article.objects.all().select_related("category", "checked_by").prefetch_related("related")

    def _save(self, serializer):
        data = serializer.validated_data
        checked = data.pop("checked", None)
        before = serializer.instance
        fixed = {}
        if not before:
            base = slugify(data["title"])[:60] or "makala"
            slug, n = base, 2
            while Article.objects.filter(pk=slug).exists():
                slug, n = f"{base}-{n}", n + 1
            fixed["id"] = slug
            data.setdefault("published", False)
        if not data.get("author") and not (before and before.author):
            fixed["author"] = self.request.user.full_name
        sections = data.get("sections", before.sections if before else [])
        words = sum(len(str(part.get("body", "")).split()) for part in sections if isinstance(part, dict))
        if "read_time" not in data:
            fixed["read_time"] = max(1, round(words / 160))
        if "description" not in data and not before:
            fixed["description"] = str((sections or [{}])[0].get("body", ""))[:160]
        if checked is True:
            if self.request.user.team_role not in {"agronomist", "manager"}:
                raise PermissionDenied("Mtaalamu wa kilimo ndiye anayethibitisha makala.")
            fixed["checked_by"] = self.request.user
        elif checked is False:
            fixed["checked_by"] = None
        has_check = fixed["checked_by"] if "checked_by" in fixed else before.checked_by if before else None
        going_live = data.get("published") and not (before and before.published)
        if going_live and not has_check:
            raise ValidationError({"detail": "Mtaalamu wa kilimo athibitishe makala kwanza. Unaweza kuhifadhi rasimu."})
        article = serializer.save(**fixed)
        if article.published and not article.announced:
            first = not before or going_live
            Article.objects.filter(pk=article.pk).update(announced=True)
            if first:
                users = list(User.objects.filter(is_active=True, is_staff=False))
                body, link = article.description[:140], f"/jifunze/{article.pk}"
                Notification.objects.bulk_create([
                    Notification(user=u, type="mafunzo", title=f"Makala mpya: {article.title}"[:160], body=body,
                                 link=link) for u in users])
                deliver(users, f"Makala mpya: {article.title}", body, link)

    perform_create = perform_update = _save

    @action(detail=False, methods=["post"])
    def extract(self, request):
        """Read a Word or PDF file into parts. Nothing is saved until the author checks the text."""
        upload = request.FILES.get("file")
        if not upload:
            return Response({"detail": "Chagua faili."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            return Response(read_document(upload))
        except ExtractError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class GroupAdminViewSet(_ContentViewSet):
    serializer_class = AdminGroupSerializer
    queryset = Group.objects.all().prefetch_related("members")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ServiceRequestAdminViewSet(ManagerMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                                 mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Orders: confirm the day and price, then follow the work to the report."""

    write_roles = ("manager", "agronomist", "pilot")
    serializer_class = AdminServiceRequestSerializer
    filterset_fields = {"status": ["exact", "in"], "package": ["exact"], "preferred_date": ["exact", "gte", "lte"]}
    search_fields = ["user__phone", "user__first_name", "user__last_name", "farm_location", "crop_type"]
    ordering_fields = ["preferred_date", "created_at"]
    http_method_names = ["get", "patch", "post"]

    def get_queryset(self):
        return (ServiceRequest.objects.select_related("user", "package", "farm", "product", "group__campaign", "pilot")
                .prefetch_related("reports", "payments"))

    def _manager_only(self):
        if self.request.user.team_role != "manager":
            raise PermissionDenied("Meneja ndiye anayeweza kufanya hili.")

    def _answer(self):
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=True, methods=["post"])
    def quote(self, request, pk=None):
        self._manager_only()
        order = self.get_object()
        if order.status == "imethibitishwa":
            raise ValidationError({"detail": "Bei ya oda hii imeshatumwa kwa mkulima."})
        if order.status != "inasubiri":
            raise ValidationError({"detail": "Bei ya oda hii haiwezi kubadilishwa tena."})
        if order.payments.filter(status="inasubiri").exists():
            raise ValidationError({"detail": "Mkulima ametuma malipo. Angalia Malipo kwanza."})
        serializer = QuoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        if d["preferredDate"] < timezone.localdate():
            raise ValidationError({"preferredDate": "Chagua siku ya leo au ijayo."})
        order.preferred_date, order.start_time = d["preferredDate"], d.get("startTime")
        order.work_cost, order.product_cost, order.transport_cost = d["workCost"], d["productCost"], d["transportCost"]
        order.extra_cost, order.extra_reason = d["extraCost"], d["extraReason"].strip() if d["extraCost"] else ""
        if d["productName"].strip() and not order.product_id:
            order.product_text, order.needs_advice = d["productName"].strip(), False
        order.other_day = ""
        orders.send_quote(order)
        return self._answer()

    @action(detail=True, methods=["post"], url_path="suggest-day")
    def suggest_day(self, request, pk=None):
        self._manager_only()
        order, text = self.get_object(), str(request.data.get("text", "")).strip()[:120]
        if not text or order.status not in {"inasubiri", "imethibitishwa"}:
            raise ValidationError({"detail": "Andika siku unayopendekeza."})
        order.status, order.other_day = "inasubiri", text
        order.save(update_fields=["status", "other_day", "updated_at"])
        notify(order.user, "huduma", "Tunapendekeza siku nyingine", f"Oda {order.code}: {text}. Fungua app kujibu.",
               f"/oda/{order.pk}", en=("We suggest another day", f"Order {order.code}: {text}. Open the app to answer."),
               sms=True)
        return self._answer()

    @action(detail=True, methods=["post"])
    def decline(self, request, pk=None):
        self._manager_only()
        order = self.get_object()
        if order.status not in {"inasubiri", "imethibitishwa"}:
            raise ValidationError({"detail": "Oda hii imeshalipwa. Panga kurudisha pesa kwanza."})
        orders.cancel(order, str(request.data.get("reason", "")), by_team=True)
        return self._answer()

    @action(detail=True, methods=["post"])
    def visited(self, request, pk=None):
        """The field work is done. Soil goes to the lab; the rest waits for its report."""
        order = self.get_object()
        if order.status != "imepangwa":
            raise ValidationError({"detail": "Oda hii haijalipwa au imeshafanyika."})
        order.status, order.visited_at = "inachakatwa", timezone.now()
        due = request.data.get("reportDue")
        if due:
            try:
                order.report_due = date.fromisoformat(str(due))
            except ValueError:
                raise ValidationError({"reportDue": "Tarehe si sahihi."}) from None
        order.save()
        notify(order.user, "huduma", "Kazi ya shambani imekamilika",
               f"Oda {order.code}. Tunaandaa ripoti yako, utaiona kwenye Shamba Langu.", f"/oda/{order.pk}",
               en=("The field work is done", f"Order {order.code}. We are preparing your report for My Farm."), sms=True)
        return self._answer()


class TripGroupAdminViewSet(ManagerMixin, viewsets.ModelViewSet):
    serializer_class = AdminTripGroupSerializer
    pagination_class = None
    filterset_fields = ["status", "campaign"]
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        return (TripGroup.objects.filter(day__gte=timezone.localdate() - timedelta(days=2))
                .exclude(status="closed").select_related("campaign", "started_by").prefetch_related("requests__user"))

    def perform_create(self, serializer):
        campaign = serializer.validated_data.pop("campaign_id", None)
        serializer.save(campaign_id=campaign, status="open", started_by=self.request.user)

    @action(detail=True, methods=["post"])
    def open(self, request, pk=None):
        group = self.get_object()
        if group.status != "asked":
            raise ValidationError({"detail": "Kundi hili limeshafunguliwa."})
        group.status = "open"
        group.save(update_fields=["status"])
        if group.started_by and not group.started_by.is_staff:
            notify(group.started_by, "huduma", "Kundi lako limefunguliwa",
                   f"{group.place}, {orders.nice_day(group.day)}. Waalike majirani ili ekari {group.goal_acres} zifike.",
                   "/oda", en=("Your group is open", f"{group.place}, {orders.nice_day(group.day)}. Invite neighbours "
                                                     f"to reach {group.goal_acres} acres."), sms=True)
        return Response(self.get_serializer(group).data)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        """The trip will not go. Orders stay open so the team can offer each farmer another way."""
        group = self.get_object()
        group.status = "closed"
        group.save(update_fields=["status"])
        for order in group.requests.filter(status="inasubiri").select_related("user"):
            order.group, order.trip_mode = None, "own"
            order.other_day = str(request.data.get("text", "")).strip()[:120]
            order.save(update_fields=["group", "trip_mode", "other_day", "updated_at"])
            notify(order.user, "huduma", "Safari ya kundi haitaenda siku hiyo",
                   f"Oda {order.code}: {order.other_day or 'tutakupigia kupanga siku nyingine'}.", f"/oda/{order.pk}",
                   en=("The group trip will not go that day",
                       f"Order {order.code}: {order.other_day or 'we will call you to plan another day'}."), sms=True)
        return Response({"ok": True})


class ReportAdminViewSet(ManagerMixin, viewsets.ModelViewSet):
    write_roles = ("manager", "agronomist", "pilot")
    serializer_class = AdminReportSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    queryset = FarmReport.objects.select_related("user", "farm")
    search_fields = ["title", "user__first_name", "user__last_name", "user__phone"]

    def perform_create(self, serializer):
        acres = serializer.validated_data.pop("acres", None)
        upload = serializer.validated_data.get("file")
        report = serializer.save(created_by=self.request.user, file_name=upload.name[:160] if upload else "")
        if report.kind == "map" and report.farm:
            report.farm.mapped_on = timezone.localdate()
            report.farm.stats = [{"k": r["k"], "v": r["v"]} for r in report.results]
            if acres:
                report.farm.acres = acres
            report.farm.save()
        order = report.request
        if order and order.status in {"imepangwa", "inachakatwa"}:
            order.visited_at = order.visited_at or timezone.now()
            order.status = "imekamilika"
            order.save(update_fields=["status", "visited_at", "updated_at"])
        notify(report.user, "huduma", "Ripoti yako iko tayari", f"{report.title}. Fungua Shamba Langu uisome.",
               f"/shamba/ripoti/{report.pk}",
               en=("Your report is ready", f"{report.title}. Open My Farm to read it."), sms=True)

    def perform_update(self, serializer):
        serializer.validated_data.pop("acres", None)
        upload = serializer.validated_data.get("file")
        serializer.save(**({"file_name": upload.name[:160]} if upload else {}))


class AppSettingsView(ManagerMixin, APIView):
    def get(self, request):
        return Response({**AppSettingsSerializer(AppSettings.load()).data, "alerts": alert_rules()})

    def patch(self, request):
        serializer = AppSettingsSerializer(AppSettings.load(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.get(request)


class PictureUploadView(ManagerMixin, APIView):
    """A picture for the inside of an article. Returns the address to put in the text."""

    write_roles = ("manager", "agronomist")
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        from django.core.files.storage import default_storage
        from rest_framework import serializers as drf

        field = drf.ImageField()
        try:
            image = field.run_validation(request.FILES.get("image"))
        except (drf.ValidationError, DjangoValidationError):
            raise ValidationError({"image": "Tuma picha (jpg, png au webp)."})
        if image.size > 8 * 1024 * 1024:
            raise ValidationError({"image": "Picha isizidi MB 8."})
        ext = (image.name.rsplit(".", 1)[-1] if "." in image.name else "jpg").lower()[:5]
        name = default_storage.save(f"articles/inside/{timezone.now():%Y%m}/{secrets.token_hex(8)}.{ext}", image)
        return Response({"url": default_storage.url(name)})


class WorkView(StaffMixin, APIView):
    """Today's work, for the admin home screen and the small numbers in Manage."""

    def get(self, request):
        today = timezone.localdate()
        coming = ServiceRequest.objects.filter(status="imepangwa", preferred_date__gte=today)
        first = coming.order_by("preferred_date").values_list("preferred_date", flat=True).first()
        trip = list(coming.filter(preferred_date=first).select_related("package", "user")) if first else []
        setup = []
        if not ServicePackage.objects.filter(active=True, price__gt=0).exists():
            setup.append("prices")
        if AppSettings.load().transport is None:
            setup.append("transport")
        if not SprayProduct.objects.filter(active=True).exists():
            setup.append("products")
        for kind in ("payment", "sms", "ai"):
            if not IntegrationSetting.get(kind).is_ready:
                setup.append(kind)
        if not User.objects.filter(is_staff=True, role__in=["agronomist", "pilot"]).exists():
            setup.append("team")
        if not Article.objects.filter(published=True).exists():
            setup.append("articles")
        week = timezone.now() - timedelta(days=14)
        active = ServiceRequest.objects.exclude(status__in=["imekamilika", "imeghairiwa"])
        return Response({
            "farmers": User.objects.filter(is_staff=False).count(),
            "activeOrders": active.count(),
            "plannedAcres": round(sum(active.filter(status="imepangwa").values_list("acres", flat=True)), 1),
            "cancelled": ServiceRequest.objects.filter(status="imeghairiwa", cancelled_at__gte=week).count(),
            "orders": ServiceRequest.objects.filter(status="inasubiri").count(),
            "payments": Payment.objects.filter(status="inasubiri").exclude(method="mobile").count()
            + Order.objects.filter(payment_status="inasubiri", status="imepokelewa").count(),
            "fieldPayments": Payment.objects.filter(status="inasubiri", method__in=["lipa", "bank"]).count(),
            "groups": TripGroup.objects.filter(status="asked", day__gte=today).count(),
            "questions": Consultation.objects.filter(reply="").count(),
            "reports": ServiceRequest.objects.filter(status="inachakatwa").count(),
            "tickets": SupportTicket.objects.filter(status="wazi").count(),
            "shopOrders": Order.objects.filter(status="imepokelewa").count(),
            "next": {"day": first, "acres": sum(r.acres for r in trip),
                     "stops": [{"pk": r.pk, "name": r.user.full_name, "place": r.farm_location,
                                "service": r.package.name, "serviceEn": r.package.name_en, "acres": r.acres}
                               for r in trip]} if trip else None,
            "setup": setup,
        })


class ConsultationAdminViewSet(StaffMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminConsultationSerializer

    def get_queryset(self):
        qs = Consultation.objects.select_related("user", "expert")
        state = self.request.query_params.get("state")
        if state == "unanswered":
            qs = qs.filter(reply="")
        elif state == "answered":
            qs = qs.exclude(reply="")
        return qs

    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        consultation = self.get_object()
        text = str(request.data.get("reply", "")).strip()
        if not text:
            return Response({"reply": ["Andika jibu kwanza."]}, status=status.HTTP_400_BAD_REQUEST)
        expert_id = request.data.get("expertId")
        consultation.expert = Expert.objects.filter(pk=expert_id).first() if expert_id else consultation.expert
        consultation.reply = text
        consultation.replied_at = timezone.now()
        consultation.save()
        who = consultation.expert.name if consultation.expert else "Mtaalamu wa AGRIMIKA"
        notify(consultation.user, "ushauri", f"Ushauri kutoka kwa {who}", text[:140], "/ushauri", sms=True)
        return Response(self.get_serializer(consultation).data)


class TicketAdminViewSet(StaffMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                         viewsets.GenericViewSet):
    serializer_class = TicketSerializer
    filterset_fields = ["status", "category"]
    search_fields = ["subject", "user__phone", "user__first_name", "user__last_name"]
    http_method_names = ["get", "patch", "post"]

    def get_queryset(self):
        return SupportTicket.objects.select_related("user").prefetch_related("messages__author")

    def partial_update(self, request, *args, **kwargs):
        ticket = self.get_object()
        new_status = request.data.get("status")
        if new_status not in dict(SupportTicket.STATUSES):
            return Response({"status": ["Hali si sahihi."]}, status=status.HTTP_400_BAD_REQUEST)
        ticket.status = new_status
        ticket.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(ticket).data)

    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        ticket = self.get_object()
        body = str(request.data.get("body", "")).strip()
        if not body:
            return Response({"body": ["Andika jibu kwanza."]}, status=status.HTTP_400_BAD_REQUEST)
        message = TicketMessage.objects.create(ticket=ticket, author=request.user, body=body[:3000], from_staff=True)
        ticket.status = "imejibiwa"
        ticket.save(update_fields=["status", "updated_at"])
        notify(ticket.user, "msaada", f"Jibu: {ticket.subject}", body[:140], f"/msaada/{ticket.pk}", sms=True)
        return Response(TicketMessageSerializer(message).data, status=status.HTTP_201_CREATED)


class PostAdminViewSet(StaffMixin, mixins.ListModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin,
                       viewsets.GenericViewSet):
    serializer_class = AdminPostSerializer
    filterset_fields = ["hidden"]
    search_fields = ["text", "author__phone", "author__first_name"]
    http_method_names = ["get", "patch", "delete"]

    def get_queryset(self):
        return Post.objects.select_related("author", "group").prefetch_related("likes", "comments")


class IntegrationsView(ManagerMixin, APIView):
    private = True

    def get(self, request):
        return Response([IntegrationSerializer(IntegrationSetting.get(kind)).data
                         for kind, _ in IntegrationSetting.KINDS])


class IntegrationDetailView(ManagerMixin, APIView):
    private = True

    def _get(self, kind):
        if kind not in dict(IntegrationSetting.KINDS):
            return None
        return IntegrationSetting.get(kind)

    @staticmethod
    def _check(setting):
        """Ask the provider whether the saved keys work. None when there is nothing to ask."""
        if not setting.is_configured:
            return None
        if setting.kind == IntegrationSetting.KIND_SMS:
            return check_beem(setting)
        if setting.kind == IntegrationSetting.KIND_PAYMENT:
            ok, detail = check_key()
        elif setting.kind == IntegrationSetting.KIND_AI:
            from farm.advisor import ping
            ok, detail = ping()
        else:
            return None
        return {"ok": ok, "detail": detail}

    def put(self, request, kind):
        setting = self._get(kind)
        if not setting:
            return Response(status=status.HTTP_404_NOT_FOUND)
        serializer = IntegrationUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if "config" in data:
            setting.config = {**setting.config, **{k: v.strip() for k, v in data["config"].items()
                                                   if k in setting.spec["public"]}}
        if "secrets" in data:
            setting.set_secrets({k: v.strip() for k, v in data["secrets"].items()})
        for key in data.get("clearSecrets", []):
            setting.clear_secret(key)
        if "enabled" in data:
            if data["enabled"] and not setting.is_configured:
                return Response({"detail": "Jaza sehemu zote zinazohitajika kabla ya kuwasha."},
                                status=status.HTTP_400_BAD_REQUEST)
        turn_on = bool(data.get("enabled")) and not setting.enabled
        if "enabled" in data:
            setting.enabled = data["enabled"]
        setting.updated_by = request.user
        check = None
        if setting.kind == IntegrationSetting.KIND_SMS:
            if turn_on or data.keys() & {"config", "secrets"}:
                check = self._check(setting)
            if turn_on and check and check["blocked"]:
                # Switched on like this, nobody could sign up: every code would fail to arrive.
                setting.enabled = False
                setting.save()
                return Response({"detail": check["detail"], "check": check}, status=status.HTTP_400_BAD_REQUEST)
            setting.save()
        else:
            # These checks read the saved keys.
            setting.save()
            if turn_on or data.keys() & {"config", "secrets"}:
                check = self._check(setting)
        return Response({**IntegrationSerializer(setting).data, "check": check})

    def post(self, request, kind):
        """Send a test: SMS to the given phone, or a configuration check for payments."""
        setting = self._get(kind)
        if not setting:
            return Response(status=status.HTTP_404_NOT_FOUND)
        if not setting.is_configured:
            return Response({"ok": False, "detail": "Jaza sehemu zote zinazohitajika kwanza."},
                            status=status.HTTP_400_BAD_REQUEST)
        if kind in (IntegrationSetting.KIND_PAYMENT, IntegrationSetting.KIND_AI):
            return Response(self._check(setting))
        if kind == IntegrationSetting.KIND_PUSH:
            sent = send_push([request.user.pk], "Agrimika", "Taarifa zinafanya kazi.", "/admin")
            return Response({"ok": bool(sent), "detail": f"Sent to {sent} of your devices." if sent else
                             "Allow notifications on this device first, then try again."})
        from accounts.serializers import PhoneField

        try:
            phone = PhoneField().run_validation(request.data.get("phone") or request.user.phone)
        except ValidationError as exc:
            return Response({"ok": False, "detail": exc.detail[0] if isinstance(exc.detail, list) else exc.detail},
                            status=status.HTTP_400_BAD_REQUEST)
        check = self._check(setting)
        setting.save()  # The sender ID may have been corrected.
        if not check["ok"]:
            return Response(check)
        try:
            sent, _ = send_sms(phone, "AGRIMIKA: Huu ni ujumbe wa majaribio. SMS inafanya kazi!", purpose="test",
                               require_enabled=False)
        except SmsNotConfigured as exc:
            return Response({"ok": False, "detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        last = SmsLog.objects.filter(phone=phone, purpose="test").first()
        if sent:
            return Response({"ok": True, "detail": f"SMS imetumwa kwenda {phone}. Angalia simu yako.",
                             "detailEn": f"SMS sent to {phone}. Check your phone."})
        reason = last.provider_response[:300] if last else ""
        return Response({"ok": False, "detail": f"Beem haikutuma SMS. {reason}".strip(),
                         "detailEn": f"Beem did not send the SMS. {reason}".strip()})


class BroadcastViewSet(ManagerMixin, mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = BroadcastSerializer
    queryset = Broadcast.objects.select_related("created_by")

    def _audience(self, audience, region):
        users = User.objects.filter(is_active=True, is_staff=False)
        if audience == Broadcast.AUDIENCE_REGION:
            users = users.filter(region=region)
        return users

    @action(detail=False, methods=["get"], url_path="audience-count")
    def audience_count(self, request):
        users = self._audience(request.query_params.get("audience", "all"), request.query_params.get("region", ""))
        return Response({"count": users.count(), "smsReady": IntegrationSetting.get("sms").is_ready})

    def perform_create(self, serializer):
        send_sms_flag = serializer.validated_data.pop("sendSms", True)
        if send_sms_flag and not IntegrationSetting.get("sms").is_ready:
            raise ValidationError({"sendSms": "SMS haijawashwa. Weka API key ya Beem kwenye Integrations."})
        data = serializer.validated_data
        users = list(self._audience(data["audience"], data.get("region", "")).only("id", "phone"))
        broadcast = serializer.save(created_by=self.request.user, recipients_count=len(users),
                                    status="sending" if send_sms_flag else "sent")
        if broadcast.also_notify_in_app:
            Notification.objects.bulk_create([
                Notification(user=u, type="tangazo", title="Tangazo la AGRIMIKA", body=broadcast.message)
                for u in users
            ])
            deliver(users, "Tangazo la AGRIMIKA", broadcast.message, "/taarifa")
        if send_sms_flag and users:
            send_broadcast_async(broadcast, [u.phone for u in users])
        elif send_sms_flag:
            broadcast.status = "sent"
            broadcast.save(update_fields=["status"])


class SmsLogViewSet(StaffMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = SmsLogSerializer
    queryset = SmsLog.objects.all()
    filterset_fields = ["status", "purpose"]
    search_fields = ["phone", "message"]
