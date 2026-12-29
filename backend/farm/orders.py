"""Prices, shared trips and the steps of an order. The app shows what this file decides."""
import math
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from .models import AppSettings, Campaign, ServiceRequest, TripGroup, notify
from .team import tell_team

NEAR_KM = 25


def money(amount: int) -> str:
    return f"TSh {amount:,}"


def nice_day(day) -> str:
    return f"{day:%d/%m/%Y}"


def distance_km(a_lat, a_lng, b_lat, b_lng) -> float | None:
    if None in (a_lat, a_lng, b_lat, b_lng):
        return None
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    h = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b_lng - a_lng) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(h))


def _names(text: str) -> set[str]:
    return {w for w in (part.strip().lower() for part in (text or "").replace("/", ",").split(",")) if len(w) > 2}


def first_bookable_day():
    """Customers book from the day after tomorrow: never for today or tomorrow."""
    return timezone.localdate() + timedelta(days=2)


def open_campaigns():
    return Campaign.objects.filter(live=True, ends_on__gte=timezone.localdate())


def find_campaign(lat, lng, place: str) -> Campaign | None:
    """The campaign this field is in: by distance when we have both points, otherwise by place name."""
    text = (place or "").lower()
    for camp in open_campaigns():
        km = distance_km(lat, lng, camp.lat, camp.lng)
        if km is not None:
            if km <= camp.radius_km:
                return camp
            continue
        if any(name in text for name in _names(f"{camp.name},{camp.places}")):
            return camp
    return None


def near_groups(campaign, lat, lng, place: str) -> list[TripGroup]:
    groups = TripGroup.objects.filter(status="open", day__gte=first_bookable_day()).select_related("campaign")
    found = []
    for group in groups:
        group.km = distance_km(lat, lng, group.lat, group.lng)
        near = (group.km is not None and group.km <= NEAR_KM) or (
            group.km is None and any(n in (place or "").lower() for n in _names(group.place)))
        if near or (campaign and group.campaign_id == campaign.pk):
            found.append(group)
    return found


def group_acres(group: TripGroup) -> float:
    return sum(r.acres for r in group.members)


def price_lines(*, package, acres=0, product=None, product_text="", needs_advice=False, bring="agrimika", test="",
                samples=0, trip_mode="own", campaign=None, day=None) -> dict:
    """Work, product and transport. An amount of None means the team confirms it with the farmer."""
    rules = AppSettings.load()
    rate, quantity = package.price or None, acres
    if package.kind == "soil":
        quantity = samples or 1
        rate = (rules.soil_full if test == "full" else rules.soil_basic) or package.price or None
    elif package.unit == "visit":
        quantity = 1
    elif package.unit == "sample":
        quantity = samples or 1
    if package.kind == "spray" and campaign and campaign.price_per_acre:
        rate = campaign.price_per_acre
    lines = {"work": {"rate": rate, "quantity": quantity, "amount": round(rate * quantity) if rate else None}}

    if package.kind == "spray":
        if bring != "agrimika":
            lines["product"] = {"rate": 0, "quantity": acres, "amount": 0}
        elif product and product.price and not needs_advice:
            lines["product"] = {"rate": product.price, "quantity": acres, "amount": round(product.price * acres)}
        else:
            lines["product"] = {"rate": None, "quantity": acres, "amount": None}

    in_dates = bool(campaign and campaign.free_transport and day and campaign.starts_on <= day <= campaign.ends_on)
    shared = trip_mode in {"join", "new"} and not (campaign and not campaign.free_transport)
    transport = 0 if in_dates or shared else rules.transport
    lines["transport"] = {"rate": transport, "quantity": 1, "amount": transport,
                          "why": "campaign" if in_dates else "shared" if shared else "own"}
    amounts = [line["amount"] for line in lines.values()]
    return {"lines": lines, "total": sum(a or 0 for a in amounts), "complete": None not in amounts}


def after_create(order: ServiceRequest) -> None:
    user, pkg = order.user, order.package
    notify(user, "huduma", "Ombi lako limepokelewa",
           f"Ombi {order.code}, {pkg.name}. Tunaangalia siku na bei, kisha tunakutumia jibu hapa na kwa SMS.",
           f"/oda/{order.pk}",
           en=("We received your request",
               f"Request {order.code}, {pkg.name_en or pkg.name}. We check the day and the price, then answer you "
               "here and by SMS."), sms=True)
    what = f"{pkg.name}, ekari {order.acres:g}, {order.farm_location}, {nice_day(order.preferred_date)}"
    what_en = f"{pkg.name_en or pkg.name}, {order.acres:g} acres, {order.farm_location}, {nice_day(order.preferred_date)}"
    tell_team("order", f"Oda mpya kutoka {user.full_name}", f"{order.code}: {what}. Simu {user.phone}",
              f"/admin/oda/{order.pk}", en=(f"New order from {user.full_name}",
                                            f"{order.code}: {what_en}. Phone {user.phone}"))
    if order.trip_mode == "new" and order.group:
        tell_team("group", "Mkulima anaomba kufungua kundi", f"{order.group.place}, {nice_day(order.group.day)}",
                  "/admin/kampeni", en=("A farmer wants to open a group",
                                        f"{order.group.place}, {nice_day(order.group.day)}"))
    if order.trip_mode == "join" and order.group:
        tell_if_full(order.group)


def tell_if_full(group: TripGroup) -> None:
    acres = group_acres(group)
    if group.status == "open" and acres >= group.goal_acres:
        tell_team("group", f"Kundi la {group.place} limejaa",
                  f"Ekari {acres:g} kati ya {group.goal_acres} siku ya {nice_day(group.day)}. Thibitisha safari.",
                  "/admin/kampeni",
                  en=(f"The {group.place} group is full",
                      f"{acres:g} of {group.goal_acres} acres on {nice_day(group.day)}. Confirm the trip."))


def send_quote(order: ServiceRequest, *, again: bool = False) -> None:
    """The team confirmed the day and the price. Now the farmer pays or cancels."""
    order.price = sum([order.work_cost or 0, order.product_cost or 0, order.transport_cost or 0, order.extra_cost])
    order.status = "imethibitishwa"
    order.quoted_at = timezone.now()
    order.quote_seen_at = None
    order.hold_until = timezone.now() + timedelta(hours=AppSettings.load().hold_hours)
    order.save()
    day = nice_day(order.preferred_date)
    notify(order.user, "huduma", "Tunaweza kuja. Thibitisha na ulipe",
           f"Oda {order.code}: tarehe {day}, jumla {money(order.price)}. Fungua app ulipe au ughairi.",
           f"/oda/{order.pk}",
           en=("We can come. Confirm and pay",
               f"Order {order.code}: {day}, total {money(order.price)}. Open the app to pay or cancel."), sms=True)


def on_paid(payment) -> None:
    order = payment.service_request
    other = order.payments.filter(status="imelipwa").exclude(pk=payment.pk).exists()
    if other or order.status in {"imeghairiwa"}:
        tell_team("payment", "Malipo yanahitaji kuangaliwa",
                  f"{order.code}: {money(payment.amount)} yamepokelewa, lakini oda "
                  f"{'ilishalipwa' if other else 'imeghairiwa'}. Rudisha pesa au wasiliana na {order.user.phone}.",
                  "/admin/malipo",
                  en=("A payment needs attention",
                      f"{order.code}: {money(payment.amount)} arrived, but the order "
                      f"{'was already paid' if other else 'is cancelled'}. Refund it or call {order.user.phone}."))
        return
    if order.status in {"inasubiri", "imethibitishwa"}:
        order.status = "imepangwa"
    order.paid_at = payment.paid_at
    order.save(update_fields=["status", "paid_at", "updated_at"])
    day = nice_day(order.preferred_date)
    notify(order.user, "malipo", "Malipo yamepokelewa",
           f"Tumepokea {money(payment.amount)} ya oda {order.code}. Tunakuja tarehe {day}.", f"/oda/{order.pk}",
           en=("Payment received",
               f"We received {money(payment.amount)} for order {order.code}. We come on {day}."), sms=True)
    tell_team("payment", f"{order.user.full_name} amelipa", f"{order.code}: {money(payment.amount)}, kazi ni {day}.",
              f"/admin/oda/{order.pk}",
              en=(f"{order.user.full_name} has paid", f"{order.code}: {money(payment.amount)}, work is on {day}."))


def cancel(order: ServiceRequest, reason: str = "", *, by_team: bool = False) -> None:
    order.status = "imeghairiwa"
    order.cancel_reason = reason[:160]
    order.cancelled_by, order.cancelled_at = ("team" if by_team else "farmer"), timezone.now()
    order.save(update_fields=["status", "cancel_reason", "cancelled_by", "cancelled_at", "updated_at"])
    order.payments.filter(status="inasubiri").update(status="imeshindikana", provider_message="Order cancelled")
    if by_team:
        notify(order.user, "huduma", f"Hatutaweza kufanya oda {order.code}",
               reason or "Wasiliana nasi kupanga siku nyingine.", f"/oda/{order.pk}",
               en=(f"We cannot do order {order.code}", reason or "Contact us to plan another day."), sms=True)
    else:
        tell_team("order", f"{order.user.full_name} ameghairi {order.code}", reason or "Hakutoa sababu.",
                  f"/admin/oda/{order.pk}", en=(f"{order.user.full_name} cancelled {order.code}",
                                                reason or "No reason given."))


def announce(campaign: Campaign) -> int:
    """Tell farmers in the region, and everyone who asked to hear when we are near."""
    from accounts.models import User

    from .models import TripInterest

    people = User.objects.filter(is_active=True, is_staff=False).filter(
        Q(region=campaign.region) | Q(trip_interests__region=campaign.region, trip_interests__told_at=None)
    ).distinct()
    dates = f"{nice_day(campaign.starts_on)} hadi {nice_day(campaign.ends_on)}"
    count = 0
    for user in people:
        notify(user, "tangazo", f"Drone za Agrimika zinakuja {campaign.name}",
               f"Tarehe {dates}. {campaign.line} Weka nafasi yako kwenye app.", f"/kampeni/{campaign.pk}",
               en=(f"Agrimika drones are coming to {campaign.name}",
                   f"{nice_day(campaign.starts_on)} to {nice_day(campaign.ends_on)}. "
                   f"{campaign.line_en or campaign.line} Book your place in the app."), sms=True)
        count += 1
    TripInterest.objects.filter(region=campaign.region, told_at=None).update(told_at=timezone.now())
    campaign.announced_at = timezone.now()
    campaign.save(update_fields=["announced_at"])
    return count
