import { APP_PLATFORM } from "../../domain/constants/defaults";
import { CourierMetricsSummary } from "../../domain/entities/CourierTelemetry";
import { BatchStatus, DeliveryBatch } from "../../domain/entities/DeliveryBatch";
import { DeliveryStop, StopStatus, StopType } from "../../domain/entities/DeliveryStop";
import { IDeliveryBatchRepository } from "../../domain/repositories/IDeliveryBatchRepository";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { PaymentInfo, PaymentMethodType } from "../../domain/value-objects/PaymentInfo";
import { getSupabaseClient } from "../supabase/supabaseClient";
import { getSqliteDb } from "./sqliteClient";

interface BatchRow {
  id: string;
  company_id: string;
  courier_id: string;
  courier_name: string;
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
      {
        name: row.customer_name || "Base da Empresa",
        baseAddress: DeliveryAddress.create(row.address_raw, row.complement),
        baseCoordinates: coords ?? APP_PLATFORM.fallbackMapCenter,
        defaultCity: "",
        defaultState: "",
      },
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
      companyId: batchRow.company_id,
      courierId: batchRow.courier_id,
      courierName: batchRow.courier_name,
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
          (id, company_id, courier_id, courier_name, status, route_polyline_json, total_distance_km, total_duration_min, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          batch.id,
          batch.companyId,
          batch.courierId,
          batch.courierName,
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

    // Sincronização assíncrona com Supabase para visibilidade em tempo real no Painel ADM
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("delivery_batches")
        .upsert({
          id: batch.id,
          company_id: batch.companyId,
          user_id: batch.courierId,
          courier_name: batch.courierName,
          status: batch.status,
          total_distance_km: batch.totalDistanceKm,
          total_duration_min: batch.totalDurationMinutes,
          created_at: batch.createdAt,
          completed_at: batch.completedAt,
        })
        .then(
          () => undefined,
          () => undefined
        );

      if (batch.stops.length > 0) {
        await supabase
          .from("delivery_stops")
          .upsert(
            batch.stops.map((stop) => ({
              id: stop.id,
              batch_id: batch.id,
              company_id: batch.companyId,
              user_id: batch.courierId,
              type: stop.type,
              order_number: stop.orderNumber,
              customer_name: stop.customerName,
              address_raw: stop.address.raw,
              complement: stop.address.complement,
              latitude: stop.coordinates?.latitude ?? null,
              longitude: stop.coordinates?.longitude ?? null,
              items_json: [...stop.itemsSummary],
              notes: stop.notes,
              is_paid: stop.payment.isPaid,
              payment_method: stop.payment.method,
              amount_cents: stop.payment.amountCents,
              change_for_cents: stop.payment.changeForCents,
              sequence_order: stop.sequenceOrder,
              status: stop.status,
              completed_at: stop.completedAt,
            }))
          )
          .then(
            () => undefined,
            () => undefined
          );
      }
    }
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

  async listCompanyBatches(companyId: string, limit = 30): Promise<DeliveryBatch[]> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data: remoteBatches } = await supabase
        .from("delivery_batches")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (Array.isArray(remoteBatches) && remoteBatches.length > 0) {
        const batchIds = remoteBatches.map((b) => b.id);
        const { data: remoteStops } = await supabase
          .from("delivery_stops")
          .select("*")
          .in("batch_id", batchIds)
          .order("sequence_order", { ascending: true });

        const stopsByBatch = new Map<string, DeliveryStop[]>();
        for (const s of remoteStops ?? []) {
          const stop = mapStopRowToDomain({
            id: s.id,
            batch_id: s.batch_id,
            type: s.type,
            order_number: s.order_number ?? "",
            customer_name: s.customer_name ?? "",
            address_raw: s.address_raw,
            complement: s.complement ?? "",
            latitude: s.latitude ?? null,
            longitude: s.longitude ?? null,
            items_json: JSON.stringify(s.items_json ?? []),
            notes: s.notes ?? "",
            is_paid: s.is_paid ? 1 : 0,
            payment_method: s.payment_method ?? "OTHER",
            amount_cents: s.amount_cents ?? null,
            change_for_cents: s.change_for_cents ?? null,
            photo_uri: s.foto_path ?? null,
            sequence_order: s.sequence_order ?? 0,
            status: s.status ?? "PENDING",
            completed_at: s.completed_at ?? null,
          });
          const list = stopsByBatch.get(s.batch_id) ?? [];
          list.push(stop);
          stopsByBatch.set(s.batch_id, list);
        }

        return remoteBatches.map((b) =>
          DeliveryBatch.restore({
            id: b.id,
            companyId: b.company_id,
            courierId: b.user_id,
            courierName: b.courier_name ?? "",
            status: b.status as BatchStatus,
            stops: stopsByBatch.get(b.id) ?? [],
            totalDistanceKm: Number(b.total_distance_km ?? 0),
            totalDurationMinutes: Number(b.total_duration_min ?? 0),
            createdAt: b.created_at,
            completedAt: b.completed_at,
          })
        );
      }
    }

    const rows = await db.getAllAsync<BatchRow>(
      `SELECT * FROM delivery_batches
       WHERE company_id = ?
       ORDER BY created_at DESC LIMIT ?`,
      [companyId, limit]
    );
    const hydrated: DeliveryBatch[] = [];
    for (const r of rows) {
      hydrated.push(await this.hydrateBatch(r));
    }
    return hydrated;
  }

  async getCompanyCourierMetrics(companyId: string): Promise<CourierMetricsSummary[]> {
    const batches = await this.listCompanyBatches(companyId, 200);
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const map = new Map<string, CourierMetricsSummary>();

    for (const batch of batches) {
      const entry = map.get(batch.courierId) ?? {
        courierId: batch.courierId,
        username: batch.courierName || "Entregador",
        email: "",
        status: "APPROVED" as const,
        deliveriesToday: 0,
        deliveriesTotal: 0,
        completedBatchesTotal: 0,
        totalDistanceKm: 0,
        isCurrentlyOnRoute: false,
        lastActivityAt: null,
      };

      const completedStops = batch.customerStops.filter((s) => s.status === "COMPLETED");
      entry.deliveriesTotal += completedStops.length;
      entry.deliveriesToday += completedStops.filter((s) =>
        (s.completedAt ?? batch.completedAt ?? batch.createdAt).startsWith(todayPrefix)
      ).length;

      if (batch.status === "COMPLETED") {
        entry.completedBatchesTotal += 1;
        entry.totalDistanceKm = Number(
          (entry.totalDistanceKm + batch.totalDistanceKm).toFixed(1)
        );
      }
      if (batch.status === "IN_PROGRESS") {
        entry.isCurrentlyOnRoute = true;
      }

      const candidateTs = batch.completedAt ?? batch.createdAt;
      if (!entry.lastActivityAt || candidateTs > entry.lastActivityAt) {
        entry.lastActivityAt = candidateTs;
      }

      map.set(batch.courierId, entry);
    }

    return [...map.values()];
  }

  async deleteBatch(batchId: string): Promise<void> {
    const db = await getSqliteDb();
    await db.runAsync(`DELETE FROM delivery_batches WHERE id = ?`, [batchId]);
  }
}
