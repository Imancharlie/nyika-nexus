import { Smartphone, Bell, BookOpen, ClipboardList, CreditCard, FileText, Globe, KeyRound, LifeBuoy, ListOrdered, MapPin, MessageSquareText, Package, Pill, SlidersHorizontal, UserCog, Users, Wallet } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useL } from "@/lib/l";
import { useWork } from "./AdminHome";

/** Everything this person may do, in groups. Used by the Manage page and by the desktop sidebar. */
export const useManageMenu = () => {
  const { user } = useAuth();
  const { L } = useL();
  const w = useWork().data;
  const manager = user?.role === "manager";
  const money = manager || user?.role === "finance";
  const field = manager || user?.role === "pilot";
  const content = manager || user?.role === "agronomist";
  const n = (v?: number) => v || 0;

  const groups: { title: string; rows: { to: string; icon: JSX.Element; sw: string; en: string; sub?: [string, string]; end?: number; show: boolean }[] }[] = [
    { title: L("Kazi za kila siku", "Daily work"), rows: [
      { to: "/admin/oda", icon: <ListOrdered />, sw: "Oda", en: "Orders", sub: ["Thibitisha siku na bei", "Confirm day and price"], end: n(w?.orders), show: true },
      { to: "/admin/malipo", icon: <CreditCard />, sw: "Malipo", en: "Payments", sub: ["Hakiki Lipa Namba na benki", "Check Lipa Namba and bank"], end: n(w?.fieldPayments), show: money },
      { to: "/admin/ripoti", icon: <FileText />, sw: "Ripoti za wakulima", en: "Farmer reports", sub: ["Udongo, ramani na matokeo", "Soil, maps and results"], end: n(w?.reports), show: content || field },
      { to: "/admin/kampeni", icon: <MapPin />, sw: "Kampeni na vikundi", en: "Campaigns and groups", sub: ["Maeneo, tarehe na safari za pamoja", "Places, dates and shared trips"], end: n(w?.groups), show: field },
      { to: "/admin/consultations", icon: <MessageSquareText />, sw: "Maswali ya wakulima", en: "Farmer questions", end: n(w?.questions), show: content },
      { to: "/admin/support", icon: <LifeBuoy />, sw: "Msaada", en: "Support", end: n(w?.tickets), show: true },
    ] },
    { title: L("Wanachoona wakulima", "What farmers see"), rows: [
      { to: "/mkulima", icon: <Smartphone />, sw: "Programu ya wakulima", en: "Farmer app", sub: ["Tazama kama mkulima anavyoona", "See what a farmer sees"], show: true },
      { to: "/huduma", icon: <ClipboardList />, sw: "Huduma", en: "Services", sub: ["Majina, bei, onyesha au ficha", "Names, prices, show or hide"], show: manager },
      { to: "/admin/dawa", icon: <Pill />, sw: "Bidhaa za kunyunyizia", en: "Spray products", sub: ["Tunachoweza kunyunyizia", "What we can spray"], show: content },
      { to: "/jifunze", icon: <BookOpen />, sw: "Makala", en: "Articles", sub: ["Andika au pakia kwenye Agrilearn", "Write or upload to Agrilearn"], show: content },
      { to: "/admin/tovuti", icon: <Globe />, sw: "Tovuti na shuhuda", en: "Website and testimonials", sub: ["Takwimu, saa za ofisi, maoni", "Numbers, office hours, feedback"], show: manager },
      { to: "/admin/content", icon: <Package />, sw: "Maudhui mengine", en: "Other content", sub: ["Wataalamu, mikopo, vikundi", "Experts, loans, groups"], show: content },
    ] },
    { title: L("Kanuni na watu", "Rules and people"), rows: [
      { to: "/admin/bei", icon: <SlidersHorizontal />, sw: "Bei na arifa", en: "Prices and alerts", sub: ["Usafiri, ukubwa wa shamba, arifa", "Transport, farm size, alerts"], show: manager },
      { to: "/admin/njia-za-malipo", icon: <Wallet />, sw: "Njia za malipo", en: "Payment methods", sub: ["Nembo, jina, namba na akaunti", "Logo, name, number and account"], show: manager },
      { to: "/admin/timu", icon: <UserCog />, sw: "Wanatimu", en: "Team", sub: ["Nani anafanya nini", "Who does what"], show: manager },
      { to: "/admin/users", icon: <Users />, sw: "Watumiaji", en: "Users", show: manager },
      { to: "/admin/sms", icon: <Bell />, sw: "SMS na matangazo", en: "SMS and announcements", show: manager },
      { to: "/admin/integrations", icon: <KeyRound />, sw: "Funguo za huduma (API)", en: "Service keys (API)", sub: ["Snippe, SMS, arifa, Mshauri", "Snippe, SMS, notifications, advisor"], show: manager },
    ] },
  ];
  return groups.map((g) => ({ ...g, rows: g.rows.filter((r) => r.show).map((r) => ({ ...r, label: L(r.sw, r.en) })) })).filter((g) => g.rows.length > 0);
};
