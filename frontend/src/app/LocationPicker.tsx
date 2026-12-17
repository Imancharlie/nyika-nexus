import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2 } from "lucide-react";
import { Button, Field, fieldClass } from "./kit";
import { useL } from "@/lib/l";

export type Spot = { place: string; lat: number | null; lng: number | null };

const TANZANIA: [number, number] = [-6.4, 35.0];

/** Type the place, press "I am at my farm", or tap the map. Nothing is sent to any search service. */
export const LocationPicker = ({ value, onChange, boundary }: { value: Spot; onChange: (s: Spot) => void; boundary?: [number, number][] }) => {
  const { L: T } = useL();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pin = useRef<L.CircleMarker | null>(null);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(
      value.lat != null && value.lng != null ? [value.lat, value.lng] : TANZANIA, value.lat != null ? 15 : 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => latest.current.onChange({ ...latest.current.value, lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
    map.current = m;
    return () => { m.remove(); map.current = null; pin.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    pin.current?.remove();
    if (value.lat == null || value.lng == null) return;
    pin.current = L.circleMarker([value.lat, value.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#1C7442", fillOpacity: 1 }).addTo(m);
    m.setView([value.lat, value.lng], Math.max(m.getZoom(), 14));
  }, [value.lat, value.lng]);

  useEffect(() => {
    const m = map.current;
    if (!m || !boundary || boundary.length < 3) return;
    const shape = L.polygon(boundary, { color: "#1C7442", weight: 3, fillOpacity: 0.15 }).addTo(m);
    m.fitBounds(shape.getBounds(), { padding: [20, 20] });
    return () => void shape.remove();
  }, [boundary]);

  const here = () => {
    setError("");
    if (!navigator.geolocation) return setError(T("Simu hii haiwezi kutoa mahali. Gusa ramani.", "This phone cannot give a location. Tap the map."));
    setFinding(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setFinding(false); onChange({ ...value, lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); },
      () => { setFinding(false); setError(T("Hatukupata mahali pako. Gusa ramani badala yake.", "We could not find you. Tap the map instead.")); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <Field label={T("Liko wapi?", "Where is it?")}>
        <input className={fieldClass} value={value.place} onChange={(e) => onChange({ ...value, place: e.target.value })} placeholder={T("Kijiji, mtaa, kata au eneo maarufu", "Village, street, ward or a known place")} autoComplete="off" />
      </Field>
      <Button look="soft" small onClick={here} disabled={finding} className="self-start">
        {finding ? <Loader2 className="h-5 w-5 animate-spin" /> : <Crosshair className="h-5 w-5" />} {T("Nipo shambani kwangu sasa", "I am at my farm now")}
      </Button>
      {error && <p role="alert" className="text-[13px] font-semibold text-alert">{error}</p>}
      <div ref={box} role="application" aria-label={T("Ramani. Gusa mahali shamba lilipo.", "Map. Tap where the farm is.")} className="h-[220px] w-full overflow-hidden rounded-2xl bg-inset" />
    </div>
  );
};
