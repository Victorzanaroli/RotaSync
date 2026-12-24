import * as SQLite from "expo-sqlite";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getSqliteDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = initializeDatabase();
  }
  return dbPromise;
}

async function safeAlter(db: SQLite.SQLiteDatabase, sql: string): Promise<void> {
  try {
    await db.execAsync(sql);
  } catch {
    // Coluna já existe em bancos atualizados
  }
}

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync("rotasync.db");

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      business_type TEXT NOT NULL DEFAULT 'Pizzaria',
      invite_code TEXT UNIQUE NOT NULL,
      base_address_raw TEXT NOT NULL,
      base_lat REAL NOT NULL,
      base_lng REAL NOT NULL,
      default_city TEXT NOT NULL DEFAULT '',
      default_state TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS couriers (
      id TEXT PRIMARY KEY NOT NULL,
      company_id TEXT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'COURIER',
      status TEXT NOT NULL DEFAULT 'APPROVED',
      theme_preference TEXT NOT NULL DEFAULT 'dark',
      preferred_gps TEXT NOT NULL DEFAULT 'google_maps',
      biometric_enabled INTEGER NOT NULL DEFAULT 0,
      lgpd_accepted_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_batches (
      id TEXT PRIMARY KEY NOT NULL,
      company_id TEXT NOT NULL DEFAULT 'default-company',
      courier_id TEXT NOT NULL,
      courier_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      route_polyline_json TEXT NOT NULL DEFAULT '[]',
      total_distance_km REAL NOT NULL DEFAULT 0,
      total_duration_min REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_batches_courier_status
      ON delivery_batches (courier_id, status);

    CREATE INDEX IF NOT EXISTS idx_batches_company
      ON delivery_batches (company_id, created_at);

    CREATE TABLE IF NOT EXISTS delivery_stops (
      id TEXT PRIMARY KEY NOT NULL,
      batch_id TEXT NOT NULL,
      type TEXT NOT NULL,
      order_number TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL DEFAULT '',
      address_raw TEXT NOT NULL,
      complement TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      items_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      is_paid INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'OTHER',
      amount_cents INTEGER,
      change_for_cents INTEGER,
      photo_uri TEXT,
      sequence_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING',
      completed_at TEXT,
      FOREIGN KEY (batch_id) REFERENCES delivery_batches (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_stops_batch_id
      ON delivery_stops (batch_id, sequence_order);

    CREATE TABLE IF NOT EXISTS courier_live_locations (
      courier_id TEXT PRIMARY KEY NOT NULL,
      company_id TEXT NOT NULL,
      username TEXT NOT NULL,
      is_on_route INTEGER NOT NULL DEFAULT 0,
      latitude REAL,
      longitude REAL,
      active_batch_id TEXT,
      active_progress_label TEXT NOT NULL DEFAULT '',
      current_destination_address TEXT NOT NULL DEFAULT '',
      completed_stops_in_batch INTEGER NOT NULL DEFAULT 0,
      total_stops_in_batch INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS geocoding_cache (
      query_key TEXT PRIMARY KEY NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrações idempotentes para bancos SQLite criados na v1
  await safeAlter(db, `ALTER TABLE couriers ADD COLUMN company_id TEXT;`);
  await safeAlter(db, `ALTER TABLE couriers ADD COLUMN role TEXT NOT NULL DEFAULT 'COURIER';`);
  await safeAlter(db, `ALTER TABLE couriers ADD COLUMN status TEXT NOT NULL DEFAULT 'APPROVED';`);
  await safeAlter(db, `ALTER TABLE couriers ADD COLUMN lgpd_accepted_at TEXT;`);
  await safeAlter(
    db,
    `ALTER TABLE delivery_batches ADD COLUMN company_id TEXT NOT NULL DEFAULT 'default-company';`
  );
  await safeAlter(
    db,
    `ALTER TABLE delivery_batches ADD COLUMN courier_name TEXT NOT NULL DEFAULT '';`
  );

  return db;
}
