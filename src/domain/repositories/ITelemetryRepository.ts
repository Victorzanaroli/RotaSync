import { CourierLiveStatus } from "../entities/CourierTelemetry";

export interface ITelemetryRepository {
  /**
   * Publica a posição operacional do motoboy EXCLUSIVAMENTE durante rota ativa (LGPD).
   */
  publishCourierLiveStatus(status: CourierLiveStatus): Promise<void>;

  /**
   * Remove/desativa imediatamente o compartilhamento de localização ao concluir rota ou sair (LGPD).
   */
  clearCourierLiveStatus(courierId: string): Promise<void>;

  /**
   * Lista entregadores atualmente em rota na empresa do Administrador.
   */
  listCompanyLiveCouriers(companyId: string): Promise<CourierLiveStatus[]>;
}
