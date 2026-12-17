import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import { Button, Field, fieldClass } from "./kit";
import { useL } from "@/lib/l";
import { api } from "@/lib/api";

export type Spot = { place: string; lat: number | null; lng: number | null };
type Found = { id: string; name: string; line: string; lat: number; lng: number };

const TANZANIA: [number, number] = [-6.4, 35.0];

/** Search a real place (OpenStreetMap, through our server), press "I am at my farm", or tap the map. What the farmer types stays valid. */
export const LocationPicker = ({ value, onChange, boundary }: { value: Spot; onChange: (s: Spot) => void; boundary?: [number, number][] }) => {
  const { L: T } = useL();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pin = useRef<L.CircleMarker | null>(null);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [looking, setLooking] = useState(false);
  const [open, setOpen] = useState(false);
  const picked = useRef("");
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

  useEffect(() => {
    const q = value.place.trim();
    if (q.length < 3 || q === picked.current) { setFound([]); setLooking(false); return; }
    setLooking(true);
    let stale = false;
    const t = setTimeout(() => {
      api.get<Found[]>(`/places/?q=${encodeURIComponent(q)}`)
        .then((r) => { if (!stale) { setFound(r); setOpen(true); } })
        .catch(() => { if (!stale) setFound([]); })
        .finally(() => { if (!stale) setLooking(false); });
    }, 400);
    return () => { stale = true; clearTimeout(t); };
  }, [value.place]);

  const choose = (f: Found) => {
    const place = f.line ? `${f.name}, ${f.line}` : f.name;
    picked.current = place;
    setOpen(false);
    setFound([]);
    onChange({ place, lat: f.lat, lng: f.lng });
  };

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
      <Field label={T("Liko wapi?", "Where is it?")} hint={T("Andika na uchague kwenye orodha, au andika mwenyewe.", "Type and pick from the list, or just type it yourself.")}>
        <div className="relative">
          <input className={`${fieldClass} pr-11`} value={value.place} onChange={(e) => { picked.current = ""; onChange({ ...value, place: e.target.value }); setOpen(true); }}
            onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder={T("Kijiji, mtaa, kata au eneo maarufu", "Village, street, ward or a known place")} autoComplete="off" role="combobox" aria-expanded={open && found.length > 0} />
          {looking && <Loader2 className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-muted-foreground" />}
          {open && found.length > 0 && (
            <ul role="listbox" className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-72 overflow-auto rounded-2xl border border-border bg-card p-1.5 shadow-xl">
              {found.map((f) => (
                <li key={f.id} role="option" aria-selected={false}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(f)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-inset">
                    <MapPin className="h-5 w-5 shrink-0 text-brand" />
                    <span className="min-w-0"><span className="block truncate text-[15px] font-semibold">{f.name}</span>{f.line && <span className="block truncate text-[13px] text-muted-foreground">{f.line}</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Field>
      <Button look="soft" small onClick={here} disabled={finding} className="self-start">
        {finding ? <Loader2 className="h-5 w-5 animate-spin" /> : <Crosshair className="h-5 w-5" />} {T("Nipo shambani kwangu sasa", "I am at my farm now")}
      </Button>
      {error && <p role="alert" className="text-[13px] font-semibold text-alert">{error}</p>}
      <div ref={box} role="application" aria-label={T("Ramani. Gusa mahali shamba lilipo.", "Map. Tap where the farm is.")} className="relative isolate z-0 h-[220px] w-full overflow-hidden rounded-2xl bg-inset" />
    </div>
  );
};
