"""Web push: messages that appear on the phone even when the app is closed."""
import json
import logging
from urllib.parse import urlparse

import requests
from pywebpush import WebPushException, webpush

from .models import IntegrationSetting, PushSubscription

logger = logging.getLogger("agrimika")

# The server posts to the address a browser gives it, so only known push services are accepted.
PUSH_HOSTS = ("fcm.googleapis.com", "updates.push.services.mozilla.com")
PUSH_SUFFIXES = (".push.apple.com", ".notify.windows.com", ".push.services.mozilla.com")


def allowed_endpoint(url: str) -> bool:
    parts = urlparse(url)
    host = (parts.hostname or "").lower()
    return parts.scheme == "https" and parts.port in (None, 443) and (
        host in PUSH_HOSTS or host.endswith(PUSH_SUFFIXES))


def send_push(user_ids, title: str, body: str, link: str = "") -> int:
    setting = IntegrationSetting.get(IntegrationSetting.KIND_PUSH)
    if not setting.is_ready:
        return 0
    data = json.dumps({"title": title, "body": body[:240], "link": link or "/taarifa"})
    contact = setting.value("contact").strip()
    subject = f"mailto:{contact}" if "@" in contact and not contact.startswith("mailto:") else contact
    sent = 0
    for sub in PushSubscription.objects.filter(user_id__in=list(user_ids)):
        try:
            webpush(
                {"endpoint": sub.endpoint, "keys": {"p256dh": sub.p256dh, "auth": sub.auth}},
                data=data, vapid_private_key=setting.value("private_key"),
                vapid_claims={"sub": subject}, ttl=86400, timeout=10,
            )
            sent += 1
        except WebPushException as exc:
            if exc.response is not None and exc.response.status_code in (404, 410):
                sub.delete()  # The app was removed from that phone, or permission was taken back.
            else:
                logger.warning("Push failed: %s", exc)
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Push failed: %s", exc)
    return sent
