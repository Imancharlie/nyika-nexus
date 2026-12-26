import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair } from "lucide-react";
import { Button } from "@/app/kit";
import { useL } from "@/lib/l";

const km = (a: [number, number], b: [number, number]) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/** The farm on a map inside the platform; once the admin shares their place, a line from them to the farm and the distance. */
export const RouteMap = ({ lat, lng, place }: { lat: number; lng: number; place?: string }) => {
  const { L: T } = useL();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const extra = useRef<L.LayerGroup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [far, setFar] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current).setView([lat, lng], 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
    L.circleMarker([lat, lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#1C7442", fillOpacity: 1 }).addTo(m).bindTooltip(T("Shamba la mkulima", "Farmer's farm"));
    extra.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const locate = () => {
    setError(""); setBusy(true);
    if (!navigator.geolocation) { setBusy(false); return setError(T("Simu yako haiwezi kutoa mahali.", "This device cannot share its location.")); }
    navigator.geolocation.getCurrentPosition((p) => {
      const me: [number, number] = [p.coords.latitude, p.coords.longitude];
      const m = map.current; if (!m || !extra.current) return;
      extra.current.clearLayers();
      L.circleMarker(me, { radius: 9, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }).addTo(extra.current).bindTooltip(T("Ulipo", "You are here"));
      L.polyline([me, [lat, lng]], { color: "#1C7442", weight: 4, dashArray: "8 8" }).addTo(extra.current);
      m.fitBounds(L.latLngBounds([me, [lat, lng]]), { padding: [30, 30] });
      setFar(km(me, [lat, lng])); setBusy(false);
    }, () => { setBusy(false); setError(T("Ruhusu mahali kwenye kivinjari ili kuona njia.", "Allow location in the browser to see the way.")); }, { enableHighAccuracy: true, timeout: 15000 });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <div ref={box} className="h-64 w-full overflow-hidden rounded-2xl" role="application" aria-label={T("Ramani ya shamba", "Farm map")} />
        {place && <span className="pointer-events-none absolute left-2.5 top-2.5 z-[500] max-w-[70%] truncate rounded-full bg-white/95 px-3 py-1.5 text-[13px] font-semibold text-ink shadow">{place}</span>}
      </div>
      <Button small look="soft" busy={busy} onClick={locate}><Crosshair className="h-4 w-4" /> {T("Nionyeshe njia kutoka nilipo", "Show the way from where I am")}</Button>
      {far != null && <p className="text-[13.5px] font-semibold">{T(`Umbali wa moja kwa moja: km ${far.toFixed(1)}`, `Straight-line distance: ${far.toFixed(1)} km`)}</p>}
      {error && <p className="text-[13px] text-destructive">{error}</p>}
    </div>
  );
};
