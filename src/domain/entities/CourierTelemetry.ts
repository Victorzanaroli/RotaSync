import { AccountStatus } from "./UserAccount";

/**
 * Telemetria operacional compartilhada com o Administrador EXCLUSIVAMENTE durante rota ativa (LGPD).
 */
export interface CourierLiveStatus {
  courierId: string;
  companyId: string;
  username: string;
  isOnRoute: boolean;
  latitude: number | null;
  longitude: number | null;
  activeBatchId: string | null;
  activeProgressLabel: string;
  currentDestinationAddress: string;
  completedStopsInBatch: number;
  totalStopsInBatch: number;
  updatedAt: string;
}

/**
 * Contabilizadores operacionais por entregador exibidos na tela do Administrador.
 */
export interface CourierMetricsSummary {
  courierId: string;
  username: string;
  email: string;
  status: AccountStatus;
  deliveriesToday: number;
  deliveriesTotal: number;
  completedBatchesTotal: number;
  totalDistanceKm: number;
  isCurrentlyOnRoute: boolean;
  lastActivityAt: string | null;
}

/**
 * Resumo geral do que está saindo da empresa no Painel Administrativo.
 */
export interface CompanyDispatchOverview {
  deliveriesToday: number;
  activeRoutesCount: number;
  activeOrdersOutCount: number;
  pendingApprovalsCount: number;
  approvedCouriersCount: number;
  activeAmountToChargeCents: number;
  activePaidOrdersCount: number;
}
