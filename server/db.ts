import fs from 'node:fs';
import path from 'node:path';
import type { AuditLogRecord, ClinicDatabase, UserRole } from './types.ts';
import { createSeedDatabase } from './seed.ts';
import { makeId } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'clinic_db.json');

let dbCache: ClinicDatabase | null = null;
let lockChain: Promise<void> = Promise.resolve();

function ensureLoaded(): ClinicDatabase {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as ClinicDatabase;
      if (parsed && Array.isArray(parsed.clinics) && Array.isArray(parsed.appointments)) {
        dbCache = parsed;
        return dbCache;
      }
    } catch {
      // Fall through to fresh seed if file is corrupted
    }
  }
  dbCache = createSeedDatabase();
  persistSync(dbCache);
  return dbCache;
}

function persistSync(data: ClinicDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

/**
 * Runs an operation inside an exclusive async mutex lock so simultaneous
 * appointment bookings or waitlist slot claims are strictly serialized.
 */
export async function withLock<T>(fn: (db: ClinicDatabase) => Promise<T> | T, persist = true): Promise<T> {
  const prev = lockChain;
  let release!: () => void;
  lockChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    const db = ensureLoaded();
    const result = await fn(db);
    if (persist) {
      persistSync(db);
    }
    return result;
  } finally {
    release();
  }
}

export function readDb(): ClinicDatabase {
  return ensureLoaded();
}

export function appendAuditLog(
  db: ClinicDatabase,
  params: {
    clinicId: string | null;
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    action: string;
    entityType: string;
    entityId: string;
    details: string;
  }
): AuditLogRecord {
  const entry: AuditLogRecord = {
    id: makeId('aud'),
    ...params,
    createdAt: new Date().toISOString(),
  };
  db.audit_logs.unshift(entry);
  if (db.audit_logs.length > 500) {
    db.audit_logs.length = 500;
  }
  return entry;
}

export function currentUsagePeriod(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function incrementUsage(
  db: ClinicDatabase,
  clinicId: string,
  field: 'whatsappMessagesSent' | 'aiTurnsProcessed' | 'appointmentsBooked' | 'slotsRecovered',
  delta = 1
): void {
  const period = currentUsagePeriod();
  let rec = db.usage_records.find((u) => u.clinicId === clinicId && u.period === period);
  if (!rec) {
    rec = {
      id: makeId('usg'),
      clinicId,
      period,
      whatsappMessagesSent: 0,
      aiTurnsProcessed: 0,
      appointmentsBooked: 0,
      slotsRecovered: 0,
      updatedAt: new Date().toISOString(),
    };
    db.usage_records.push(rec);
  }
  rec[field] += delta;
  rec.updatedAt = new Date().toISOString();
}
