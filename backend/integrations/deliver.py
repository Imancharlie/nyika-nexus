from django.conf import settings

from common.background import run_later

from .push import send_push
from .sms import SmsNotConfigured, send_sms


def sms_text(body: str, link: str = "") -> str:
    """The SMS: our name, the message, and a tap-to-open address of the exact page when there is one.

    Sign-in codes and password resets are sent elsewhere and never carry a link.
    """
    url = f"\n{settings.PUBLIC_APP_URL}{link}" if link.startswith("/") and settings.PUBLIC_APP_URL else ""
    return f"AGRIMIKA: {body[:max(0, 320 - len('AGRIMIKA: ') - len(url))]}{url}"


def deliver(users, title: str, body: str, link: str = "", *, sms: bool = False) -> None:
    """Push to every device of `users`, and SMS as well when it matters. Never blocks or raises."""
    ids = [u.pk for u in users]
    phones = [u.phone for u in users if u.phone] if sms else []

    def work():
        send_push(ids, title, body, link)
        if phones:
            try:
                send_sms(phones, sms_text(body, link), purpose="notice")
            except SmsNotConfigured:
                pass

    run_later(work)
