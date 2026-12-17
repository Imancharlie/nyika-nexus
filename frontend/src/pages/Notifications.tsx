import { useNavigate } from "react-router-dom";
import {
  Banknote,
  BookOpen,
  CheckCheck,
  ClipboardList,
  Heart,
  LifeBuoy,
  ListOrdered,
  MessageCircle,
  Megaphone,
  Stethoscope,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Back } from "@/app/kit";
import QueryState from "@/components/QueryState";
import { cn, timeAgo } from "@/lib/utils";
import { useLanguage } from "@/i18n/LanguageContext";
import type { AppNotification, NotificationType } from "@/types";
import { useMarkNotificationRead, useNotifications } from "@/hooks/useApi";

const icons: Record<NotificationType, LucideIcon> = {
  huduma: ClipboardList,
  ushauri: Stethoscope,
  maoni: MessageCircle,
  penda: Heart,
  mafunzo: BookOpen,
  mikopo: Banknote,
  tangazo: Megaphone,
  oda: ListOrdered,
  malipo: Wallet,
  msaada: LifeBuoy,
};

const Notifications = () => {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const { data: notifications = [], isLoading, isError, refetch } = useNotifications();
  const markRead = useMarkNotificationRead();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const open = (item: AppNotification) => {
    if (!item.read) markRead.mutate(item.id);
    if (item.link) navigate(item.link);
  };

  return (
    <>
      <Back title={t("notif.title")} action={unreadCount > 0 ? <button type="button" onClick={() => markRead.mutate("all")} className="flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand"><CheckCheck className="h-4 w-4" /> {t("notif.read_all")}</button> : undefined} />
      <QueryState isLoading={isLoading} isError={isError} onRetry={refetch} empty={!notifications.length} emptyText={t("notif.none")}>
        <ul className="flex flex-col gap-2">
          {notifications.map((item) => {
            const Icon = icons[item.type] ?? Megaphone;
            return (
              <li key={item.id}>
                <button type="button" onClick={() => open(item)} className={cn("flex w-full items-start gap-3 rounded-[18px] p-4 text-left", item.read ? "bg-card/60" : "bg-card")}>
                  <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", item.read ? "bg-inset text-muted-foreground" : "bg-brand-tint text-brand")}><Icon className="h-5 w-5" strokeWidth={1.7} /></span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[15px] leading-snug", !item.read && "font-semibold")}>{item.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{item.body}</span>
                    <span className="mt-1 block text-[12px] text-muted-foreground">{timeAgo(item.createdAt, lang)}</span>
                  </span>
                  {!item.read && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />}
                </button>
              </li>
            );
          })}
        </ul>
      </QueryState>
    </>
  );
};

export default Notifications;
