import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PayResult } from "@/hooks/useApi";
import type { AppConfig, Campaign, Farm, FarmReport, OrderDraft, OrderPlan, Payment, ServiceRequest, Site, SprayProduct } from "@/types";

/* Field services: farms, campaigns, orders and reports. */

export const useConfig = () => useQuery({ queryKey: ["config"], queryFn: () => api.get<AppConfig>("/config/"), staleTime: 300_000 });
/** For the public website. */
export const useSite = () => useQuery({ queryKey: ["site"], queryFn: () => api.get<Site>("/site/"), staleTime: 300_000 });
export const useFarms = () => useQuery({ queryKey: ["farms"], queryFn: () => api.get<Farm[]>("/farms/") });
export const useReports = () => useQuery({ queryKey: ["reports"], queryFn: () => api.get<FarmReport[]>("/reports/") });
export const useCampaigns = () => useQuery({ queryKey: ["campaigns"], queryFn: () => api.get<Campaign[]>("/campaigns/") });
export const useSprayProducts = (use?: string) =>
  useQuery({ queryKey: ["spray-products", use], queryFn: () => api.get<SprayProduct[]>("/spray-products/", { use }), enabled: !!use });

export const useFieldOrder = (pk?: string) =>
  useQuery({
    queryKey: ["service-requests", "one", pk],
    queryFn: () => api.get<ServiceRequest>(`/service-requests/${pk}/`),
    enabled: !!pk,
    refetchInterval: (q) => (q.state.data && ["inasubiri", "imethibitishwa"].includes(q.state.data.status) ? 30_000 : false),
  });

const useRefresh = () => {
  const qc = useQueryClient();
  return (...keys: string[]) => keys.forEach((key) => void qc.invalidateQueries({ queryKey: [key] }));
};

export const useFarmActions = () => {
  const refresh = useRefresh();
  const onSuccess = () => refresh("farms");
  return {
    save: useMutation({
      mutationFn: ({ id, ...body }: Partial<Farm>) => (id ? api.patch<Farm>(`/farms/${id}/`, body) : api.post<Farm>("/farms/", body)),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: number) => api.delete(`/farms/${id}/`), onSuccess }),
  };
};

/** Price, nearby groups and campaign for a half-filled order. */
export const usePlan = (draft: OrderDraft, enabled = true) =>
  useQuery({
    queryKey: ["plan", draft],
    queryFn: () => api.post<OrderPlan>("/service-requests/plan/", draft),
    enabled,
    placeholderData: (old) => old,
  });

export type PayBody = { method: "mobile" | "lipa" | "bank"; methodId?: number; phone?: string; payerName?: string; proof?: File | null };

const asForm = (b: PayBody) => {
  if (!b.proof) return b;
  const fd = new FormData();
  fd.append("method", b.method);
  if (b.methodId) fd.append("methodId", String(b.methodId));
  if (b.payerName) fd.append("payerName", b.payerName);
  fd.append("proof", b.proof);
  return fd;
};

export const useOrderSteps = () => {
  const refresh = useRefresh();
  const onSuccess = () => refresh("service-requests", "campaigns", "notifications", "payments");
  return {
    create: useMutation({ mutationFn: (body: OrderDraft) => api.post<ServiceRequest>("/service-requests/", body), onSuccess }),
    cancel: useMutation({
      mutationFn: ({ pk, reason }: { pk: number; reason: string }) => api.post(`/service-requests/${pk}/cancel/`, { reason }),
      onSuccess,
    }),
    otherDay: useMutation({
      mutationFn: ({ pk, day }: { pk: number; day: string }) => api.post(`/service-requests/${pk}/other-day/`, { day }),
      onSuccess,
    }),
    story: useMutation({
      mutationFn: ({ pk, ...body }: { pk: number; text: string; consent: boolean }) => api.post(`/service-requests/${pk}/story/`, body),
      onSuccess,
    }),
    pay: useMutation({
      mutationFn: ({ pk, ...body }: PayBody & { pk: number }) => api.post<PayResult>(`/service-requests/${pk}/pay/`, asForm(body)),
      onSuccess,
    }),
  };
};

/** Asks the server every few seconds whether the money has arrived. */
export const usePaymentCheck = (id: number | null, onDone: () => void) =>
  useQuery({
    queryKey: ["payment-check", id],
    queryFn: async () => {
      const payment = await api.post<Payment>(`/payments/${id}/check/`);
      if (payment.status !== "inasubiri") onDone();
      return payment;
    },
    enabled: !!id,
    gcTime: 0,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "inasubiri" ? false : 5000),
  });

export const useRemind = () => {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => api.post<Campaign>(`/campaigns/${id}/remind/`), onSuccess: () => refresh("campaigns") });
};
