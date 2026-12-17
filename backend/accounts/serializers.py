import re
import secrets
import unicodedata
import uuid
from io import BytesIO

from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework import serializers

from common.fields import media_url

from .models import TZ_REGIONS, User
from .phone import normalize_tz_phone


def square_photo(upload, size: int = 512) -> ContentFile:
    """Upright, square and small, with the phone's hidden data (such as location) removed."""
    if upload.size > 10 * 1024 * 1024:
        raise serializers.ValidationError("Picha ni kubwa mno. Chagua iliyo chini ya MB 10.")
    try:
        upload.seek(0)
        image = ImageOps.exif_transpose(Image.open(upload)).convert("RGB")
        image = ImageOps.fit(image, (size, size), Image.LANCZOS)
    except (OSError, ValueError, Image.DecompressionBombError):
        raise serializers.ValidationError("Hatukuweza kusoma picha hii. Jaribu nyingine.") from None
    out = BytesIO()
    image.save(out, "JPEG", quality=86)
    return ContentFile(out.getvalue(), name=f"{uuid.uuid4().hex}.jpg")


class PhoneField(serializers.CharField):
    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        try:
            return normalize_tz_phone(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages[0])


class UserSerializer(serializers.ModelSerializer):
    firstName = serializers.CharField(source="first_name", required=False, allow_blank=True)
    lastName = serializers.CharField(source="last_name", required=False, allow_blank=True)
    fullName = serializers.CharField(source="full_name", read_only=True)
    phoneVerified = serializers.BooleanField(source="phone_verified", read_only=True)
    isStaff = serializers.BooleanField(source="is_staff", read_only=True)
    dateJoined = serializers.DateTimeField(source="date_joined", read_only=True)
    avatar = serializers.SerializerMethodField()
    role = serializers.CharField(source="team_role", read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "firstName", "lastName", "fullName", "phone", "phoneVerified",
                  "region", "location", "language", "avatar", "isStaff", "role", "dateJoined"]
        read_only_fields = ["id", "username", "phone"]

    def get_avatar(self, obj):
        if obj.avatar:
            return media_url(self.context.get("request"), obj.avatar)
        return ""  # The app draws initials itself, so no name is sent to another website.


class PublicUserSerializer(serializers.ModelSerializer):
    firstName = serializers.CharField(source="first_name", read_only=True)
    lastName = serializers.CharField(source="last_name", read_only=True)
    fullName = serializers.CharField(source="full_name", read_only=True)
    avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "firstName", "lastName", "fullName", "phone", "region", "location", "avatar"]

    def get_avatar(self, obj):
        return UserSerializer(context=self.context).get_avatar(obj)


class ProfileUpdateSerializer(serializers.ModelSerializer):
    firstName = serializers.CharField(source="first_name", required=False, max_length=150)
    lastName = serializers.CharField(source="last_name", required=False, max_length=150)

    class Meta:
        model = User
        fields = ["firstName", "lastName", "region", "location", "language", "avatar"]

    def validate_avatar(self, value):
        return square_photo(value) if value else value

    def update(self, instance, validated):
        old = instance.avatar.name if "avatar" in validated and instance.avatar else ""
        user = super().update(instance, validated)
        if old and old != (user.avatar.name if user.avatar else ""):
            user.avatar.storage.delete(old)
        return user

    def validate_region(self, value):
        if value and value not in TZ_REGIONS:
            raise serializers.ValidationError("Mkoa si sahihi.")
        return value


class PasswordPairMixin(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    passwordConfirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_passwords(self, attrs, user=None):
        if attrs["password"] != attrs["passwordConfirm"]:
            raise serializers.ValidationError({"passwordConfirm": "Nenosiri halilingani."})
        try:
            password_validation.validate_password(attrs["password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})


def free_username(first_name: str) -> str:
    """People sign in with their phone number, so the username is made for them."""
    plain = unicodedata.normalize("NFKD", first_name).encode("ascii", "ignore").decode().lower()
    base = re.sub(r"[^a-z0-9]", "", plain)[:20] or "mkulima"
    while True:
        name = f"{base}{secrets.randbelow(900_000) + 100_000}"
        if not User.objects.filter(username__iexact=name).exists():
            return name


class RegisterSerializer(serializers.Serializer):
    firstName = serializers.CharField(max_length=60)
    lastName = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")
    region = serializers.ChoiceField(choices=TZ_REGIONS, required=False, allow_blank=True)
    language = serializers.ChoiceField(choices=["sw", "en"], required=False, default="sw")
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        probe = User(first_name=attrs["firstName"], last_name=attrs["lastName"])
        digits = self.context["ticket"]["phone"][-9:]
        if digits in re.sub(r"\D", "", attrs["password"]):
            raise serializers.ValidationError({"password": "Usitumie namba yako ya simu kama nenosiri."})
        try:
            password_validation.validate_password(attrs["password"], user=probe)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated):
        ticket = self.context["ticket"]
        return User.objects.create_user(
            username=free_username(validated["firstName"]),
            first_name=validated["firstName"],
            last_name=validated.get("lastName", ""),
            phone=ticket["phone"],
            phone_verified=ticket["verified"],
            region=validated.get("region", ""),
            language=validated["language"],
            password=validated["password"],
        )


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class PhoneSerializer(serializers.Serializer):
    phone = PhoneField()
    language = serializers.ChoiceField(choices=["sw", "en"], required=False, default="sw")


class VerifyConfirmSerializer(serializers.Serializer):
    phone = PhoneField()
    code = serializers.RegexField(r"^\d{4,8}$")


class ResetConfirmSerializer(PasswordPairMixin):
    ticket = serializers.CharField()

    def validate(self, attrs):
        self.validate_passwords(attrs, user=self.context.get("user"))
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    currentPassword = serializers.CharField(trim_whitespace=False)
    newPassword = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["currentPassword"]):
            raise serializers.ValidationError({"currentPassword": "Nenosiri la sasa si sahihi."})
        try:
            password_validation.validate_password(attrs["newPassword"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"newPassword": list(exc.messages)})
        return attrs
