import uuid

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import models
from django.utils import timezone


def report_path(instance, filename: str) -> str:
    """Random name, so a farmer's report cannot be guessed from its address."""
    ext = filename.rsplit(".", 1)[-1].lower()[:5] if "." in filename else "bin"
    return f"reports/{uuid.uuid4().hex}.{ext}"


def private_storage():
    """Outside MEDIA_ROOT, because the web server gives everything in there to anyone."""
    return FileSystemStorage(location=settings.PRIVATE_ROOT)


class ServicePackage(models.Model):
    """A service a farmer can order. `name` and `description` are in Kiswahili."""

    KINDS = [("spray", "Spraying"), ("map", "Mapping"), ("soil", "Soil analysis")]
    USES = [("pest", "Pests, diseases and weeds"), ("feed", "Fertiliser")]
    UNITS = [("acre", "per acre"), ("sample", "per sample"), ("visit", "per visit")]

    id = models.SlugField(primary_key=True, max_length=60)
    name = models.CharField(max_length=120)
    name_en = models.CharField(max_length=120, blank=True)
    description = models.TextField()
    description_en = models.TextField(blank=True)
    kind = models.CharField(max_length=10, choices=KINDS, default="spray")
    use = models.CharField(max_length=10, choices=USES, blank=True, help_text="Which products to offer, for spraying")
    unit = models.CharField(max_length=10, choices=UNITS, default="visit")
    service_type = models.CharField(max_length=80, blank=True)
    coverage = models.CharField(max_length=80, blank=True)
    price = models.PositiveIntegerField(default=0, help_text="TZS. 0 means the team confirms the price.")
    duration = models.CharField(max_length=80, blank=True)
    includes = models.JSONField(default=list, blank=True)
    benefits = models.JSONField(default=list, blank=True)
    requirements = models.JSONField(default=list, blank=True)
    service_area = models.CharField(max_length=160, blank=True)
    featured = models.BooleanField(default=False)
    image_url = models.URLField(max_length=500, blank=True)
    image_file = models.ImageField(upload_to="packages/", blank=True, null=True)
    active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "price"]

    def __str__(self):
        return self.name


class AppSettings(models.Model):
    """One row with the rules and numbers the team sets in Manage."""

    transport = models.PositiveIntegerField(null=True, blank=True, help_text="TZS for a visit outside a shared trip")
    own_day_acres = models.PositiveIntegerField(default=10)
    trip_goal_acres = models.PositiveIntegerField(default=20)
    soil_basic = models.PositiveIntegerField(null=True, blank=True)
    soil_full = models.PositiveIntegerField(null=True, blank=True)
    hold_hours = models.PositiveIntegerField(default=24, help_text="How long a sent price is held")
    payment_check_minutes = models.PositiveIntegerField(default=30)
    lipa_network = models.CharField(max_length=40, blank=True)
    lipa_number = models.CharField(max_length=30, blank=True)
    lipa_name = models.CharField(max_length=80, blank=True)
    bank_name = models.CharField(max_length=80, blank=True)
    bank_account_name = models.CharField(max_length=120, blank=True)
    bank_account_number = models.CharField(max_length=40, blank=True)
    support_phone = models.CharField(max_length=20, blank=True)
    # {"order": ["manager"], "payment": ["manager", "finance"], ...}; see farm.team.DEFAULT_ALERTS
    alerts = models.JSONField(default=dict, blank=True)
    # The public website: {"customers": 53, "acres": 70, "regions": 2, "hours": "", "hoursEn": ""}. Empty = not shown.
    site = models.JSONField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def load(cls) -> "AppSettings":
        return cls.objects.get_or_create(pk=1)[0]


class Farm(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="farms")
    name = models.CharField(max_length=80)
    place = models.CharField(max_length=160, blank=True)
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    acres = models.FloatField()
    crops = models.JSONField(default=list, blank=True)
    fertilisers = models.JSONField(default=list, blank=True)
    years = models.CharField(max_length=20, blank=True)
    boundary = models.JSONField(default=list, blank=True, help_text="[[lat, lng], ...] measured by the team")
    stats = models.JSONField(default=list, blank=True, help_text='[{"k": "...", "v": "..."}] from mapping')
    mapped_on = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return self.name


class SprayProduct(models.Model):
    """What Agrimika can spray. Farmers and the chatbot only ever see active products."""

    name = models.CharField(max_length=120)
    use = models.CharField(max_length=10, choices=ServicePackage.USES)
    treats = models.CharField(max_length=160)
    treats_en = models.CharField(max_length=160, blank=True)
    sign = models.CharField(max_length=80, blank=True, help_text="What the farmer sees, e.g. Mashimo kwenye majani")
    sign_en = models.CharField(max_length=80, blank=True)
    crops = models.JSONField(default=list, blank=True, help_text="Empty means every crop")
    price = models.PositiveIntegerField(default=0, help_text="TZS per acre. 0 means the team confirms it.")
    registration = models.CharField(max_length=60, blank=True)
    wait_days = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Days before harvest")
    image_file = models.ImageField(upload_to="spray/", blank=True, null=True)
    active = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Campaign(models.Model):
    """Days when the drones are in one place, so farmers there pay no transport."""

    id = models.SlugField(primary_key=True, max_length=60)
    name = models.CharField(max_length=80)
    region = models.CharField(max_length=40)
    starts_on = models.DateField()
    ends_on = models.DateField()
    places = models.CharField(max_length=200, blank=True)
    crops = models.CharField(max_length=200, blank=True)
    line = models.CharField(max_length=120, blank=True)
    line_en = models.CharField(max_length=120, blank=True)
    why = models.TextField(blank=True)
    why_en = models.TextField(blank=True)
    image_file = models.ImageField(upload_to="campaigns/", blank=True, null=True)
    price_per_acre = models.PositiveIntegerField(null=True, blank=True, help_text="Spraying price here, if different")
    free_transport = models.BooleanField(default=True)
    goal_acres = models.PositiveIntegerField(default=20)
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    radius_km = models.PositiveIntegerField(default=25)
    live = models.BooleanField(default=False)
    announced_at = models.DateTimeField(null=True, blank=True)
    reminders = models.ManyToManyField(settings.AUTH_USER_MODEL, blank=True, related_name="campaign_reminders")
    reminded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_on"]

    def __str__(self):
        return self.name


class TripGroup(models.Model):
    """Small farms near each other that share one visit."""

    STATUSES = [("asked", "Asked"), ("open", "Open"), ("confirmed", "Confirmed"), ("closed", "Closed")]

    campaign = models.ForeignKey(Campaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="groups")
    place = models.CharField(max_length=160)
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    day = models.DateField()
    goal_acres = models.PositiveIntegerField(default=20)
    status = models.CharField(max_length=10, choices=STATUSES, default="asked")
    started_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["day"]

    def __str__(self):
        return f"{self.place} {self.day}"

    @property
    def members(self):
        return self.requests.exclude(status="imeghairiwa")


class TripInterest(models.Model):
    """Tell me when you are near: we message the farmer when a trip or campaign opens close by."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="trip_interests")
    package = models.ForeignKey(ServicePackage, on_delete=models.CASCADE)
    region = models.CharField(max_length=40, blank=True)
    place = models.CharField(max_length=160, blank=True)
    acres = models.FloatField(default=1)
    told_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class ServiceRequest(models.Model):
    """An order for a field service.

    inasubiri: we check the day and price. imethibitishwa: price sent, the farmer pays or cancels.
    imepangwa: paid. inachakatwa: visited, the lab or the report is in progress. imekamilika: done.
    """

    STATUSES = [
        ("inasubiri", "Inasubiri"),
        ("imethibitishwa", "Imethibitishwa"),
        ("imepangwa", "Imepangwa"),
        ("inachakatwa", "Inachakatwa"),
        ("imekamilika", "Imekamilika"),
        ("imeghairiwa", "Imeghairiwa"),
    ]
    BRING = [("agrimika", "Agrimika brings it"), ("have", "Farmer has it"), ("buy", "Farmer will buy it")]
    MODES = [("own", "Own visit"), ("join", "Joins a group"), ("new", "Starts a group")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="service_requests")
    package = models.ForeignKey(ServicePackage, on_delete=models.PROTECT)
    price = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=20, choices=STATUSES, default="inasubiri")
    preferred_date = models.DateField()
    location = models.CharField(max_length=160, blank=True)
    farm_location = models.CharField(max_length=200, blank=True)
    farm_size = models.CharField(max_length=60, blank=True)
    crop_type = models.CharField(max_length=60, blank=True)
    notes = models.TextField(blank=True)
    admin_notes = models.TextField(blank=True)

    farm = models.ForeignKey(Farm, null=True, blank=True, on_delete=models.SET_NULL, related_name="requests")
    acres = models.FloatField(default=0)
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)
    product = models.ForeignKey(SprayProduct, null=True, blank=True, on_delete=models.SET_NULL)
    product_text = models.CharField(max_length=120, blank=True)
    needs_advice = models.BooleanField(default=False)
    bring = models.CharField(max_length=10, choices=BRING, default="agrimika")
    wants = models.JSONField(default=list, blank=True)
    test = models.CharField(max_length=10, blank=True, choices=[("basic", "Basic"), ("full", "Full")])
    samples = models.PositiveSmallIntegerField(default=0)
    next_crop = models.CharField(max_length=60, blank=True)
    campaign = models.ForeignKey(Campaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="requests")
    group = models.ForeignKey(TripGroup, null=True, blank=True, on_delete=models.SET_NULL, related_name="requests")
    trip_mode = models.CharField(max_length=10, choices=MODES, default="own")

    # The price, line by line. None means "we confirm this with you".
    work_cost = models.PositiveIntegerField(null=True, blank=True)
    product_cost = models.PositiveIntegerField(null=True, blank=True)
    transport_cost = models.PositiveIntegerField(null=True, blank=True)
    extra_cost = models.PositiveIntegerField(default=0)
    extra_reason = models.CharField(max_length=160, blank=True)
    start_time = models.TimeField(null=True, blank=True)
    quoted_at = models.DateTimeField(null=True, blank=True)
    quote_seen_at = models.DateTimeField(null=True, blank=True, help_text="When the farmer first opened the confirmed price")
    hold_until = models.DateTimeField(null=True, blank=True)
    other_day = models.CharField(max_length=120, blank=True, help_text="Another day suggested by farmer or team")
    paid_at = models.DateTimeField(null=True, blank=True)
    visited_at = models.DateTimeField(null=True, blank=True)
    report_due = models.DateField(null=True, blank=True)
    pilot = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                              related_name="flights")
    cancel_reason = models.CharField(max_length=160, blank=True)
    cancelled_by = models.CharField(max_length=10, blank=True, help_text="farmer or team")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def code(self) -> str:
        return f"AGR-{self.pk:06d}"

    @property
    def is_expired(self) -> bool:
        return self.status == "imethibitishwa" and bool(self.hold_until) and self.hold_until < timezone.now()


class FarmReport(models.Model):
    KINDS = [("soil", "Soil"), ("health", "Crop health"), ("spray", "Spraying"), ("map", "Map")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="farm_reports")
    farm = models.ForeignKey(Farm, null=True, blank=True, on_delete=models.SET_NULL, related_name="reports")
    request = models.ForeignKey(ServiceRequest, null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="reports")
    kind = models.CharField(max_length=10, choices=KINDS)
    title = models.CharField(max_length=140)
    # [{"k": "Soil pH", "v": "5.4", "level": "low" | "good" | "high" | ""}]
    results = models.JSONField(default=list, blank=True)
    meaning = models.TextField(blank=True)
    advice = models.TextField(blank=True, help_text="What the farmer should do next")
    file = models.FileField(upload_to=report_path, storage=private_storage, blank=True, null=True)
    file_name = models.CharField(max_length=160, blank=True)
    image = models.ImageField(upload_to=report_path, storage=private_storage, blank=True, null=True, help_text="Map picture shown in My Farm")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Expert(models.Model):
    id = models.SlugField(primary_key=True, max_length=60)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=120)
    title = models.CharField(max_length=120)
    specialties = models.JSONField(default=list, blank=True)
    experience = models.CharField(max_length=60)
    location = models.CharField(max_length=80)
    availability = models.CharField(max_length=120)
    phone = models.CharField(max_length=20)
    bio = models.TextField()
    avatar_url = models.URLField(max_length=500, blank=True)
    avatar_file = models.ImageField(upload_to="experts/", blank=True, null=True)
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class Consultation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="consultations")
    problem = models.TextField()
    crop_type = models.CharField(max_length=60)
    image_file = models.ImageField(upload_to="consultations/", blank=True, null=True)
    expert = models.ForeignKey(Expert, null=True, blank=True, on_delete=models.SET_NULL)
    reply = models.TextField(blank=True)
    replied_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def status(self) -> str:
        return "inajibiwa" if self.reply else "inasubiri"


class LearningCategory(models.Model):
    id = models.SlugField(primary_key=True, max_length=60)
    name = models.CharField(max_length=80)
    emoji = models.CharField(max_length=8)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "learning categories"

    def __str__(self):
        return self.name


class Article(models.Model):
    id = models.SlugField(primary_key=True, max_length=80)
    title = models.CharField(max_length=160)
    category = models.ForeignKey(LearningCategory, on_delete=models.PROTECT, related_name="articles")
    description = models.TextField()
    read_time = models.PositiveSmallIntegerField(default=5)
    image_url = models.URLField(max_length=500, blank=True)
    image_file = models.ImageField(upload_to="articles/", blank=True, null=True)
    author = models.CharField(max_length=120)
    sections = models.JSONField(default=list, blank=True)
    actions = models.JSONField(default=list, blank=True)
    expert_tip = models.TextField(blank=True)
    related = models.ManyToManyField("self", blank=True, symmetrical=False)
    title_en = models.CharField(max_length=160, blank=True)
    description_en = models.TextField(blank=True)
    sections_en = models.JSONField(default=list, blank=True)
    video_url = models.URLField(max_length=300, blank=True)
    question = models.CharField(max_length=200, blank=True)
    answer = models.TextField(blank=True)
    question_en = models.CharField(max_length=200, blank=True)
    answer_en = models.TextField(blank=True)
    checked_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                   related_name="+")
    announced = models.BooleanField(default=False)
    published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class SavedArticle(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_articles")
    article = models.ForeignKey(Article, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("user", "article")]


class Loan(models.Model):
    id = models.SlugField(primary_key=True, max_length=60)
    institution = models.CharField(max_length=120)
    loan_type = models.CharField(max_length=120)
    amount = models.CharField(max_length=120)
    requirements = models.JSONField(default=list, blank=True)
    repayment = models.CharField(max_length=200)
    how_to_apply = models.TextField()
    cta = models.CharField(max_length=10, choices=[("omba", "Omba"), ("jifunze", "Jifunze")], default="omba")
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.institution


class Notification(models.Model):
    TYPES = [(t, t) for t in ["huduma", "ushauri", "maoni", "penda", "mafunzo", "mikopo", "tangazo", "oda", "malipo", "msaada"]]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=12, choices=TYPES)
    title = models.CharField(max_length=160)
    body = models.TextField()
    link = models.CharField(max_length=200, blank=True)
    read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


def notify(user, type_: str, title: str, body: str, link: str = "", *, en: tuple[str, str] | None = None,
           sms: bool = False) -> Notification:
    """Save a message for one person, then send it as a push and, for important things, an SMS.

    `title` and `body` are Kiswahili; `en` is the (title, body) for people who use the app in English.
    """
    if en and getattr(user, "language", "sw") == "en":
        title, body = en
    note = Notification.objects.create(user=user, type=type_, title=title[:160], body=body, link=link)
    from integrations.deliver import deliver

    deliver([user], title, body, link, sms=sms)
    return note


class ChatSession(models.Model):
    """One ongoing conversation with the farming advisor."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="chat_sessions")
    language = models.CharField(max_length=2, default="sw")
    # Set when the farmer explicitly asks to switch language, so the app
    # language does not override that choice on the next message.
    language_locked = models.BooleanField(default=False)
    article = models.ForeignKey(Article, null=True, blank=True, on_delete=models.SET_NULL, related_name="chat_sessions")
    title = models.CharField(max_length=80, blank=True)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"Chat {self.pk} · {self.user_id}"


class ChatMessage(models.Model):
    ROLES = [("user", "user"), ("assistant", "assistant")]

    session = models.ForeignKey(ChatSession, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=10, choices=ROLES)
    content = models.TextField()
    suggestions = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["session", "created_at"])]

    def __str__(self):
        return f"{self.role}: {self.content[:40]}"


class Testimonial(models.Model):
    """What a real customer said. Shown on the website only with their permission and after the team publishes it."""

    STATUSES = [("new", "New"), ("published", "Published"), ("hidden", "Hidden")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    order = models.OneToOneField(ServiceRequest, on_delete=models.SET_NULL, null=True, blank=True,
                                 related_name="testimonial")
    name = models.CharField(max_length=80)
    about = models.CharField(max_length=120, blank=True, help_text="For example: Mahindi, Kilosa")
    text = models.TextField(max_length=600)
    text_en = models.TextField(max_length=600, blank=True)
    photo_file = models.ImageField(upload_to="testimonials/", null=True, blank=True)
    consent = models.BooleanField(default=False)
    status = models.CharField(max_length=10, choices=STATUSES, default="new")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name}: {self.text[:40]}"
