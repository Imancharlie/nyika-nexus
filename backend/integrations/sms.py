import logging
import re

import requests

from accounts.phone import to_beem
from common.background import run_later

from .models import Broadcast, IntegrationSetting, SmsLog

logger = logging.getLogger("agrimika")

BEEM_SEND_URL = "https://apisms.beem.africa/v1/send"
BEEM_INFO_URL = "https://apisms.beem.africa/public/v1"
BEEM_BATCH = 100


class SmsNotConfigured(Exception):
    pass


def sms_ready() -> bool:
    return IntegrationSetting.get(IntegrationSetting.KIND_SMS).is_ready


def _answer(ok: bool, sw: str, en: str, blocked: bool = False) -> dict:
    """`blocked` means SMS cannot work until this is put right."""
    return {"ok": ok, "detail": sw, "detailEn": en, "blocked": blocked}


def _beem_info(setting: IntegrationSetting, path: str) -> tuple[int, dict]:
    response = requests.get(f"{BEEM_INFO_URL}/{path}", timeout=15,
                            auth=(setting.value("api_key"), setting.value("secret_key")))
    try:
        data = response.json()
    except ValueError:
        data = {}
    return response.status_code, data if isinstance(data, dict) else {}


def check_beem(setting: IntegrationSetting) -> dict:
    """Ask Beem about the keys, the sender ID and the balance. Sends no SMS.

    Beem needs the sender ID letter for letter, so a wrong capital letter is corrected here.
    The caller saves `setting`.
    """
    try:
        code, data = _beem_info(setting, "sender-names")
    except requests.RequestException:
        return _answer(False, "Imeshindikana kuwasiliana na Beem. Jaribu tena baadaye.",
                       "Could not reach Beem. Try again later.")
    if code in (401, 403):
        return _answer(False, "Beem haikubali API key au secret key. Zinakili tena kutoka Beem.",
                       "Beem does not accept the API key or secret key. Copy them again from Beem.", blocked=True)
    names = data.get("data")
    if code != 200 or not isinstance(names, list):
        return _answer(False, f"Beem imejibu kosa ({code}). Jaribu tena baadaye.",
                       f"Beem answered with an error ({code}). Try again later.")

    typed = str(setting.value("sender_id")).strip()
    found = {str(n.get("senderid") or ""): str(n.get("status") or "").lower() for n in names if isinstance(n, dict)}
    same = [name for name in found if name.lower() == typed.lower()]
    # The exact name first, then an approved one that differs only in capital letters.
    same.sort(key=lambda name: (found[name] != "active", name != typed))
    if not same:
        active = ", ".join(name for name, state in found.items() if state == "active")
        return _answer(False,
                       f"Sender ID “{typed}” haipo kwenye akaunti yako ya Beem. " + (
                           f"Zilizoidhinishwa: {active}." if active else "Omba sender ID kwenye Beem kwanza."),
                       f"Sender ID “{typed}” is not in your Beem account. " + (
                           f"Approved ones: {active}." if active else "Request one in Beem first."), blocked=True)
    name = same[0]
    if found[name] != "active":
        if found[name] == "rejected":
            return _answer(False, f"Beem imekataa sender ID “{name}”. Omba nyingine.",
                           f"Beem rejected the sender ID “{name}”. Request another one.", blocked=True)
        return _answer(False, f"Sender ID “{name}” bado haijaidhinishwa na Beem.",
                       f"Beem has not approved the sender ID “{name}” yet.", blocked=True)
    sw = en = ""
    if name != setting.value("sender_id"):
        setting.config = {**setting.config, "sender_id": name}
        sw, en = f" Sender ID imesahihishwa kuwa “{name}”.", f" The sender ID was corrected to “{name}”."

    try:
        code, data = _beem_info(setting, "vendors/balance")
        credit = (data.get("data") or {}).get("credit_balance") if code == 200 else None
    except requests.RequestException:
        credit = None
    if isinstance(credit, (int, float)) and credit <= 0:
        return _answer(False, f"Funguo ni sahihi, lakini salio la SMS limeisha. Ongeza salio kwenye Beem.{sw}",
                       f"The keys are right, but there is no SMS credit left. Top up in Beem.{en}")
    if credit is not None:
        sw, en = f"{sw} Salio: SMS {credit:g}.", f"{en} Balance: {credit:g} SMS."
    return _answer(True, f"Imeunganishwa na Beem.{sw}", f"Connected to Beem.{en}")


def _beem_send(setting: IntegrationSetting, phones: list[str], message: str) -> tuple[bool, str]:
    payload = {
        "source_addr": setting.value("sender_id"),
        "schedule_time": "",
        "encoding": 0,
        "message": message,
        "recipients": [{"recipient_id": i + 1, "dest_addr": to_beem(p)} for i, p in enumerate(phones)],
    }
    try:
        response = requests.post(
            BEEM_SEND_URL,
            json=payload,
            auth=(setting.value("api_key"), setting.value("secret_key")),
            timeout=20,
        )
    except requests.RequestException as exc:
        return False, str(exc)
    try:
        data = response.json()
    except ValueError:
        data = {}
    ok = response.status_code == 200 and data.get("successful", True) is not False
    return ok, response.text[:1000]


def send_sms(phones: list[str] | str, message: str, purpose: str = "general", broadcast: Broadcast | None = None,
             require_enabled: bool = True) -> tuple[int, int]:
    """Send one message to many numbers. Returns (sent, failed)."""
    if isinstance(phones, str):
        phones = [phones]
    setting = IntegrationSetting.get(IntegrationSetting.KIND_SMS)
    if not setting.is_configured or (require_enabled and not setting.enabled):
        raise SmsNotConfigured("SMS haijawekwa. Weka API key ya Beem kwenye ukurasa wa admin.")

    logged_message = re.sub(r"\d{4,8}", "••••••", message) if purpose.startswith("otp") else message
    sent = failed = 0
    for start in range(0, len(phones), BEEM_BATCH):
        batch = phones[start:start + BEEM_BATCH]
        ok, raw = _beem_send(setting, batch, message)
        SmsLog.objects.bulk_create([
            SmsLog(phone=p, message=logged_message, purpose=purpose, status="sent" if ok else "failed",
                   provider_response=raw, broadcast=broadcast)
            for p in batch
        ])
        if ok:
            sent += len(batch)
        else:
            failed += len(batch)
            logger.warning("Beem SMS failed: %s", raw)
    return sent, failed


def send_broadcast_async(broadcast: Broadcast, phones: list[str]) -> None:
    def run():
        try:
            sent, failed = send_sms(phones, broadcast.message, purpose="broadcast", broadcast=broadcast)
            broadcast.sent_count, broadcast.failed_count = sent, failed
            broadcast.status = "sent" if failed == 0 else ("partial" if sent else "failed")
        except SmsNotConfigured:
            broadcast.status = "failed"
            broadcast.failed_count = len(phones)
        broadcast.save(update_fields=["sent_count", "failed_count", "status"])

    run_later(run)
