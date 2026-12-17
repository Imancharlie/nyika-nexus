import type { ReactNode } from "react";
import { Check } from "lucide-react";
import ImagePreview from "@/components/ImagePreview";
import { cn } from "@/lib/utils";

/** The product picture, the same size as an Agrilearn article card. Tapping it opens it big. */
export const ProductPhoto = ({ src, name }: { src?: string | null; name: string }) =>
  src ? <ImagePreview src={src} alt={name} className="h-[92px] w-[92px] shrink-0 rounded-[13px] object-cover" /> : null;

/** A product card: the picture opens a preview, the rest of the card chooses it. */
export const ProductChoice = ({ image, name, on, onClick, sub, end }: { image?: string | null; name: string; on: boolean; onClick: () => void; sub?: ReactNode; end?: ReactNode }) => (
  <div className={cn("flex gap-3 rounded-[18px] border-2 bg-card p-2.5 transition-colors", on ? "border-brand" : "border-transparent")}>
    <ProductPhoto src={image} name={name} />
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 text-left">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold leading-snug">{name}</span>
        {sub && <span className="text-[13px] leading-snug text-muted-foreground">{sub}</span>}
        {end && <span className="mt-1 text-sm font-semibold">{end}</span>}
      </span>
      <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border-2", on ? "border-brand bg-brand text-white" : "border-input")}>{on && <Check className="h-4 w-4" strokeWidth={3} />}</span>
    </button>
  </div>
);
