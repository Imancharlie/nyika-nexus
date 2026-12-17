from django.core.management.base import BaseCommand

from farm.models import AppSettings, ServicePackage
from integrations.models import IntegrationSetting

# Prices start at 0, which shows as "we confirm the price" until the team sets them in Manage.
SERVICES = [
    ("mbolea", "spray", "feed", "acre", "Kupulizia mbolea", "Fertiliser spraying",
     "Mbolea ya maji, inasambazwa sawasawa wakati zao linakua.",
     "Liquid fertiliser, spread evenly while your crop grows."),
    ("wadudu-magonjwa", "spray", "pest", "acre", "Kupulizia wadudu na magonjwa", "Pest and disease spraying",
     "Tiba ya wadudu, magonjwa ya mimea na magugu.", "Treatment for insects, plant diseases and weeds."),
    ("ramani-shamba", "map", "", "acre", "Ramani ya shamba na maji", "Farm and drainage map",
     "Jua ukubwa halisi, miteremko na mahali maji yanapokusanyika.",
     "Know your true size, slopes and where water collects."),
    ("uchambuzi-udongo", "soil", "", "sample", "Uchambuzi wa udongo", "Soil analysis",
     "Pima pH na virutubisho, ujue cha kuongeza.", "Test pH and nutrients, and learn what to add."),
]
OLD = ["fumigation-basic", "fumigation-standard", "fumigation-premium", "soil-analysis"]


class Command(BaseCommand):
    help = "Create the four services and the settings row. Safe to run again: it never changes your edits."

    def handle(self, *args, **options):
        made = 0
        for i, (slug, kind, use, unit, name, name_en, desc, desc_en) in enumerate(SERVICES):
            _, created = ServicePackage.objects.get_or_create(id=slug, defaults={
                "kind": kind, "use": use, "unit": unit, "name": name, "name_en": name_en, "description": desc,
                "description_en": desc_en, "service_type": name, "sort_order": i})
            made += created
        if made:
            # The old fixed packages are hidden, not deleted: past orders still point to them.
            ServicePackage.objects.filter(pk__in=OLD).update(active=False)
            ServicePackage.objects.filter(pk="soil-analysis").update(kind="soil", unit="sample")
        rules = AppSettings.load()
        if rules.site is None:
            # The numbers Nyika Venture publishes on nyikaventure.co.tz. The team keeps them current in Manage.
            rules.site = {"customers": 53, "acres": 70, "regions": 2, "hours": "", "hoursEn": ""}
            rules.save(update_fields=["site"])
        for kind, _ in IntegrationSetting.KINDS:
            IntegrationSetting.get(kind)
        self.stdout.write(self.style.SUCCESS(f"Ready. {made} services added."))
