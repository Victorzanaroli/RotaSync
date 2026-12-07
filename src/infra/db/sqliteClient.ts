import * as SQLite from "expo-sqlite";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getSqliteDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = initializeDatabase();
  }
  return dbPromise;
}

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync("roatsync.db");

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS couriers (
      id TEXT PRIMARY KEY NOT NULL,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      theme_preference TEXT NOT NULL DEFAULT 'dark',
      preferred_gps TEXT NOT NULL DEFAULT 'google_maps',
      biometric_enabled INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_batches (
      id TEXT PRIMARY KEY NOT NULL,
      courier_id TEXT NOT NULL,
      status TEXT NOT NULL,
      route_polyline_json TEXT NOT NULL DEFAULT '[]',
      total_distance_km REAL NOT NULL DEFAULT 0,
      total_duration_min REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_batches_courier_status
      ON delivery_batches (courier_id, status);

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

    CREATE TABLE IF NOT EXISTS geocoding_cache (
      query_key TEXT PRIMARY KEY NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  return db;
}
