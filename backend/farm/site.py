"""Everything the public website shows. Open to anyone, so nothing here may name a farmer who has not agreed."""
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from common.fields import ImageUrlField

from .models import AppSettings, ServicePackage, Testimonial
from .orders import open_campaigns
from .serializers import ServicePackageSerializer


class TestimonialSerializer(serializers.ModelSerializer):
    textEn = serializers.CharField(source="text_en", required=False, allow_blank=True, max_length=600)
    photo = ImageUrlField("photo")
    photoFile = serializers.ImageField(source="photo_file", required=False, allow_null=True, write_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Testimonial
        fields = ["id", "name", "about", "text", "textEn", "photo", "photoFile", "consent", "status", "createdAt"]

    def validate(self, attrs):
        get = lambda key: attrs.get(key, getattr(self.instance, key, None))  # noqa: E731
        if get("status") == "published" and not get("consent"):
            raise serializers.ValidationError({"consent": "Mteja lazima akubali kabla ya kuchapisha."})
        return attrs


def site_numbers(value) -> dict:
    """Only known keys: whole numbers, and short text for the opening hours."""
    value = value if isinstance(value, dict) else {}
    out = {}
    for key in ("customers", "acres", "regions"):
        number = value.get(key)
        out[key] = number if isinstance(number, int) and not isinstance(number, bool) and 0 < number < 10**9 else None
    for key in ("hours", "hoursEn"):
        out[key] = str(value.get(key) or "").strip()[:120]
    return out


class SiteView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        rules, context = AppSettings.load(), {"request": request}
        quotes = Testimonial.objects.filter(status="published", consent=True)[:9]
        return Response({
            "services": ServicePackageSerializer(ServicePackage.objects.filter(active=True), many=True,
                                                 context=context).data,
            "campaigns": [{
                "id": c.id, "name": c.name, "region": c.region, "startsOn": c.starts_on, "endsOn": c.ends_on,
                "line": c.line, "lineEn": c.line_en, "freeTransport": c.free_transport,
                "pricePerAcre": c.price_per_acre, "image": c.image_file.url if c.image_file else None,
            } for c in open_campaigns()[:3]],
            "testimonials": [{"id": t.id, "name": t.name, "about": t.about, "text": t.text, "textEn": t.text_en,
                              "photo": t.photo_file.url if t.photo_file else None} for t in quotes],
            "numbers": site_numbers(rules.site),
            "ownDayAcres": rules.own_day_acres,
            "phone": rules.support_phone,
        })
