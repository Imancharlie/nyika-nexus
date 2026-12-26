"""Contact form on the landing page: saves the message, emails the team, and confirms to the visitor."""
import logging
from email.utils import formataddr

from django.conf import settings
from django.core.mail import EmailMessage
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from common.background import run_later

from .models import ContactMessage

log = logging.getLogger("agrimika")


class ContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["name", "phone", "email", "message"]

    def validate_name(self, value):
        return " ".join(value.split())

    def validate(self, data):
        if not data.get("phone") and not data.get("email"):
            raise serializers.ValidationError({"phone": ["Weka namba ya simu au barua pepe ili tuweze kukujibu."]})
        return data


def email_contact(item: ContactMessage, lang: str) -> None:
    team = settings.CONTACT_TO
    sender = settings.DEFAULT_FROM_EMAIL
    try:
        EmailMessage(
            subject=f"[Agrimika] Enquiry from {item.name}",
            body=(
                "New enquiry from the Agrimika website\n\n"
                f"Name: {item.name}\nPhone: {item.phone or '-'}\nEmail: {item.email or '-'}\n\n{item.message}\n\n"
                + ("Reply to this email to answer them directly." if item.email else "They left no email address, so please call or message their phone.")
            ),
            from_email=formataddr(("Agrimika website", sender)),
            to=[team],
            reply_to=[formataddr((item.name, item.email))] if item.email else None,
        ).send()
    except Exception:
        log.exception("Could not email the enquiry to the team")
    if not item.email:
        return
    first = item.name.split(" ")[0]
    if lang == "en":
        subject = "We received your message | Agrimika"
        body = (
            f"Hello {first},\n\nThank you for contacting Agrimika. We have received your message and a member of our team "
            f"will reply to you personally.\n\nYour message:\n{item.message}\n\n"
            "In a hurry? Call or WhatsApp us on +255 794 370 743.\n\nKind regards,\nAgrimika, a Nyika Venture company\nhttps://agrimika.co.tz\n"
        )
    else:
        subject = "Tumepokea ujumbe wako | Agrimika"
        body = (
            f"Habari {first},\n\nAsante kwa kuwasiliana na Agrimika. Tumepokea ujumbe wako na mmoja wa timu yetu "
            f"atakujibu.\n\nUjumbe wako:\n{item.message}\n\n"
            "Una haraka? Tupigie au tuandikie WhatsApp: +255 794 370 743.\n\nWako,\nAgrimika, kampuni ya Nyika Venture\nhttps://agrimika.co.tz\n"
        )
    try:
        EmailMessage(subject=subject, body=body, from_email=formataddr(("Agrimika", sender)),
                     to=[formataddr((item.name, item.email))], reply_to=[team]).send()
    except Exception:
        log.exception("Could not send the confirmation email")


class ContactView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def post(self, request):
        if request.data.get("website"):  # hidden field: only bots fill it in
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        form = ContactSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        item = form.save()
        lang = "en" if request.data.get("lang") == "en" else "sw"
        if settings.MAIL_READY:
            run_later(lambda: email_contact(item, lang))
        else:
            log.warning("SMTP is not configured: enquiry saved but no email sent.")
        return Response({"ok": True}, status=status.HTTP_201_CREATED)
