import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type From = "left" | "right" | "up";

/** Content slides in from the side once it comes into view. Nothing moves for people who asked for less motion. */
export const useReveal = (from: From = "left", delay = 0) => {
  const ref = useRef<HTMLDivElement & HTMLLIElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setSeen(true);
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); watch.disconnect(); } }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return {
    ref,
    style: { transitionDelay: seen ? `${delay}ms` : "0ms" },
    className: cn("transition-[opacity,transform] duration-700 ease-out", !seen && "opacity-0", !seen && (from === "left" ? "-translate-x-14" : from === "right" ? "translate-x-14" : "translate-y-10")),
  };
};

export const Reveal = ({ from, delay, className, children }: { from?: From; delay?: number; className?: string; children: ReactNode }) => {
  const r = useReveal(from, delay);
  return <div ref={r.ref} style={r.style} className={cn(r.className, className)}>{children}</div>;
};
