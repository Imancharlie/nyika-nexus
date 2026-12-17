from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from farm.models import Campaign, ServiceRequest, notify
from farm.orders import nice_day


class Command(BaseCommand):
    help = "Run once a day, for example at 16:00: campaign reminders, and visits that happen tomorrow."

    def handle(self, *args, **options):
        today, sent = timezone.localdate(), 0
        soon = Campaign.objects.filter(live=True, reminded_at=None, starts_on__gte=today,
                                       starts_on__lte=today + timedelta(days=7))
        for camp in soon:
            for user in camp.reminders.all():
                notify(user, "tangazo", f"Kampeni ya {camp.name} inakaribia",
                       f"Inaanza {nice_day(camp.starts_on)}. Weka nafasi yako mapema.", f"/kampeni/{camp.pk}",
                       en=(f"The {camp.name} campaign is near",
                           f"It starts on {nice_day(camp.starts_on)}. Book your place early."), sms=True)
                sent += 1
            camp.reminded_at = timezone.now()
            camp.save(update_fields=["reminded_at"])
        tomorrow = today + timedelta(days=1)
        for order in ServiceRequest.objects.filter(status="imepangwa", preferred_date=tomorrow).select_related("user"):
            at = f" saa {order.start_time:%H:%M}" if order.start_time else ""
            at_en = f" at {order.start_time:%H:%M}" if order.start_time else ""
            notify(order.user, "huduma", "Tunakuja kesho",
                   f"Oda {order.code}, kesho{at}. Andaa maji safi, na watu na mifugo wakae mbali na shamba.",
                   f"/oda/{order.pk}", en=("We come tomorrow",
                                           f"Order {order.code}, tomorrow{at_en}. Have clean water ready, and keep "
                                           "people and animals off the field."), sms=True)
            sent += 1
        self.stdout.write(self.style.SUCCESS(f"Sent {sent} reminders."))
