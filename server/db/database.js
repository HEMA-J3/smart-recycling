import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'smart_recycling.db');

export const db = new DatabaseSync(dbPath);

// Enable foreign keys and WAL mode for reliable concurrent reads
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'public_user' CHECK (role IN ('public_user', 'collection_worker', 'facility_manager', 'admin')),
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      neighborhood TEXT DEFAULT '',
      organization TEXT DEFAULT '',
      points INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      reset_token TEXT DEFAULT NULL,
      reset_expires TEXT DEFAULT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS waste_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      disposal_type TEXT NOT NULL,
      segregation_method TEXT NOT NULL,
      reuse_possibilities TEXT NOT NULL,
      recycling_instructions TEXT NOT NULL,
      safety_precautions TEXT NOT NULL,
      disposal_recommendations TEXT NOT NULL,
      co2_factor_kg_per_kg REAL NOT NULL DEFAULT 1.0,
      color_hex TEXT NOT NULL DEFAULT '#16a34a',
      icon_name TEXT NOT NULL DEFAULT 'Recycle'
    );

    CREATE TABLE IF NOT EXISTS recycling_facilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      facility_type TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      operating_hours TEXT NOT NULL,
      accepted_categories TEXT NOT NULL,
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'Pending' CHECK (verification_status IN ('Verified', 'Pending', 'Unverified')),
      manager_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS waste_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_id TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_slug TEXT NOT NULL REFERENCES waste_categories(slug),
      item_name TEXT NOT NULL,
      estimated_weight_kg REAL NOT NULL DEFAULT 1.0,
      image_url TEXT DEFAULT '',
      ai_confidence REAL DEFAULT NULL,
      ai_verified_by_user INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Identified' CHECK (status IN (
        'Identified', 'Disposal Guided', 'Collection Requested',
        'Worker Assigned', 'Collected', 'At Facility', 'Recycled', 'Safely Disposed'
      )),
      location_text TEXT DEFAULT '',
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      facility_id INTEGER REFERENCES recycling_facilities(id) ON DELETE SET NULL,
      worker_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS waste_tracking_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      waste_report_id INTEGER NOT NULL REFERENCES waste_reports(id) ON DELETE CASCADE,
      stage TEXT NOT NULL,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS collection_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      waste_report_id INTEGER REFERENCES waste_reports(id) ON DELETE SET NULL,
      category_slug TEXT NOT NULL REFERENCES waste_categories(slug),
      estimated_weight_kg REAL NOT NULL DEFAULT 2.0,
      pickup_address TEXT NOT NULL,
      neighborhood TEXT DEFAULT '',
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      preferred_date TEXT NOT NULL,
      time_slot TEXT NOT NULL DEFAULT '09:00 AM - 12:00 PM',
      status TEXT NOT NULL DEFAULT 'Requested' CHECK (status IN (
        'Requested', 'Assigned', 'In Progress', 'Collected', 'Delivered to Facility', 'Cancelled'
      )),
      worker_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      facility_id INTEGER REFERENCES recycling_facilities(id) ON DELETE SET NULL,
      worker_notes TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      location_text TEXT NOT NULL,
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN (
        'Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'
      )),
      assigned_team TEXT DEFAULT '',
      assigned_worker_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      resolution_notes TEXT DEFAULT '',
      verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      duplicate_of_id INTEGER REFERENCES complaints(id) ON DELETE SET NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      challenge_type TEXT NOT NULL,
      target_kg REAL NOT NULL DEFAULT 100,
      reward_points INTEGER NOT NULL DEFAULT 50,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      organization TEXT DEFAULT 'Community Initiative',
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Upcoming', 'Active', 'Completed')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS challenge_participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challenge_id INTEGER NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      verified_kg REAL NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(challenge_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      min_points INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      badge_id INTEGER NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
      awarded_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, badge_id)
    );

    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_slug TEXT NOT NULL REFERENCES waste_categories(slug),
      quantity_text TEXT NOT NULL,
      listing_type TEXT NOT NULL DEFAULT 'Offer' CHECK (listing_type IN ('Offer', 'Request')),
      location_text TEXT NOT NULL,
      contact_info TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      moderation_status TEXT NOT NULL DEFAULT 'Approved' CHECK (moderation_status IN ('Approved', 'Pending Review', 'Rejected')),
      moderation_reason TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Claimed', 'Closed')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      target_role TEXT DEFAULT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      link TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT DEFAULT '',
      entity_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}
