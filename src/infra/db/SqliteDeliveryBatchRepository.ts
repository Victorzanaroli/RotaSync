import { BatchStatus, DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { DeliveryStop, StopStatus, StopType } from "../../domain/entities/DeliveryStop";
import { IDeliveryBatchRepository } from "../../domain/repositories/IDeliveryBatchRepository";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { PaymentInfo, PaymentMethodType } from "../../domain/value-objects/PaymentInfo";
import { getSqliteDb } from "./sqliteClient";

interface BatchRow {
  id: string;
  courier_id: string;
  status: BatchStatus;
  route_polyline_json: string;
  total_distance_km: number;
  total_duration_min: number;
  created_at: string;
  completed_at: string | null;
}

interface StopRow {
  id: string;
  batch_id: string;
  type: StopType;
  order_number: string;
  customer_name: string;
  address_raw: string;
  complement: string;
  latitude: number | null;
  longitude: number | null;
  items_json: string;
  notes: string;
  is_paid: number;
  payment_method: PaymentMethodType;
  amount_cents: number | null;
  change_for_cents: number | null;
  photo_uri: string | null;
  sequence_order: number;
  status: StopStatus;
  completed_at: string | null;
}

function mapStopRowToDomain(row: StopRow): DeliveryStop {
  const coords =
    row.latitude !== null && row.longitude !== null
      ? Coordinates.create(row.latitude, row.longitude)
      : null;

  if (row.type === "STORE_RETURN") {
    return DeliveryStop.createStoreReturn(
      row.id,
      row.sequence_order,
      coords ?? undefined,
      row.status,
      row.completed_at
    );
  }

  let items: string[] = [];
  try {
    const parsed = JSON.parse(row.items_json);
    if (Array.isArray(parsed)) items = parsed.map(String);
  } catch {
    items = ["Itens conforme notinha"];
  }

  const payment =
    row.is_paid === 1
      ? PaymentInfo.paid()
      : PaymentInfo.chargeOnDelivery({
          method: row.payment_method === "ONLINE" ? "OTHER" : row.payment_method,
          amountCents: row.amount_cents,
          changeForCents: row.change_for_cents,
        });

  return DeliveryStop.createCustomerStop({
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    address: DeliveryAddress.create(row.address_raw, row.complement),
    coordinates: coords,
    itemsSummary: items,
    notes: row.notes,
    payment,
    photoUri: row.photo_uri ?? undefined,
    sequenceOrder: row.sequence_order,
    status: row.status,
    completedAt: row.completed_at,
  });
}

export class SqliteDeliveryBatchRepository implements IDeliveryBatchRepository {
  private async hydrateBatch(batchRow: BatchRow): Promise<DeliveryBatch> {
    const db = await getSqliteDb();
    const stopRows = await db.getAllAsync<StopRow>(
      `SELECT * FROM delivery_stops WHERE batch_id = ? ORDER BY sequence_order ASC`,
      [batchRow.id]
    );

    let polyline: [number, number][] = [];
    try {
      const parsed = JSON.parse(batchRow.route_polyline_json);
      if (Array.isArray(parsed)) polyline = parsed;
    } catch {
      polyline = [];
    }

    return DeliveryBatch.restore({
      id: batchRow.id,
      courierId: batchRow.courier_id,
      status: batchRow.status,
      stops: stopRows.map(mapStopRowToDomain),
      routePolyline: polyline,
      totalDistanceKm: batchRow.total_distance_km,
      totalDurationMinutes: batchRow.total_duration_min,
      createdAt: batchRow.created_at,
      completedAt: batchRow.completed_at,
    });
  }

  async getActiveBatch(courierId: string): Promise<DeliveryBatch | null> {
    const db = await getSqliteDb();
    const row = await db.getFirstAsync<BatchRow>(
      `SELECT * FROM delivery_batches
       WHERE courier_id = ? AND status != 'COMPLETED'
       ORDER BY created_at DESC LIMIT 1`,
      [courierId]
    );
    if (!row) return null;
    return this.hydrateBatch(row);
  }

  async saveBatch(batch: DeliveryBatch): Promise<void> {
    const db = await getSqliteDb();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT OR REPLACE INTO delivery_batches
          (id, courier_id, status, route_polyline_json, total_distance_km, total_duration_min, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          batch.id,
          batch.courierId,
          batch.status,
          JSON.stringify(batch.routePolyline),
          batch.totalDistanceKm,
          batch.totalDurationMinutes,
          batch.createdAt,
          batch.completedAt,
        ]
      );

      await db.runAsync(`DELETE FROM delivery_stops WHERE batch_id = ?`, [batch.id]);

      for (const stop of batch.stops) {
        await db.runAsync(
          `INSERT INTO delivery_stops (
            id, batch_id, type, order_number, customer_name, address_raw, complement,
            latitude, longitude, items_json, notes, is_paid, payment_method,
            amount_cents, change_for_cents, photo_uri, sequence_order, status, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            stop.id,
            batch.id,
            stop.type,
            stop.orderNumber,
            stop.customerName,
            stop.address.raw,
            stop.address.complement,
            stop.coordinates?.latitude ?? null,
            stop.coordinates?.longitude ?? null,
            JSON.stringify(stop.itemsSummary),
            stop.notes,
            stop.payment.isPaid ? 1 : 0,
            stop.payment.method,
            stop.payment.amountCents,
            stop.payment.changeForCents,
            stop.photoUri,
            stop.sequenceOrder,
            stop.status,
            stop.completedAt,
          ]
        );
      }
    });
  }

  async getRecentCompletedBatches(courierId: string, limit = 10): Promise<DeliveryBatch[]> {
    const db = await getSqliteDb();
    const rows = await db.getAllAsync<BatchRow>(
      `SELECT * FROM delivery_batches
       WHERE courier_id = ? AND status = 'COMPLETED'
       ORDER BY completed_at DESC LIMIT ?`,
      [courierId, limit]
    );
    const hydrated: DeliveryBatch[] = [];
    for (const r of rows) {
      hydrated.push(await this.hydrateBatch(r));
    }
    return hydrated;
  }

  async deleteBatch(batchId: string): Promise<void> {
    const db = await getSqliteDb();
    await db.runAsync(`DELETE FROM delivery_batches WHERE id = ?`, [batchId]);
  }
}
