from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from django.utils import timezone
from rest_framework.response import Response

from .models import (
    Article,
    Consultation,
    Expert,
    Farm,
    FarmReport,
    LearningCategory,
    Loan,
    Notification,
    SavedArticle,
    ServicePackage,
    ServiceRequest,
    SprayProduct,
    Testimonial,
    TripInterest,
)
from .orders import after_create, cancel, near_groups, open_campaigns
from .team import tell_team
from .serializers import (
    ArticleSerializer,
    CampaignSerializer,
    ConsultationSerializer,
    ExpertSerializer,
    FarmReportSerializer,
    FarmSerializer,
    LearningCategorySerializer,
    LoanSerializer,
    NotificationSerializer,
    ServicePackageSerializer,
    ServiceRequestSerializer,
    SprayProductSerializer,
    TripGroupSerializer,
    TripInterestSerializer,
)


class ServicePackageViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ServicePackageSerializer
    queryset = ServicePackage.objects.filter(active=True)
    pagination_class = None


class ServiceRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                            viewsets.GenericViewSet):
    serializer_class = ServiceRequestSerializer
    pagination_class = None

    def get_queryset(self):
        return (ServiceRequest.objects.filter(user=self.request.user)
                .select_related("package", "farm", "product", "group__campaign", "testimonial")
                .prefetch_related("reports", "payments"))

    def get_object(self):
        lookup = str(self.kwargs["pk"]).upper().replace("AGR-", "")
        if not lookup.isdigit():
            raise Http404
        return get_object_or_404(self.get_queryset(), pk=int(lookup))

    def retrieve(self, request, *args, **kwargs):
        order = self.get_object()
        if order.quoted_at and not order.quote_seen_at:
            order.quote_seen_at = timezone.now()
            order.save(update_fields=["quote_seen_at"])
        return Response(self.get_serializer(order).data)

    def perform_create(self, serializer):
        after_create(serializer.save(user=self.request.user))

    @action(detail=False, methods=["post"])
    def plan(self, request):
        """For a half-filled order: is a campaign or group near, and what will it cost?"""
        data = dict(request.data)
        if data.get("tripMode") == "join" and not data.get("groupId"):
            data["tripMode"] = "own"
        serializer = self.get_serializer(data=data, context={**self.get_serializer_context(), "draft": True})
        serializer.is_valid(raise_exception=True)
        draft = serializer.validated_data
        camp = draft.get("campaign")
        place = f"{draft.get('farm_location', '')} {draft.get('location', '')}"
        groups = near_groups(camp, draft.get("lat"), draft.get("lng"), place)
        return Response({
            **ServiceRequestSerializer.quote(draft),
            "campaign": CampaignSerializer(camp, context=self.get_serializer_context()).data if camp else None,
            "groups": TripGroupSerializer(groups, many=True).data,
        })

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        obj = self.get_object()
        if obj.status not in {"inasubiri", "imethibitishwa"}:
            return Response({"detail": "Oda hii imeshalipwa. Wasiliana nasi ili kuibadilisha."},
                            status=status.HTTP_400_BAD_REQUEST)
        cancel(obj, str(request.data.get("reason", "")))
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=True, methods=["post"], url_path="other-day")
    def other_day(self, request, pk=None):
        obj = self.get_object()
        day = str(request.data.get("day", "")).strip()[:120]
        if not day or obj.status not in {"inasubiri", "imethibitishwa"}:
            return Response({"detail": "Andika siku unayotaka."}, status=status.HTTP_400_BAD_REQUEST)
        obj.other_day, obj.status = day, "inasubiri"
        obj.save(update_fields=["other_day", "status", "updated_at"])
        tell_team("order", f"{request.user.full_name} anaomba siku nyingine", f"{obj.code}: {day}",
                  f"/admin/oda/{obj.pk}", en=(f"{request.user.full_name} asks for another day", f"{obj.code}: {day}"))
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"])
    def story(self, request, pk=None):
        """The farmer says how the finished work went. The team decides whether it goes on the website."""
        obj = self.get_object()
        text = str(request.data.get("text", "")).strip()
        if obj.status != "imekamilika" or Testimonial.objects.filter(order=obj).exists():
            return Response({"detail": "Huwezi kutuma maoni kwa oda hii."}, status=status.HTTP_400_BAD_REQUEST)
        if not 5 <= len(text) <= 600:
            return Response({"detail": "Andika maneno machache."}, status=status.HTTP_400_BAD_REQUEST)
        about = ", ".join(filter(None, [obj.crop_type, request.user.region]))
        Testimonial.objects.create(user=request.user, order=obj, name=request.user.full_name, about=about, text=text,
                                   consent=request.data.get("consent") is True)
        tell_team("question", f"Maoni ya {request.user.full_name}", text[:120], "/admin/tovuti", sms=False,
                  en=(f"Feedback from {request.user.full_name}", text[:120]))
        return Response(self.get_serializer(self.get_object()).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def pay(self, request, pk=None):
        from market.pay import start_payment

        obj = self.get_object()
        if obj.status != "imethibitishwa":
            return Response({"detail": "Oda hii haisubiri malipo."}, status=status.HTTP_400_BAD_REQUEST)
        if obj.is_expired:
            return Response({"detail": "Muda wa bei hii umeisha. Omba siku nyingine, tutakutumia bei mpya."},
                            status=status.HTTP_400_BAD_REQUEST)
        return start_payment(request, amount=obj.price, description=f"Oda {obj.code}", service_request=obj)


class FarmViewSet(viewsets.ModelViewSet):
    serializer_class = FarmSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return Farm.objects.filter(user=self.request.user).prefetch_related("reports")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ReportViewSet(viewsets.ReadOnlyModelViewSet):
    """Reports are private: files are only sent to their owner and to the team."""

    serializer_class = FarmReportSerializer
    pagination_class = None

    def get_queryset(self):
        reports = FarmReport.objects.all()
        return reports if self.request.user.is_staff and self.action in {"file", "image"} \
            else reports.filter(user=self.request.user)

    def _send(self, field, name, attachment):
        if not field:
            raise Http404
        try:
            return FileResponse(field.open("rb"), as_attachment=attachment, filename=name)
        except FileNotFoundError:
            raise Http404 from None

    @action(detail=True, methods=["get"])
    def file(self, request, pk=None):
        report = self.get_object()
        return self._send(report.file, report.file_name or f"agrimika-{report.pk}", True)

    @action(detail=True, methods=["get"])
    def image(self, request, pk=None):
        report = self.get_object()
        return self._send(report.image, f"agrimika-{report.pk}", False)


class SprayProductViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SprayProductSerializer
    queryset = SprayProduct.objects.filter(active=True)
    pagination_class = None
    filterset_fields = ["use"]


class CampaignViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CampaignSerializer
    pagination_class = None

    def get_queryset(self):
        return open_campaigns().prefetch_related("groups__requests")

    @action(detail=True, methods=["post"])
    def remind(self, request, pk=None):
        camp = self.get_object()
        if camp.reminders.filter(pk=request.user.pk).exists():
            camp.reminders.remove(request.user)
        else:
            camp.reminders.add(request.user)
        return Response(self.get_serializer(camp).data)


class TripInterestViewSet(mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = TripInterestSerializer
    queryset = TripInterest.objects.all()

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, region=serializer.validated_data.get("region") or
                        self.request.user.region)


class ExpertViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ExpertSerializer
    queryset = Expert.objects.filter(active=True)
    pagination_class = None


class ConsultationViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = ConsultationSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    pagination_class = None

    def get_queryset(self):
        return Consultation.objects.filter(user=self.request.user).select_related("expert")

    def perform_create(self, serializer):
        item = serializer.save(user=self.request.user)
        tell_team("question", f"Swali kutoka kwa {item.user.full_name}", f"{item.crop_type}: {item.problem[:160]}",
                  "/admin/maswali", en=(f"A question from {item.user.full_name}",
                                        f"{item.crop_type}: {item.problem[:160]}"), sms=False)


class LearningCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LearningCategorySerializer
    queryset = LearningCategory.objects.all()
    pagination_class = None


class ArticleViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ArticleSerializer
    pagination_class = None
    filterset_fields = ["category"]
    search_fields = ["title", "description"]

    def get_queryset(self):
        return Article.objects.filter(published=True).select_related("category").prefetch_related("related")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["saved_ids"] = set(
            SavedArticle.objects.filter(user=self.request.user).values_list("article_id", flat=True))
        return context

    @action(detail=True, methods=["post"], url_path="save")
    def toggle_save(self, request, pk=None):
        article = self.get_object()
        existing = SavedArticle.objects.filter(user=request.user, article=article)
        if existing.exists():
            existing.delete()
            saved = False
        else:
            SavedArticle.objects.create(user=request.user, article=article)
            saved = True
        return Response({"saved": saved})


class LoanViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LoanSerializer
    queryset = Loan.objects.filter(active=True)
    pagination_class = None


class NotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = NotificationSerializer
    pagination_class = None

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        Notification.objects.filter(user=request.user, pk=pk).update(read=True)
        return Response({"ok": True})

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        Notification.objects.filter(user=request.user, read=False).update(read=True)
        return Response({"ok": True})
