from django.conf import settings
from django.core import signing
from django.db import IntegrityError, transaction
from django.db.models import Q, Value
from django.db.models.functions import Concat
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from common.background import run_later
from integrations.sms import SmsNotConfigured, send_sms, sms_ready

from .models import PhoneOTP, User
from .phone import try_normalize
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    PhoneSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    ResetConfirmSerializer,
    PublicUserSerializer,
    UserSerializer,
    VerifyConfirmSerializer,
)

# The sender name on the phone already says "Agrimika", so the texts do not repeat it.
# {url} is the page where the code is typed in.
OTP_MESSAGES = {
    "sw": {
        PhoneOTP.PURPOSE_SIGNUP: "Msimbo wako wa kujisajili ni {code}. Unaisha baada ya dakika {minutes}. Usimpe mtu.\nIngiza hapa: {url}",
        PhoneOTP.PURPOSE_RESET: "Msimbo wa kubadili nenosiri ni {code}. Unaisha baada ya dakika {minutes}. Usimpe mtu.\nIngiza hapa: {url}",
        "": "Msimbo wako ni {code}. Unaisha baada ya dakika {minutes}. Usimpe mtu.\nIngiza hapa: {url}",
    },
    "en": {
        PhoneOTP.PURPOSE_SIGNUP: "Your sign-up code is {code}. It expires in {minutes} minutes. Do not share it.\nEnter it here: {url}",
        PhoneOTP.PURPOSE_RESET: "Your password reset code is {code}. It expires in {minutes} minutes. Do not share it.\nEnter it here: {url}",
        "": "Your code is {code}. It expires in {minutes} minutes. Do not share it.\nEnter it here: {url}",
    },
}
# Where each code is typed in.
OTP_PAGES = {PhoneOTP.PURPOSE_SIGNUP: "/jisajili", PhoneOTP.PURPOSE_RESET: "/sahau-nenosiri", "": "/ingia"}
WELCOME_MESSAGES = {
    "sw": "Karibu {name}! Akaunti yako imekamilika. Agiza huduma ya droni hapa: {url}\nMsaada: WhatsApp +255 794 370 743",
    "en": "Welcome {name}! Your account is ready. Order a drone service here: {url}\nHelp: WhatsApp +255 794 370 743",
}
SIGNUP_SALT = "agrimika.signup"
RESET_SALT = "agrimika.reset"


class CodeNotSent(Exception):
    def __init__(self, message: str, code: int):
        super().__init__(message)
        self.status = code

    def response(self) -> Response:
        return Response({"detail": str(self)}, status=self.status)


def codes_ready() -> bool:
    return settings.OTP_CONSOLE or sms_ready()


def auth_payload(user, request) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user, context={"request": request}).data,
    }


def send_otp(owner, purpose: str, lang: str = "") -> int:
    """Send a fresh code unless one went out recently. Returns seconds until the next resend."""
    wait = PhoneOTP.seconds_until_resend(owner, purpose)
    if wait:
        return wait
    phone = owner if isinstance(owner, str) else owner.phone
    if PhoneOTP.too_many(phone):
        raise CodeNotSent("Umeomba misimbo mingi. Jaribu tena baada ya saa moja.", status.HTTP_429_TOO_MANY_REQUESTS)
    texts = OTP_MESSAGES.get(lang or getattr(owner, "language", "sw"), OTP_MESSAGES["sw"])
    code = PhoneOTP.issue(owner, purpose)
    url = settings.PUBLIC_APP_URL + OTP_PAGES.get(purpose, OTP_PAGES[""])
    text = texts.get(purpose, texts[""]).format(code=code, minutes=settings.OTP_TTL_MINUTES, url=url)
    if settings.OTP_CONSOLE:
        print(f"[OTP_CONSOLE] {phone}: {code}", flush=True)
        sent = 1
    else:
        sent, _ = send_sms(phone, text, purpose=f"otp_{purpose}")
    if not sent:
        # Nothing arrived, so the person may ask again at once.
        latest = PhoneOTP._for(owner, purpose).first()
        if latest:
            latest.delete()
        raise CodeNotSent("SMS haikutumwa. Jaribu tena.", status.HTTP_503_SERVICE_UNAVAILABLE)
    return PhoneOTP.seconds_until_resend(owner, purpose)


def welcome_sms(user) -> None:
    """A short thank-you text after sign-up. Never holds up or breaks the sign-up itself."""
    text = WELCOME_MESSAGES.get(user.language, WELCOME_MESSAGES["sw"]).format(
        name=(user.first_name or user.username).split(" ")[0], url=f"{settings.PUBLIC_APP_URL}/huduma")
    phone = user.phone
    if settings.OTP_CONSOLE:
        print(f"[OTP_CONSOLE] welcome to {phone}: {text}", flush=True)
        return
    if not (phone and sms_ready()):
        return
    run_later(lambda: send_sms(phone, text, purpose="welcome"))


def signup_ticket(phone: str, verified: bool) -> str:
    """Proof, signed by us, that this phone may finish signing up."""
    return signing.dumps({"phone": phone, "verified": verified}, salt=SIGNUP_SALT)


def mask_phone(phone: str) -> str:
    return f"{phone[:7]}•••{phone[-3:]}"


class SignupRequestView(APIView):
    """Step 1: the phone number. Sends the code."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        serializer = PhoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        if User.objects.filter(phone=phone).exists():
            return Response({"code": "has_account", "detail": "Namba hii tayari ina akaunti."},
                            status=status.HTTP_409_CONFLICT)
        if not codes_ready():
            # Until SMS is connected nobody can receive a code, so the step is left out.
            return Response({"codeSent": False, "phone": phone, "ticket": signup_ticket(phone, False)})
        try:
            resend_in = send_otp(phone, PhoneOTP.PURPOSE_SIGNUP, serializer.validated_data["language"])
        except CodeNotSent as exc:
            return exc.response()
        return Response({"codeSent": True, "phone": phone, "resendIn": resend_in})


class SignupConfirmView(APIView):
    """Step 2: the code. Returns the ticket that opens step 3."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp_check"

    def post(self, request):
        serializer = VerifyConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        if not PhoneOTP.verify_code(phone, PhoneOTP.PURPOSE_SIGNUP, serializer.validated_data["code"]):
            return Response({"detail": "Msimbo si sahihi au muda wake umeisha."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"ticket": signup_ticket(phone, True)})


class RegisterView(APIView):
    """Step 3: name and password. The phone number comes only from the ticket."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            ticket = signing.loads(str(request.data.get("ticket", "")), salt=SIGNUP_SALT,
                                   max_age=settings.SIGNUP_TICKET_MINUTES * 60)
        except signing.BadSignature:
            return Response({"code": "start_again", "detail": "Muda umeisha. Anza tena na namba yako."},
                            status=status.HTTP_400_BAD_REQUEST)
        if not ticket["verified"] and codes_ready():
            return Response({"code": "start_again", "detail": "Thibitisha namba yako kwanza."},
                            status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(phone=ticket["phone"]).exists():
            return Response({"code": "has_account", "detail": "Namba hii tayari ina akaunti."},
                            status=status.HTTP_409_CONFLICT)
        serializer = RegisterSerializer(data=request.data, context={"ticket": ticket})
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save()
        except IntegrityError:  # The button was pressed twice.
            return Response({"code": "has_account", "detail": "Namba hii tayari ina akaunti."},
                            status=status.HTTP_409_CONFLICT)
        welcome_sms(user)
        return Response(auth_payload(user, request), status=status.HTTP_201_CREATED)


MAX_SAME_NAME = 5


class SeveralPeople(Exception):
    pass


def find_login(identifier: str, password: str):
    """The account for a phone number, a username or a person's own name.

    Names are not unique, so the password decides between people who share one.
    """
    identifier = " ".join(identifier.split())
    phone = try_normalize(identifier)
    exact = Q(username__iexact=identifier)
    if phone:
        exact |= Q(phone=phone)
    tried = list(User.objects.filter(exact))
    for user in tried:
        if user.check_password(password):
            return user
    if phone or not identifier:
        return None
    named = list(User.objects.annotate(whole=Concat("first_name", Value(" "), "last_name"))
                 .filter(Q(first_name__iexact=identifier) | Q(whole__iexact=identifier))
                 .exclude(pk__in=[u.pk for u in tried])[:MAX_SAME_NAME + 1])
    if len(named) > MAX_SAME_NAME:  # Checking a password is slow on purpose, so not for a whole crowd.
        raise SeveralPeople
    matches = [user for user in named if user.check_password(password)]
    if len(matches) > 1:
        raise SeveralPeople
    return matches[0] if matches else None


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = find_login(serializer.validated_data["identifier"], serializer.validated_data["password"])
        except SeveralPeople:
            return Response({"code": "use_phone", "detail": "Watu wengi wana jina hili. Tumia namba yako ya simu."},
                            status=status.HTTP_400_BAD_REQUEST)
        if not user:
            return Response({"detail": "Jina, namba ya simu au nenosiri si sahihi."},
                            status=status.HTTP_400_BAD_REQUEST)
        if not user.is_active:
            return Response({"detail": "Akaunti hii imesimamishwa. Wasiliana na msaada."},
                            status=status.HTTP_403_FORBIDDEN)
        if not user.is_staff and not user.phone_verified and codes_ready():
            try:
                resend_in = send_otp(user, PhoneOTP.PURPOSE_VERIFY)
            except CodeNotSent as exc:
                return exc.response()
            return Response(
                {"code": "phone_unverified", "detail": "Thibitisha namba yako ya simu kwanza.",
                 "phone": user.phone, "phoneMasked": mask_phone(user.phone), "resendIn": resend_in},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(auth_payload(user, request))


class VerifyRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        serializer = PhoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(phone=serializer.validated_data["phone"], phone_verified=False).first()
        if not user:
            return Response({"detail": "Namba hii haihitaji uthibitisho."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            resend_in = send_otp(user, PhoneOTP.PURPOSE_VERIFY)
        except SmsNotConfigured as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except CodeNotSent as exc:
            return exc.response()
        return Response({"sent": True, "resendIn": resend_in})


class VerifyConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp_check"

    def post(self, request):
        serializer = VerifyConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(phone=serializer.validated_data["phone"]).first()
        if not user or not PhoneOTP.verify_code(user, PhoneOTP.PURPOSE_VERIFY, serializer.validated_data["code"]):
            return Response({"detail": "Msimbo si sahihi au muda wake umeisha."},
                            status=status.HTTP_400_BAD_REQUEST)
        user.phone_verified = True
        user.save(update_fields=["phone_verified"])
        return Response(auth_payload(user, request))


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        if not codes_ready():
            return Response({"detail": "Huduma ya SMS haipatikani kwa sasa. Wasiliana na msaada."},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = PhoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        user = User.objects.filter(phone=phone, is_active=True).first()
        resend_in = 0
        if user:
            try:
                resend_in = send_otp(user, PhoneOTP.PURPOSE_RESET)
            except CodeNotSent as exc:
                return exc.response()
        return Response({"sent": True, "phone": phone, "phoneMasked": mask_phone(phone), "resendIn": resend_in})


class PasswordResetVerifyView(APIView):
    """Step 2 of a reset: the code. Returns a ticket that opens the new-password step."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp_check"

    def post(self, request):
        serializer = VerifyConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = User.objects.filter(phone=data["phone"], is_active=True).first()
        if not user or not PhoneOTP.verify_code(user, PhoneOTP.PURPOSE_RESET, data["code"]):
            return Response({"detail": "Msimbo si sahihi au muda wake umeisha."}, status=status.HTTP_400_BAD_REQUEST)
        # The end of the stored password is part of the ticket, so a ticket stops working once it is used.
        ticket = signing.dumps({"uid": user.pk, "pw": user.password[-16:]}, salt=RESET_SALT)
        return Response({"ticket": ticket})


class PasswordResetConfirmView(APIView):
    """Step 3 of a reset: the new password, typed twice."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            ticket = signing.loads(str(request.data.get("ticket", "")), salt=RESET_SALT,
                                   max_age=settings.SIGNUP_TICKET_MINUTES * 60)
        except signing.BadSignature:
            return Response({"code": "start_again", "detail": "Muda umeisha. Anza tena na namba yako."},
                            status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(pk=ticket["uid"], is_active=True).first()
        if not user or user.password[-16:] != ticket["pw"]:
            return Response({"code": "start_again", "detail": "Muda umeisha. Anza tena na namba yako."},
                            status=status.HTTP_400_BAD_REQUEST)
        serializer = ResetConfirmSerializer(data=request.data, context={"user": user})
        serializer.is_valid(raise_exception=True)
        user.set_password(serializer.validated_data["password"])
        user.phone_verified = True
        user.save(update_fields=["password", "phone_verified"])
        return Response(auth_payload(user, request))


class PublicUserView(APIView):
    def get(self, request, pk):
        user = User.objects.filter(pk=pk, is_active=True).first()
        if not user:
            return Response({"detail": "Mtumiaji hajapatikana."}, status=status.HTTP_404_NOT_FOUND)
        return Response(PublicUserSerializer(user, context={"request": request}).data)


class MeView(APIView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        return Response(UserSerializer(request.user, context={"request": request}).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user, context={"request": request}).data)


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["newPassword"])
        request.user.save(update_fields=["password"])
        return Response(auth_payload(request.user, request))
