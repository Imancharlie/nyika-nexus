from rest_framework import serializers

from accounts.models import TEAM_ROLES, TZ_REGIONS, User
from accounts.serializers import UserSerializer
from community.models import Post
from community.serializers import GroupSerializer
from farm.models import AppSettings, Farm, ServiceRequest
from farm.serializers import (
    ArticleSerializer,
    ConsultationSerializer,
    FarmReportSerializer,
    ServiceRequestSerializer,
    TripGroupSerializer,
)
from farm.site import site_numbers
from integrations.crypto import mask
from integrations.models import Broadcast, IntegrationSetting, SmsLog
from integrations.payments import payments_ready
from market.models import Order, OrderRequest
from market.serializers import OrderRequestSerializer, OrderSerializer, PaymentMethodSerializer, PaymentSerializer


def owner(user) -> dict:
    return {"id": user.id, "name": user.full_name, "phone": user.phone, "username": user.username}


class AdminUserSerializer(UserSerializer):
    isActive = serializers.BooleanField(source="is_active")
    isStaff = serializers.BooleanField(source="is_staff")
    phoneVerified = serializers.BooleanField(source="phone_verified")
    lastLogin = serializers.DateTimeField(source="last_login", read_only=True)
    ordersCount = serializers.IntegerField(read_only=True, default=0)
    region = serializers.ChoiceField(choices=TZ_REGIONS, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=TEAM_ROLES, required=False, allow_blank=True)

    def to_representation(self, obj):
        return {**super().to_representation(obj), "role": obj.team_role}

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ["isActive", "lastLogin", "ordersCount"]
        read_only_fields = ["id", "username", "phone"]


class AdminOrderSerializer(OrderSerializer):
    customer = serializers.SerializerMethodField()
    status = serializers.ChoiceField(choices=Order.STATUSES)

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ["customer"]

    def get_customer(self, obj):
        return owner(obj.user)


class AdminOrderRequestSerializer(OrderRequestSerializer):
    customer = serializers.SerializerMethodField()
    status = serializers.ChoiceField(choices=OrderRequest.STATUSES)
    adminReply = serializers.CharField(source="admin_reply", required=False, allow_blank=True)

    class Meta(OrderRequestSerializer.Meta):
        fields = OrderRequestSerializer.Meta.fields + ["customer"]
        read_only_fields = []

    def get_customer(self, obj):
        return owner(obj.user)


class AdminPaymentSerializer(PaymentSerializer):
    customer = serializers.SerializerMethodField()
    providerReference = serializers.CharField(source="provider_reference", read_only=True)
    providerMessage = serializers.CharField(source="provider_message", read_only=True)

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + ["customer", "providerReference", "providerMessage"]

    def get_customer(self, obj):
        return owner(obj.user)


class AdminPaymentMethodSerializer(PaymentMethodSerializer):
    accountName = serializers.CharField(source="account_name", required=False, allow_blank=True, max_length=120)
    noteEn = serializers.CharField(source="note_en", required=False, allow_blank=True, max_length=200)
    logoFile = serializers.ImageField(source="logo", required=False, allow_null=True, write_only=True)
    ready = serializers.SerializerMethodField()

    class Meta(PaymentMethodSerializer.Meta):
        fields = PaymentMethodSerializer.Meta.fields + ["active", "logoFile", "ready"]

    def get_ready(self, obj):
        """Whether farmers can use it. Mobile money first needs the Snippe keys."""
        return obj.kind != "mobile" or payments_ready()

    def validate_logoFile(self, value):
        if value and value.size > 4 * 1024 * 1024:
            raise serializers.ValidationError("Nembo isizidi MB 4.")
        return value

    def validate(self, attrs):
        kind = attrs.get("kind") or (self.instance.kind if self.instance else None)
        if self.instance and kind != self.instance.kind and "mobile" in (kind, self.instance.kind):
            raise serializers.ValidationError({"kind": "Aina ya njia hii haibadilishwi."})
        if not self.instance and kind == "mobile":
            raise serializers.ValidationError({"kind": "Pesa kwa simu ipo tayari kwenye orodha."})
        number = attrs.get("number", self.instance.number if self.instance else "").strip()
        if kind != "mobile" and not number:
            raise serializers.ValidationError({"number": "Weka namba ya kulipia."})
        return attrs


class AdminServiceRequestSerializer(ServiceRequestSerializer):
    customer = serializers.SerializerMethodField()
    adminNotes = serializers.CharField(source="admin_notes", required=False, allow_blank=True)
    preferredDate = serializers.DateField(source="preferred_date", required=False)
    pilotId = serializers.PrimaryKeyRelatedField(source="pilot", required=False, allow_null=True,
                                                 queryset=User.objects.filter(is_staff=True))
    pilotName = serializers.CharField(source="pilot.full_name", read_only=True, default="")
    sameDay = serializers.SerializerMethodField()

    class Meta(ServiceRequestSerializer.Meta):
        fields = ServiceRequestSerializer.Meta.fields + ["customer", "adminNotes", "pilotId", "pilotName", "sameDay"]
        read_only_fields = ["price", "status"]

    def get_customer(self, obj):
        return owner(obj.user)

    def get_sameDay(self, obj):
        """Other confirmed work that day, so the team does not promise the same crew twice."""
        if obj.status != "inasubiri" or self.context["view"].action == "list":
            return []
        others = ServiceRequest.objects.filter(
            preferred_date=obj.preferred_date, status__in=["imethibitishwa", "imepangwa"]).exclude(pk=obj.pk)
        return [{"code": o.code, "acres": o.acres, "place": o.farm_location} for o in others[:8]]


class QuoteSerializer(serializers.Serializer):
    """What the team fills in before the price goes to the farmer."""

    preferredDate = serializers.DateField()
    startTime = serializers.TimeField(required=False, allow_null=True)
    workCost = serializers.IntegerField(min_value=0)
    productCost = serializers.IntegerField(min_value=0, default=0)
    transportCost = serializers.IntegerField(min_value=0)
    extraCost = serializers.IntegerField(min_value=0, default=0)
    extraReason = serializers.CharField(allow_blank=True, default="", max_length=160)
    productName = serializers.CharField(allow_blank=True, default="", max_length=120)

    def validate(self, attrs):
        if attrs["extraCost"] and not attrs["extraReason"].strip():
            raise serializers.ValidationError({"extraReason": "Eleza sababu ya gharama ya ziada. Mkulima ataiona."})
        if attrs["workCost"] + attrs["productCost"] + attrs["transportCost"] + attrs["extraCost"] < 500:
            raise serializers.ValidationError({"workCost": "Weka bei kwanza."})
        return attrs


class AdminTripGroupSerializer(TripGroupSerializer):
    startedBy = serializers.CharField(source="started_by.full_name", read_only=True, default="")
    campaign = serializers.CharField(source="campaign_id", required=False, allow_null=True, allow_blank=True)
    people = serializers.SerializerMethodField()

    class Meta(TripGroupSerializer.Meta):
        fields = TripGroupSerializer.Meta.fields + ["campaign", "startedBy", "people", "lat", "lng"]
        read_only_fields = ["status"]

    def validate_campaign(self, value):
        return value or None

    def get_people(self, obj):
        return [{"pk": r.pk, "code": r.code, "name": r.user.full_name, "phone": r.user.phone, "acres": r.acres,
                 "status": r.status} for r in obj.members]


class AdminReportSerializer(FarmReportSerializer):
    requestId = serializers.PrimaryKeyRelatedField(source="request", required=False, allow_null=True,
                                                   queryset=ServiceRequest.objects.all())
    userId = serializers.PrimaryKeyRelatedField(source="user", required=False, queryset=User.objects.all())
    farmId = serializers.PrimaryKeyRelatedField(source="farm", required=False, allow_null=True,
                                                queryset=Farm.objects.all())
    file = serializers.FileField(write_only=True, required=False, allow_null=True)
    image = serializers.ImageField(write_only=True, required=False, allow_null=True)
    results = serializers.JSONField(required=False)
    acres = serializers.FloatField(write_only=True, required=False, min_value=0.1)
    customer = serializers.SerializerMethodField()

    class Meta(FarmReportSerializer.Meta):
        fields = FarmReportSerializer.Meta.fields + ["userId", "file", "image", "acres", "customer"]

    def get_customer(self, obj):
        return owner(obj.user)

    def validate_file(self, value):
        if value and not value.name.lower().endswith((".pdf", ".jpg", ".jpeg", ".png", ".docx", ".xlsx", ".csv")):
            raise serializers.ValidationError("Tuma PDF, picha, Word au Excel.")
        if value and value.size > 25 * 1024 * 1024:
            raise serializers.ValidationError("Faili lisizidi MB 25.")
        return value

    def validate_results(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Matokeo si sahihi.")
        return [{"k": str(r.get("k", ""))[:60], "v": str(r.get("v", ""))[:80],
                 "level": r.get("level") if r.get("level") in {"low", "good", "high"} else ""}
                for r in value if isinstance(r, dict) and str(r.get("k", "")).strip()][:30]

    def validate(self, attrs):
        order = attrs.get("request")
        if order:
            attrs["user"], attrs["farm"] = order.user, order.farm
        if not self.instance and not attrs.get("user"):
            raise serializers.ValidationError({"userId": "Chagua mkulima."})
        # A farmer with one farm needs no farm to be chosen: the report belongs to it.
        if not self.instance and not attrs.get("farm") and attrs.get("user"):
            farms = list(Farm.objects.filter(user=attrs["user"])[:2])
            if len(farms) == 1:
                attrs["farm"] = farms[0]
        farm = attrs.get("farm")
        if farm and farm.user_id != (attrs.get("user") or self.instance.user).pk:
            raise serializers.ValidationError({"farmId": "Shamba hili si la mkulima huyu."})
        return attrs


class AdminArticleSerializer(ArticleSerializer):
    id = serializers.SlugField(read_only=True)
    readTime = serializers.IntegerField(source="read_time", required=False)
    author = serializers.CharField(required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)
    imageFile = serializers.ImageField(source="image_file", required=False, allow_null=True, write_only=True)
    checked = serializers.BooleanField(required=False, write_only=True)
    checkedBy = serializers.CharField(source="checked_by.full_name", read_only=True, default="")

    class Meta(ArticleSerializer.Meta):
        fields = ArticleSerializer.Meta.fields + ["imageFile", "published", "checked", "checkedBy"]


class AppSettingsSerializer(serializers.ModelSerializer):
    ownDayAcres = serializers.IntegerField(source="own_day_acres", min_value=1)
    tripGoalAcres = serializers.IntegerField(source="trip_goal_acres", min_value=1)
    soilBasic = serializers.IntegerField(source="soil_basic", allow_null=True, min_value=0)
    soilFull = serializers.IntegerField(source="soil_full", allow_null=True, min_value=0)
    holdHours = serializers.IntegerField(source="hold_hours", min_value=1, max_value=240)
    paymentCheckMinutes = serializers.IntegerField(source="payment_check_minutes", min_value=1)
    supportPhone = serializers.CharField(source="support_phone", allow_blank=True)

    class Meta:
        model = AppSettings
        fields = ["transport", "ownDayAcres", "tripGoalAcres", "soilBasic", "soilFull", "holdHours",
                  "paymentCheckMinutes", "supportPhone", "alerts", "site"]

    def validate_site(self, value):
        return site_numbers(value)

    def validate_alerts(self, value):
        roles = dict(TEAM_ROLES)
        return {event: [r for r in value.get(event, []) if r in roles]
                for event in ("order", "payment", "group", "question") if isinstance(value.get(event), list)}


class AdminConsultationSerializer(ConsultationSerializer):
    customer = serializers.SerializerMethodField()
    expertId = serializers.CharField(source="expert_id", read_only=True)

    class Meta(ConsultationSerializer.Meta):
        fields = ConsultationSerializer.Meta.fields + ["customer", "expertId"]

    def get_customer(self, obj):
        return owner(obj.user)


class AdminPostSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    likes = serializers.SerializerMethodField()
    commentsCount = serializers.IntegerField(source="comments.count", read_only=True)
    groupName = serializers.CharField(source="group.name", read_only=True, default=None)

    class Meta:
        model = Post
        fields = ["id", "author", "text", "hidden", "likes", "commentsCount", "groupName", "createdAt"]

    def get_author(self, obj):
        return owner(obj.author)

    def get_likes(self, obj):
        return obj.seed_likes + obj.likes.count()


class AdminGroupSerializer(GroupSerializer):
    class Meta(GroupSerializer.Meta):
        read_only_fields = []


class IntegrationSerializer(serializers.Serializer):
    def to_representation(self, obj: IntegrationSetting):
        spec = obj.spec
        secrets = obj.secrets
        return {
            "kind": obj.kind,
            "provider": obj.provider,
            "providerLabel": spec["label"],
            "enabled": obj.enabled,
            "configured": obj.is_configured,
            "ready": obj.is_ready,
            "publicFields": spec["public"],
            "secretFields": spec["secret"],
            "requiredFields": spec["required"],
            "config": {key: obj.config.get(key, "") for key in spec["public"]},
            "secrets": {key: {"set": bool(secrets.get(key)), "masked": mask(secrets.get(key, ""))}
                        for key in spec["secret"]},
            "updatedAt": obj.updated_at,
        }


class IntegrationUpdateSerializer(serializers.Serializer):
    enabled = serializers.BooleanField(required=False)
    config = serializers.DictField(child=serializers.CharField(allow_blank=True), required=False)
    secrets = serializers.DictField(child=serializers.CharField(allow_blank=True), required=False)
    clearSecrets = serializers.ListField(child=serializers.CharField(), required=False)


class BroadcastSerializer(serializers.ModelSerializer):
    alsoNotifyInApp = serializers.BooleanField(source="also_notify_in_app", default=True)
    recipientsCount = serializers.IntegerField(source="recipients_count", read_only=True)
    sentCount = serializers.IntegerField(source="sent_count", read_only=True)
    failedCount = serializers.IntegerField(source="failed_count", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    createdBy = serializers.CharField(source="created_by.full_name", read_only=True, default=None)
    region = serializers.ChoiceField(choices=TZ_REGIONS, required=False, allow_blank=True)
    sendSms = serializers.BooleanField(write_only=True, default=True)

    class Meta:
        model = Broadcast
        fields = ["id", "message", "audience", "region", "alsoNotifyInApp", "sendSms", "recipientsCount",
                  "sentCount", "failedCount", "status", "createdAt", "createdBy"]
        read_only_fields = ["status"]

    def validate(self, attrs):
        if attrs.get("audience") == Broadcast.AUDIENCE_REGION and not attrs.get("region"):
            raise serializers.ValidationError({"region": "Chagua mkoa."})
        if not attrs.get("sendSms", True) and not attrs.get("also_notify_in_app", True):
            raise serializers.ValidationError({"sendSms": "Chagua angalau njia moja ya kutuma."})
        return attrs


class SmsLogSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    providerResponse = serializers.CharField(source="provider_response", read_only=True)

    class Meta:
        model = SmsLog
        fields = ["id", "phone", "message", "purpose", "status", "providerResponse", "createdAt"]
