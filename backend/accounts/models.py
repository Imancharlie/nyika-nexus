import secrets

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import AbstractUser, UserManager as BaseUserManager
from django.db import models
from django.utils import timezone

TZ_REGIONS = [
    "Arusha", "Dar es Salaam", "Dodoma", "Geita", "Iringa", "Kagera", "Katavi", "Kigoma",
    "Kilimanjaro", "Lindi", "Manyara", "Mara", "Mbeya", "Morogoro", "Mtwara", "Mwanza",
    "Njombe", "Pemba Kaskazini", "Pemba Kusini", "Pwani", "Rukwa", "Ruvuma", "Shinyanga",
    "Simiyu", "Singida", "Songwe", "Tabora", "Tanga", "Unguja Kaskazini", "Unguja Kusini",
    "Mjini Magharibi",
]


TEAM_ROLES = [
    ("manager", "Manager"), ("agronomist", "Agronomist"), ("pilot", "Pilot"), ("finance", "Finance"),
]


class UserManager(BaseUserManager):
    def _create_user(self, username, email, password, **extra_fields):
        from .phone import normalize_tz_phone

        extra_fields["phone"] = normalize_tz_phone(extra_fields.get("phone", ""))
        return super()._create_user(username, email, password, **extra_fields)

    def create_superuser(self, username, email=None, password=None, **extra_fields):
        extra_fields.setdefault("phone_verified", True)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    objects = UserManager()

    phone = models.CharField(max_length=16, unique=True)
    phone_verified = models.BooleanField(default=False)
    region = models.CharField(max_length=40, blank=True)
    location = models.CharField(max_length=120, blank=True)
    language = models.CharField(max_length=2, choices=[("sw", "Kiswahili"), ("en", "English")], default="sw")
    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)
    role = models.CharField(max_length=12, choices=TEAM_ROLES, blank=True, help_text="Team members only")

    REQUIRED_FIELDS = ["email", "phone"]

    @property
    def full_name(self) -> str:
        return self.get_full_name() or self.username

    @property
    def team_role(self) -> str:
        """Empty for farmers. Staff without a role keep full access, as before roles existed."""
        if not self.is_staff:
            return ""
        return "manager" if self.is_superuser else self.role or "manager"


class PhoneOTP(models.Model):
    """A code sent by SMS. It belongs to a user, or only to a phone number during sign-up."""

    PURPOSE_SIGNUP = "signup"
    PURPOSE_VERIFY = "verify"
    PURPOSE_RESET = "reset"
    PURPOSES = [(PURPOSE_SIGNUP, "Sign up"), (PURPOSE_VERIFY, "Verify phone"), (PURPOSE_RESET, "Reset password")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="otps",
                             null=True, blank=True)
    phone = models.CharField(max_length=16, blank=True, db_index=True)
    purpose = models.CharField(max_length=10, choices=PURPOSES)
    code_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    @classmethod
    def _for(cls, owner, purpose: str):
        """`owner` is a User, or a phone number when there is no account yet."""
        who = {"user": None, "phone": owner} if isinstance(owner, str) else {"user": owner}
        return cls.objects.filter(purpose=purpose, **who)

    @classmethod
    def issue(cls, owner, purpose: str) -> str:
        cls._for(owner, purpose).filter(used=False).update(used=True)
        code = "".join(secrets.choice("0123456789") for _ in range(settings.OTP_LENGTH))
        new = isinstance(owner, str)
        cls.objects.create(
            user=None if new else owner,
            phone=owner if new else owner.phone,
            purpose=purpose,
            code_hash=make_password(code),
            expires_at=timezone.now() + timezone.timedelta(minutes=settings.OTP_TTL_MINUTES),
        )
        return code

    @classmethod
    def seconds_until_resend(cls, owner, purpose: str) -> int:
        last = cls._for(owner, purpose).first()
        if not last:
            return 0
        elapsed = (timezone.now() - last.created_at).total_seconds()
        return max(0, int(settings.OTP_RESEND_SECONDS - elapsed))

    @classmethod
    def too_many(cls, phone: str) -> bool:
        """Counted per phone, because many farmers share one internet address on mobile networks."""
        hour_ago = timezone.now() - timezone.timedelta(hours=1)
        return cls.objects.filter(phone=phone, created_at__gte=hour_ago).count() >= settings.OTP_PER_PHONE_HOUR

    @classmethod
    def verify_code(cls, owner, purpose: str, code: str) -> bool:
        otp = cls._for(owner, purpose).filter(used=False).first()
        if not otp or otp.expires_at < timezone.now():
            return False
        # Count the try before checking it, so parallel guesses cannot pass the limit.
        if not cls.objects.filter(pk=otp.pk, used=False, attempts__lt=settings.OTP_MAX_ATTEMPTS).update(
                attempts=models.F("attempts") + 1):
            return False
        if not check_password(code.strip(), otp.code_hash):
            return False
        return bool(cls.objects.filter(pk=otp.pk, used=False).update(used=True))
