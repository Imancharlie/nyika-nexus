from common.background import run_later

from .push import send_push
from .sms import SmsNotConfigured, send_sms


def deliver(users, title: str, body: str, link: str = "", *, sms: bool = False) -> None:
    """Push to every device of `users`, and SMS as well when it matters. Never blocks or raises."""
    ids = [u.pk for u in users]
    phones = [u.phone for u in users if u.phone] if sms else []

    def work():
        send_push(ids, title, body, link)
        if phones:
            try:
                send_sms(phones, f"AGRIMIKA: {body}"[:320], purpose="notice")
            except SmsNotConfigured:
                pass

    run_later(work)
