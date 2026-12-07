import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Courier, GpsAppPreference, ThemeMode } from "../../domain/entities/Courier";
import {
  IAuthGateway,
  SignInInput,
  SignUpInput,
  UpdateCourierPreferencesInput,
} from "../../domain/repositories/IAuthGateway";
import { Email } from "../../domain/value-objects/Email";
import { getSqliteDb } from "../db/sqliteClient";
import { getSupabaseClient } from "../supabase/supabaseClient";

const ACTIVE_SESSION_KEY = "rotasync_active_courier_id";
const PASSWORD_PEPPER = "RotaSync@DivinoSabor2015";

interface CourierRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  theme_preference: string;
  preferred_gps: string;
  biometric_enabled: number;
  created_at: string;
}

async function hashPassword(password: string, emailLower: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${emailLower}::${password}::${PASSWORD_PEPPER}`
  );
}

function mapRowToCourier(row: CourierRow): Courier {
  return Courier.create({
    id: row.id,
    username: row.username,
    email: Email.create(row.email),
    themePreference: row.theme_preference === "light" ? "light" : "dark",
    preferredGps: row.preferred_gps === "waze" ? "waze" : "google_maps",
    biometricEnabled: row.biometric_enabled === 1,
    createdAt: row.created_at,
  });
}

/**
 * Camada de autenticação desacoplada (SPEC 2 / 4.1):
 * - Opera localmente com SQLite + SHA-256 + expo-secure-store fora da caixa (custo zero, sem configuração).
 * - Se EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_KEY estiverem configurados no .env,
 *   autentica no Supabase Auth mantendo espelho local das preferências para resiliência offline.
 */
export class HybridAuthGateway implements IAuthGateway {
  async signUp(input: SignUpInput): Promise<Courier> {
    const email = Email.create(input.email);
    const username = input.username.trim();
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    let userId = Crypto.randomUUID();

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: email.value,
        password: input.password,
        options: {
          data: { username },
        },
      });
      if (error) {
        throw new Error(error.message);
      }
      if (data.user) {
        userId = data.user.id;
        // Só grava direto via Data API se a sessão já veio autenticada (Confirm Email desligado);
        // caso contrário, o trigger on_auth_user_created no Postgres cria o perfil automaticamente!
        if (data.session) {
          await supabase
            .from("courier_profiles")
            .upsert({
              id: userId,
              username,
              email: email.value,
              theme_preference: "dark",
              preferred_gps: "google_maps",
              biometric_enabled: false,
            })
            .then(
              () => undefined,
              () => undefined
            );
        }
      }
    }

    const existing = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
      [email.value, username]
    );

    if (existing && !supabase) {
      throw new Error("Já existe uma conta cadastrada com este e-mail ou nome de usuário.");
    }

    const passwordHash = await hashPassword(input.password, email.value);
    const createdAt = new Date().toISOString();

    await db.runAsync(
      `INSERT OR REPLACE INTO couriers
        (id, username, email, password_hash, theme_preference, preferred_gps, biometric_enabled, created_at)
       VALUES (?, ?, ?, ?, 'dark', 'google_maps', 0, ?)`,
      [userId, username, email.value, passwordHash, createdAt]
    );

    await SecureStore.setItemAsync(ACTIVE_SESSION_KEY, userId);

    return Courier.create({
      id: userId,
      username,
      email,
      themePreference: "dark",
      preferredGps: "google_maps",
      biometricEnabled: false,
      createdAt,
    });
  }

  async signIn(input: SignInInput): Promise<Courier> {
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

        const username =
          profile?.username ??
          (data.user.user_metadata?.username as string | undefined) ??
          data.user.email?.split("@")[0] ??
          "Entregador";
        const email = Email.create(data.user.email ?? emailToLogin);
        const passwordHash = await hashPassword(input.password, email.value);
        const theme: ThemeMode = profile?.theme_preference === "light" ? "light" : "dark";
        const gps: GpsAppPreference = profile?.preferred_gps === "waze" ? "waze" : "google_maps";
        const bio = Boolean(profile?.biometric_enabled);

        await db.runAsync(
          `INSERT OR REPLACE INTO couriers
            (id, username, email, password_hash, theme_preference, preferred_gps, biometric_enabled, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.user.id,
            username,
            email.value,
            passwordHash,
            theme,
            gps,
            bio ? 1 : 0,
            data.user.created_at ?? new Date().toISOString(),
          ]
        );

        await SecureStore.setItemAsync(ACTIVE_SESSION_KEY, data.user.id);
        return Courier.create({
          id: data.user.id,
          username,
          email,
          themePreference: theme,
          preferredGps: gps,
          biometricEnabled: bio,
        });
      }

      // Fallback offline: só usa a conta espelhada no SQLite se houve falha de rede/timeout
      // ou se o e-mail ainda aguarda confirmação. Se o Supabase recusou a credencial
      // (ex.: conta excluída ou senha incorreta), remove eventual espelho obsoleto e recusa o login!
      if (error) {
        const isOfflineOrUnconfirmed =
          /email not confirmed|network|fetch|timeout|failed/i.test(error.message);
        if (!isOfflineOrUnconfirmed) {
          await db.runAsync(
            `DELETE FROM couriers WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)`,
            [cleanIdentifier, cleanIdentifier]
          );
          throw new Error("E-mail/usuário ou senha incorretos ou conta removida.");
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
    return mapRowToCourier(row);
  }

  async signOut(): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    await SecureStore.deleteItemAsync(ACTIVE_SESSION_KEY);
  }

  async getCurrentCourier(): Promise<Courier | null> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        const localRow = await db.getFirstAsync<CourierRow>(
          `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
          [data.session.user.id]
        );
        if (localRow) return mapRowToCourier(localRow);
      }
    }

    const storedId = await SecureStore.getItemAsync(ACTIVE_SESSION_KEY);
    if (!storedId) return null;

    const row = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
      [storedId]
    );
    return row ? mapRowToCourier(row) : null;
  }

  async updatePreferences(input: UpdateCourierPreferencesInput): Promise<Courier> {
    const db = await getSqliteDb();
    const existing = await db.getFirstAsync<CourierRow>(
      `SELECT * FROM couriers WHERE id = ? LIMIT 1`,
      [input.courierId]
    );
    if (!existing) {
      throw new Error("Perfil do entregador não encontrado.");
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
    return mapRowToCourier(updated!);
  }

  async deleteAccount(courierId: string): Promise<void> {
    const db = await getSqliteDb();
    const supabase = getSupabaseClient();

    if (supabase) {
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

    await db.runAsync(`DELETE FROM delivery_batches WHERE courier_id = ?`, [courierId]);
    await db.runAsync(`DELETE FROM couriers WHERE id = ?`, [courierId]);
    await SecureStore.deleteItemAsync(ACTIVE_SESSION_KEY);
  }
}
