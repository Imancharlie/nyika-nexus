"""Snippe (https://docs.snippe.sh/docs/2026-01-25): mobile money request on the farmer's phone.

Money is only marked as received from a signed webhook or from Snippe's own answer to a status check,
and only when the amount matches.
"""
import hashlib
import hmac
import logging
import time

import requests

from .models import IntegrationSetting

logger = logging.getLogger("agrimika")

BASE_URL = "https://api.snippe.sh"
MIN_AMOUNT = 500
WEBHOOK_TOLERANCE = 300  # seconds


def _setting() -> IntegrationSetting:
    return IntegrationSetting.get(IntegrationSetting.KIND_PAYMENT)


def payments_ready() -> bool:
    return _setting().is_ready


def _call(method: str, path: str, *, body: dict | None = None, key: str = "", timeout: int = 25) -> tuple[int, dict]:
    headers = {"Authorization": f"Bearer {_setting().value('api_key')}"}
    if key:
        headers["Idempotency-Key"] = key[:30]
    response = requests.request(method, BASE_URL + path, json=body, headers=headers, timeout=timeout)
    try:
        data = response.json()
    except ValueError:
        data = {}
    return response.status_code, data if isinstance(data, dict) else {}


def initiate(payment) -> dict:
    """Send the payment request to the farmer's phone.

    Returns {"ok": bool, "provider_reference": str, "message": str}.
    """
    setting = _setting()
    if not setting.is_ready:
        return {"ok": False, "provider_reference": "", "message": "not_configured"}
    if payment.amount < MIN_AMOUNT:
        return {"ok": False, "provider_reference": "", "message": f"Snippe accepts from TSh {MIN_AMOUNT}."}
    user = payment.user
    body = {
        "payment_type": "mobile",
        "details": {"amount": int(payment.amount), "currency": "TZS"},
        "phone_number": payment.phone.lstrip("+"),
        "customer": {
            "firstname": user.first_name or user.username,
            "lastname": user.last_name or "Agrimika",
            # Snippe needs an email and most farmers have none, so the business address is sent.
            "email": setting.value("business_email"),
        },
        "webhook_url": setting.value("callback_url"),
        "metadata": {"payment": payment.reference},
    }
    # The same key on both tries, so a slow answer can never ask the farmer to pay twice.
    for attempt in range(2):
        try:
            code, data = _call("POST", "/v1/payments", body=body, key=payment.reference)
            break
        except requests.RequestException as exc:
            logger.warning("Snippe request failed (try %s): %s", attempt + 1, exc)
    else:
        return {"ok": False, "provider_reference": "", "message": "Could not reach Snippe."}
    details = data.get("data") or {}
    ok = code in (200, 201) and bool(details.get("reference"))
    if not ok:
        logger.warning("Snippe refused %s: %s %s", payment.reference, code, data.get("error_code"))
    return {"ok": ok, "provider_reference": str(details.get("reference") or ""),
            "message": str(data.get("message") or details.get("status") or code)}


def apply_status(payment, data: dict) -> None:
    """Move our record to what Snippe says. `data` is the payment object from Snippe."""
    status = str(data.get("status") or "").lower()
    if status == "completed":
        amount = data.get("amount") or {}
        value, currency = (amount.get("value"), amount.get("currency")) if isinstance(amount, dict) else (amount, "TZS")
        if value != payment.amount or currency != "TZS":
            payment.provider_message = f"Check by hand: Snippe reports {value} {currency}"[:255]
            payment.save(update_fields=["provider_message"])
            logger.error("Amount mismatch on %s", payment.reference)
            return
        payment.mark_paid(raw=data)
    elif status in {"failed", "voided", "expired"} and payment.status == "inasubiri":
        payment.provider_message = str(data.get("failure_reason") or status)[:255]
        payment.mark_failed(raw=data)


def refresh(payment) -> None:
    """Ask Snippe directly, in case its message to us is late."""
    if payment.status == "imelipwa" or not payment.provider_reference or not payments_ready():
        return
    try:
        code, data = _call("GET", f"/v1/payments/{payment.provider_reference}", timeout=10)
    except requests.RequestException:
        return
    if code == 200:
        apply_status(payment, data.get("data") or {})


def check_key() -> tuple[bool, str]:
    """Read the balance: proves the key works without moving any money."""
    try:
        code, data = _call("GET", "/v1/payments/balance", timeout=15)
    except requests.RequestException:
        return False, "Could not reach Snippe. Check the internet connection of the server."
    if code == 200:
        available = ((data.get("data") or {}).get("available") or {}).get("value")
        return True, f"Connected to Snippe. Balance: TSh {available:,}" if isinstance(available, int) else \
            "Connected to Snippe."
    if code == 401:
        return False, "Snippe does not accept this API key. Copy it again from the Snippe dashboard."
    if code == 403:
        return False, "The key works but cannot read payments. Give it collection:read and collection:create."
    return False, f"Snippe answered {code}. {data.get('message') or ''}".strip()


def verify_webhook(raw_body: bytes, timestamp: str, signature: str) -> bool:
    secret = _setting().value("webhook_secret")
    if not secret or not timestamp.isdigit() or abs(time.time() - int(timestamp)) > WEBHOOK_TOLERANCE:
        return False
    expected = hmac.new(secret.encode(), f"{timestamp}.".encode() + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), (signature or "").strip().lower().encode())
