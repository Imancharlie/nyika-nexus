import json

from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import IntegrationSetting, PushSubscription
from .payments import apply_status, payments_ready, verify_webhook
from .push import allowed_endpoint, send_push
from .sms import sms_ready


class PublicConfigView(APIView):
    """What the app needs to know before and after login. No secrets here."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        from farm.advisor import advisor_credentials
        from farm.models import AppSettings
        from market.models import PaymentMethod
        from market.serializers import PaymentMethodSerializer

        rules = AppSettings.load()
        methods = list(PaymentMethod.for_farmers())
        lipa = next((m for m in methods if m.kind == "lipa"), None)
        bank = next((m for m in methods if m.kind == "bank"), None)
        push = IntegrationSetting.get(IntegrationSetting.KIND_PUSH)
        return Response({
            "smsEnabled": sms_ready(),
            "paymentsEnabled": any(m.kind == "mobile" for m in methods),
            "advisorEnabled": bool(advisor_credentials()),
            "pushKey": push.value("public_key") if push.is_ready else "",
            "supportPhone": rules.support_phone,
            "ownDayAcres": rules.own_day_acres,
            "tripGoalAcres": rules.trip_goal_acres,
            "transport": rules.transport,
            "soilBasic": rules.soil_basic,
            "soilFull": rules.soil_full,
            "paymentCheckMinutes": rules.payment_check_minutes,
            "methods": PaymentMethodSerializer(methods, many=True).data,
            # For apps that are still open on a version from before there could be several.
            "lipa": {"network": lipa.name, "number": lipa.number, "name": lipa.account_name} if lipa else None,
            "bank": {"bank": bank.name, "name": bank.account_name, "number": bank.number} if bank else None,
        })


class SnippeWebhookView(APIView):
    """Snippe calls this when a payment completes, fails or expires. The signature must be right."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        raw = request._request.body
        if not verify_webhook(raw, request.headers.get("X-Webhook-Timestamp", ""),
                              request.headers.get("X-Webhook-Signature", "")):
            return Response({"detail": "invalid signature"}, status=status.HTTP_403_FORBIDDEN)
        try:
            event = json.loads(raw)
        except ValueError:
            event = None
        data = event.get("data") if isinstance(event, dict) else None
        if not isinstance(data, dict):
            return Response({"detail": "bad payload"}, status=status.HTTP_400_BAD_REQUEST)
        if not str(event.get("type", "")).startswith("payment."):
            return Response({"ok": True})
        from market.models import Payment

        ours = str((data.get("metadata") or {}).get("payment") or "")
        theirs = str(data.get("reference") or "")
        payment = Payment.objects.filter(reference=ours).first() if ours else None
        if payment is None and theirs:
            payment = Payment.objects.filter(provider_reference=theirs).first()
        if payment:
            apply_status(payment, data)
        # Always 2xx for a genuine message, or Snippe keeps sending it.
        return Response({"ok": True, "matched": bool(payment)})


class PushSubscriptionSerializer(serializers.Serializer):
    endpoint = serializers.URLField(max_length=700)
    p256dh = serializers.CharField(max_length=200)
    auth = serializers.CharField(max_length=100)

    def validate_endpoint(self, value):
        if not allowed_endpoint(value):
            raise serializers.ValidationError("Unknown push service.")
        return value


class PushSubscribeView(APIView):
    def post(self, request):
        serializer = PushSubscriptionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        PushSubscription.objects.update_or_create(endpoint=data["endpoint"], defaults={
            "user": request.user, "p256dh": data["p256dh"], "auth": data["auth"],
            "device": request.headers.get("User-Agent", "")[:200]})
        return Response({"ok": True}, status=status.HTTP_201_CREATED)

    def delete(self, request):
        PushSubscription.objects.filter(user=request.user, endpoint=str(request.data.get("endpoint", ""))).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PushTestView(APIView):
    def post(self, request):
        english = request.user.language == "en"
        sent = send_push([request.user.pk], "Agrimika",
                         "Notifications work on this phone." if english else "Taarifa zinafanya kazi kwenye simu hii.")
        return Response({"sent": sent})
