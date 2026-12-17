"""Who on the team hears about what."""
from accounts.models import User

from .models import AppSettings, Notification

EVENTS = ["order", "payment", "group", "question"]
DEFAULT_ALERTS = {
    "order": ["manager"],
    "payment": ["manager", "finance"],
    "group": ["manager"],
    "question": ["agronomist"],
}


def alert_rules() -> dict[str, list[str]]:
    saved = AppSettings.load().alerts or {}
    return {event: saved.get(event, DEFAULT_ALERTS[event]) for event in EVENTS}


def tell_team(event: str, title: str, body: str, link: str, *, en: tuple[str, str], sms: bool = True) -> None:
    from integrations.deliver import deliver

    staff = list(User.objects.filter(is_staff=True, is_active=True))
    roles = alert_rules()[event]
    # If nobody has the chosen role, managers hear it, so a farmer is never left waiting in silence.
    chosen = [u for u in staff if u.team_role in roles] or [u for u in staff if u.team_role == "manager"]
    kind = {"order": "oda", "payment": "malipo", "group": "huduma", "question": "ushauri"}[event]
    for language in ("sw", "en"):
        people = [u for u in chosen if u.language == language]
        if not people:
            continue
        t, b = (title, body) if language == "sw" else en
        Notification.objects.bulk_create([
            Notification(user=u, type=kind, title=t[:160], body=b, link=link) for u in people])
        deliver(people, t, b, link, sms=sms)
