import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** A person's name that opens their profile page. Admin screens use it wherever a farmer or user is named. */
export const PersonLink = ({ id, children, className }: { id?: number | null; children: React.ReactNode; className?: string }) =>
  id ? <Link to={`/admin/mkulima/${id}`} onClick={(e) => e.stopPropagation()} className={cn("underline-offset-2 hover:underline focus-visible:underline", className)}>{children}</Link> : <>{children}</>;
