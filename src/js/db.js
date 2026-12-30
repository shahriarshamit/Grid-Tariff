import {
  CONSUMER_CATEGORIES,
  POWER_DISTRIBUTORS,
} from './tariffs.js';

const SQLITE_STORAGE_KEY = 'gridtariff_sqlite_db_v1';
const SESSION_KEY = 'gridtariff_saas_session_v1';

export const DEFAULT_SITE_CONFIG = {
  brandNameEn: 'GridTariff',
  brandNameBn: 'বিদ্যুৎ বিল ক্যালকুলেটর',
  heroTitleEn: 'Monthly Electricity Bill Calculator',
  heroTitleBn: 'খুচরা বিদ্যুৎ বিল হিসাব',
  heroSubtitleEn:
    'Select your BD power distributor, voltage tier & consumer class, then enter meter readings to compute slab/TOD energy and demand charges.',
  heroSubtitleBn:
    'বিতরণ সংস্থা, ভোল্টেজ স্তর ও গ্রাহক শ্রেণী নির্বাচন করে মিটার রিডিং অনুযায়ী সঠিক বিল নির্ণয় করুন',
  footerLeftEn:
    'Calculations based on unified BERC Retail Electricity Tariff (BPDB, BREB, DPDC, DESCO, WZPDCL & NESCO)',
  footerLeftBn:
    'বিইআরসি খুচরা বিদ্যুৎ মূল্যহার (BPDB, BREB, DPDC, DESCO, WZPDCL, NESCO) অনুসারে হিসাবকৃত',
  accentColor: '#0f766e',
  bgColor: '#f8fafc',
  surfaceColor: '#ffffff',
  borderColor: '#e2e8f0',
  fontColor: '#0f172a',
  fontFamily: 'Plus Jakarta Sans',
  fontSize: '16',
  cardRadius: '12px',
  vatPercent: 5,
  emailSubjectTemplate:
    'Electricity Bill Statement ({{billMonth}}) — {{distributorCode}} / {{categoryCode}}',
  emailBodyTemplate: `=== {{brandName}} ELECTRICITY BILL STATEMENT ===
Subscriber: {{customerName}}
Client ID: {{clientId}}
Meter No: {{meterNo}}
Billing Month: {{billMonth}}
Distributor: {{distributorName}} ({{distributorCode}})
Voltage Tier: {{tierName}}
Consumer Class: {{categoryCode}} - {{categoryName}}

Total Consumed Units: {{totalKwh}} kWh
--- Breakdown ---
{{breakdown}}
Energy Charge Subtotal: BDT {{energyCharge}}
Demand Charge ({{baseDemandKw}} kW): BDT {{baseDemandCharge}}
{{excessDemandLine}}
{{meterRentLine}}
VAT ({{vatPercent}}%): BDT {{vatAmount}}
----------------------------------
TOTAL PAYABLE BILL: BDT {{totalPayable}}`,
};

export function getNowDateTimeLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function normalizeDateTimeLocal(val) {
  if (!val) return getNowDateTimeLocal();
  const s = String(val).trim();
  const match = s.match(/^(\d{4}-\d{2})/);
  if (match) return match[1];
  return getNowDateTimeLocal();
}

export function getPreviousMonthYm(ymStr) {
  const normalized = normalizeDateTimeLocal(ymStr);
  const parts = normalized.split('-');
  let year = Number(parts[0]);
  let month = Number(parts[1]); // 1-12
  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }
  month -= 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 'h_' + (h >>> 0).toString(16);
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

let SQL = null;
let sqlDb = null;

function createSchema(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      status TEXT NOT NULL DEFAULT 'active',
      client_id TEXT DEFAULT '',
      meter_no TEXT DEFAULT '',
      bill_month TEXT DEFAULT '',
      distributor_id TEXT DEFAULT 'BPDB',
      tier_id TEXT DEFAULT 'LT',
      category_id TEXT DEFAULT 'LT-A',
      sanctioned_load_kw TEXT DEFAULT '4',
      demand_mode TEXT DEFAULT 'sanctioned',
      recorded_max_demand_kw TEXT DEFAULT '4',
      demand_floor_percent TEXT DEFAULT '80',
      meter_rent TEXT DEFAULT '0',
      include_vat INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      user_name TEXT DEFAULT '',
      client_id TEXT DEFAULT '',
      meter_no TEXT DEFAULT '',
      bill_month TEXT DEFAULT '',
      label TEXT NOT NULL,
      distributor_id TEXT NOT NULL,
      distributor_code_en TEXT NOT NULL,
      distributor_code_bn TEXT NOT NULL,
      tier_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_code_en TEXT NOT NULL,
      category_code_bn TEXT NOT NULL,
      category_name_en TEXT NOT NULL,
      category_name_bn TEXT NOT NULL,
      previous_reading TEXT DEFAULT '',
      current_reading TEXT DEFAULT '',
      total_units REAL NOT NULL,
      sanctioned_load_kw REAL NOT NULL,
      energy_charge REAL NOT NULL,
      demand_charge REAL NOT NULL,
      vat_amount REAL NOT NULL DEFAULT 0,
      vat_percent REAL NOT NULL DEFAULT 5,
      meter_rent_amount REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL,
      breakdown_json TEXT DEFAULT '[]',
      base_demand_kw REAL DEFAULT 0,
      base_demand_charge REAL DEFAULT 0,
      excess_demand_kw REAL DEFAULT 0,
      excess_demand_charge REAL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS distributors (
      id TEXT PRIMARY KEY,
      code_en TEXT NOT NULL,
      code_bn TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_bn TEXT NOT NULL,
      coverage_en TEXT DEFAULT '',
      coverage_bn TEXT DEFAULT '',
      hotline TEXT DEFAULT '',
      hotline_bn TEXT DEFAULT '',
      website TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      serial_no INTEGER NOT NULL,
      tier_id TEXT NOT NULL,
      distributor_id TEXT DEFAULT 'ALL',
      code_en TEXT NOT NULL,
      code_bn TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_bn TEXT NOT NULL,
      demand_charge REAL NOT NULL,
      default_load_kw REAL NOT NULL DEFAULT 4,
      min_load_kw REAL,
      max_load_kw REAL,
      rate_type TEXT NOT NULL,
      single_rate REAL,
      tod_rates_json TEXT,
      slabs_json TEXT,
      note_en TEXT,
      note_bn TEXT
    );

    CREATE TABLE IF NOT EXISTS logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_config (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );
  `);
}

function queryRows(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(db, sql, params = []) {
  const rows = queryRows(db, sql, params);
  return rows[0] || null;
}

function persistSqlite() {
  if (!sqlDb) return;
  try {
    const exported = sqlDb.export();
    localStorage.setItem(SQLITE_STORAGE_KEY, uint8ToBase64(exported));
  } catch {
    // ignore localStorage quota errors
  }
}

function seedInitialData(db) {
  const existingUsers = queryOne(db, 'SELECT COUNT(*) AS cnt FROM users');
  if (!existingUsers || Number(existingUsers.cnt) === 0) {
    const now = new Date().toISOString();
    const defaultDt = getNowDateTimeLocal();

    const defaultUsers = [
      {
        id: 'usr_admin_1',
        name: 'Master Admin',
        email: 'admin@gridtariff.local',
        passwordHash: simpleHash('Admin@1234'),
        role: 'admin',
        status: 'active',
        clientId: 'ADM-0001',
        meterNo: 'MTR-ADMIN-01',
        billMonth: defaultDt,
        distributorId: 'DESCO',
        tierId: 'LT',
        categoryId: 'LT-A',
        sanctionedLoadKw: '4',
        demandMode: 'sanctioned',
        recordedMaxDemandKw: '4',
        demandFloorPercent: '80',
        meterRent: '40',
        includeVat: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr_demo_1',
        name: 'Shahriar Rahman',
        email: 'user@gridtariff.local',
        passwordHash: simpleHash('User@1234'),
        role: 'user',
        status: 'active',
        clientId: '10492831',
        meterNo: 'DESCO-449012',
        billMonth: defaultDt,
        distributorId: 'DESCO',
        tierId: 'LT',
        categoryId: 'LT-A',
        sanctionedLoadKw: '4',
        demandMode: 'sanctioned',
        recordedMaxDemandKw: '4',
        demandFloorPercent: '80',
        meterRent: '40',
        includeVat: 1,
        createdAt: now,
        updatedAt: now,
      },
    ];

    for (const u of defaultUsers) {
      db.run(
        `INSERT INTO users (
          id, name, email, password_hash, role, status, client_id, meter_no, bill_month,
          distributor_id, tier_id, category_id, sanctioned_load_kw, demand_mode,
          recorded_max_demand_kw, demand_floor_percent, meter_rent, include_vat, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id, u.name, u.email, u.passwordHash, u.role, u.status, u.clientId, u.meterNo,
          u.billMonth, u.distributorId, u.tierId, u.categoryId, u.sanctionedLoadKw,
          u.demandMode, u.recordedMaxDemandKw, u.demandFloorPercent, u.meterRent,
          u.includeVat, u.createdAt, u.updatedAt,
        ]
      );
    }
  }

  const existingDist = queryOne(db, 'SELECT COUNT(*) AS cnt FROM distributors');
  if (!existingDist || Number(existingDist.cnt) === 0) {
    seedDistributorsOnly(db);
  }

  const existingCats = queryOne(db, 'SELECT COUNT(*) AS cnt FROM categories');
  if (!existingCats || Number(existingCats.cnt) === 0) {
    seedCategoriesOnly(db);
  }

  const existingCfg = queryOne(db, "SELECT value_json FROM site_config WHERE key = 'theme'");
  if (!existingCfg) {
    db.run('INSERT OR REPLACE INTO site_config (key, value_json) VALUES (?, ?)', [
      'theme',
      JSON.stringify(DEFAULT_SITE_CONFIG),
    ]);
  }

  const existingLogs = queryOne(db, 'SELECT COUNT(*) AS cnt FROM logs');
  if (!existingLogs || Number(existingLogs.cnt) === 0) {
    db.run(
      'INSERT INTO logs (id, timestamp, actor_id, actor_email, actor_role, action, details) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        'log_init_1',
        new Date().toISOString(),
        'system',
        'system@gridtariff.local',
        'system',
        'SQLITE_INITIALIZED',
        'Initialized embedded SQLite (sql.js) database with BERC tariff schedule and Master Admin.',
      ]
    );
  }
}

function seedDistributorsOnly(db) {
  for (const d of POWER_DISTRIBUTORS) {
    db.run(
      `INSERT OR REPLACE INTO distributors (
        id, code_en, code_bn, name_en, name_bn, coverage_en, coverage_bn, hotline, hotline_bn, website
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.id, d.codeEn, d.codeBn, d.nameEn, d.nameBn, d.coverageEn, d.coverageBn, d.hotline, d.hotlineBn, d.website]
    );
  }
}

function seedCategoriesOnly(db) {
  for (const c of CONSUMER_CATEGORIES) {
    db.run(
      `INSERT OR REPLACE INTO categories (
        id, serial_no, tier_id, distributor_id, code_en, code_bn, name_en, name_bn,
        demand_charge, default_load_kw, min_load_kw, max_load_kw, rate_type,
        single_rate, tod_rates_json, slabs_json, note_en, note_bn
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        c.id,
        c.serialNo,
        c.tierId,
        c.distributorId || 'ALL',
        c.codeEn,
        c.codeBn,
        c.nameEn,
        c.nameBn,
        c.demandCharge,
        c.defaultLoadKw ?? 4,
        c.minLoadKw ?? null,
        c.maxLoadKw ?? null,
        c.rateType,
        c.singleRate ?? null,
        c.todRates ? JSON.stringify(c.todRates) : null,
        c.slabs ? JSON.stringify(c.slabs) : null,
        c.noteEn ?? null,
        c.noteBn ?? null,
      ]
    );
  }
}

export async function initDatabase() {
  if (sqlDb) return sqlDb;

  const initSqlJs = globalThis.initSqlJs;
  if (typeof initSqlJs !== 'function') {
    throw new Error('sql.js failed to load from ./vendor/sql-wasm.js');
  }

  SQL = await initSqlJs({
    locateFile: (file) => `./vendor/${file}`,
  });

  let loadedFromStorage = false;
  try {
    const savedB64 = localStorage.getItem(SQLITE_STORAGE_KEY);
    if (savedB64) {
      sqlDb = new SQL.Database(base64ToUint8(savedB64));
      loadedFromStorage = true;
    }
  } catch {
    sqlDb = null;
  }

  if (!sqlDb) {
    sqlDb = new SQL.Database();
  }

  createSchema(sqlDb);
  seedInitialData(sqlDb);
  if (!loadedFromStorage) {
    persistSqlite();
  }
  return sqlDb;
}

function ensureDb() {
  if (!sqlDb) {
    throw new Error('SQLite database not initialized yet.');
  }
  return sqlDb;
}

function mapUserRow(r) {
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    passwordHash: r.password_hash,
    role: r.role,
    status: r.status,
    clientId: r.client_id || '',
    meterNo: r.meter_no || '',
    billMonth: normalizeDateTimeLocal(r.bill_month),
    distributorId: r.distributor_id || 'BPDB',
    tierId: r.tier_id || 'LT',
    categoryId: r.category_id || 'LT-A',
    sanctionedLoadKw: String(r.sanctioned_load_kw || '4'),
    demandMode: r.demand_mode || 'sanctioned',
    recordedMaxDemandKw: String(r.recorded_max_demand_kw || '4'),
    demandFloorPercent: String(r.demand_floor_percent || '80'),
    meterRent: String(r.meter_rent ?? '0'),
    includeVat: Boolean(Number(r.include_vat)),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapBillRow(r) {
  return {
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    userName: r.user_name,
    clientId: r.client_id,
    meterNo: r.meter_no,
    billMonth: r.bill_month,
    label: r.label,
    distributorId: r.distributor_id,
    distributorCodeEn: r.distributor_code_en,
    distributorCodeBn: r.distributor_code_bn,
    tierId: r.tier_id,
    categoryId: r.category_id,
    categoryCodeEn: r.category_code_en,
    categoryCodeBn: r.category_code_bn,
    categoryNameEn: r.category_name_en,
    categoryNameBn: r.category_name_bn,
    previousReading: r.previous_reading,
    currentReading: r.current_reading,
    totalUnits: Number(r.total_units),
    sanctionedLoadKw: Number(r.sanctioned_load_kw),
    energyCharge: Number(r.energy_charge),
    demandCharge: Number(r.demand_charge),
    vatAmount: Number(r.vat_amount),
    vatPercent: Number(r.vat_percent),
    meterRentAmount: Number(r.meter_rent_amount),
    grandTotal: Number(r.grand_total),
    breakdown: r.breakdown_json ? JSON.parse(r.breakdown_json) : [],
    baseDemandKw: Number(r.base_demand_kw),
    baseDemandCharge: Number(r.base_demand_charge),
    excessDemandKw: Number(r.excess_demand_kw),
    excessDemandCharge: Number(r.excess_demand_charge),
    createdAt: r.created_at,
  };
}

function mapDistributorRow(r) {
  return {
    id: r.id,
    codeEn: r.code_en,
    codeBn: r.code_bn,
    nameEn: r.name_en,
    nameBn: r.name_bn,
    coverageEn: r.coverage_en,
    coverageBn: r.coverage_bn,
    hotline: r.hotline,
    hotlineBn: r.hotline_bn,
    website: r.website,
  };
}

function mapCategoryRow(r) {
  const cat = {
    id: r.id,
    serialNo: Number(r.serial_no),
    tierId: r.tier_id,
    distributorId: r.distributor_id || 'ALL',
    codeEn: r.code_en,
    codeBn: r.code_bn,
    nameEn: r.name_en,
    nameBn: r.name_bn,
    demandCharge: Number(r.demand_charge),
    defaultLoadKw: Number(r.default_load_kw),
    rateType: r.rate_type,
  };
  if (r.min_load_kw !== null && r.min_load_kw !== undefined) cat.minLoadKw = Number(r.min_load_kw);
  if (r.max_load_kw !== null && r.max_load_kw !== undefined) cat.maxLoadKw = Number(r.max_load_kw);
  if (r.single_rate !== null && r.single_rate !== undefined) cat.singleRate = Number(r.single_rate);
  if (r.tod_rates_json) cat.todRates = JSON.parse(r.tod_rates_json);
  if (r.slabs_json) cat.slabs = JSON.parse(r.slabs_json);
  if (r.note_en) cat.noteEn = r.note_en;
  if (r.note_bn) cat.noteBn = r.note_bn;
  return cat;
}

// ==================== AUDIT LOGS ====================

export function addAuditLog(action, details, actor = null) {
  const db = ensureDb();
  const currentUser = actor || getCurrentUser();
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    actorId: currentUser ? currentUser.id : 'guest',
    actorEmail: currentUser ? currentUser.email : 'guest@visitor',
    actorRole: currentUser ? currentUser.role : 'guest',
    action,
    details,
  };

  db.run(
    'INSERT INTO logs (id, timestamp, actor_id, actor_email, actor_role, action, details) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [entry.id, entry.timestamp, entry.actorId, entry.actorEmail, entry.actorRole, entry.action, entry.details]
  );

  // Keep latest 500 log rows in SQLite
  db.run(
    'DELETE FROM logs WHERE id NOT IN (SELECT id FROM logs ORDER BY timestamp DESC LIMIT 500)'
  );
  persistSqlite();
  return entry;
}

export function getLogs() {
  const db = ensureDb();
  const rows = queryRows(db, 'SELECT * FROM logs ORDER BY timestamp DESC');
  return rows.map((r) => ({
    id: r.id,
    timestamp: r.timestamp,
    actorId: r.actor_id,
    actorEmail: r.actor_email,
    actorRole: r.actor_role,
    action: r.action,
    details: r.details,
  }));
}

export function clearLogs() {
  const db = ensureDb();
  const actor = getCurrentUser();
  db.run('DELETE FROM logs');
  addAuditLog('LOGS_CLEARED', 'Master admin cleared audit log history.', actor);
  persistSqlite();
}

// ==================== AUTH & SESSION ====================

export function getSessionUserId() {
  try {
    return localStorage.getItem(SESSION_KEY) || null;
  } catch {
    return null;
  }
}

export function getCurrentUser() {
  const uid = getSessionUserId();
  if (!uid) return null;
  const db = ensureDb();
  const user = mapUserRow(queryOne(db, 'SELECT * FROM users WHERE id = ?', [uid]));
  if (!user || user.status === 'banned') {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    return null;
  }
  return user;
}

export function loginUser(email, password) {
  const db = ensureDb();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const user = mapUserRow(queryOne(db, 'SELECT * FROM users WHERE lower(email) = ?', [cleanEmail]));

  if (!user || user.passwordHash !== simpleHash(String(password || ''))) {
    addAuditLog('AUTH_LOGIN_FAILED', `Failed login attempt for ${cleanEmail}`, {
      id: 'guest',
      email: cleanEmail || 'unknown',
      role: 'guest',
    });
    return { ok: false, errorCode: 'INVALID_CREDENTIALS' };
  }

  if (user.status === 'banned') {
    addAuditLog('AUTH_BANNED_BLOCKED', `Banned user ${user.email} attempted login.`, user);
    return { ok: false, errorCode: 'USER_BANNED' };
  }

  try {
    localStorage.setItem(SESSION_KEY, user.id);
  } catch {
    // ignore
  }
  addAuditLog('AUTH_LOGIN', `User ${user.email} (${user.role}) signed in.`, user);
  return { ok: true, user };
}

export function registerUser(payload) {
  const db = ensureDb();
  const cleanEmail = String(payload.email || '').trim().toLowerCase();
  const cleanName = String(payload.name || '').trim();
  const rawPass = String(payload.password || '');

  if (!cleanEmail || !rawPass || !cleanName) {
    return { ok: false, errorCode: 'MISSING_FIELDS' };
  }

  const dup = queryOne(db, 'SELECT id FROM users WHERE lower(email) = ?', [cleanEmail]);
  if (dup) {
    return { ok: false, errorCode: 'EMAIL_EXISTS' };
  }

  const now = new Date().toISOString();
  const nowDt = getNowDateTimeLocal();
  const newUser = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    email: cleanEmail,
    passwordHash: simpleHash(rawPass),
    role: 'user',
    status: 'active',
    clientId: '',
    meterNo: '',
    billMonth: nowDt,
    distributorId: 'BPDB',
    tierId: 'LT',
    categoryId: 'LT-A',
    sanctionedLoadKw: '4',
    demandMode: 'sanctioned',
    recordedMaxDemandKw: '4',
    demandFloorPercent: '80',
    meterRent: '0',
    includeVat: true,
    createdAt: now,
    updatedAt: now,
  };

  db.run(
    `INSERT INTO users (
      id, name, email, password_hash, role, status, client_id, meter_no, bill_month,
      distributor_id, tier_id, category_id, sanctioned_load_kw, demand_mode,
      recorded_max_demand_kw, demand_floor_percent, meter_rent, include_vat, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newUser.id, newUser.name, newUser.email, newUser.passwordHash, newUser.role,
      newUser.status, newUser.clientId, newUser.meterNo, newUser.billMonth,
      newUser.distributorId, newUser.tierId, newUser.categoryId, newUser.sanctionedLoadKw,
      newUser.demandMode, newUser.recordedMaxDemandKw, newUser.demandFloorPercent,
      newUser.meterRent, 1, newUser.createdAt, newUser.updatedAt,
    ]
  );

  try {
    localStorage.setItem(SESSION_KEY, newUser.id);
  } catch {
    // ignore
  }
  persistSqlite();
  addAuditLog('AUTH_REGISTER', `New user registered: ${newUser.email} (${newUser.name}).`, newUser);
  return { ok: true, user: newUser };
}

export function logoutUser() {
  const user = getCurrentUser();
  if (user) {
    addAuditLog('AUTH_LOGOUT', `User ${user.email} signed out.`, user);
  }
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

// ==================== USERS ====================

export function getUsers() {
  const db = ensureDb();
  return queryRows(db, 'SELECT * FROM users ORDER BY created_at ASC').map(mapUserRow);
}

export function updateUserProfile(userId, updates, actor = null) {
  const db = ensureDb();
  const existing = mapUserRow(queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId]));
  if (!existing) return null;

  const updated = {
    ...existing,
    name: updates.name !== undefined ? String(updates.name).trim() : existing.name,
    clientId: updates.clientId !== undefined ? String(updates.clientId).trim() : existing.clientId,
    meterNo: updates.meterNo !== undefined ? String(updates.meterNo).trim() : existing.meterNo,
    billMonth:
      updates.billMonth !== undefined
        ? normalizeDateTimeLocal(updates.billMonth)
        : existing.billMonth,
    distributorId: updates.distributorId !== undefined ? updates.distributorId : existing.distributorId,
    tierId: updates.tierId !== undefined ? updates.tierId : existing.tierId,
    categoryId: updates.categoryId !== undefined ? updates.categoryId : existing.categoryId,
    sanctionedLoadKw:
      updates.sanctionedLoadKw !== undefined
        ? String(updates.sanctionedLoadKw)
        : existing.sanctionedLoadKw,
    demandMode: updates.demandMode !== undefined ? updates.demandMode : existing.demandMode,
    recordedMaxDemandKw:
      updates.recordedMaxDemandKw !== undefined
        ? String(updates.recordedMaxDemandKw)
        : existing.recordedMaxDemandKw,
    demandFloorPercent:
      updates.demandFloorPercent !== undefined
        ? String(updates.demandFloorPercent)
        : existing.demandFloorPercent,
    meterRent: updates.meterRent !== undefined ? String(updates.meterRent) : existing.meterRent,
    includeVat: updates.includeVat !== undefined ? Boolean(updates.includeVat) : existing.includeVat,
    updatedAt: new Date().toISOString(),
  };

  let passwordHash = existing.passwordHash;
  if (updates.newPassword && String(updates.newPassword).trim().length >= 4) {
    passwordHash = simpleHash(String(updates.newPassword).trim());
  }

  db.run(
    `UPDATE users SET
      name = ?, client_id = ?, meter_no = ?, bill_month = ?,
      distributor_id = ?, tier_id = ?, category_id = ?, sanctioned_load_kw = ?,
      demand_mode = ?, recorded_max_demand_kw = ?, demand_floor_percent = ?,
      meter_rent = ?, include_vat = ?, password_hash = ?, updated_at = ?
    WHERE id = ?`,
    [
      updated.name, updated.clientId, updated.meterNo, updated.billMonth,
      updated.distributorId, updated.tierId, updated.categoryId, updated.sanctionedLoadKw,
      updated.demandMode, updated.recordedMaxDemandKw, updated.demandFloorPercent,
      updated.meterRent, updated.includeVat ? 1 : 0, passwordHash, updated.updatedAt, userId,
    ]
  );

  persistSqlite();
  addAuditLog(
    'USER_UPDATED',
    `Updated profile/settings for ${updated.email} (Distributor: ${updated.distributorId}, Category: ${updated.categoryId}, Load: ${updated.sanctionedLoadKw} kW).`,
    actor
  );
  return updated;
}

export function toggleBanUser(userId) {
  const db = ensureDb();
  const user = mapUserRow(queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId]));
  if (!user || user.role === 'admin') return null;
  const nextStatus = user.status === 'banned' ? 'active' : 'banned';
  const now = new Date().toISOString();
  db.run('UPDATE users SET status = ?, updated_at = ? WHERE id = ?', [nextStatus, now, userId]);
  persistSqlite();
  addAuditLog(
    nextStatus === 'banned' ? 'USER_BANNED' : 'USER_UNBANNED',
    `Admin set ${user.email} status to ${nextStatus}.`
  );
  return { ...user, status: nextStatus };
}

export function deleteUser(userId) {
  const db = ensureDb();
  const user = mapUserRow(queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId]));
  if (!user || user.role === 'admin') return false;
  db.run('DELETE FROM bills WHERE user_id = ?', [userId]);
  db.run('DELETE FROM users WHERE id = ?', [userId]);
  persistSqlite();
  addAuditLog('USER_DELETED', `Admin deleted user ${user.email} and their bill records.`);
  return true;
}

// ==================== BILLS ====================

export function getUserBills(userId) {
  const db = ensureDb();
  return queryRows(db, 'SELECT * FROM bills WHERE user_id = ? ORDER BY created_at DESC', [userId]).map(
    mapBillRow
  );
}

export function getAllBills() {
  const db = ensureDb();
  return queryRows(db, 'SELECT * FROM bills ORDER BY created_at DESC').map(mapBillRow);
}

export function getPreviousMonthBill(userId, targetMonthYm) {
  if (!userId) return null;
  const db = ensureDb();
  const prevYm = getPreviousMonthYm(targetMonthYm);
  const row = queryOne(
    db,
    `SELECT * FROM bills
     WHERE user_id = ?
       AND (bill_month = ? OR bill_month LIKE ?)
       AND current_reading IS NOT NULL
       AND TRIM(current_reading) != ''
     ORDER BY created_at DESC, rowid DESC
     LIMIT 1`,
    [userId, prevYm, `${prevYm}%`]
  );
  return row ? mapBillRow(row) : null;
}

export function saveUserBill(r) {
  const db = ensureDb();
  const record = {
    id: r.id || `bill_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: r.userId || '',
    userEmail: r.userEmail || '',
    userName: r.userName || '',
    clientId: r.clientId || '',
    meterNo: r.meterNo || '',
    billMonth: normalizeDateTimeLocal(r.billMonth || ''),
    label: r.label || r.billMonth || '',
    distributorId: r.distributorId || 'BPDB',
    distributorCodeEn: r.distributorCodeEn || r.distributorId || 'BPDB',
    distributorCodeBn: r.distributorCodeBn || r.distributorCodeEn || r.distributorId || 'BPDB',
    tierId: r.tierId || 'LT',
    categoryId: r.categoryId || 'LT-A',
    categoryCodeEn: r.categoryCodeEn || r.categoryId || 'LT-A',
    categoryCodeBn: r.categoryCodeBn || r.categoryCodeEn || r.categoryId || 'LT-A',
    categoryNameEn: r.categoryNameEn || '',
    categoryNameBn: r.categoryNameBn || '',
    previousReading: String(r.previousReading ?? ''),
    currentReading: String(r.currentReading ?? ''),
    totalUnits: Number(r.totalUnits || 0),
    sanctionedLoadKw: Number(r.sanctionedLoadKw || 4),
    energyCharge: Number(r.energyCharge || 0),
    demandCharge: Number(r.demandCharge || 0),
    vatAmount: Number(r.vatAmount || 0),
    vatPercent: Number(r.vatPercent ?? 5),
    meterRentAmount: Number(r.meterRentAmount || 0),
    grandTotal: Number(r.grandTotal || 0),
    breakdown: r.breakdown || [],
    baseDemandKw: Number(r.baseDemandKw ?? r.sanctionedLoadKw ?? 4),
    baseDemandCharge: Number(r.baseDemandCharge ?? r.demandCharge ?? 0),
    excessDemandKw: Number(r.excessDemandKw || 0),
    excessDemandCharge: Number(r.excessDemandCharge || 0),
    createdAt: r.createdAt || new Date().toISOString(),
  };

  db.run(
    `INSERT INTO bills (
      id, user_id, user_email, user_name, client_id, meter_no, bill_month, label,
      distributor_id, distributor_code_en, distributor_code_bn, tier_id,
      category_id, category_code_en, category_code_bn, category_name_en, category_name_bn,
      previous_reading, current_reading, total_units, sanctioned_load_kw,
      energy_charge, demand_charge, vat_amount, vat_percent, meter_rent_amount,
      grand_total, breakdown_json, base_demand_kw, base_demand_charge,
      excess_demand_kw, excess_demand_charge, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id, record.userId, record.userEmail, record.userName, record.clientId, record.meterNo,
      record.billMonth, record.label, record.distributorId, record.distributorCodeEn, record.distributorCodeBn,
      record.tierId, record.categoryId, record.categoryCodeEn, record.categoryCodeBn, record.categoryNameEn,
      record.categoryNameBn, record.previousReading, record.currentReading,
      record.totalUnits, record.sanctionedLoadKw, record.energyCharge,
      record.demandCharge, record.vatAmount, record.vatPercent,
      record.meterRentAmount, record.grandTotal,
      JSON.stringify(record.breakdown), record.baseDemandKw,
      record.baseDemandCharge, record.excessDemandKw,
      record.excessDemandCharge, record.createdAt,
    ]
  );
  persistSqlite();
  addAuditLog(
    'BILL_SAVED',
    `Saved bill for ${record.userEmail} (${record.billMonth || record.label}) — ${record.totalUnits} kWh, Total ৳${record.grandTotal.toFixed(2)}.`
  );
  return record;
}

export function deleteBillRecord(billId) {
  const db = ensureDb();
  const target = mapBillRow(queryOne(db, 'SELECT * FROM bills WHERE id = ?', [billId]) || {});
  db.run('DELETE FROM bills WHERE id = ?', [billId]);
  persistSqlite();
  if (target && target.id) {
    addAuditLog(
      'BILL_DELETED',
      `Deleted bill (${target.label}) for ${target.userEmail || 'user'}.`
    );
  }
}

// ==================== DISTRIBUTORS & TARIFFS ====================

export function getDistributors() {
  const db = ensureDb();
  return queryRows(db, 'SELECT * FROM distributors').map(mapDistributorRow);
}

export function addDistributor(dist) {
  const db = ensureDb();
  const id = String(dist.codeEn || dist.id || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (!id || queryOne(db, 'SELECT id FROM distributors WHERE id = ?', [id])) {
    return { ok: false, errorCode: 'INVALID_OR_DUPLICATE_ID' };
  }
  const created = {
    id,
    codeEn: String(dist.codeEn || id).trim(),
    codeBn: String(dist.codeBn || dist.codeEn || id).trim(),
    nameEn: String(dist.nameEn || id).trim(),
    nameBn: String(dist.nameBn || dist.nameEn || id).trim(),
    coverageEn: String(dist.coverageEn || 'Regional distribution area').trim(),
    coverageBn: String(dist.coverageBn || dist.coverageEn || 'আঞ্চলিক বিতরণ এলাকা').trim(),
    hotline: String(dist.hotline || '16100').trim(),
    hotlineBn: String(dist.hotlineBn || dist.hotline || '১৬১০০').trim(),
    website: String(dist.website || 'power.gov.bd').trim(),
  };

  db.run(
    `INSERT INTO distributors (
      id, code_en, code_bn, name_en, name_bn, coverage_en, coverage_bn, hotline, hotline_bn, website
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      created.id, created.codeEn, created.codeBn, created.nameEn, created.nameBn,
      created.coverageEn, created.coverageBn, created.hotline, created.hotlineBn, created.website,
    ]
  );
  persistSqlite();
  addAuditLog('DISTRIBUTOR_ADDED', `Admin added new power distributor: ${created.codeEn} (${created.nameEn}).`);
  return { ok: true, distributor: created };
}

export function getCategories() {
  const db = ensureDb();
  return queryRows(db, 'SELECT * FROM categories ORDER BY rowid ASC').map(mapCategoryRow);
}

export function updateCategoryRates(categoryId, updates) {
  const db = ensureDb();
  const row = queryOne(db, 'SELECT * FROM categories WHERE id = ?', [categoryId]);
  if (!row) return null;
  const current = mapCategoryRow(row);

  if (updates.demandCharge !== undefined) {
    current.demandCharge = Number(updates.demandCharge);
  }
  if (current.rateType === 'single' && updates.singleRate !== undefined) {
    current.singleRate = Number(updates.singleRate);
  }
  if (current.rateType === 'tod' && current.todRates && updates.todRates) {
    current.todRates.flat = Number(updates.todRates.flat);
    current.todRates.offPeak = Number(updates.todRates.offPeak);
    current.todRates.peak = Number(updates.todRates.peak);
    if (current.todRates.superOffPeak !== undefined && updates.todRates.superOffPeak !== undefined) {
      current.todRates.superOffPeak = Number(updates.todRates.superOffPeak);
    }
  }
  if (current.rateType === 'slab' && Array.isArray(current.slabs) && Array.isArray(updates.slabRates)) {
    current.slabs = current.slabs.map((slab, sIdx) => ({
      ...slab,
      rate: updates.slabRates[sIdx] !== undefined ? Number(updates.slabRates[sIdx]) : slab.rate,
    }));
  }

  db.run(
    `UPDATE categories SET
      demand_charge = ?, single_rate = ?, tod_rates_json = ?, slabs_json = ?
    WHERE id = ?`,
    [
      current.demandCharge,
      current.singleRate ?? null,
      current.todRates ? JSON.stringify(current.todRates) : null,
      current.slabs ? JSON.stringify(current.slabs) : null,
      categoryId,
    ]
  );

  persistSqlite();
  addAuditLog('TARIFF_UPDATED', `Admin updated tariff rates for ${current.codeEn} (${current.nameEn}).`);
  return current;
}

export function addNewCategory(payload) {
  const db = ensureDb();
  const rawCode = String(payload.codeEn || '').trim();
  const id = rawCode.toUpperCase().replace(/[^A-Z0-9-]/g, '') || `CUSTOM-${Date.now()}`;
  if (queryOne(db, 'SELECT id FROM categories WHERE id = ?', [id])) {
    return { ok: false, errorCode: 'DUPLICATE_CATEGORY' };
  }

  const tierCountRow = queryOne(db, 'SELECT COUNT(*) AS cnt FROM categories WHERE tier_id = ?', [
    payload.tierId || 'LT',
  ]);
  const serialNo = (tierCountRow ? Number(tierCountRow.cnt) : 0) + 1;

  const newCat = {
    id,
    serialNo,
    tierId: payload.tierId || 'LT',
    distributorId: payload.distributorId || 'ALL',
    codeEn: rawCode || id,
    codeBn: String(payload.codeBn || rawCode || id).trim(),
    nameEn: String(payload.nameEn || 'Custom Category').trim(),
    nameBn: String(payload.nameBn || payload.nameEn || 'কাস্টম শ্রেণী').trim(),
    demandCharge: Number(payload.demandCharge) || 42,
    defaultLoadKw: Number(payload.defaultLoadKw) || 4,
    minLoadKw: 0,
    maxLoadKw: payload.tierId === 'LT' ? 80 : payload.tierId === 'MT' ? 5000 : 30000,
    rateType: payload.rateType === 'tod' ? 'tod' : 'single',
  };

  if (newCat.rateType === 'single') {
    newCat.singleRate = Number(payload.singleRate) || 10;
  } else {
    newCat.todRates = {
      flat: Number(payload.flatRate) || 12,
      offPeak: Number(payload.offPeakRate) || 10.8,
      peak: Number(payload.peakRate) || 15,
    };
    if (payload.superOffPeakRate !== undefined && payload.superOffPeakRate !== '') {
      newCat.todRates.superOffPeak = Number(payload.superOffPeakRate);
    }
  }

  db.run(
    `INSERT INTO categories (
      id, serial_no, tier_id, distributor_id, code_en, code_bn, name_en, name_bn,
      demand_charge, default_load_kw, min_load_kw, max_load_kw, rate_type,
      single_rate, tod_rates_json, slabs_json, note_en, note_bn
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newCat.id, newCat.serialNo, newCat.tierId, newCat.distributorId, newCat.codeEn,
      newCat.codeBn, newCat.nameEn, newCat.nameBn, newCat.demandCharge, newCat.defaultLoadKw,
      newCat.minLoadKw, newCat.maxLoadKw, newCat.rateType, newCat.singleRate ?? null,
      newCat.todRates ? JSON.stringify(newCat.todRates) : null, null, null, null,
    ]
  );

  persistSqlite();
  addAuditLog(
    'TARIFF_ADDED',
    `Admin added new tariff ${newCat.codeEn} (${newCat.nameEn}) under ${newCat.tierId}.`
  );
  return { ok: true, category: newCat };
}

export function resetTariffsToDefault() {
  const db = ensureDb();
  db.run('DELETE FROM distributors');
  db.run('DELETE FROM categories');
  seedDistributorsOnly(db);
  seedCategoriesOnly(db);
  persistSqlite();
  addAuditLog('TARIFF_RESET', 'Admin reset all distributors and tariff rates to factory defaults.');
}

// ==================== SITE CONFIG & DESIGN EDITOR ====================

export function getSiteConfig() {
  const db = ensureDb();
  const row = queryOne(db, "SELECT value_json FROM site_config WHERE key = 'theme'");
  if (!row) return deepClone(DEFAULT_SITE_CONFIG);
  try {
    return { ...DEFAULT_SITE_CONFIG, ...JSON.parse(row.value_json) };
  } catch {
    return deepClone(DEFAULT_SITE_CONFIG);
  }
}

export function updateSiteConfig(updates) {
  const db = ensureDb();
  const current = getSiteConfig();
  const nextConfig = {
    ...current,
    ...updates,
    vatPercent: updates.vatPercent !== undefined ? Number(updates.vatPercent) : current.vatPercent,
  };
  db.run('INSERT OR REPLACE INTO site_config (key, value_json) VALUES (?, ?)', [
    'theme',
    JSON.stringify(nextConfig),
  ]);
  persistSqlite();
  addAuditLog('SITE_DESIGN_UPDATED', 'Admin updated site content, colors, fonts, or typography configuration.');
  return nextConfig;
}

export function resetSiteConfig() {
  const db = ensureDb();
  const fresh = deepClone(DEFAULT_SITE_CONFIG);
  db.run('INSERT OR REPLACE INTO site_config (key, value_json) VALUES (?, ?)', [
    'theme',
    JSON.stringify(fresh),
  ]);
  persistSqlite();
  addAuditLog('SITE_DESIGN_RESET', 'Admin reset site content and design theme to defaults.');
  return fresh;
}

export function exportDatabaseJson() {
  return JSON.stringify(
    {
      engine: 'SQLite (sql.js WebAssembly)',
      exportedAt: new Date().toISOString(),
      users: getUsers(),
      bills: getAllBills(),
      distributors: getDistributors(),
      categories: getCategories(),
      logs: getLogs(),
      siteConfig: getSiteConfig(),
    },
    null,
    2
  );
}

export function exportSqliteBinary() {
  const db = ensureDb();
  return db.export();
}
