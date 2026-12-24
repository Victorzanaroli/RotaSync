import { CourierLiveStatus } from "../../domain/entities/CourierTelemetry";
import { ITelemetryRepository } from "../../domain/repositories/ITelemetryRepository";
import { getSqliteDb } from "../db/sqliteClient";
import { getSupabaseClient } from "../supabase/supabaseClient";

interface LiveRow {
  courier_id: string;
  company_id: string;
  username: string;
  is_on_route: number | boolean;
  latitude: number | null;
  longitude: number | null;
  active_batch_id: string | null;
  active_progress_label: string;
  current_destination_address: string;
  completed_stops_in_batch: number;
  total_stops_in_batch: number;
  updated_at: string;
}

function mapLiveRow(row: LiveRow): CourierLiveStatus {
  return {
    courierId: row.courier_id,
    companyId: row.company_id,
    username: row.username,
    isOnRoute: row.is_on_route === 1 || row.is_on_route === true,
    latitude: row.latitude,
    longitude: row.longitude,
    activeBatchId: row.active_batch_id,
    activeProgressLabel: row.active_progress_label,
    currentDestinationAddress: row.current_destination_address,
    completedStopsInBatch: row.completed_stops_in_batch,
    totalStopsInBatch: row.total_stops_in_batch,
    updatedAt: row.updated_at,
  };
}

export class HybridTelemetryRepository implements ITelemetryRepository {
  async publishCourierLiveStatus(status: CourierLiveStatus): Promise<void> {
    const db = await getSqliteDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO courier_live_locations (
        courier_id, company_id, username, is_on_route, latitude, longitude,
        active_batch_id, active_progress_label, current_destination_address,
        completed_stops_in_batch, total_stops_in_batch, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        status.courierId,
        status.companyId,
        status.username,
        status.isOnRoute ? 1 : 0,
        status.latitude,
        status.longitude,
        status.activeBatchId,
        status.activeProgressLabel,
        status.currentDestinationAddress,
        status.completedStopsInBatch,
        status.totalStopsInBatch,
        status.updatedAt,
      ]
    );

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("courier_live_locations")
        .upsert({
          courier_id: status.courierId,
          company_id: status.companyId,
          username: status.username,
          is_on_route: status.isOnRoute,
          latitude: status.latitude,
          longitude: status.longitude,
          active_batch_id: status.activeBatchId,
          active_progress_label: status.activeProgressLabel,
          current_destination_address: status.currentDestinationAddress,
          completed_stops_in_batch: status.completedStopsInBatch,
          total_stops_in_batch: status.totalStopsInBatch,
          updated_at: status.updatedAt,
        })
        .then(
          () => undefined,
          () => undefined
        );
    }
  }

  async clearCourierLiveStatus(courierId: string): Promise<void> {
    const db = await getSqliteDb();
    await db.runAsync(`DELETE FROM courier_live_locations WHERE courier_id = ?`, [
      courierId,
    ]);

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("courier_live_locations")
        .delete()
        .eq("courier_id", courierId)
        .then(
          () => undefined,
          () => undefined
        );
    }
  }

  async listCompanyLiveCouriers(companyId: string): Promise<CourierLiveStatus[]> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data } = await supabase
        .from("courier_live_locations")
        .select("*")
        .eq("company_id", companyId)
        .eq("is_on_route", true);

      if (Array.isArray(data) && data.length > 0) {
        return data.map((r) => mapLiveRow(r as LiveRow));
      }
    }

    const rows = await db.getAllAsync<LiveRow>(
      `SELECT * FROM courier_live_locations WHERE company_id = ? AND is_on_route = 1`,
      [companyId]
    );
    return rows.map(mapLiveRow);
  }
}
