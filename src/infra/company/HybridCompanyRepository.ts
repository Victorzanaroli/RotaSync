import { BusinessSegment, Company } from "../../domain/entities/Company";
import { AccountStatus, UserAccount, UserRole } from "../../domain/entities/UserAccount";
import { ICompanyRepository } from "../../domain/repositories/ICompanyRepository";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { Email } from "../../domain/value-objects/Email";
import { getSqliteDb } from "../db/sqliteClient";
import { getSupabaseClient } from "../supabase/supabaseClient";

interface CompanyRow {
  id: string;
  name: string;
  business_type: string;
  invite_code: string;
  base_address_raw: string;
  base_lat: number;
  base_lng: number;
  default_city: string;
  default_state: string;
  created_at: string;
}

interface UserRow {
  id: string;
  company_id: string | null;
  username: string;
  email: string;
  role: string;
  status: string;
  theme_preference: string;
  preferred_gps: string;
  biometric_enabled: number;
  lgpd_accepted_at: string | null;
  created_at: string;
}

function mapCompanyRow(row: CompanyRow): Company {
  return Company.create({
    id: row.id,
    name: row.name,
    businessType: (row.business_type as BusinessSegment) || "Pizzaria",
    inviteCode: row.invite_code,
    baseAddress: DeliveryAddress.create(row.base_address_raw, "", {
      city: row.default_city,
      state: row.default_state,
    }),
    baseCoordinates: Coordinates.create(row.base_lat, row.base_lng),
    defaultCity: row.default_city,
    defaultState: row.default_state,
    createdAt: row.created_at,
  });
}

function mapUserRow(row: UserRow): UserAccount {
  return UserAccount.create({
    id: row.id,
    companyId: row.company_id,
    username: row.username,
    email: Email.create(row.email),
    role: row.role === "ADMIN" ? ("ADMIN" as UserRole) : "COURIER",
    status: (row.status as AccountStatus) || "APPROVED",
    themePreference: row.theme_preference === "light" ? "light" : "dark",
    preferredGps: row.preferred_gps === "waze" ? "waze" : "google_maps",
    biometricEnabled: row.biometric_enabled === 1,
    lgpdAcceptedAt: row.lgpd_accepted_at,
    createdAt: row.created_at,
  });
}

export class HybridCompanyRepository implements ICompanyRepository {
  async getCompanyById(companyId: string): Promise<Company | null> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data } = await supabase
        .from("companies")
        .select("*")
        .eq("id", companyId)
        .maybeSingle();

      if (data) {
        const company = mapCompanyRow(data as CompanyRow);
        await this.saveLocalCompany(company);
        return company;
      }
    }

    const row = await db.getFirstAsync<CompanyRow>(
      `SELECT * FROM companies WHERE id = ? LIMIT 1`,
      [companyId]
    );
    return row ? mapCompanyRow(row) : null;
  }

  async getCompanyByInviteCode(inviteCode: string): Promise<Company | null> {
    const cleanCode = inviteCode.trim().toUpperCase();
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data } = await supabase.rpc("lookup_company_by_invite_code", {
        p_invite_code: cleanCode,
      });
      const first = Array.isArray(data) ? data[0] : data;
      if (first?.id) {
        const company = mapCompanyRow({
          ...first,
          created_at: new Date().toISOString(),
        } as CompanyRow);
        await this.saveLocalCompany(company);
        return company;
      }
    }

    const row = await db.getFirstAsync<CompanyRow>(
      `SELECT * FROM companies WHERE UPPER(invite_code) = ? LIMIT 1`,
      [cleanCode]
    );
    return row ? mapCompanyRow(row) : null;
  }

  private async saveLocalCompany(company: Company): Promise<void> {
    const db = await getSqliteDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO companies
        (id, name, business_type, invite_code, base_address_raw, base_lat, base_lng, default_city, default_state, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        company.id,
        company.name,
        company.businessType,
        company.inviteCode,
        company.baseAddress.raw,
        company.baseCoordinates.latitude,
        company.baseCoordinates.longitude,
        company.defaultCity,
        company.defaultState,
        company.createdAt,
      ]
    );
  }

  async saveCompany(company: Company): Promise<void> {
    await this.saveLocalCompany(company);

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("companies")
        .upsert({
          id: company.id,
          name: company.name,
          business_type: company.businessType,
          invite_code: company.inviteCode,
          base_address_raw: company.baseAddress.raw,
          base_lat: company.baseCoordinates.latitude,
          base_lng: company.baseCoordinates.longitude,
          default_city: company.defaultCity,
          default_state: company.defaultState,
          updated_at: new Date().toISOString(),
        })
        .then(
          () => undefined,
          () => undefined
        );
    }
  }

  async listCompanyCouriers(companyId: string): Promise<UserAccount[]> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data } = await supabase
        .from("courier_profiles")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });

      if (Array.isArray(data) && data.length > 0) {
        return data.map((row) =>
          UserAccount.create({
            id: row.id,
            companyId: row.company_id,
            username: row.username,
            email: Email.create(row.email),
            role: row.role === "ADMIN" ? "ADMIN" : "COURIER",
            status: (row.status as AccountStatus) || "PENDING_APPROVAL",
            themePreference: row.theme_preference === "light" ? "light" : "dark",
            preferredGps: row.preferred_gps === "waze" ? "waze" : "google_maps",
            biometricEnabled: Boolean(row.biometric_enabled),
            lgpdAcceptedAt: row.lgpd_accepted_at,
            createdAt: row.created_at,
          })
        );
      }
    }

    const rows = await db.getAllAsync<UserRow>(
      `SELECT * FROM couriers WHERE company_id = ? ORDER BY created_at DESC`,
      [companyId]
    );
    return rows.map(mapUserRow);
  }

  async updateCourierStatus(
    companyId: string,
    courierId: string,
    status: AccountStatus
  ): Promise<UserAccount> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    await db.runAsync(
      `UPDATE couriers SET status = ? WHERE id = ? AND company_id = ?`,
      [status, courierId, companyId]
    );

    if (supabase) {
      const { data } = await supabase
        .from("courier_profiles")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", courierId)
        .eq("company_id", companyId)
        .select("*")
        .maybeSingle();

      if (data) {
        return UserAccount.create({
          id: data.id,
          companyId: data.company_id,
          username: data.username,
          email: Email.create(data.email),
          role: data.role === "ADMIN" ? "ADMIN" : "COURIER",
          status: data.status as AccountStatus,
          themePreference: data.theme_preference === "light" ? "light" : "dark",
          preferredGps: data.preferred_gps === "waze" ? "waze" : "google_maps",
          biometricEnabled: Boolean(data.biometric_enabled),
          lgpdAcceptedAt: data.lgpd_accepted_at,
          createdAt: data.created_at,
        });
      }
    }

    const updated = await db.getFirstAsync<UserRow>(
      `SELECT * FROM couriers WHERE id = ? AND company_id = ? LIMIT 1`,
      [courierId, companyId]
    );
    if (!updated) {
      throw new Error("Entregador não encontrado nesta empresa.");
    }
    return mapUserRow(updated);
  }

  async removeCourierFromCompany(companyId: string, courierId: string): Promise<void> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    await db.runAsync(
      `DELETE FROM couriers WHERE id = ? AND company_id = ? AND role = 'COURIER'`,
      [courierId, companyId]
    );

    if (supabase) {
      await supabase
        .from("courier_profiles")
        .delete()
        .eq("id", courierId)
        .eq("company_id", companyId)
        .eq("role", "COURIER")
        .then(
          () => undefined,
          () => undefined
        );
    }
  }
}
