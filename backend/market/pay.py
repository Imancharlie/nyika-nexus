"""Starting a payment, for field services and for the shop."""
import re
from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response

from accounts.serializers import PhoneField
from farm.team import tell_team
from integrations import payments as gateway

from .models import Payment, PaymentMethod
from .serializers import PaymentSerializer


class StartPaymentSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=["mobile", "lipa", "bank"], default="mobile")
    # Which of the team's accounts. Older apps send only `method`: they mean the first one of that kind.
    methodId = serializers.IntegerField(required=False, allow_null=True)
    phone = PhoneField(required=False)
    code = serializers.CharField(required=False, allow_blank=True, max_length=60)
    payerName = serializers.CharField(required=False, allow_blank=True, max_length=120)
    proof = serializers.ImageField(required=False, allow_null=True)

    def validate(self, attrs):
        method = attrs["method"]
        ways = PaymentMethod.objects.filter(kind=method, active=True)
        if attrs.get("methodId"):
            ways = ways.filter(pk=attrs["methodId"])
        attrs["way"] = ways.first()
        if not attrs["way"]:
            raise serializers.ValidationError({"method": "Njia hii ya malipo haipo kwa sasa."})
        if method in {"lipa", "bank"}:
            attrs["code"] = re.sub(r"\s+", "", attrs.get("code", "")).upper()
            attrs["payerName"] = " ".join(attrs.get("payerName", "").split())
            proof = attrs.get("proof")
            if proof and proof.size > 8 * 1024 * 1024:
                raise serializers.ValidationError({"proof": "Picha ni kubwa mno. Tumia picha isiyozidi MB 8."})
            # The farmer tells us who paid, or shows the screenshot of the transaction. Either is enough.
            if len(attrs["payerName"]) < 3 and not proof:
                raise serializers.ValidationError({"payerName": "Andika jina la akaunti iliyolipa, au weka picha ya muamala."})
            if attrs["code"] and Payment.objects.filter(payer_code=attrs["code"]).exclude(status="imeshindikana").exists():
                raise serializers.ValidationError({"code": "Namba hii ya muamala imeshatumika."})
        return attrs


def start_payment(request, *, amount: int, description: str, order=None, service_request=None) -> Response:
    """Returns {"payment", "gateway"} where gateway is pending_confirmation, manual or failed."""
    serializer = StartPaymentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    target = {"order": order} if order else {"service_request": service_request}
    phone = data.get("phone") or (order.phone if order else request.user.phone)
    waiting = Payment.objects.filter(user=request.user, status="inasubiri", **target)

    if data["method"] == "mobile":
        recent = waiting.filter(method="mobile", phone=phone, amount=amount,
                                created_at__gte=timezone.now() - timedelta(seconds=60)).first()
        if recent and recent.provider_reference:
            # A double tap must not send two requests to the same phone.
            return Response({"payment": PaymentSerializer(recent).data, "gateway": "pending_confirmation"})

    payment = Payment.objects.create(user=request.user, amount=amount, phone=phone, description=description,
                                     method=data["method"], paid_to=str(data["way"])[:120], payer_code=data.get("code", ""),
                                     payer_name=data.get("payerName", ""), proof=data.get("proof"), **target)
    if data["method"] != "mobile":
        tell_team("payment", "Malipo ya kuangalia", f"{description}: TSh {amount:,}, {payment.payer_name or payment.payer_code or 'picha ya muamala'}",
                  "/admin/malipo", en=("A payment to check", f"{description}: TSh {amount:,}, {payment.payer_name or payment.payer_code or 'transaction screenshot'}"))
        return Response({"payment": PaymentSerializer(payment).data, "gateway": "manual"},
                        status=status.HTTP_201_CREATED)

    result = gateway.initiate(payment)
    payment.refresh_from_db()  # The webhook can be faster than this answer.
    payment.provider_reference = payment.provider_reference or result["provider_reference"]
    payment.provider_message = result["message"][:255]
    configured = result["message"] != "not_configured"
    if not result["ok"] and configured and payment.status == "inasubiri":
        payment.status = "imeshindikana"
    payment.save(update_fields=["provider_reference", "provider_message", "status"])
    if not configured and not order:
        payment.delete()
        return Response({"detail": "Malipo ya simu hayajawashwa bado. Chagua njia nyingine au wasiliana nasi."},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE)
    return Response({
        "payment": PaymentSerializer(payment).data,
        "gateway": "pending_confirmation" if result["ok"] else "failed" if configured else "manual",
    }, status=status.HTTP_201_CREATED)
