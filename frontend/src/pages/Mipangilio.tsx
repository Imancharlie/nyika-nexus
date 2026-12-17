import { useEffect, useState, type FormEvent } from "react";
import { Globe, KeyRound, Phone, UserRound } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/PageHeader";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth, type AuthPayload, type User } from "@/context/AuthContext";
import type { Lang } from "@/i18n/LanguageContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { api, ApiError, prettyPhone } from "@/lib/api";
import { useConfig } from "@/hooks/useField";
import { useL } from "@/lib/l";
import { pushOn, pushSupported, turnOffPush, turnOnPush } from "@/lib/push";
import { TZ_REGIONS } from "@/lib/regions";

/** Real switch: connects this phone to notifications, or disconnects it. */
const PushSwitch = () => {
  const { L } = useL();
  const { data: config } = useConfig();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void pushOn().then(setOn); }, []);
  const blocked = pushSupported() && Notification.permission === "denied";
  const can = pushSupported() && !!config?.pushKey && !blocked;
  const change = async (next: boolean) => {
    setBusy(true);
    if (next) {
      const r = await turnOnPush(config!.pushKey);
      setOn(r === "on");
      if (r !== "on") toast.error(r === "blocked" ? L("Ruhusu arifa kwenye mipangilio ya simu.", "Allow notifications in your phone settings.") : L("Imeshindikana. Jaribu tena.", "It failed. Try again."));
    } else { await turnOffPush(); setOn(false); }
    setBusy(false);
  };
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5">
      <div>
        <p className="text-[15px] font-semibold">{L("Arifa za simu", "Phone notifications")}</p>
        <p className="text-[12.5px] text-muted-foreground">{blocked ? L("Zimezuiwa kwenye mipangilio ya simu", "Blocked in your phone settings") : !can ? L("Weka programu kwenye simu kwanza", "Install the app on your phone first") : L("Oda, malipo, ripoti na makala", "Orders, payments, reports and articles")}</p>
      </div>
      <Switch checked={on} disabled={!can || busy} onCheckedChange={(v) => void change(v)} aria-label={L("Arifa za simu", "Phone notifications")} />
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-border/70 bg-card">
    <p className="border-b border-border/60 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {title}
    </p>
    {children}
  </section>
);

const Mipangilio = () => {
  const { t } = useLanguage();
  const { user, setUser, acceptAuth } = useAuth();
  const [profile, setProfile] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    region: user?.region ?? "",
    location: user?.location ?? "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingLang, setSavingLang] = useState(false);

  const pickLanguage = async (next: Lang) => {
    if (!user || next === user.language || savingLang) return;
    setSavingLang(true);
    try {
      setUser(await api.patch<User>("/auth/me/", { language: next }));
      toast.success(t("set.saved"));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t("set.save_failed"));
    } finally {
      setSavingLang(false);
    }
  };

  if (!user) return null;

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      setUser(await api.patch<User>("/auth/me/", profile));
      toast.success(t("set.saved"));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t("set.save_failed"));
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      acceptAuth(await api.post<AuthPayload>("/auth/change-password/", passwords));
      setPasswords({ currentPassword: "", newPassword: "" });
      toast.success(t("set.password_changed"));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t("set.password_failed"));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader title={t("set.title")} />

      <Section title={t("set.profile")}>
        <form onSubmit={saveProfile} className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <UserRound className="h-5 w-5 text-primary" /> @{user.username}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input value={profile.firstName} onChange={(e) => setProfile({ ...profile, firstName: e.target.value })} placeholder={t("set.first_name")} />
            <Input value={profile.lastName} onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} placeholder={t("set.last_name")} />
          </div>
          <select
            value={profile.region}
            onChange={(e) => setProfile({ ...profile, region: e.target.value })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t("set.region_pick")}</option>
            {TZ_REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <Input value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} placeholder={t("set.location_ph")} />
          <Button type="submit" disabled={savingProfile} className="w-full rounded-xl">{t("common.save")}</Button>
        </form>
      </Section>

      <Section title={t("set.alerts")}>
        <PushSwitch />
      </Section>

      <Section title={t("set.general")}>
        <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3.5">
          <Globe className="h-5 w-5 text-primary" />
          <div className="flex-1">
            <p className="text-sm font-medium">{t("set.language")}</p>
            <p className="text-xs text-muted-foreground">Kiswahili · English</p>
          </div>
          <div className="flex rounded-full border border-border bg-white p-[3px]" role="group" aria-label={t("set.language")}>
            {(["sw", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                disabled={savingLang}
                aria-pressed={user.language === code}
                onClick={() => pickLanguage(code)}
                className={
                  user.language === code
                    ? "min-h-[34px] min-w-[40px] rounded-full bg-forest text-[13px] font-semibold text-white"
                    : "min-h-[34px] min-w-[40px] rounded-full text-[13px] font-semibold text-muted-foreground"
                }
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 px-4 py-3.5">
          <Phone className="h-5 w-5 text-primary" />
          <div className="flex-1">
            <p className="text-sm font-medium">{t("set.contact")}</p>
            <p className="text-xs text-muted-foreground">
              {prettyPhone(user.phone)} {user.phoneVerified ? `· ${t("set.verified")}` : ""}
            </p>
          </div>
        </div>
      </Section>

      <Section title={t("set.password")}>
        <form onSubmit={changePassword} className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="h-5 w-5 text-primary" /> {t("set.change_password")}
          </div>
          <Input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} placeholder={t("set.current_password")} />
          <Input type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} placeholder={t("set.new_password")} />
          <Button type="submit" variant="outline" disabled={savingPassword || !passwords.currentPassword || passwords.newPassword.length < 8} className="w-full rounded-xl">
            {t("set.change")}
          </Button>
        </form>
      </Section>

    </div>
  );
};

export default Mipangilio;
