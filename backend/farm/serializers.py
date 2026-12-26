from django.utils import timezone
from rest_framework import serializers

from common.fields import ImageUrlField, media_url, sw_timesince

from .models import (
    AppSettings,
    Article,
    Campaign,
    Consultation,
    Expert,
    Farm,
    FarmReport,
    LearningCategory,
    Loan,
    Notification,
    ServicePackage,
    ServiceRequest,
    SprayProduct,
    TripGroup,
    TripInterest,
)
from .orders import distance_km, find_campaign, group_acres, price_lines


class ServicePackageSerializer(serializers.ModelSerializer):
    nameEn = serializers.CharField(source="name_en", required=False, allow_blank=True)
    descriptionEn = serializers.CharField(source="description_en", required=False, allow_blank=True)
    serviceType = serializers.CharField(source="service_type", required=False, allow_blank=True)
    serviceArea = serializers.CharField(source="service_area", required=False, allow_blank=True)
    image = ImageUrlField()
    imageUrl = serializers.URLField(source="image_url", required=False, allow_blank=True, write_only=True)
    imageFile = serializers.ImageField(source="image_file", required=False, allow_null=True, write_only=True)
    sortOrder = serializers.IntegerField(source="sort_order", required=False)

    class Meta:
        model = ServicePackage
        fields = ["id", "name", "nameEn", "description", "descriptionEn", "kind", "use", "unit", "serviceType", "coverage", "price", "duration", "includes",
                  "benefits", "requirements", "serviceArea", "featured", "image", "imageUrl", "imageFile",
                  "active", "sortOrder"]


class FarmReportSerializer(serializers.ModelSerializer):
    farmId = serializers.IntegerField(source="farm_id", read_only=True)
    requestId = serializers.IntegerField(source="request_id", read_only=True)
    fileName = serializers.CharField(source="file_name", read_only=True)
    size = serializers.SerializerMethodField()
    hasImage = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = FarmReport
        fields = ["id", "farmId", "requestId", "kind", "title", "results", "meaning", "advice", "fileName", "size", "hasImage",
                  "createdAt"]

    def get_hasImage(self, obj):
        return bool(obj.image)

    def get_size(self, obj):
        try:
            return obj.file.size if obj.file else 0
        except OSError:
            return 0


def _clean_list(value, limit=20, length=60):
    if not isinstance(value, list):
        raise serializers.ValidationError("Orodha si sahihi.")
    return [str(item).strip()[:length] for item in value if str(item).strip()][:limit]


class FarmSerializer(serializers.ModelSerializer):
    acres = serializers.FloatField(min_value=0.1, max_value=100000)
    lat = serializers.FloatField(required=False, allow_null=True, min_value=-90, max_value=90)
    lng = serializers.FloatField(required=False, allow_null=True, min_value=-180, max_value=180)
    mappedOn = serializers.DateField(source="mapped_on", read_only=True)
    reports = FarmReportSerializer(many=True, read_only=True)
    boundary = serializers.JSONField(read_only=True)
    stats = serializers.JSONField(read_only=True)

    class Meta:
        model = Farm
        fields = ["id", "name", "place", "lat", "lng", "acres", "crops", "fertilisers", "years", "boundary", "stats",
                  "mappedOn", "reports"]

    def validate_crops(self, value):
        return _clean_list(value)

    def validate_fertilisers(self, value):
        return _clean_list(value)


class SprayProductSerializer(serializers.ModelSerializer):
    treatsEn = serializers.CharField(source="treats_en", required=False, allow_blank=True)
    signEn = serializers.CharField(source="sign_en", required=False, allow_blank=True)
    waitDays = serializers.IntegerField(source="wait_days", required=False, allow_null=True, min_value=0)
    image = ImageUrlField()
    imageFile = serializers.ImageField(source="image_file", required=False, allow_null=True, write_only=True)

    class Meta:
        model = SprayProduct
        fields = ["id", "name", "use", "treats", "treatsEn", "sign", "signEn", "crops", "price", "registration",
                  "waitDays", "image", "imageFile", "active"]

    def validate_crops(self, value):
        return _clean_list(value)


class TripGroupSerializer(serializers.ModelSerializer):
    goalAcres = serializers.IntegerField(source="goal_acres", required=False)
    campaignId = serializers.CharField(source="campaign_id", read_only=True)
    campaignName = serializers.CharField(source="campaign.name", read_only=True, default="")
    acres = serializers.SerializerMethodField()
    farmers = serializers.SerializerMethodField()
    km = serializers.SerializerMethodField()

    class Meta:
        model = TripGroup
        fields = ["id", "campaignId", "campaignName", "place", "day", "goalAcres", "status", "acres", "farmers", "km"]

    def get_acres(self, obj):
        return group_acres(obj)

    def get_farmers(self, obj):
        return len({r.user_id for r in obj.members})

    def get_km(self, obj):
        km = getattr(obj, "km", None)
        return round(km) if km is not None else None


class CampaignSerializer(serializers.ModelSerializer):
    startsOn = serializers.DateField(source="starts_on")
    endsOn = serializers.DateField(source="ends_on")
    lineEn = serializers.CharField(source="line_en", required=False, allow_blank=True)
    whyEn = serializers.CharField(source="why_en", required=False, allow_blank=True)
    image = ImageUrlField()
    pricePerAcre = serializers.IntegerField(source="price_per_acre", required=False, allow_null=True, min_value=0)
    freeTransport = serializers.BooleanField(source="free_transport", required=False)
    goalAcres = serializers.IntegerField(source="goal_acres", required=False, min_value=1)
    radiusKm = serializers.IntegerField(source="radius_km", required=False, min_value=1)
    groups = serializers.SerializerMethodField()
    reminded = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = ["id", "name", "region", "startsOn", "endsOn", "places", "crops", "line", "lineEn", "why", "whyEn",
                  "image", "pricePerAcre", "freeTransport", "goalAcres", "lat", "lng", "radiusKm", "live", "groups",
                  "reminded"]

    def get_groups(self, obj):
        groups = [g for g in obj.groups.all() if g.status in {"open", "confirmed"} and g.day >= timezone.localdate()]
        return TripGroupSerializer(groups, many=True).data

    def get_reminded(self, obj):
        request = self.context.get("request")
        return bool(request and obj.reminders.filter(pk=request.user.pk).exists())

    def validate(self, attrs):
        start = attrs.get("starts_on", getattr(self.instance, "starts_on", None))
        end = attrs.get("ends_on", getattr(self.instance, "ends_on", None))
        if start and end and end < start:
            raise serializers.ValidationError({"endsOn": "Tarehe ya mwisho iwe baada ya ya kwanza."})
        return attrs


class TripInterestSerializer(serializers.ModelSerializer):
    packageId = serializers.PrimaryKeyRelatedField(source="package", queryset=ServicePackage.objects.filter(active=True))

    class Meta:
        model = TripInterest
        fields = ["id", "packageId", "region", "place", "acres"]


class ServiceRequestSerializer(serializers.ModelSerializer):
    """Reading an order, and creating one. `pk` is the number used in addresses."""

    id = serializers.CharField(source="code", read_only=True)
    pk = serializers.IntegerField(source="id", read_only=True)
    packageId = serializers.PrimaryKeyRelatedField(source="package", queryset=ServicePackage.objects.filter(active=True))
    packageName = serializers.CharField(source="package.name", read_only=True)
    packageNameEn = serializers.CharField(source="package.name_en", read_only=True)
    kind = serializers.CharField(source="package.kind", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    preferredDate = serializers.DateField(source="preferred_date", required=False)
    farmLocation = serializers.CharField(source="farm_location", required=False, allow_blank=True, max_length=200)
    farmSize = serializers.CharField(source="farm_size", read_only=True)
    cropType = serializers.CharField(source="crop_type", required=False, allow_blank=True, max_length=60)
    farmId = serializers.PrimaryKeyRelatedField(source="farm", queryset=Farm.objects.all(), required=False,
                                                allow_null=True)
    farmName = serializers.CharField(source="farm.name", read_only=True, default="")
    acres = serializers.FloatField(min_value=0, max_value=100000, required=False)
    productId = serializers.PrimaryKeyRelatedField(source="product", required=False, allow_null=True,
                                                   queryset=SprayProduct.objects.filter(active=True))
    productName = serializers.SerializerMethodField()
    productText = serializers.CharField(source="product_text", required=False, allow_blank=True, max_length=120)
    needsAdvice = serializers.BooleanField(source="needs_advice", required=False)
    nextCrop = serializers.CharField(source="next_crop", required=False, allow_blank=True, max_length=60)
    campaignId = serializers.PrimaryKeyRelatedField(source="campaign", required=False, allow_null=True,
                                                    queryset=Campaign.objects.filter(live=True))
    # The farmer saw a campaign but chose "come just to me": no campaign applies, wherever the farm is.
    soloVisit = serializers.BooleanField(write_only=True, required=False, default=False)
    groupId = serializers.PrimaryKeyRelatedField(source="group", required=False, allow_null=True,
                                                 queryset=TripGroup.objects.filter(status="open"))
    group = TripGroupSerializer(read_only=True)
    tripMode = serializers.ChoiceField(source="trip_mode", choices=ServiceRequest.MODES, required=False)
    workCost = serializers.IntegerField(source="work_cost", read_only=True)
    productCost = serializers.IntegerField(source="product_cost", read_only=True)
    transportCost = serializers.IntegerField(source="transport_cost", read_only=True)
    extraCost = serializers.IntegerField(source="extra_cost", read_only=True)
    extraReason = serializers.CharField(source="extra_reason", read_only=True)
    startTime = serializers.TimeField(source="start_time", read_only=True, format="%H:%M")
    quotedAt = serializers.DateTimeField(source="quoted_at", read_only=True)
    quoteSeenAt = serializers.DateTimeField(source="quote_seen_at", read_only=True)
    holdUntil = serializers.DateTimeField(source="hold_until", read_only=True)
    otherDay = serializers.CharField(source="other_day", read_only=True)
    paidAt = serializers.DateTimeField(source="paid_at", read_only=True)
    visitedAt = serializers.DateTimeField(source="visited_at", read_only=True)
    reportDue = serializers.DateField(source="report_due", read_only=True)
    hasStory = serializers.SerializerMethodField()
    reports = FarmReportSerializer(many=True, read_only=True)
    payment = serializers.SerializerMethodField()
    expired = serializers.BooleanField(source="is_expired", read_only=True)
    cancelReason = serializers.CharField(source="cancel_reason", read_only=True)
    cancelledBy = serializers.CharField(source="cancelled_by", read_only=True)
    cancelledAt = serializers.DateTimeField(source="cancelled_at", read_only=True)

    class Meta:
        model = ServiceRequest
        fields = ["id", "pk", "packageId", "packageName", "packageNameEn", "kind", "price", "status", "createdAt",
                  "preferredDate", "location", "farmLocation", "farmSize", "cropType", "notes", "farmId", "farmName",
                  "acres", "lat", "lng", "productId", "productName", "productText", "needsAdvice", "bring", "wants",
                  "test", "samples", "nextCrop", "campaignId", "soloVisit", "groupId", "group", "tripMode", "workCost",
                  "productCost", "transportCost", "extraCost", "extraReason", "startTime", "quotedAt", "quoteSeenAt", "holdUntil",
                  "otherDay", "paidAt", "visitedAt", "reportDue", "hasStory", "reports", "payment", "expired", "cancelReason", "cancelledBy", "cancelledAt"]
        read_only_fields = ["price", "status"]

    def get_hasStory(self, obj):
        return hasattr(obj, "testimonial")

    def get_productName(self, obj):
        return obj.product.name if obj.product else obj.product_text

    def get_payment(self, obj):
        """The payment still being checked, or the one that went through."""
        pays = sorted(obj.payments.all(), key=lambda p: (p.status == "imelipwa", p.created_at), reverse=True)
        if not pays:
            return None
        p = pays[0]
        return {"id": p.pk, "status": p.status, "method": p.method, "code": p.payer_code, "amount": p.amount,
                "createdAt": p.created_at.isoformat()}

    def validate_preferredDate(self, value):
        if value < timezone.localdate():
            raise serializers.ValidationError("Chagua siku ya leo au ijayo.")
        return value

    def validate_wants(self, value):
        return _clean_list(value, 8)

    def validate(self, attrs):
        if self.instance:
            return attrs
        user, package = self.context["request"].user, attrs["package"]
        draft = self.context.get("draft", False)
        farm = attrs.get("farm")
        if farm:
            if farm.user_id != user.pk:
                raise serializers.ValidationError({"farmId": "Shamba halipo."})
            attrs["lat"], attrs["lng"] = farm.lat, farm.lng
            attrs["farm_location"] = ", ".join(x for x in (farm.name, farm.place) if x)[:200]
        acres = attrs.get("acres") or 0
        rules = AppSettings.load()
        if not draft:
            if not farm and not attrs.get("farm_location") and attrs.get("lat") is None:
                raise serializers.ValidationError({"farmLocation": "Tuambie shamba liko wapi."})
            if not acres:
                raise serializers.ValidationError({"acres": "Tuambie ni ekari ngapi."})
            if package.kind == "spray" and not attrs.get("crop_type"):
                raise serializers.ValidationError({"cropType": "Chagua zao."})
            # Someone who brings their own product is never made to pick one from our list.
            if package.kind == "spray" and attrs.get("bring", "agrimika") == "agrimika" and not (
                    attrs.get("product") or attrs.get("product_text") or attrs.get("needs_advice")):
                raise serializers.ValidationError({"productId": "Chagua cha kupulizia, au omba msaada."})
        attrs["location"] = attrs.get("location") or user.region
        where = f"{attrs.get('farm_location', '')} {attrs.get('location', '')}"
        solo = attrs.pop("soloVisit", False)
        found = None if solo else find_campaign(attrs.get("lat"), attrs.get("lng"), where)
        asked = None if solo else attrs.get("campaign")
        # A farmer who came from a campaign's page, and gave no point we can measure, is taken at their word.
        if not found and asked and distance_km(attrs.get("lat"), attrs.get("lng"), asked.lat, asked.lng) is None:
            found = asked
        attrs["campaign"] = found if found and found.ends_on >= timezone.localdate() else None
        mode, group = attrs.get("trip_mode", "own"), attrs.get("group")
        if acres >= rules.own_day_acres:
            mode, group = "own", None
        if mode == "join":
            if not group:
                raise serializers.ValidationError({"groupId": "Chagua kundi."})
            attrs["preferred_date"] = group.day
        else:
            group = None
        attrs["trip_mode"], attrs["group"] = mode, group
        if not draft and not attrs.get("preferred_date"):
            raise serializers.ValidationError({"preferredDate": "Chagua siku."})
        if package.kind == "soil":
            attrs["samples"] = max(1, attrs.get("samples") or 1)
            attrs["test"] = attrs.get("test") or "basic"
        return attrs

    @staticmethod
    def quote(attrs) -> dict:
        return price_lines(
            package=attrs["package"], acres=attrs.get("acres") or 0, product=attrs.get("product"),
            product_text=attrs.get("product_text", ""), needs_advice=attrs.get("needs_advice", False),
            bring=attrs.get("bring", "agrimika"), test=attrs.get("test", ""), samples=attrs.get("samples", 0),
            trip_mode=attrs.get("trip_mode", "own"), campaign=attrs.get("campaign"), day=attrs.get("preferred_date"))

    def create(self, validated):
        quote = self.quote(validated)
        lines = quote["lines"]
        if validated["trip_mode"] == "new":
            validated["group"] = TripGroup.objects.create(
                campaign=validated.get("campaign"), place=(validated.get("farm_location") or "")[:160],
                lat=validated.get("lat"), lng=validated.get("lng"), day=validated["preferred_date"],
                goal_acres=validated["campaign"].goal_acres if validated.get("campaign")
                else AppSettings.load().trip_goal_acres, started_by=validated["user"])
        return super().create({
            **validated, "price": quote["total"], "work_cost": lines["work"]["amount"],
            "product_cost": lines["product"]["amount"] if "product" in lines else 0,
            "transport_cost": lines["transport"]["amount"], "farm_size": f"{validated.get('acres', 0):g} ekari"})


class ExpertSerializer(serializers.ModelSerializer):
    avatar = serializers.SerializerMethodField()
    avatarUrl = serializers.URLField(source="avatar_url", required=False, allow_blank=True, write_only=True)

    class Meta:
        model = Expert
        fields = ["id", "name", "title", "specialties", "experience", "location", "availability", "phone", "bio",
                  "avatar", "avatarUrl"]

    def get_avatar(self, obj):
        url = media_url(self.context.get("request"), obj.avatar_file, obj.avatar_url)
        return "" if "dicebear" in url else url


class ConsultationSerializer(serializers.ModelSerializer):
    cropType = serializers.CharField(source="crop_type")
    image = serializers.SerializerMethodField()
    imageFile = serializers.ImageField(source="image_file", write_only=True, required=False, allow_null=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    status = serializers.CharField(read_only=True)
    expertName = serializers.CharField(source="expert.name", read_only=True, default=None)
    reply = serializers.CharField(read_only=True)

    class Meta:
        model = Consultation
        fields = ["id", "problem", "cropType", "image", "imageFile", "createdAt", "status", "expertName", "reply"]

    def get_image(self, obj):
        return media_url(self.context.get("request"), obj.image_file) or None


class LearningCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = LearningCategory
        fields = ["id", "name", "emoji"]


class ArticleSerializer(serializers.ModelSerializer):
    categoryId = serializers.PrimaryKeyRelatedField(source="category", queryset=LearningCategory.objects.all())
    readTime = serializers.IntegerField(source="read_time")
    expertTip = serializers.CharField(source="expert_tip", required=False, allow_blank=True)
    relatedIds = serializers.PrimaryKeyRelatedField(source="related", many=True, queryset=Article.objects.all(),
                                                    required=False)
    image = ImageUrlField()
    imageUrl = serializers.URLField(source="image_url", required=False, allow_blank=True, write_only=True)
    saved = serializers.SerializerMethodField()
    titleEn = serializers.CharField(source="title_en", required=False, allow_blank=True)
    descriptionEn = serializers.CharField(source="description_en", required=False, allow_blank=True)
    sectionsEn = serializers.JSONField(source="sections_en", required=False)
    videoUrl = serializers.URLField(source="video_url", required=False, allow_blank=True)
    questionEn = serializers.CharField(source="question_en", required=False, allow_blank=True)
    answerEn = serializers.CharField(source="answer_en", required=False, allow_blank=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Article
        fields = ["titleEn", "descriptionEn", "sectionsEn", "videoUrl", "question", "answer", "questionEn", "answerEn",
                  "createdAt", "id", "title", "categoryId", "description", "readTime", "image", "imageUrl", "author", "sections",
                  "actions", "expertTip", "relatedIds", "saved"]

    def get_saved(self, obj):
        saved_ids = self.context.get("saved_ids")
        return obj.pk in saved_ids if saved_ids is not None else False


class LoanSerializer(serializers.ModelSerializer):
    loanType = serializers.CharField(source="loan_type")
    howToApply = serializers.CharField(source="how_to_apply")

    class Meta:
        model = Loan
        fields = ["id", "institution", "loanType", "amount", "requirements", "repayment", "howToApply", "cta"]


class NotificationSerializer(serializers.ModelSerializer):
    time = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Notification
        fields = ["id", "type", "title", "body", "link", "time", "createdAt", "read"]

    def get_time(self, obj):
        return sw_timesince(obj.created_at)
