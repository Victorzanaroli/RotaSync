import { CourierMetricsSummary } from "../entities/CourierTelemetry";
import { DeliveryBatch } from "../entities/DeliveryBatch";

export interface IDeliveryBatchRepository {
  getActiveBatch(courierId: string): Promise<DeliveryBatch | null>;
  saveBatch(batch: DeliveryBatch): Promise<void>;
  getRecentCompletedBatches(courierId: string, limit?: number): Promise<DeliveryBatch[]>;
  listCompanyBatches(companyId: string, limit?: number): Promise<DeliveryBatch[]>;
  getCompanyCourierMetrics(companyId: string): Promise<CourierMetricsSummary[]>;
  deleteBatch(batchId: string): Promise<void>;
}
