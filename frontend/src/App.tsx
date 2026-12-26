import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { AppShell, GuestOnly, RequireStaff } from "@/components/RouteGuards";
import Prompts from "@/app/Prompts";
import { startCache } from "@/lib/cache";

import Login from "@/pages/auth/Login";

import Nyumbani, { FarmerHome } from "@/pages/Nyumbani";
import Huduma from "@/pages/Huduma";
import AdminShell from "@/layouts/AppLayout";
import Post from "@/pages/Post";
import Jifunze from "@/pages/Jifunze";
import Notifications from "@/pages/Notifications";
import Oda from "@/pages/Oda";
import NotFound from "@/pages/NotFound";


const Agiza = lazy(() => import("@/pages/Agiza"));
const Mshauri = lazy(() => import("@/pages/Mshauri"));
const Experts = lazy(() => import("@/pages/Experts"));
const Consultation = lazy(() => import("@/pages/Consultation"));
const CreatePost = lazy(() => import("@/pages/CreatePost"));
const LearningDetails = lazy(() => import("@/pages/LearningDetails"));
const Mikopo = lazy(() => import("@/pages/Mikopo"));
const Wasifu = lazy(() => import("@/pages/Wasifu"));
const Watu = lazy(() => import("@/pages/Watu"));
const Mipangilio = lazy(() => import("@/pages/Mipangilio"));
const Search = lazy(() => import("@/pages/Search"));
const Bidhaa = lazy(() => import("@/pages/Bidhaa"));
const Kikapu = lazy(() => import("@/pages/Kikapu"));
const OmbaOda = lazy(() => import("@/pages/OmbaOda"));
const Lipia = lazy(() => import("@/pages/Lipia"));
const Vikundi = lazy(() => import("@/pages/Vikundi"));
const GroupDetail = lazy(() => import("@/pages/GroupDetail"));
const Msaada = lazy(() => import("@/pages/Msaada"));
const TicketDetail = lazy(() => import("@/pages/TicketDetail"));
const Ripoti = lazy(() => import("@/pages/Ripoti"));
const Order = lazy(() => import("@/pages/Order"));
const Signup = lazy(() => import("@/pages/auth/Signup"));
const VerifyPhone = lazy(() => import("@/pages/auth/VerifyPhone"));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword"));
const Kampeni = lazy(() => import("@/pages/Kampeni"));
const Shamba = lazy(() => import("@/pages/Shamba"));
const FarmSetup = lazy(() => import("@/pages/Shamba").then((m) => ({ default: m.FarmSetup })));
const Manage = lazy(() => import("@/admin/Manage"));
const OldPage = lazy(() => import("@/admin/Back"));
const FieldOrders = lazy(() => import("@/admin/FieldOrders").then((m) => ({ default: m.FieldOrders })));
const Person = lazy(() => import("@/admin/Person").then((m) => ({ default: m.Person })));
const FieldOrder = lazy(() => import("@/admin/FieldOrders").then((m) => ({ default: m.FieldOrder })));
const Rules = lazy(() => import("@/admin/Rules"));
const AdminProductsList = lazy(() => import("@/admin/Products"));
const PayMethods = lazy(() => import("@/admin/PayMethods"));
const Website = lazy(() => import("@/admin/Website"));
const Campaigns = lazy(() => import("@/admin/Campaigns"));
const Team = lazy(() => import("@/admin/Team"));
const Reports = lazy(() => import("@/admin/Reports"));
const ArticleEditor = lazy(() => import("@/admin/ArticleEditor"));
const AdminUsers = lazy(() => import("@/admin/pages/Users"));
const AdminPayments = lazy(() => import("@/admin/Payments"));
const AdminProducts = lazy(() => import("@/admin/pages/Products"));
const AdminConsultations = lazy(() => import("@/admin/pages/Consultations"));
const AdminContent = lazy(() => import("@/admin/pages/Content"));
const AdminSupport = lazy(() => import("@/admin/pages/Support"));
const AdminSms = lazy(() => import("@/admin/pages/Sms"));
const AdminIntegrations = lazy(() => import("@/admin/pages/Integrations"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, gcTime: 24 * 3600 * 1000, retry: 1, refetchOnWindowFocus: false } },
});
startCache(queryClient);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <AuthProvider>
        <CartProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner position="top-center" />
            <BrowserRouter>
              <Prompts />
              <Suspense fallback={null}>
                <Routes>
                  <Route path="/jisajili" element={<GuestOnly><Signup /></GuestOnly>} />
                  <Route path="/ingia" element={<GuestOnly><Login /></GuestOnly>} />
                  <Route path="/thibitisha" element={<VerifyPhone />} />
                  <Route path="/sahau-nenosiri" element={<GuestOnly><ForgotPassword /></GuestOnly>} />

                  <Route path="/admin" element={<RequireStaff />}>
                    <Route element={<AdminShell />}>
                      <Route index element={<Manage />} />
                      <Route path="oda" element={<FieldOrders />} />
                      <Route path="oda/:pk" element={<FieldOrder />} />
                      <Route path="mkulima/:id" element={<Person />} />
                      <Route path="malipo" element={<AdminPayments />} />
                      <Route path="njia-za-malipo" element={<PayMethods />} />
                      <Route path="maswali" element={<OldPage />}><Route index element={<AdminConsultations />} /></Route>
                      <Route path="tovuti" element={<Website />} />
                      <Route path="kampeni" element={<Campaigns />} />
                      <Route path="dawa" element={<AdminProductsList />} />
                      <Route path="bei" element={<Rules />} />
                      <Route path="ripoti" element={<Reports />} />
                      <Route path="timu" element={<Team />} />
                      <Route path="makala/mpya" element={<ArticleEditor />} />
                      <Route path="makala/:id" element={<ArticleEditor />} />
                      <Route element={<OldPage />}>
                        <Route path="users" element={<AdminUsers />} />
                        <Route path="products" element={<AdminProducts />} />
                        <Route path="consultations" element={<AdminConsultations />} />
                        <Route path="content" element={<AdminContent />} />
                        <Route path="support" element={<AdminSupport />} />
                        <Route path="sms" element={<AdminSms />} />
                        <Route path="integrations" element={<AdminIntegrations />} />
                      </Route>
                    </Route>
                  </Route>

                  <Route element={<AppShell />}>
                    <Route path="/" element={<Nyumbani />} />
                    <Route path="/mkulima" element={<FarmerHome />} />
                    <Route path="/huduma" element={<Huduma />} />
                    <Route path="/huduma/:id" element={<Agiza />} />
                    <Route path="/kampeni/:id" element={<Kampeni />} />
                    <Route path="/shamba" element={<Shamba />} />
                    <Route path="/shamba/ongeza" element={<FarmSetup />} />
                    <Route path="/shamba/:id/hariri" element={<FarmSetup />} />
                    <Route path="/shamba/ripoti/:id" element={<Ripoti />} />
                    <Route path="/oda/:pk" element={<Order />} />
                    <Route path="/ushauri" element={<Consultation />} />
                    <Route path="/mshauri" element={<Mshauri />} />
                    <Route path="/wataalamu" element={<Experts />} />
                    <Route path="/post" element={<Post />} />
                    <Route path="/post/unda" element={<CreatePost />} />
                    <Route path="/jifunze" element={<Jifunze />} />
                    <Route path="/jifunze/:id" element={<LearningDetails />} />
                    <Route path="/mikopo" element={<Mikopo />} />
                    <Route path="/bidhaa" element={<Bidhaa />} />
                    <Route path="/kikapu" element={<Kikapu />} />
                    <Route path="/omba-oda" element={<OmbaOda />} />
                    <Route path="/oda" element={<Oda />} />
                    <Route path="/lipia" element={<Lipia />} />
                    <Route path="/vikundi" element={<Vikundi />} />
                    <Route path="/vikundi/:id" element={<GroupDetail />} />
                    <Route path="/msaada" element={<Msaada />} />
                    <Route path="/msaada/:id" element={<TicketDetail />} />
                    <Route path="/wasifu" element={<Wasifu />} />
                    <Route path="/watu/:id" element={<Watu />} />
                    <Route path="/mipangilio" element={<Mipangilio />} />
                    <Route path="/taarifa" element={<Notifications />} />
                    <Route path="/utafutaji" element={<Search />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </BrowserRouter>
          </TooltipProvider>
        </CartProvider>
      </AuthProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
