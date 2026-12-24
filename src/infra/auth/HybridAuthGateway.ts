import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Company } from "../../domain/entities/Company";
import {
  AccountStatus,
  GpsAppPreference,
  ThemeMode,
  UserAccount,
  UserRole,
} from "../../domain/entities/UserAccount";
import {
  AdminCreateCourierInput,
  IAuthGateway,
  LgpdPersonalDataExport,
  RegisterCompanyAdminInput,
  RegisterCourierRequestInput,
  SignInInput,
  UpdateCourierPreferencesInput,
} from "../../domain/repositories/IAuthGateway";
import { ICompanyRepository } from "../../domain/repositories/ICompanyRepository";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { Email } from "../../domain/value-objects/Email";
import { getSqliteDb } from "../db/sqliteClient";
import { getSupabaseClient } from "../supabase/supabaseClient";

const ACTIVE_SESSION_KEY = "rotasync_active_courier_id";
const PASSWORD_PEPPER = "RotaSync@MultiTenantV2";

interface CourierRow {
  id: string;
  company_id: string | null;
  username: string;
  email: string;
  password_hash: string;
  role: string;
  status: string;
  theme_preference: string;
  preferred_gps: string;
  biometric_enabled: number;
  lgpd_accepted_at: string | null;
  created_at: string;
}

async function hashPassword(password: string, emailLower: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${emailLower}::${password}::${PASSWORD_PEPPER}`
  );
}

function mapRowToUser(row: CourierRow): UserAccount {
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

export class HybridAuthGateway implements IAuthGateway {
  constructor(private readonly companyRepository: ICompanyRepository) {}

  async registerCompanyAdmin(
    input: RegisterCompanyAdminInput
  ): Promise<{ user: UserAccount; company: Company }> {
    const email = Email.create(input.email);
    const username = input.username.trim();
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    const companyId = `comp-${Crypto.randomUUID().slice(0, 12)}`;
    const inviteCode = Company.generateInviteCode(input.companyName);
    const createdAt = new Date().toISOString();

    const company = Company.create({
      id: companyId,
      name: input.companyName,
      businessType: input.businessType,
      inviteCode,
      baseAddress: DeliveryAddress.create(input.baseAddressRaw, "", {
        city: input.defaultCity,
        state: input.defaultState,
      }),
      baseCoordinates: input.baseCoordinates,
      defaultCity: input.defaultCity,
      defaultState: input.defaultState,
      createdAt,
    });

    let userId = Crypto.randomUUID();

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: email.value,
        password: input.password,
        options: {
          data: {
            username,
            company_id: companyId,
            role: "ADMIN",
            status: "APPROVED",
          },
        },
      });
      if (error) {
        throw new Error(error.message);
      }
      if (data.user) {
        userId = data.user.id;
      }
      if (data.session) {
        await this.companyRepository.saveCompany(company);
        await supabase
          .from("courier_profiles")
          .upsert({
            id: userId,
            company_id: companyId,
            username,
            email: email.value,
            role: "ADMIN",
            status: "APPROVED",
            theme_preference: "dark",
            preferred_gps: "google_maps",
            biometric_enabled: false,
            lgpd_accepted_at: createdAt,
          })
          .then(
            () => undefined,
            () => undefined
          );
      }
    }

    const existing = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
      [email.value, username]
    );
    if (existing && !supabase) {
      throw new Error("Já existe uma conta cadastrada com este e-mail ou nome de usuário.");
    }

    await this.companyRepository.saveCompany(company);

    const passwordHash = await hashPassword(input.password, email.value);
    await db.runAsync(
      `INSERT OR REPLACE INTO couriers
        (id, company_id, username, email, password_hash, role, status, theme_preference, preferred_gps, biometric_enabled, lgpd_accepted_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'ADMIN', 'APPROVED', 'dark', 'google_maps', 0, ?, ?)`,
      [userId, companyId, username, email.value, passwordHash, createdAt, createdAt]
    );

    await SecureStore.setItemAsync(ACTIVE_SESSION_KEY, userId);

    const user = UserAccount.create({
      id: userId,
      companyId,
      username,
      email,
      role: "ADMIN",
      status: "APPROVED",
      lgpdAcceptedAt: createdAt,
      createdAt,
    });

    return { user, company };
  }

  async registerCourierRequest(
    input: RegisterCourierRequestInput
  ): Promise<{ user: UserAccount; company: Company }> {
    const company = await this.companyRepository.getCompanyByInviteCode(
      input.companyInviteCode
    );
    if (!company) {
      throw new Error(
        "Código da empresa não encontrado. Peça o código correto ao administrador da loja."
      );
    }

    const email = Email.create(input.email);
    const username = input.username.trim();
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();
    const createdAt = new Date().toISOString();

    let userId = Crypto.randomUUID();

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: email.value,
        password: input.password,
        options: {
          data: {
            username,
            company_id: company.id,
            role: "COURIER",
            status: "PENDING_APPROVAL",
          },
        },
      });
      if (error) {
        throw new Error(error.message);
      }
      if (data.user) {
        userId = data.user.id;
      }
      if (data.session) {
        await supabase
          .from("courier_profiles")
          .upsert({
            id: userId,
            company_id: company.id,
            username,
            email: email.value,
            role: "COURIER",
            status: "PENDING_APPROVAL",
            theme_preference: "dark",
            preferred_gps: "google_maps",
            biometric_enabled: false,
            lgpd_accepted_at: createdAt,
          })
          .then(
            () => undefined,
            () => undefined
          );
      }
    }

    const existing = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
      [email.value, username]
    );
    if (existing && !supabase) {
      throw new Error("Já existe um entregador cadastrado com este e-mail ou nome de usuário.");
    }

    const passwordHash = await hashPassword(input.password, email.value);
    await db.runAsync(
      `INSERT OR REPLACE INTO couriers
        (id, company_id, username, email, password_hash, role, status, theme_preference, preferred_gps, biometric_enabled, lgpd_accepted_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'COURIER', 'PENDING_APPROVAL', 'dark', 'google_maps', 0, ?, ?)`,
      [userId, company.id, username, email.value, passwordHash, createdAt, createdAt]
    );

    await SecureStore.setItemAsync(ACTIVE_SESSION_KEY, userId);

    const user = UserAccount.create({
      id: userId,
      companyId: company.id,
      username,
      email,
      role: "COURIER",
      status: "PENDING_APPROVAL",
      lgpdAcceptedAt: createdAt,
      createdAt,
    });

    return { user, company };
  }

  async adminCreateCourier(input: AdminCreateCourierInput): Promise<UserAccount> {
    const email = Email.create(input.email);
    const username = input.username.trim();
    const db = await getSqliteDb();
    const createdAt = new Date().toISOString();

    const existing = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
      [email.value, username]
    );
    if (existing) {
      throw new Error("Já existe um usuário com este e-mail ou nome de usuário.");
    }

    const userId = Crypto.randomUUID();
    const passwordHash = await hashPassword(input.password, email.value);

    await db.runAsync(
      `INSERT INTO couriers
        (id, company_id, username, email, password_hash, role, status, theme_preference, preferred_gps, biometric_enabled, lgpd_accepted_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'COURIER', 'APPROVED', 'dark', 'google_maps', 0, ?, ?)`,
      [userId, input.companyId, username, email.value, passwordHash, createdAt, createdAt]
    );

    return UserAccount.create({
      id: userId,
      companyId: input.companyId,
      username,
      email,
      role: "COURIER",
      status: "APPROVED",
      lgpdAcceptedAt: createdAt,
      createdAt,
    });
  }

  async signIn(input: SignInInput): Promise<UserAccount> {
    const cleanIdentifier = input.identifier.trim();
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      let emailToLogin = cleanIdentifier;
      if (!cleanIdentifier.includes("@")) {
        const localMatch = await db.getFirstAsync<CourierRow>(
          `SELECT * FROM couriers WHERE LOWER(username) = LOWER(?) LIMIT 1`,
          [cleanIdentifier]
        );
        if (localMatch?.email) {
          emailToLogin = localMatch.email;
        }
      }

      if (emailToLogin.includes("@")) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailToLogin,
          password: input.password,
        });

        if (!error && data.user) {
          const { data: profile } = await supabase
            .from("courier_profiles")
            .select("*")
            .eq("id", data.user.id)
            .maybeSingle();

          const localFallback = await db.getFirstAsync<CourierRow>(
            `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
            [data.user.id]
          );

          const username =
            profile?.username ??
            localFallback?.username ??
            (data.user.user_metadata?.username as string | undefined) ??
            data.user.email?.split("@")[0] ??
            "Usuário";
          const email = Email.create(data.user.email ?? emailToLogin);
          const companyId =
            profile?.company_id ??
            localFallback?.company_id ??
            (data.user.user_metadata?.company_id as string | undefined) ??
            null;
          const role: UserRole =
            (profile?.role ?? localFallback?.role ?? data.user.user_metadata?.role) ===
            "ADMIN"
              ? "ADMIN"
              : "COURIER";
          const status: AccountStatus =
            (profile?.status as AccountStatus) ??
            (localFallback?.status as AccountStatus) ??
            (role === "ADMIN" ? "APPROVED" : "PENDING_APPROVAL");
          const theme: ThemeMode =
            profile?.theme_preference === "light" ? "light" : "dark";
          const gps: GpsAppPreference =
            profile?.preferred_gps === "waze" ? "waze" : "google_maps";
          const bio = Boolean(profile?.biometric_enabled);
          const lgpdAcceptedAt =
            profile?.lgpd_accepted_at ??
            localFallback?.lgpd_accepted_at ??
            new Date().toISOString();

          const passwordHash = await hashPassword(input.password, email.value);
          await db.runAsync(
            `INSERT OR REPLACE INTO couriers
              (id, company_id, username, email, password_hash, role, status, theme_preference, preferred_gps, biometric_enabled, lgpd_accepted_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              data.user.id,
              companyId,
              username,
              email.value,
              passwordHash,
              role,
              status,
              theme,
              gps,
              bio ? 1 : 0,
              lgpdAcceptedAt,
              data.user.created_at ?? new Date().toISOString(),
            ]
          );

          await SecureStore.setItemAsync(ACTIVE_SESSION_KEY, data.user.id);
          return UserAccount.create({
            id: data.user.id,
            companyId,
            username,
            email,
            role,
            status,
            themePreference: theme,
            preferredGps: gps,
            biometricEnabled: bio,
            lgpdAcceptedAt,
          });
        }

        // Permite contas locais criadas offline pelo ADM no mesmo aparelho ou queda momentânea de rede;
        // recusa se não existir localmente ou se o Supabase rejeitou explicitamente a senha!
        if (error) {
          const isOfflineOrUnconfirmed =
            /email not confirmed|network|fetch|timeout|failed/i.test(error.message);
          if (!isOfflineOrUnconfirmed) {
            const localRow = await db.getFirstAsync<CourierRow>(
              `SELECT * FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
              [cleanIdentifier, cleanIdentifier]
            );
            // Se não existir conta local válida com a senha correta, rejeita
            if (!localRow) {
              throw new Error("E-mail/usuário ou senha incorretos ou conta removida.");
            }
            const expectedHash = await hashPassword(input.password, localRow.email.toLowerCase());
            if (localRow.password_hash !== expectedHash) {
              throw new Error("E-mail/usuário ou senha incorretos.");
            }
          }
        }
      }
    }

    const row = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
      [cleanIdentifier, cleanIdentifier]
    );

    if (!row) {
      throw new Error("Conta não encontrada. Confira o usuário/e-mail ou crie sua conta.");
    }

    const expectedHash = await hashPassword(input.password, row.email.toLowerCase());
    if (row.password_hash !== expectedHash) {
      throw new Error("Senha incorreta. Tente novamente.");
    }

    await SecureStore.setItemAsync(ACTIVE_SESSION_KEY, row.id);
    return mapRowToUser(row);
  }

  async signOut(): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    await SecureStore.deleteItemAsync(ACTIVE_SESSION_KEY);
  }

  async getCurrentCourier(): Promise<UserAccount | null> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    const storedId = await SecureStore.getItemAsync(ACTIVE_SESSION_KEY);

    if (supabase) {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user?.id ?? storedId;
      if (uid) {
        // Sincroniza status atualizado (ex.: quando ADM aprova um entregador pendente!)
        const { data: remoteProfile } = await supabase
          .from("courier_profiles")
          .select("*")
          .eq("id", uid)
          .maybeSingle();
        if (remoteProfile) {
          await db
            .runAsync(
              `UPDATE couriers SET status = ?, role = ?, company_id = ? WHERE id = ?`,
              [remoteProfile.status, remoteProfile.role, remoteProfile.company_id, uid]
            )
            .catch(() => undefined);
        }
      }
    }

    if (!storedId) return null;

    const row = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
      [storedId]
    );
    return row ? mapRowToUser(row) : null;
  }

  async updatePreferences(input: UpdateCourierPreferencesInput): Promise<UserAccount> {
    const db = await getSqliteDb();
    const existing = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
      [input.courierId]
    );
    if (!existing) {
      throw new Error("Perfil não encontrado.");
    }

    const nextTheme = input.themePreference ?? existing.theme_preference;
    const nextGps = input.preferredGps ?? existing.preferred_gps;
    const nextBio =
      input.biometricEnabled !== undefined
        ? input.biometricEnabled
          ? 1
          : 0
        : existing.biometric_enabled;

    await db.runAsync(
      `UPDATE couriers
       SET theme_preference = ?, preferred_gps = ?, biometric_enabled = ?
       WHERE id = ?`,
      [nextTheme, nextGps, nextBio, input.courierId]
    );

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("courier_profiles")
        .update({
          theme_preference: nextTheme,
          preferred_gps: nextGps,
          biometric_enabled: nextBio === 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.courierId)
        .then(
          () => undefined,
          () => undefined
        );
    }

    const updated = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
      [input.courierId]
    );
    return mapRowToUser(updated!);
  }

  async deleteAccount(courierId: string): Promise<void> {
    const db = await getSqliteDb();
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
      await supabase
        .from("delivery_batches")
        .delete()
        .eq("user_id", courierId)
        .then(
          () => undefined,
          () => undefined
        );
      await supabase
        .from("courier_profiles")
        .delete()
        .eq("id", courierId)
        .then(
          () => undefined,
          () => undefined
        );
      await supabase.auth.signOut().catch(() => undefined);
    }

    await db.runAsync(`DELETE FROM courier_live_locations WHERE courier_id = ?`, [courierId]);
    await db.runAsync(`DELETE FROM delivery_batches WHERE courier_id = ?`, [courierId]);
    await db.runAsync(`DELETE FROM couriers WHERE id = ?`, [courierId]);
    await SecureStore.deleteItemAsync(ACTIVE_SESSION_KEY);
  }

  async exportPersonalData(courierId: string): Promise<LgpdPersonalDataExport> {
    const db = await getSqliteDb();
    const row = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
      [courierId]
    );
    if (!row) {
      throw new Error("Usuário não encontrado.");
    }
    const company = row.company_id
      ? await this.companyRepository.getCompanyById(row.company_id)
      : null;

    const batchCountRow = await db.getFirstAsync<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM delivery_batches WHERE courier_id = ?`,
      [courierId]
    );

    return {
      exportedAt: new Date().toISOString(),
      user: {
        id: row.id,
        username: row.username,
        email: row.email,
        role: row.role,
        status: row.status,
        lgpdAcceptedAt: row.lgpd_accepted_at,
        createdAt: row.created_at,
      },
      company: company
        ? {
            id: company.id,
            name: company.name,
            baseAddress: company.baseAddress.raw,
          }
        : null,
      batchesCount: batchCountRow?.cnt ?? 0,
      note: "Relatório gerado conforme Art. 18 da LGPD (Lei nº 13.709/2018). A localização GPS em tempo real não é armazenada em histórico permanente.",
    };
  }
}
