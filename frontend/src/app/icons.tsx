import { Droplets, FlaskConical, Map as MapIcon, Sprout, type LucideProps } from "lucide-react";

/** A drone seen from above: four propellers on crossed arms. Lucide has none. */
export const DroneIcon = ({ strokeWidth = 1.7, ...p }: LucideProps) => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} {...(p as object)}>
    <circle cx="5.25" cy="5.25" r="3.25" /><circle cx="18.75" cy="5.25" r="3.25" /><circle cx="5.25" cy="18.75" r="3.25" /><circle cx="18.75" cy="18.75" r="3.25" />
    <path d="M5.25 5.25 9.5 9.5M18.75 5.25 14.5 9.5M5.25 18.75 9.5 14.5M18.75 18.75 14.5 14.5" />
    <rect x="9" y="9" width="6" height="6" rx="1.75" />
  </svg>
);

export const ServiceIcon = ({ kind, use }: { kind: string; use?: string }) =>
  kind === "map" ? <MapIcon strokeWidth={1.7} /> : kind === "soil" ? <FlaskConical strokeWidth={1.7} /> :
    use === "feed" ? <Sprout strokeWidth={1.7} /> : use === "pest" ? <Droplets strokeWidth={1.7} /> : <DroneIcon />;
