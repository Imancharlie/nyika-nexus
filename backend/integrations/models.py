from django.conf import settings
from django.db import models

from .crypto import decrypt_dict, encrypt_dict

PROVIDER_FIELDS = {
    "sms": {
        "beem": {
            "label": "Beem Africa",
            "public": ["sender_id"],
            "secret": ["api_key", "secret_key"],
            "required": ["sender_id", "api_key", "secret_key"],
        },
    },
    "payment": {
        "snippe": {
            "label": "Snippe",
            "public": ["business_email", "callback_url"],
            "secret": ["api_key", "webhook_secret"],
            "required": ["business_email", "callback_url", "api_key", "webhook_secret"],
        },
    },
    "push": {
        "webpush": {
            "label": "App notifications",
            "public": ["public_key", "contact"],
            "secret": ["private_key"],
            "required": ["public_key", "contact", "private_key"],
        },
    },
    "ai": {
        "anthropic": {
            "label": "Farming advisor (Anthropic)",
            "public": ["base_url", "model"],
            "secret": ["api_key"],
            "required": ["api_key", "base_url", "model"],
        },
    },
}


class IntegrationSetting(models.Model):
    KIND_SMS = "sms"
    KIND_PAYMENT = "payment"
    KIND_AI = "ai"
    KIND_PUSH = "push"
    KINDS = [(KIND_SMS, "SMS"), (KIND_PAYMENT, "Payments"), (KIND_AI, "Farming advisor"),
             (KIND_PUSH, "App notifications")]

    kind = models.CharField(max_length=20, choices=KINDS, unique=True)
    provider = models.CharField(max_length=30)
    enabled = models.BooleanField(default=False)
    config = models.JSONField(default=dict, blank=True)
    secrets_encrypted = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    DEFAULT_PROVIDER = {KIND_SMS: "beem", KIND_PAYMENT: "snippe", KIND_AI: "anthropic",
                        KIND_PUSH: "webpush"}
    AI_DEFAULTS = {"base_url": "https://api.anthropic.com", "model": "claude-sonnet-5-5"}
    AI_MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"]

    def __str__(self):
        return f"{self.kind}:{self.provider}"

    @classmethod
    def get(cls, kind: str) -> "IntegrationSetting":
        obj, _ = cls.objects.get_or_create(kind=kind, defaults={"provider": cls.DEFAULT_PROVIDER[kind]})
        if obj.provider not in PROVIDER_FIELDS[kind] and kind != cls.KIND_AI:
            # The provider was replaced in code. Its old keys are no use to the new one.
            obj.provider, obj.enabled, obj.secrets_encrypted = cls.DEFAULT_PROVIDER[kind], False, ""
            obj.save(update_fields=["provider", "enabled", "secrets_encrypted"])
        if kind == cls.KIND_PUSH and not obj.value("private_key"):
            obj._make_push_keys()
        if kind == cls.KIND_AI:
            config = dict(obj.config or {})
            changed = False
            if obj.provider not in PROVIDER_FIELDS[cls.KIND_AI]:
                obj.provider = cls.DEFAULT_PROVIDER[cls.KIND_AI]
                changed = True
            openai_bases = {"https://api.openai.com/v1", "https://api.openai.com"}
            if not str(config.get("base_url") or "").strip() or str(config.get("base_url")).rstrip("/") in openai_bases:
                config["base_url"] = cls.AI_DEFAULTS["base_url"]
                changed = True
            if not str(config.get("model") or "").strip() or config.get("model") in {"gpt-4o-mini", "claude-sonnet-4-5"}:
                config["model"] = cls.AI_DEFAULTS["model"]
                changed = True
            if changed:
                obj.config = config
                obj.save(update_fields=["provider", "config"])
        return obj

    def _make_push_keys(self) -> None:
        """Push needs no outside account: the server makes its own key pair once and keeps it."""
        import base64

        from cryptography.hazmat.primitives import serialization
        from py_vapid import Vapid02

        def b64(raw: bytes) -> str:
            return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

        vapid = Vapid02()
        vapid.generate_keys()
        numbers = vapid.private_key.private_numbers()
        self.config = {
            **(self.config or {}),
            "public_key": b64(vapid.public_key.public_bytes(
                serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)),
            "contact": (self.config or {}).get("contact") or settings.PUBLIC_APP_URL,
        }
        self.set_secrets({"private_key": b64(numbers.private_value.to_bytes(32, "big"))})
        self.enabled = True
        self.save()

    @property
    def spec(self) -> dict:
        return PROVIDER_FIELDS[self.kind][self.provider]

    @property
    def secrets(self) -> dict:
        return decrypt_dict(self.secrets_encrypted)

    def set_secrets(self, updates: dict) -> None:
        current = self.secrets
        for key, value in updates.items():
            if key not in self.spec["secret"]:
                continue
            if value is None or value == "":
                continue
            current[key] = value
        self.secrets_encrypted = encrypt_dict(current)

    def clear_secret(self, key: str) -> None:
        current = self.secrets
        current.pop(key, None)
        self.secrets_encrypted = encrypt_dict(current)

    def value(self, key: str) -> str:
        if key in self.spec["secret"]:
            return self.secrets.get(key, "")
        return self.config.get(key, "")

    @property
    def is_configured(self) -> bool:
        return all(self.value(key) for key in self.spec["required"])

    @property
    def is_ready(self) -> bool:
        return self.enabled and self.is_configured


class Broadcast(models.Model):
    AUDIENCE_ALL = "all"
    AUDIENCE_REGION = "region"

    message = models.TextField(max_length=640)
    audience = models.CharField(max_length=10, choices=[(AUDIENCE_ALL, "All users"), (AUDIENCE_REGION, "Region")])
    region = models.CharField(max_length=40, blank=True)
    also_notify_in_app = models.BooleanField(default=True)
    recipients_count = models.PositiveIntegerField(default=0)
    sent_count = models.PositiveIntegerField(default=0)
    failed_count = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=12, default="pending")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class SmsLog(models.Model):
    phone = models.CharField(max_length=16)
    message = models.TextField()
    purpose = models.CharField(max_length=20, default="general")
    status = models.CharField(max_length=12)
    provider_response = models.TextField(blank=True)
    broadcast = models.ForeignKey(Broadcast, null=True, blank=True, on_delete=models.SET_NULL, related_name="logs")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class PushSubscription(models.Model):
    """One browser or installed app that agreed to receive notifications."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_subscriptions")
    endpoint = models.URLField(max_length=700, unique=True)
    p256dh = models.CharField(max_length=200)
    auth = models.CharField(max_length=100)
    device = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
