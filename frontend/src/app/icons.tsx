import { Droplets, FlaskConical, Map as MapIcon, Sprout, type LucideProps } from "lucide-react";

/** The drone in the Agrimika screens. Lucide has no agricultural drone. */
export const DroneIcon = ({ strokeWidth = 1.7, ...p }: LucideProps) => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} {...(p as object)}>
    <circle cx="5.5" cy="6" r="2.5" /><circle cx="18.5" cy="6" r="2.5" />
    <path d="M8 6h8M9 6l1 5h4l1-5M10 11v4M14 11v4M8 19l-1 2M12 18v3M16 19l1 2" />
  </svg>
);

export const ServiceIcon = ({ kind, use }: { kind: string; use?: string }) =>
  kind === "map" ? <MapIcon strokeWidth={1.7} /> : kind === "soil" ? <FlaskConical strokeWidth={1.7} /> :
    use === "feed" ? <Sprout strokeWidth={1.7} /> : use === "pest" ? <Droplets strokeWidth={1.7} /> : <DroneIcon />;
