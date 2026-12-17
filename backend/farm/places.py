"""Place search for the order form: real places from the OpenStreetMap database, limited to Tanzania.

The phone asks us, we ask OpenStreetMap, so the farmer's address is never shared with it and we can keep answers
for a day. If the service is slow or down the farmer just gets an empty list and types the place themselves.
"""
import logging

import requests
from django.conf import settings
from django.core.cache import cache
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

log = logging.getLogger(__name__)


def short_name(item: dict) -> tuple[str, str]:
    """A title and a line under it, such as 'Mahindi' and 'Morogoro, Morogoro Region'."""
    address = item.get("address") or {}
    title = item.get("name") or next((address[k] for k in ("village", "suburb", "neighbourhood", "town", "city", "hamlet", "road") if address.get(k)), "")
    parts = []
    for key in ("village", "suburb", "ward", "town", "city", "county", "state_district", "state"):
        value = address.get(key)
        if value and value != title and value not in parts:
            parts.append(value)
    if not title:
        title, parts = (item.get("display_name") or "").split(",")[0], parts
    return title.strip(), ", ".join(parts[:3])


class PlaceSearchView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "places"

    def get(self, request):
        q = " ".join(str(request.query_params.get("q", "")).split())[:80]
        if len(q) < 3:
            return Response([])
        key = "places:" + q.lower()
        found = cache.get(key)
        if found is None:
            try:
                r = requests.get(
                    settings.PLACES_URL,
                    params={"q": q, "format": "jsonv2", "addressdetails": 1, "limit": 6, "countrycodes": "tz", "accept-language": "sw,en", "dedupe": 1},
                    headers={"User-Agent": settings.PLACES_USER_AGENT},
                    timeout=6,
                )
                r.raise_for_status()
                found = []
                for item in r.json():
                    title, line = short_name(item)
                    if title:
                        found.append({"id": str(item.get("place_id")), "name": title, "line": line, "lat": round(float(item["lat"]), 6), "lng": round(float(item["lon"]), 6)})
                cache.set(key, found, 60 * 60 * 24)
            except (requests.RequestException, ValueError, KeyError) as exc:
                log.warning("Place search failed: %s", exc)
                return Response([])
        return Response(found)
