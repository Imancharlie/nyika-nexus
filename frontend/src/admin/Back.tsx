import { Outlet } from "react-router-dom";
import { Back } from "@/app/kit";
import { useL } from "@/lib/l";
import { setAdminLang } from "./sw";

/** The older admin pages, inside the new shell. They redraw when the language changes. */
const OldPage = () => {
  const { L, lang } = useL();
  setAdminLang(lang);
  return (
    <>
      <Back to="/admin" title={L("Simamia", "Manage")} />
      <div key={lang}><Outlet /></div>
    </>
  );
};
export default OldPage;
