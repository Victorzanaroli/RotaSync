import { DeliveryBatch } from "../entities/DeliveryBatch";

export interface IDeliveryBatchRepository {
  getActiveBatch(courierId: string): Promise<DeliveryBatch | null>;
  saveBatch(batch: DeliveryBatch): Promise<void>;
  getRecentCompletedBatches(courierId: string, limit?: number): Promise<DeliveryBatch[]>;
  deleteBatch(batchId: string): Promise<void>;
}
