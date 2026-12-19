// =========================================================================
// Centralized Data Store, Firebase Sync, Legacy Bridge & Import/Export
// Router & Package Intelligence System (อุปกรณ์ & แพ็กเกจ)
// =========================================================================

import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  query,
  limit,
  serverTimestamp,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

import {
  BASELINE_PACKAGES,
  BASELINE_ROUTERS,
  BASELINE_MAPPINGS,
  BASELINE_WIFI_STANDARDS,
  LEGACY_SERVICE_DEVICES,
  PACKAGE_GROUPS,
  MODEL_NOT_SPECIFIED_ID,
  MAPPING_TYPES,
  MAPPING_STATUSES,
  MAPPING_SCOPES,
  MAPPING_PRIORITIES,
  SPEC_STATUSES,
  EQUIPMENT_CATEGORIES,
  GENERAL_COMPATIBILITY_OPTIONS,
  EXCLUSIVE_HG8145X6N_ROUTER_ID,
  EXCLUSIVE_HG8145X6N_PACKAGE_SET,
  BASELINE_HOTFIX_HISTORY,
  MIGRATION_SUMMARY
} from '../data/baseline.js';
import { normalizeSearchText, compactSearchText } from './search.js';
import { resolvePackageRouterRule, getGeneralCompatiblePackagesForRouter } from './speed-mapping.js';

const ADMIN_EMAIL = 'nuk.cs57@gmail.com';
const STORAGE_PREFS_KEY = 'eq_intel_prefs_v2';
const STORAGE_BACKUPS_KEY = 'eq_intel_backups_v2';
const STORAGE_LOCAL_OVERRIDES_KEY = 'eq_intel_local_overrides_v2';
const STORAGE_MAP_HISTORY_KEY = 'eq_intel_mapping_history_v1';

const VALID_PKG_STATUSES = new Set(['Active', 'Legacy', 'Purge', 'Pending Verification']);
const VALID_BOOL_TRI = new Set(['Yes', 'No', 'Unverified']);
const VALID_SPEC_STATUSES = new Set(SPEC_STATUSES);
const VALID_EQUIPMENT_CATEGORIES = new Set(EQUIPMENT_CATEGORIES);
const VALID_GENERAL_COMPATIBILITY = new Set(GENERAL_COMPATIBILITY_OPTIONS);
const VALID_MAP_TYPES = new Set(MAPPING_TYPES);
const VALID_MAP_STATUSES = new Set(MAPPING_STATUSES);
const VALID_MAP_SCOPES = new Set(MAPPING_SCOPES);
const VALID_MAP_PRIORITIES = new Set(MAPPING_PRIORITIES);
const VALID_MAP_ROLES = new Set(['Primary', 'Replacement', 'Reference']);

export function resolveMappingPriority(m) {
  if (!m) return 'GENERAL';
  if (m.mapping_status === 'Conflict' || m._exclusiveConflict) return 'GENERAL';
  if (m.is_exclusive || m.mapping_priority === 'EXCLUSIVE') return 'EXCLUSIVE';
  if (EXCLUSIVE_HG8145X6N_PACKAGE_SET.has(m.package_id) && m.router_id === EXCLUSIVE_HG8145X6N_ROUTER_ID) {
    return 'EXCLUSIVE';
  }
  if (VALID_MAP_PRIORITIES.has(m.mapping_priority)) return m.mapping_priority;
  if (m.mapping_type === 'FTTR Main Router' || m.mapping_type === 'FTTR Sub Router') return 'SPECIAL';
  if (m.mapping_status === 'Confirmed' && (m.mapping_scope === 'Exact Model' || m.mapping_scope === 'Exact Class')) return 'EXACT';
  if (m.mapping_status === 'Family Level' || m.mapping_scope === 'Package Group' || m.mapping_scope === 'Model Family') return 'FAMILY';
  return 'GENERAL';
}

export function getMappingPriorityRank(m) {
  if (!m) return 99;
  if (m.mapping_status === 'Conflict' || m._exclusiveConflict) return 99;
  const p = resolveMappingPriority(m);
  if (p === 'EXCLUSIVE') return 1;
  if (p === 'EXACT') return 2;
  if (p === 'SPECIAL') return 3;
  if (p === 'FAMILY') return 4;
  return 5;
}

export function getExclusiveRouterLock(packageId, existingMappings = getMappings()) {
  if (!packageId) return null;
  if (EXCLUSIVE_HG8145X6N_PACKAGE_SET.has(packageId)) {
    return {
      router_id: EXCLUSIVE_HG8145X6N_ROUTER_ID,
      label: 'Huawei HG8145X6N (AX3000)',
      reason: 'แพ็กเกจนี้กำหนด Exclusive Router Mapping สำหรับ Huawei HG8145X6N เท่านั้น — ห้ามใช้รุ่นอื่นหรือ General Fallback AX3000 แทน'
    };
  }
  const ex = (existingMappings || []).find(
    (m) => m && !m.deleted && m.package_id === packageId && m.mapping_status !== 'Conflict' && (m.is_exclusive || m.mapping_priority === 'EXCLUSIVE')
  );
  if (ex) {
    return {
      router_id: ex.router_id,
      label: ex.router_id,
      reason: `แพ็กเกจนี้ถูกกำหนด Exclusive Router Mapping สำหรับ ${ex.router_id} เท่านั้น — ห้ามใช้รุ่นอื่นแทน`
    };
  }
  return null;
}

export function inferWifiMetaFromClass(wifiClass) {
  const c = String(wifiClass || '').trim().toUpperCase();
  if (!c) return { generation: '', standard: '' };
  if (c.startsWith('BE')) return { generation: 'Wi-Fi 7', standard: '802.11be' };
  if (c.startsWith('AXE')) return { generation: 'Wi-Fi 6E', standard: '802.11ax (6 GHz)' };
  if (c.startsWith('AX')) return { generation: 'Wi-Fi 6', standard: '802.11ax' };
  if (c.startsWith('AC')) return { generation: 'Wi-Fi 5', standard: '802.11ac' };
  return { generation: '', standard: '' };
}

export function resolveMappingRouter(mapping, routerById) {
  if (!mapping) return null;
  if (mapping.router_id === MODEL_NOT_SPECIFIED_ID) {
    const cls = String(mapping.wifi_class_override || '').trim();
    const inferred = inferWifiMetaFromClass(cls);
    const gen = String(mapping.wifi_generation_override || inferred.generation || '').trim();
    return {
      router_id: MODEL_NOT_SPECIFIED_ID,
      brand: 'ยังไม่ระบุรุ่นฮาร์ดแวร์',
      model_original: 'Model Not Specified',
      model_aliases: '',
      hardware_revision: mapping.hardware_revision || '',
      wifi_generation: gen,
      wifi_standard: inferred.standard || '',
      wifi_class: cls,
      frequency_band: cls ? 'Dual Band / ตามมาตรฐาน Wi-Fi Class' : '',
      wifi_speed: '',
      ethernet_ports: '',
      usb_ports: '',
      router_type: 'ระบุเฉพาะ Wi-Fi Class (ยังไม่ยืนยัน Hardware Model)',
      mesh_support: 'Unverified',
      fttr_support: 'No',
      specification_status: cls ? 'Verified' : 'Pending Verification',
      specification_source: mapping.source || '',
      specification_notes: 'ยืนยัน Wi-Fi Class ได้ แต่ยังไม่สามารถยืนยัน Hardware Model',
      _isClassOnly: true
    };
  }
  return routerById.get(mapping.router_id) || null;
}

function readLocalMappingHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_MAP_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function getMappingHistory() {
  const localEntries = readLocalMappingHistory();
  const seen = new Set(localEntries.map((x) => x && x.history_id).filter(Boolean));
  const merged = [...localEntries];
  for (const baseEntry of BASELINE_HOTFIX_HISTORY) {
    if (baseEntry && !seen.has(baseEntry.history_id)) {
      merged.push(baseEntry);
      seen.add(baseEntry.history_id);
    }
  }
  return merged;
}

function recordMappingHistory(action, payload, detail = '') {
  try {
    const entry = {
      history_id: `mh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      action,
      mapping_id: payload?.mapping_id || '',
      package_id: payload?.package_id || '',
      router_id: payload?.router_id || '',
      mapping_type: payload?.mapping_type || '',
      mapping_status: payload?.mapping_status || '',
      mapping_scope: payload?.mapping_scope || '',
      mapping_priority: payload?.mapping_priority || '',
      is_exclusive: Boolean(payload?.is_exclusive),
      wifi_class_override: payload?.wifi_class_override || '',
      actor: state.user?.email || (state.hubAdmin ? 'Hub Admin' : 'Admin'),
      detail
    };
    const next = [entry, ...readLocalMappingHistory()].slice(0, 150);
    localStorage.setItem(STORAGE_MAP_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore localStorage quota errors
  }
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return {};
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function loadLocalOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_OVERRIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        packages: new Map(Object.entries(parsed.packages || {})),
        routers: new Map(Object.entries(parsed.routers || {})),
        mappings: new Map(Object.entries(parsed.mappings || {})),
        wifi: new Map(Object.entries(parsed.wifi || {}))
      };
    }
  } catch {
    // ignore
  }
  return {
    packages: new Map(),
    routers: new Map(),
    mappings: new Map(),
    wifi: new Map()
  };
}

function persistLocalOverrides() {
  try {
    const payload = {
      packages: Object.fromEntries(state.localPackages),
      routers: Object.fromEntries(state.localRouters),
      mappings: Object.fromEntries(state.localMappings),
      wifi: Object.fromEntries(state.localWifi)
    };
    localStorage.setItem(STORAGE_LOCAL_OVERRIDES_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

const initialPrefs = loadPrefs();
const initialLocal = loadLocalOverrides();

export const state = {
  // Navigation & layout
  page: 'dashboard',
  sidebarCollapsed: Boolean(initialPrefs.sidebarCollapsed),
  mobileMenuOpen: false,
  darkMode: Boolean(initialPrefs.darkMode),
  showUnverifiedDefault: initialPrefs.showUnverifiedDefault !== false,

  // Search queries
  globalQuery: '',
  universalQuery: '',

  // Package Search filters & sorting
  pkgFilters: {
    q: '',
    group: '',
    downloadSpeed: '',
    uploadSpeed: '',
    priceRange: '',
    contractMonths: '',
    hasPlaybox: '',
    hasSim: '',
    hasEntertainment: '',
    isByod: '',
    hasMapping: '',
    mappingStatus: '',
    sort: 'name_asc'
  },

  // Router Search filters & sorting
  routerFilters: {
    q: '',
    brand: '',
    equipmentCategory: '',
    wifiGen: '',
    wifiStandard: '',
    wifiClass: '',
    meshStream: '',
    voipSupport: '',
    eaiSupport: '',
    frequencyBand: '',
    meshSupport: '',
    fttrSupport: '',
    specStatus: '',
    sort: 'brand_asc'
  },
  selectedRouterId: 'hg8145x6',
  routerAssocStatusFilter: 'all',

  // Wi-Fi Class view
  selectedWifiClass: 'AX3000',
  wifiClassQuery: '',

  // Admin master filters
  masterPkgQuery: '',
  masterPkgShowDupOnly: false,
  masterRouterQuery: '',
  masterRouterBrand: '',
  masterMappingQuery: '',
  masterMappingStatus: '',
  masterMappingScope: '',
  masterMappingType: '',
  masterMappingSourceFilter: '', // '' | 'with_url' | 'without_url' | 'expired_or_unknown'
  masterMappingUnverifiedOnly: false,
  masterMappingSubView: 'table', // 'table' | 'history'
  missingMappingQuery: '',
  missingMappingGroup: '',
  auditChecklistTab: 'packagesWithoutRouter',

  // Active drawer
  drawer: null, // { type: 'package' | 'router', id: string }

  // Pending import preview
  pendingImport: null,

  // Auth & Firestore sync
  user: null,
  isAdmin: false,
  hubSignedIn: false,
  hubAdmin: false,
  authResolved: false,
  db: null,
  auth: null,
  dbStatus: 'connecting', // 'connecting' | 'live' | 'local' | 'error'
  lastSyncAt: null,

  // Firestore live override maps (normalized 4 tables)
  fsPackages: new Map(),
  fsRouters: new Map(),
  fsMappings: new Map(),
  fsWifi: new Map(),

  // Legacy Firestore maps (auto-bridged)
  legacyFsRouters: new Map(),
  legacyFsPackages: new Map(),

  // Local fallback overrides (when editing offline or before auth write completes)
  localPackages: initialLocal.packages,
  localRouters: initialLocal.routers,
  localMappings: initialLocal.mappings,
  localWifi: initialLocal.wifi,

  unsubs: []
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch (err) {
      console.error('Store listener error:', err);
    }
  }
}

export function canEditCatalog() {
  return Boolean(state.isAdmin || state.hubAdmin);
}

export function updatePrefs(patch) {
  if ('sidebarCollapsed' in patch) state.sidebarCollapsed = Boolean(patch.sidebarCollapsed);
  if ('showUnverifiedDefault' in patch) state.showUnverifiedDefault = Boolean(patch.showUnverifiedDefault);
  savePrefs({
    sidebarCollapsed: state.sidebarCollapsed,
    showUnverifiedDefault: state.showUnverifiedDefault
  });
}

// =========================================================================
// ID & SANITIZATION HELPERS (Strict Blueprint & Firestore Rules Compliance)
// =========================================================================

export function makeSafeId(prefix, raw) {
  const slug = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 44);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${slug || 'rec'}_${rand}`.slice(0, 120);
}

function clampStr(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampInt(val, min, max) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeId(raw, prefix) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 128);
  return cleaned || makeSafeId(prefix, 'item');
}

function extractTsMs(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

export function formatTimestamp(ts) {
  const ms = extractTsMs(ts);
  if (!ms) return 'Baseline';
  try {
    return new Date(ms).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'Updated';
  }
}

// =========================================================================
// MERGED 4-TABLE GETTERS (Baseline + Legacy Bridge + Local + Firestore)
// =========================================================================

export function getWifiStandards() {
  const map = new Map();
  for (const w of BASELINE_WIFI_STANDARDS) {
    map.set(w.wifi_id, { ...w, _isBaseline: true, _source: 'baseline' });
  }
  for (const [id, docData] of state.localWifi.entries()) {
    if (docData.deleted) map.delete(id);
    else map.set(id, { ...docData, wifi_id: id, _isBaseline: map.has(id), _source: 'local' });
  }
  for (const [id, docData] of state.fsWifi.entries()) {
    if (docData.deleted) map.delete(id);
    else map.set(id, { ...docData, wifi_id: id, _isBaseline: map.has(id), _source: 'firestore' });
  }
  return Array.from(map.values()).sort((a, b) => {
    const order = ['AC1200', 'AC2100', 'AX1800', 'AX2700', 'AX3000', 'AX5400', 'BE3600', 'BE22000'];
    const ia = order.indexOf(a.wifi_class);
    const ib = order.indexOf(b.wifi_class);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return String(a.wifi_class || '').localeCompare(String(b.wifi_class || ''));
  });
}

function withRouterPart10Defaults(r) {
  return {
    normalized_model_name: r.normalized_model_name || `${r.brand || ''} ${r.model_original || ''}`.trim(),
    equipment_category: VALID_EQUIPMENT_CATEGORIES.has(r.equipment_category)
      ? r.equipment_category
      : (/sfu/i.test(`${r.model_original} ${r.router_type}`) ? 'SFU' : (/onr|onu/i.test(`${r.model_original} ${r.router_type}`) && !r.wifi_class ? 'ONU' : (r.mesh_support === 'Yes' ? 'MESH Router' : 'Wi-Fi Router'))),
    mesh_stream: r.mesh_stream || '',
    voip_support: VALID_BOOL_TRI.has(r.voip_support) ? r.voip_support : 'Unverified',
    eai_support: VALID_BOOL_TRI.has(r.eai_support) ? r.eai_support : 'Unverified',
    onu_sfu_type: r.onu_sfu_type || '',
    wan_port_speed: r.wan_port_speed || '',
    lan_port_speed: r.lan_port_speed || '',
    general_compatibility: VALID_GENERAL_COMPATIBILITY.has(r.general_compatibility) ? r.general_compatibility : '',
    ...r
  };
}

export function getRouters() {
  const map = new Map();
  for (const r of BASELINE_ROUTERS) {
    map.set(r.router_id, withRouterPart10Defaults({ ...r, _isBaseline: true, _isOverridden: false, _source: 'baseline' }));
  }

  // Legacy Firestore router bridge (preserve any custom admin routers from v1)
  for (const [id, legacy] of state.legacyFsRouters.entries()) {
    if (legacy.deleted || map.has(id) || state.fsRouters.has(id)) continue;
    const specGrp = String(legacy.specGroup || '');
    if (specGrp === 'Service OnTop') continue;
    map.set(id, withRouterPart10Defaults({
      router_id: id,
      brand: legacy.brand || 'ไม่ระบุ',
      model_original: legacy.model || id,
      normalized_model_name: `${legacy.brand || ''} ${legacy.model || id}`.trim(),
      model_aliases: legacy.aliasesText || '',
      hardware_revision: '',
      wifi_generation: specGrp === 'ONU 2.5 Gbps' ? 'Not Applicable' : (specGrp.includes('WiFi7') ? 'Wi-Fi 7' : specGrp.startsWith('AX') ? 'Wi-Fi 6' : ''),
      wifi_standard: specGrp === 'ONU 2.5 Gbps' ? 'GPON / Optical Converter' : (specGrp.includes('WiFi7') ? '802.11be' : specGrp.startsWith('AX') ? '802.11ax' : ''),
      wifi_class: specGrp === 'ONU 2.5 Gbps' ? '' : (specGrp.includes('BE3600') ? 'BE3600' : (['AX5400', 'AX3000', 'AX1800'].includes(specGrp) ? specGrp : '')),
      equipment_category: specGrp === 'ONU 2.5 Gbps' ? 'SFU' : (/mesh/i.test(legacy.specDetail || '') ? 'MESH Router' : 'Wi-Fi Router'),
      mesh_stream: /4x4/i.test(legacy.specDetail || '') ? '4x4' : (/2x2/i.test(legacy.specDetail || '') ? '2x2' : ''),
      voip_support: /voip/i.test(`${legacy.specDetail || ''} ${legacy.features || ''}`) ? 'Yes' : 'Unverified',
      eai_support: /eai/i.test(`${legacy.specDetail || ''} ${legacy.features || ''}`) ? 'Yes' : 'Unverified',
      onu_sfu_type: specGrp === 'ONU 2.5 Gbps' ? 'ONU 2.5 Gbps (SFU)' : '',
      wan_port_speed: '',
      lan_port_speed: '',
      frequency_band: specGrp === 'ONU 2.5 Gbps' ? 'N/A (Optical Converter)' : 'Dual Band 2.4 GHz / 5 GHz',
      wifi_speed: legacy.specDetail || '',
      ethernet_ports: '',
      usb_ports: '',
      router_type: specGrp === 'ONU 2.5 Gbps' ? 'SFU / ONU 2.5Gbps' : 'ONT / Router',
      mesh_support: /mesh/i.test(legacy.specDetail || '') ? 'Yes' : 'Unverified',
      fttr_support: /fttr/i.test(legacy.specDetail || '') ? 'Yes' : 'No',
      specification_status: 'Pending Verification',
      specification_source: 'Migrated from Legacy equipmentRouters',
      specification_notes: [legacy.features, legacy.oltNote].filter(Boolean).join(' · '),
      updated_at: legacy.updatedAt || null,
      _isBaseline: false,
      _isOverridden: true,
      _source: 'legacy-firestore'
    }));
  }

  for (const [id, docData] of state.localRouters.entries()) {
    if (docData.deleted) map.delete(id);
    else {
      const prev = map.get(id);
      const wasBase = Boolean(prev?._isBaseline);
      map.set(id, withRouterPart10Defaults({ ...(prev || {}), ...docData, router_id: id, _isBaseline: wasBase, _isOverridden: true, _source: 'local' }));
    }
  }

  for (const [id, docData] of state.fsRouters.entries()) {
    if (docData.deleted) map.delete(id);
    else {
      const prev = map.get(id);
      const wasBase = Boolean(prev?._isBaseline);
      map.set(id, withRouterPart10Defaults({ ...(prev || {}), ...docData, router_id: id, _isBaseline: wasBase, _isOverridden: true, _source: 'firestore' }));
    }
  }

  return Array.from(map.values());
}

export function getPackages() {
  const map = new Map();
  for (const p of BASELINE_PACKAGES) {
    map.set(p.package_id, { ...p, _isBaseline: true, _isOverridden: false, _source: 'baseline' });
  }

  // Legacy Firestore package bridge
  for (const [id, legacy] of state.legacyFsPackages.entries()) {
    if (legacy.deleted || map.has(id) || state.fsPackages.has(id)) continue;
    const orig = legacy.packageName || id;
    map.set(id, {
      package_id: id,
      package_name_original: orig,
      package_name_search: normalizeSearchText(`${orig} ${legacy.group || ''} ${legacy.aliasesText || ''}`),
      package_group: legacy.group || PACKAGE_GROUPS[2],
      download_speed: 0,
      upload_speed: 0,
      monthly_price: 0,
      contract_months: 0,
      promotion_details: legacy.remarkForSub || '',
      bundled_devices: legacy.routerSpec || '',
      ais_playbox: /playbox/i.test(orig) ? 'AIS PLAYBOX' : '',
      mobile_sim_details: /sim/i.test(orig) ? 'SIM' : '',
      entertainment_details: '',
      package_status: 'Legacy',
      is_byod: /\bBYOD\b/i.test(orig),
      source: 'Migrated from Legacy equipmentPackages',
      notes: [legacy.notes, legacy.replacementText].filter(Boolean).join(' · '),
      updated_at: legacy.updatedAt || null,
      _isBaseline: false,
      _isOverridden: true,
      _source: 'legacy-firestore'
    });
  }

  for (const [id, docData] of state.localPackages.entries()) {
    if (docData.deleted) map.delete(id);
    else {
      const wasBase = map.has(id);
      map.set(id, { ...docData, package_id: id, _isBaseline: wasBase, _isOverridden: true, _source: 'local' });
    }
  }

  for (const [id, docData] of state.fsPackages.entries()) {
    if (docData.deleted) map.delete(id);
    else {
      const wasBase = map.has(id);
      map.set(id, { ...docData, package_id: id, _isBaseline: wasBase, _isOverridden: true, _source: 'firestore' });
    }
  }

  return Array.from(map.values());
}

export function getMappings() {
  const map = new Map();
  for (const m of BASELINE_MAPPINGS) {
    map.set(m.mapping_id, { ...m, _isBaseline: true, _isOverridden: false, _source: 'baseline' });
  }
  for (const [id, docData] of state.localMappings.entries()) {
    if (docData.deleted) map.delete(id);
    else {
      const wasBase = map.has(id);
      map.set(id, { ...docData, mapping_id: id, _isBaseline: wasBase, _isOverridden: true, _source: 'local' });
    }
  }
  for (const [id, docData] of state.fsMappings.entries()) {
    if (docData.deleted) map.delete(id);
    else {
      const wasBase = map.has(id);
      map.set(id, { ...docData, mapping_id: id, _isBaseline: wasBase, _isOverridden: true, _source: 'firestore' });
    }
  }
  return Array.from(map.values());
}

export function getServiceDevices() {
  return LEGACY_SERVICE_DEVICES;
}

// =========================================================================
// RELATIONAL HELPERS & ANALYTICS
// =========================================================================

export function buildIndexes() {
  const packages = getPackages();
  const routers = getRouters();
  const mappings = getMappings();
  const wifiStandards = getWifiStandards();

  const pkgById = new Map(packages.map((p) => [p.package_id, p]));
  const routerById = new Map(routers.map((r) => [r.router_id, r]));

  const mappingsByPkg = new Map();
  const mappingsByRouter = new Map();
  const resolvedMappings = [];

  for (const m of mappings) {
    const pkg = pkgById.get(m.package_id);
    if (!pkg) continue;
    const router = resolveMappingRouter(m, routerById);
    if (!router) continue;

    const priority = resolveMappingPriority(m);
    const isExclusive = priority === 'EXCLUSIVE';

    const normalized = {
      ...m,
      mapping_type: m.mapping_type || (m.mapping_status === 'BYOD' ? 'BYOD' : (m.role === 'Replacement' || m.role === 'Reference' ? 'Compatible Router' : 'Bundled Router')),
      mapping_priority: priority,
      is_exclusive: isExclusive,
      _exclusiveConflict: false,
      _conflictReason: '',
      source_url: m.source_url || '',
      evidence_description: m.evidence_description || '',
      effective_date: m.effective_date || '',
      expiry_date: m.expiry_date || '',
      service_area: m.service_area || '',
      hardware_revision: m.hardware_revision || '',
      last_verified_date: m.last_verified_date || '',
      wifi_generation_override: m.wifi_generation_override || '',
      wifi_class_override: m.wifi_class_override || '',
      router,
      pkg
    };

    resolvedMappings.push(normalized);

    if (!mappingsByPkg.has(m.package_id)) mappingsByPkg.set(m.package_id, []);
    mappingsByPkg.get(m.package_id).push(normalized);

    if (m.router_id !== MODEL_NOT_SPECIFIED_ID) {
      if (!mappingsByRouter.has(m.router_id)) mappingsByRouter.set(m.router_id, []);
      mappingsByRouter.get(m.router_id).push(normalized);
    }
  }

  // Enforce Exclusive Router Mapping Priority & Conflict Guard per Package
  for (const [pkgId, list] of mappingsByPkg.entries()) {
    const exclusiveEntry = list.find((item) => item.is_exclusive && item.mapping_status !== 'Conflict');
    const lockedRouterId = EXCLUSIVE_HG8145X6N_PACKAGE_SET.has(pkgId)
      ? EXCLUSIVE_HG8145X6N_ROUTER_ID
      : (exclusiveEntry ? exclusiveEntry.router_id : null);

    if (lockedRouterId) {
      for (const item of list) {
        if (item.router_id !== lockedRouterId) {
          item._exclusiveConflict = true;
          item.mapping_status = 'Conflict';
          item.is_exclusive = false;
          item.mapping_priority = 'GENERAL';
          item._conflictReason = lockedRouterId === EXCLUSIVE_HG8145X6N_ROUTER_ID
            ? 'Conflict / Needs Review — แพ็กเกจนี้กำหนด Exclusive Router Mapping สำหรับ Huawei HG8145X6N เท่านั้น ห้ามใช้รุ่นอื่นแทน'
            : `Conflict / Needs Review — แพ็กเกจนี้กำหนด Exclusive Router Mapping สำหรับ ${lockedRouterId} เท่านั้น`;
        }
      }
    }

    list.sort(
      (a, b) =>
        getMappingPriorityRank(a) - getMappingPriorityRank(b) ||
        String(a.router?.model_original || '').localeCompare(String(b.router?.model_original || ''))
    );
  }

  // Sort mappings per router so EXCLUSIVE mappings appear first
  for (const list of mappingsByRouter.values()) {
    list.sort(
      (a, b) =>
        getMappingPriorityRank(a) - getMappingPriorityRank(b) ||
        String(a.pkg?.package_name_original || '').localeCompare(String(b.pkg?.package_name_original || ''))
    );
  }

  // Dynamic Speed-Based Router Mapping per package (live from Router Master, never overrides Exact/Exclusive/Special/Family/BYOD/FibreLan)
  const speedRuleByPkg = new Map();
  for (const pkg of packages) {
    speedRuleByPkg.set(pkg.package_id, resolvePackageRouterRule(pkg, mappingsByPkg.get(pkg.package_id) || [], routers));
  }

  // Reverse General Compatibility Lookup per router (Router -> unmapped General Packages matching compatibility rule)
  const generalCompatiblePkgsByRouter = new Map();
  for (const r of routers) {
    generalCompatiblePkgsByRouter.set(r.router_id, getGeneralCompatiblePackagesForRouter(r, packages, speedRuleByPkg));
  }

  return {
    packages,
    routers,
    mappings,
    resolvedMappings,
    wifiStandards,
    pkgById,
    routerById,
    mappingsByPkg,
    mappingsByRouter,
    speedRuleByPkg,
    generalCompatiblePkgsByRouter
  };
}

export function isMappingExpired(m, todayIso = new Date().toISOString().slice(0, 10)) {
  const exp = String(m?.expiry_date || '').trim();
  if (!exp) return false;
  return exp < todayIso;
}

export function isMappingUnknownPeriod(m) {
  return !String(m?.effective_date || '').trim() && !String(m?.expiry_date || '').trim();
}

export function getMissingMappingReason(pkg) {
  const name = String(pkg.package_name_original || '');
  const grp = String(pkg.package_group || '');
  if (pkg.package_status === 'Pending Verification') {
    return 'ยังไม่มีเอกสารยืนยันรุ่น Router ที่แถมมากับแพ็กเกจ (ต้องตรวจสอบแหล่งข้อมูลก่อนยืนยัน · ห้ามเดาจากความเร็ว)';
  }
  if (/3BB\s*FTTx|GIGATV|Retention|Recontract/i.test(name)) {
    return 'แพ็กเกจ 3BB FTTx / GIGATV / Retention ยังไม่มีเอกสารยืนยันรุ่น Router เฉพาะแพ็กเกจ (ห้ามเดาจากความเร็ว)';
  }
  if (/Home\s*FibreLan|FibreLAN/i.test(name) || grp.includes('FTTR')) {
    return 'แพ็กเกจ Home FibreLAN / FTTR รายการนี้ยังไม่มีหลักฐานยืนยันรุ่น Router ระดับ Exact Model ในเอกสารอ้างอิง';
  }
  if (/SmartBackup/i.test(name)) {
    return 'มีข้อมูลอุปกรณ์เสริม SmartBackup Dongle/SIM แต่ยังไม่มีเอกสารยืนยันรุ่น Router หลักที่แถมมา';
  }
  if (/SME|Corp\b|Backhaul/i.test(name) || grp.includes('SME')) {
    return 'แพ็กเกจ SME / Corporate / Backhaul รายการนี้ยังไม่มีเอกสารยืนยันรุ่น Router เฉพาะแพ็กเกจ';
  }
  if (/SUPER\s*FAST|Serenade|2Gbps|Super\s*Mesh|WiFi\s*7/i.test(name)) {
    return 'ยังไม่มีเอกสารยืนยันรุ่น Router เฉพาะโปรโมชันนี้ (ห้ามอนุมานรุ่น Router จากความเร็วหรือคำว่า WiFi 7)';
  }
  if (/Condo/i.test(name)) {
    return 'แพ็กเกจ Broadband Condo ยังไม่มีเอกสารยืนยันรุ่น Router เฉพาะแพ็กเกจ (ห้ามเดาจากความเร็ว 50/20 Mbps)';
  }
  return 'ยังไม่มีหลักฐานยืนยันความสัมพันธ์รุ่น Router จากแหล่งข้อมูลทางการ (ห้ามเดาจากความเร็วแพ็กเกจ)';
}

export function getAuditReport(idx = buildIndexes()) {
  const { packages, routers, resolvedMappings, mappingsByPkg } = idx;
  const todayIso = new Date().toISOString().slice(0, 10);

  const groupA = []; // Confirmed (Exact Model or Exact Class)
  const groupB = []; // Family Level only
  const groupC = []; // Unverified only
  const groupConflict = []; // Conflict / Needs Review
  const groupD = []; // Missing Mapping (non-BYOD)
  const byod = [];   // BYOD (No Router Bundle)

  const packagesWithUnknownClassRouter = [];
  const packagesWithMultipleRouters = [];
  const packagesWithConflictingMappings = [];
  const packagesPotentiallyMissing = [];

  for (const pkg of packages) {
    const ms = mappingsByPkg.get(pkg.package_id) || [];

    if (pkg.package_status === 'Pending Verification') {
      packagesPotentiallyMissing.push({
        pkg,
        reason: pkg.notes || 'สถานะ Pending Verification — ต้องตรวจสอบแหล่งข้อมูลต้นฉบับ'
      });
    }

    if (pkg.is_byod) {
      byod.push({ pkg, mappings: ms });
      continue;
    }
    if (!ms.length) {
      groupD.push({
        pkg,
        speed: pkg.download_speed || pkg.upload_speed ? `${pkg.download_speed}/${pkg.upload_speed} Mbps` : 'ไม่ระบุความเร็ว',
        price: pkg.monthly_price ? `${Number(pkg.monthly_price).toLocaleString()} THB` : 'ไม่ระบุราคา',
        mappingStatus: pkg.package_status === 'Pending Verification' ? 'Missing / Pending Verification' : 'Missing Mapping',
        reason: getMissingMappingReason(pkg)
      });
      continue;
    }

    const hasConflict = ms.some((m) => m.mapping_status === 'Conflict');
    const hasConfirmed = ms.some((m) => m.mapping_status === 'Confirmed');
    const hasFamily = ms.some((m) => m.mapping_status === 'Family Level');
    const hasUnverified = ms.some((m) => m.mapping_status === 'Unverified');

    if (hasConflict) groupConflict.push({ pkg, mappings: ms });
    if (hasConfirmed) groupA.push({ pkg, mappings: ms });
    else if (hasFamily) groupB.push({ pkg, mappings: ms });
    else if (!hasConflict) groupC.push({ pkg, mappings: ms });

    // Audit Checklist 2: Package linked to router whose Wi-Fi Class is empty/pending
    const unknownClassMaps = ms.filter((m) => {
      const cls = String(m.wifi_class_override || m.router?.wifi_class || '').trim();
      const specStatus = m.router?.specification_status || '';
      return !cls || specStatus === 'Pending Verification' || specStatus === 'Incomplete';
    });
    if (unknownClassMaps.length) {
      packagesWithUnknownClassRouter.push({ pkg, mappings: unknownClassMaps });
    }

    // Audit Checklist 4: Package with >1 router mapping
    if (ms.length > 1) {
      packagesWithMultipleRouters.push({ pkg, mappings: ms });
    }

    // Audit Checklist 5: Package with Conflict status OR mixed Confirmed + Unverified needing reconciliation
    if (hasConflict || (hasConfirmed && hasUnverified)) {
      packagesWithConflictingMappings.push({
        pkg,
        mappings: ms,
        reason: hasConflict
          ? 'มี Mapping สถานะ Conflict ที่ต้องตรวจสอบข้อขัดแย้ง'
          : 'มีทั้ง Mapping ยืนยันระดับ Class/Model และรายการอ้างอิง Unverified ร่วมกัน (รอยืนยัน Hardware Model)'
      });
    }
  }

  groupD.sort((a, b) => a.pkg.package_name_original.localeCompare(b.pkg.package_name_original));

  const isNonWifiEquipment = (r) => r.equipment_category === 'ONU' || r.equipment_category === 'SFU';
  const routersEmptyWifiClass = routers.filter((r) => !isNonWifiEquipment(r) && !String(r.wifi_class || '').trim());
  const routersPendingWifiClass = routers.filter((r) => !isNonWifiEquipment(r) && String(r.wifi_class || '').trim() && (r.specification_status === 'Pending Verification' || r.specification_status === 'Incomplete'));
  const unconfirmedWifiClassRoutersList = [...routersEmptyWifiClass, ...routersPendingWifiClass];
  const confirmedWifiClassRoutersList = routers.filter((r) => !isNonWifiEquipment(r) && String(r.wifi_class || '').trim() && (r.specification_status === 'Verified' || r.specification_status === 'Family Verified'));

  const mappingsWithSourceUrl = resolvedMappings.filter((m) => String(m.source_url || '').trim().length > 0);
  const mappingsWithoutSourceUrl = resolvedMappings.filter((m) => !String(m.source_url || '').trim());
  const mappingsExpiredOrUnknownPeriod = resolvedMappings.filter((m) => isMappingExpired(m, todayIso) || isMappingUnknownPeriod(m));
  const mappingsMissingHwRevision = resolvedMappings.filter((m) => !String(m.hardware_revision || m.router?.hardware_revision || '').trim());
  const mappingsOutdatedOrMissingSource = resolvedMappings.filter((m) => !String(m.source_url || '').trim() || isMappingExpired(m, todayIso));

  return {
    groupA,
    groupB,
    groupC,
    groupConflict,
    groupD,
    byod,
    confirmedWifiClassRoutersList,
    routersEmptyWifiClass,
    routersPendingWifiClass,
    unconfirmedWifiClassRoutersList,
    mappingsWithSourceUrl,
    mappingsWithoutSourceUrl,
    mappingsExpiredOrUnknownPeriod,
    checklists: {
      packagesWithoutRouter: groupD,
      packagesWithUnknownClassRouter,
      routersWithoutSpec: unconfirmedWifiClassRoutersList,
      packagesWithMultipleRouters,
      packagesWithConflictingMappings,
      mappingsMissingHwRevision,
      mappingsOutdatedOrMissingSource,
      packagesPotentiallyMissing
    }
  };
}

export function getDashboardStats(idx = buildIndexes()) {
  const { packages, routers, resolvedMappings: mappings, wifiStandards, mappingsByPkg } = idx;
  const audit = getAuditReport(idx);

  const byGroup = new Map();
  for (const p of packages) {
    byGroup.set(p.package_group, (byGroup.get(p.package_group) || 0) + 1);
  }

  const byBrand = new Map();
  const byWifiGen = new Map();
  const byWifiClass = new Map();
  const byEquipmentCategory = new Map();
  const bySpecStatus = new Map();
  for (const r of routers) {
    const b = r.brand || 'ไม่ระบุ';
    byBrand.set(b, (byBrand.get(b) || 0) + 1);
    const cat = r.equipment_category || 'Wi-Fi Router';
    byEquipmentCategory.set(cat, (byEquipmentCategory.get(cat) || 0) + 1);
    const isNonWifi = cat === 'ONU' || cat === 'SFU';
    const g = isNonWifi ? `Non-WiFi (${cat})` : (r.wifi_generation || 'Unknown / Awaiting Verification');
    byWifiGen.set(g, (byWifiGen.get(g) || 0) + 1);
    if (!isNonWifi) {
      const c = r.wifi_class || 'Unknown / Awaiting Verification';
      byWifiClass.set(c, (byWifiClass.get(c) || 0) + 1);
    }
    const s = r.specification_status || 'Pending Verification';
    bySpecStatus.set(s, (bySpecStatus.get(s) || 0) + 1);
  }

  const confirmedMappings = mappings.filter((m) => m.mapping_status === 'Confirmed').length;
  const familyMappings = mappings.filter((m) => m.mapping_status === 'Family Level').length;
  const unverifiedMappings = mappings.filter((m) => m.mapping_status === 'Unverified').length;
  const conflictMappings = mappings.filter((m) => m.mapping_status === 'Conflict').length;
  const classOnlyMappings = mappings.filter((m) => m.router_id === MODEL_NOT_SPECIFIED_ID).length;
  const bundledMappings = mappings.filter((m) => m.mapping_type === 'Bundled Router' || m.mapping_type === 'FTTR Main Router' || m.mapping_type === 'FTTR Sub Router').length;
  const compatibleMappings = mappings.filter((m) => m.mapping_type === 'Compatible Router').length;

  const mappedPackageIds = new Set(mappings.map((m) => m.package_id));
  const byodCount = packages.filter((p) => p.is_byod).length;
  const unmappedNonByodPackages = packages.filter((p) => !p.is_byod && !mappingsByPkg.has(p.package_id)).length;
  const pendingSpecRouters = routers.filter((r) => r.specification_status === 'Pending Verification' || r.specification_status === 'Incomplete').length;
  const routersEmptyWifiClassCount = audit.routersEmptyWifiClass.length;
  const routersPendingWifiClassCount = audit.routersPendingWifiClass.length;
  const unconfirmedWifiClassRouters = audit.unconfirmedWifiClassRoutersList.length;
  const confirmedWifiClassRouters = audit.confirmedWifiClassRoutersList.length;

  // Recently updated across all tables
  const recent = [];
  for (const p of packages) {
    if (p._isOverridden) recent.push({ type: 'Package', id: p.package_id, title: p.package_name_original, ts: extractTsMs(p.updated_at), rawTs: p.updated_at });
  }
  for (const r of routers) {
    if (r._isOverridden) recent.push({ type: 'Router', id: r.router_id, title: `${r.brand} ${r.model_original}`, ts: extractTsMs(r.updated_at), rawTs: r.updated_at });
  }
  for (const m of mappings) {
    if (m._isOverridden) {
      recent.push({ type: 'Mapping', id: m.mapping_id, title: `${m.router ? m.router.model_original : m.router_id} ↔ ${m.pkg ? m.pkg.package_name_original : m.package_id}`, ts: extractTsMs(m.updated_at), rawTs: m.updated_at });
    }
  }
  recent.sort((a, b) => b.ts - a.ts);

  const toSortedPairs = (m) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]);

  return {
    totalPackages: packages.length,
    totalRouters: routers.length,
    totalWifiClasses: wifiStandards.length,
    totalMappings: mappings.length,
    confirmedMappings,
    familyMappings,
    unverifiedMappings,
    conflictMappings,
    classOnlyMappings,
    bundledMappings,
    compatibleMappings,
    mappedPackagesCount: mappedPackageIds.size,
    confirmedPackagesCount: audit.groupA.length,
    familyPackagesCount: audit.groupB.length,
    unverifiedPackagesCount: audit.groupC.length,
    conflictPackagesCount: audit.groupConflict.length,
    byodCount,
    unmappedNonByodPackages,
    pendingSpecRouters,
    confirmedWifiClassRouters,
    routersEmptyWifiClassCount,
    routersPendingWifiClassCount,
    unconfirmedWifiClassRouters,
    mappingsWithSourceUrlCount: audit.mappingsWithSourceUrl.length,
    mappingsWithoutSourceUrlCount: audit.mappingsWithoutSourceUrl.length,
    mappingsExpiredOrUnknownCount: audit.mappingsExpiredOrUnknownPeriod.length,
    audit,
    byGroup: toSortedPairs(byGroup),
    byBrand: toSortedPairs(byBrand),
    byEquipmentCategory: toSortedPairs(byEquipmentCategory),
    byWifiGen: toSortedPairs(byWifiGen),
    byWifiClass: toSortedPairs(byWifiClass),
    bySpecStatus: toSortedPairs(bySpecStatus),
    recent: recent.slice(0, 8),
    migrationSummary: MIGRATION_SUMMARY
  };
}

export function detectDuplicatePackages(packages = getPackages()) {
  const byExact = new Map();
  const byCompact = new Map();
  for (const p of packages) {
    const exactKey = String(p.package_name_original || '').trim().toLowerCase();
    const compactKey = compactSearchText(p.package_name_original || '');
    if (!byExact.has(exactKey)) byExact.set(exactKey, []);
    byExact.get(exactKey).push(p);
    if (!byCompact.has(compactKey)) byCompact.set(compactKey, []);
    byCompact.get(compactKey).push(p);
  }
  const exactDupIds = new Set();
  const nearDupIds = new Set();
  for (const list of byExact.values()) {
    if (list.length > 1) list.forEach((p) => exactDupIds.add(p.package_id));
  }
  for (const list of byCompact.values()) {
    if (list.length > 1) {
      list.forEach((p) => {
        if (!exactDupIds.has(p.package_id)) nearDupIds.add(p.package_id);
      });
    }
  }
  return { exactDupIds, nearDupIds };
}

export function getDeleteImpact(type, id) {
  const mappings = getMappings();
  if (type === 'package') {
    const related = mappings.filter((m) => m.package_id === id);
    return {
      relatedCount: related.length,
      message: related.length
        ? `แพ็กเกจนี้มีความสัมพันธ์ (Mapping) เชื่อมอยู่ ${related.length} รายการ หากลบแพ็กเกจ รายการ Mapping ที่อ้างถึงจะไม่แสดงในผลการค้นหา`
        : 'ไม่พบ Mapping ที่ผูกกับแพ็กเกจนี้ สามารถลบได้อย่างปลอดภัย'
    };
  }
  if (type === 'router') {
    const related = mappings.filter((m) => m.router_id === id);
    return {
      relatedCount: related.length,
      message: related.length
        ? `Router รุ่นนี้มีความสัมพันธ์ (Mapping) เชื่อมอยู่ ${related.length} รายการ หากลบ Router รายการ Mapping ที่อ้างถึงจะไม่แสดงในผลการค้นหา`
        : 'ไม่พบ Mapping ที่ผูกกับ Router รุ่นนี้ สามารถลบได้อย่างปลอดภัย'
    };
  }
  return { relatedCount: 0, message: 'ยืนยันการลบรายการนี้?' };
}

// =========================================================================
// FIRESTORE ERROR HANDLER & REAL-TIME SYNC
// =========================================================================

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: state.auth?.currentUser?.uid || null,
      email: state.auth?.currentUser?.email || null
    }
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

function readParentHubUser() {
  try {
    if (window.parent && window.parent !== window && window.parent.__authUser) {
      return window.parent.__authUser;
    }
  } catch {
    // cross-origin fallback
  }
  return null;
}

function clearSubscriptions() {
  for (const u of state.unsubs) {
    try { u(); } catch { /* ignore */ }
  }
  state.unsubs = [];
}

export async function initFirebaseAndAuth({ onGateChange, onToast }) {
  const grant = () => {
    onGateChange('granted');
    notify();
  };

  const parentUser = readParentHubUser();
  if (parentUser) {
    state.hubSignedIn = true;
    state.hubAdmin = Boolean(parentUser.isAdmin === true);
    state.dbStatus = 'local';
    grant();
  }

  const authBootTimer = setTimeout(() => {
    if (!state.authResolved) {
      const pu = readParentHubUser();
      if (state.hubSignedIn || pu) {
        state.hubSignedIn = true;
        state.hubAdmin = Boolean(state.hubAdmin || (pu && pu.isAdmin === true));
        state.dbStatus = 'local';
        grant();
      } else {
        // Standalone / unauthenticated fallback: still allow read-only catalog viewing
        state.dbStatus = 'local';
        grant();
      }
    }
  }, 4500);

  window.addEventListener('message', (ev) => {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.origin && ev.origin !== window.location.origin) return;
    if (ev.data.type === 'hub-auth-change') {
      state.hubSignedIn = Boolean(ev.data.email || ev.data.isAdmin);
      state.hubAdmin = Boolean(ev.data.isAdmin === true);
      if (state.hubSignedIn) {
        grant();
      }
    }
  });

  try {
    const res = await fetch('../../firebase-applet-config.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const cfg = await res.json();
    if (!cfg || !cfg.apiKey) throw new Error('Invalid Firebase config');

    const app = getApps().length ? getApps()[0] : initializeApp(cfg);
    state.auth = getAuth(app);
    state.db = cfg.firestoreDatabaseId
      ? getFirestore(app, cfg.firestoreDatabaseId)
      : getFirestore(app);

    // Non-blocking startup connection test
    getDocFromServer(doc(state.db, 'test', 'connection')).catch((err) => {
      if (err && String(err.message || '').includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
    });

    onAuthStateChanged(state.auth, async (user) => {
      state.authResolved = true;
      clearTimeout(authBootTimer);
      state.user = user || null;
      state.isAdmin = false;
      clearSubscriptions();

      try {
        if (!user) {
          const pu = readParentHubUser();
          if (state.hubSignedIn || pu) {
            state.hubSignedIn = true;
            state.hubAdmin = Boolean(state.hubAdmin || (pu && pu.isAdmin === true));
            state.dbStatus = 'local';
            grant();
          } else {
            onGateChange('denied', 'กรุณาเข้าสู่ระบบก่อนใช้งาน', 'เปิดโปรแกรมผ่านหน้าหลักของระบบและเข้าสู่ระบบด้วยบัญชี Google เพื่อดูข้อมูลล่าสุด');
          }
          notify();
          return;
        }

        // Check admin role (creator email or /admins/{uid}) for edit/write controls
        if (String(user.email || '').toLowerCase() === ADMIN_EMAIL && user.emailVerified !== false) {
          state.isAdmin = true;
        } else {
          try {
            const adminSnap = await getDoc(doc(state.db, 'admins', user.uid));
            if (adminSnap.exists()) state.isAdmin = true;
          } catch {
            // Non-admin users safely remain read-only
          }
        }

        state.dbStatus = 'live';
        state.lastSyncAt = Date.now();
        grant();

        // Subscribe to the 4 normalized collections + legacy collections (all signed-in users can read)
        let hotfixPkgSynced = false;
        const subscribeCol = (colName, targetKey, maxDocs = 500) => {
          const q = query(collection(state.db, colName), limit(maxDocs));
          const unsub = onSnapshot(q, (snap) => {
            const next = new Map();
            snap.forEach((d) => next.set(d.id, d.data()));
            state[targetKey] = next;
            state.dbStatus = 'live';
            state.lastSyncAt = Date.now();
            notify();

            // One-time idempotent persistence of audited baseline packages into Firestore (admin only, never overwrites)
            if (colName === 'eqIntelPackages' && state.isAdmin && !hotfixPkgSynced) {
              hotfixPkgSynced = true;
              const auditedIds = ['pkg_g3_cvm_1000_500_399', 'pkg_g2_p4_maxx_iv_200_799'];
              for (const hotfixId of auditedIds) {
                if (!next.has(hotfixId)) {
                  const baseHotfix = BASELINE_PACKAGES.find((p) => p.package_id === hotfixId);
                  if (baseHotfix) {
                    void savePackageRecord(baseHotfix).catch(() => {});
                  }
                }
              }
            }
          }, (err) => {
            handleFirestoreError(err, 'list', colName);
          });
          state.unsubs.push(unsub);
        };

        subscribeCol('eqIntelPackages', 'fsPackages', 500);
        subscribeCol('eqIntelRouters', 'fsRouters', 300);
        subscribeCol('eqIntelMappings', 'fsMappings', 1000);
        subscribeCol('eqIntelWifiStandards', 'fsWifi', 100);
        subscribeCol('equipmentRouters', 'legacyFsRouters', 200);
        subscribeCol('equipmentPackages', 'legacyFsPackages', 200);
      } catch (err) {
        console.warn('Auth verification error:', err);
        state.dbStatus = 'local';
        grant();
      }
    });
  } catch (err) {
    state.authResolved = true;
    clearTimeout(authBootTimer);
    state.dbStatus = 'local';
    grant();
    if (onToast) onToast('ทำงานในโหมดฐานข้อมูลภายใน (Local)');
    console.warn('Firebase init error:', err);
  }
}

// =========================================================================
// CRUD WRITERS (Admin Only — Firestore Live + Local Fallback)
// =========================================================================

function assertAdminWrite() {
  if (!canEditCatalog()) {
    throw new Error('เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถแก้ไขข้อมูลได้');
  }
}

function canWriteFirestore() {
  return Boolean(state.isAdmin && state.db && state.user && state.user.uid);
}

export async function savePackageRecord(input) {
  assertAdminWrite();
  const id = safeId(input.package_id || makeSafeId('pkg', input.package_name_original), 'pkg');
  const orig = clampStr(input.package_name_original, 360);
  const group = clampStr(input.package_group || PACKAGE_GROUPS[2], 100);
  const status = VALID_PKG_STATUSES.has(input.package_status) ? input.package_status : 'Active';

  const basePayload = {
    package_id: id,
    package_name_original: orig,
    package_name_search: clampStr(input.package_name_search || normalizeSearchText(`${orig} ${group}`), 420),
    package_group: group,
    download_speed: clampInt(input.download_speed, 0, 100000),
    upload_speed: clampInt(input.upload_speed, 0, 100000),
    monthly_price: clampInt(input.monthly_price, 0, 1000000),
    contract_months: clampInt(input.contract_months, 0, 120),
    promotion_details: clampStr(input.promotion_details, 600),
    bundled_devices: clampStr(input.bundled_devices, 500),
    ais_playbox: clampStr(input.ais_playbox, 200),
    mobile_sim_details: clampStr(input.mobile_sim_details, 300),
    entertainment_details: clampStr(input.entertainment_details, 400),
    package_status: status,
    is_byod: Boolean(input.is_byod),
    source: clampStr(input.source || 'Admin UI', 240),
    notes: clampStr(input.notes, 800),
    deleted: Boolean(input.deleted)
  };

  if (canWriteFirestore()) {
    const existing = state.fsPackages.get(id);
    const fsPayload = {
      ...basePayload,
      updatedBy: state.user.uid,
      created_at: existing?.created_at || serverTimestamp(),
      updated_at: serverTimestamp()
    };
    try {
      await setDoc(doc(state.db, 'eqIntelPackages', id), fsPayload);
      return { ok: true, id, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'write', `eqIntelPackages/${id}`);
      throw err;
    }
  } else {
    state.localPackages.set(id, { ...basePayload, updatedBy: 'local', created_at: Date.now(), updated_at: Date.now() });
    persistLocalOverrides();
    notify();
    return { ok: true, id, mode: 'local' };
  }
}

export async function deletePackageRecord(pkgId) {
  assertAdminWrite();
  const pkg = getPackages().find((p) => p.package_id === pkgId);
  if (!pkg) return { ok: false };

  if (pkg._isBaseline) {
    return savePackageRecord({ ...pkg, deleted: true });
  }
  if (canWriteFirestore() && state.fsPackages.has(pkgId)) {
    try {
      await deleteDoc(doc(state.db, 'eqIntelPackages', pkgId));
      return { ok: true, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'delete', `eqIntelPackages/${pkgId}`);
      throw err;
    }
  }
  state.localPackages.delete(pkgId);
  persistLocalOverrides();
  notify();
  return { ok: true, mode: 'local' };
}

export async function saveRouterRecord(input) {
  assertAdminWrite();
  const id = safeId(input.router_id || makeSafeId('rtr', input.model_original), 'rtr');
  const brand = clampStr(input.brand || 'ไม่ระบุ', 80);
  const model = clampStr(input.model_original, 160);
  const eqCat = VALID_EQUIPMENT_CATEGORIES.has(input.equipment_category)
    ? input.equipment_category
    : 'Wi-Fi Router';
  const isNonWifi = eqCat === 'ONU' || eqCat === 'SFU';

  const basePayload = {
    router_id: id,
    brand,
    model_original: model,
    normalized_model_name: clampStr(input.normalized_model_name || `${brand} ${model}`.trim(), 160),
    model_aliases: clampStr(input.model_aliases, 500),
    hardware_revision: clampStr(input.hardware_revision, 120),
    wifi_generation: isNonWifi ? clampStr(input.wifi_generation || 'Not Applicable', 60) : clampStr(input.wifi_generation, 60),
    wifi_standard: clampStr(input.wifi_standard, 60),
    wifi_class: isNonWifi ? '' : clampStr(input.wifi_class, 60),
    equipment_category: eqCat,
    mesh_stream: clampStr(input.mesh_stream, 40),
    voip_support: VALID_BOOL_TRI.has(input.voip_support) ? input.voip_support : 'Unverified',
    eai_support: VALID_BOOL_TRI.has(input.eai_support) ? input.eai_support : 'Unverified',
    onu_sfu_type: clampStr(input.onu_sfu_type, 100),
    wan_port_speed: clampStr(input.wan_port_speed, 80),
    lan_port_speed: clampStr(input.lan_port_speed, 80),
    frequency_band: clampStr(input.frequency_band, 120),
    wifi_speed: clampStr(input.wifi_speed, 120),
    ethernet_ports: clampStr(input.ethernet_ports, 200),
    usb_ports: clampStr(input.usb_ports, 120),
    router_type: clampStr(input.router_type, 100),
    mesh_support: VALID_BOOL_TRI.has(input.mesh_support) ? input.mesh_support : 'Unverified',
    fttr_support: VALID_BOOL_TRI.has(input.fttr_support) ? input.fttr_support : 'Unverified',
    specification_status: VALID_SPEC_STATUSES.has(input.specification_status) ? input.specification_status : 'Pending Verification',
    specification_source: clampStr(input.specification_source || 'Admin UI', 240),
    specification_notes: clampStr(input.specification_notes, 800),
    general_compatibility: isNonWifi
      ? ''
      : (VALID_GENERAL_COMPATIBILITY.has(input.general_compatibility) ? input.general_compatibility : ''),
    deleted: Boolean(input.deleted)
  };

  if (canWriteFirestore()) {
    const existing = state.fsRouters.get(id);
    const fsPayload = {
      ...basePayload,
      updatedBy: state.user.uid,
      created_at: existing?.created_at || serverTimestamp(),
      updated_at: serverTimestamp()
    };
    try {
      await setDoc(doc(state.db, 'eqIntelRouters', id), fsPayload);
      return { ok: true, id, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'write', `eqIntelRouters/${id}`);
      throw err;
    }
  } else {
    state.localRouters.set(id, { ...basePayload, updatedBy: 'local', created_at: Date.now(), updated_at: Date.now() });
    persistLocalOverrides();
    notify();
    return { ok: true, id, mode: 'local' };
  }
}

export async function deleteRouterRecord(routerId) {
  assertAdminWrite();
  const r = getRouters().find((x) => x.router_id === routerId);
  if (!r) return { ok: false };

  if (r._isBaseline) {
    return saveRouterRecord({ ...r, deleted: true });
  }
  if (canWriteFirestore() && state.fsRouters.has(routerId)) {
    try {
      await deleteDoc(doc(state.db, 'eqIntelRouters', routerId));
      return { ok: true, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'delete', `eqIntelRouters/${routerId}`);
      throw err;
    }
  }
  state.localRouters.delete(routerId);
  persistLocalOverrides();
  notify();
  return { ok: true, mode: 'local' };
}

function buildMappingPayload(input, existingMappings = getMappings()) {
  const pkgId = safeId(input.package_id, 'pkg');
  const routerId = input.router_id === MODEL_NOT_SPECIFIED_ID ? MODEL_NOT_SPECIFIED_ID : safeId(input.router_id, 'rtr');
  const clsOverride = clampStr(input.wifi_class_override, 60);
  const defaultId = routerId === MODEL_NOT_SPECIFIED_ID && clsOverride
    ? `map_${pkgId}__class_${clsOverride.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
    : `map_${pkgId}__${routerId}`;
  const id = safeId(input.mapping_id || defaultId, 'map');

  const inferred = inferWifiMetaFromClass(clsOverride);
  let mappingStatus = VALID_MAP_STATUSES.has(input.mapping_status) ? input.mapping_status : 'Unverified';
  const mappingType = VALID_MAP_TYPES.has(input.mapping_type)
    ? input.mapping_type
    : (mappingStatus === 'BYOD' ? 'BYOD' : (input.role === 'Replacement' || input.role === 'Reference' ? 'Compatible Router' : 'Bundled Router'));
  const mappingScope = VALID_MAP_SCOPES.has(input.mapping_scope)
    ? input.mapping_scope
    : (routerId === MODEL_NOT_SPECIFIED_ID ? 'Exact Class' : 'Exact Model');

  let mappingPriority = VALID_MAP_PRIORITIES.has(input.mapping_priority)
    ? input.mapping_priority
    : (input.is_exclusive ? 'EXCLUSIVE' : resolveMappingPriority({
      package_id: pkgId,
      router_id: routerId,
      mapping_type: mappingType,
      mapping_status: mappingStatus,
      mapping_scope: mappingScope
    }));
  let isExclusive = Boolean(input.is_exclusive || mappingPriority === 'EXCLUSIVE');
  let mappingNotes = clampStr(input.mapping_notes, 600);
  let conflictDetected = false;

  // Write-time Exclusive Router Guard: prevent non-exclusive routers from overriding locked packages
  const deleted = Boolean(input.deleted);
  if (!deleted) {
    const lock = getExclusiveRouterLock(pkgId, existingMappings);
    if (lock && routerId !== lock.router_id) {
      conflictDetected = true;
      mappingStatus = 'Conflict';
      mappingPriority = 'GENERAL';
      isExclusive = false;
      const prefix = `[Conflict / Needs Review: ${lock.reason}]`;
      mappingNotes = mappingNotes.includes('Conflict / Needs Review')
        ? clampStr(mappingNotes, 600)
        : clampStr(`${prefix}${mappingNotes ? ' ' + mappingNotes : ''}`, 600);
    } else if (lock && routerId === lock.router_id) {
      mappingPriority = 'EXCLUSIVE';
      isExclusive = true;
    }
  }

  return {
    id,
    conflictDetected,
    basePayload: {
      mapping_id: id,
      package_id: pkgId,
      router_id: routerId,
      mapping_type: mappingType,
      mapping_status: mappingStatus,
      mapping_scope: mappingScope,
      mapping_priority: mappingPriority,
      is_exclusive: isExclusive,
      role: VALID_MAP_ROLES.has(input.role) ? input.role : 'Primary',
      unit_count: clampInt(input.unit_count, 0, 20),
      mapping_notes: mappingNotes,
      source: clampStr(input.source || 'Admin UI', 240),
      source_url: clampStr(input.source_url, 500),
      evidence_description: clampStr(input.evidence_description, 600),
      effective_date: clampStr(input.effective_date, 40),
      expiry_date: clampStr(input.expiry_date, 40),
      service_area: clampStr(input.service_area, 160),
      hardware_revision: clampStr(input.hardware_revision, 120),
      last_verified_date: clampStr(input.last_verified_date, 40),
      wifi_generation_override: clampStr(input.wifi_generation_override || inferred.generation, 60),
      wifi_class_override: clsOverride,
      deleted
    }
  };
}

export async function saveMappingRecord(input) {
  assertAdminWrite();
  const currentMappings = getMappings();
  const { id, basePayload, conflictDetected } = buildMappingPayload(input, currentMappings);
  const wasExisting = currentMappings.some((m) => m.mapping_id === id);
  const historyAction = basePayload.deleted ? 'delete' : (conflictDetected ? 'conflict' : (wasExisting ? 'update' : 'create'));

  if (canWriteFirestore()) {
    const existing = state.fsMappings.get(id);
    const fsPayload = {
      ...basePayload,
      updatedBy: state.user.uid,
      created_at: existing?.created_at || serverTimestamp(),
      updated_at: serverTimestamp()
    };
    try {
      await setDoc(doc(state.db, 'eqIntelMappings', id), fsPayload);
      recordMappingHistory(historyAction, basePayload, basePayload.mapping_notes || basePayload.source);
      return { ok: true, id, mode: 'firestore', conflictDetected };
    } catch (err) {
      handleFirestoreError(err, 'write', `eqIntelMappings/${id}`);
      throw err;
    }
  } else {
    state.localMappings.set(id, { ...basePayload, updatedBy: 'local', created_at: Date.now(), updated_at: Date.now() });
    persistLocalOverrides();
    recordMappingHistory(historyAction, basePayload, basePayload.mapping_notes || basePayload.source);
    notify();
    return { ok: true, id, mode: 'local', conflictDetected };
  }
}

export async function saveMappingBatch(records) {
  assertAdminWrite();
  const list = Array.isArray(records) ? records : [];
  if (!list.length) return { ok: true, count: 0, ids: [], conflictCount: 0, mode: canWriteFirestore() ? 'firestore' : 'local' };

  const currentMappings = getMappings();
  const existingIds = new Set(currentMappings.map((m) => m.mapping_id));
  const prepared = list.map((input) => buildMappingPayload(input, currentMappings));
  const conflictCount = prepared.filter((item) => item.conflictDetected).length;

  if (canWriteFirestore()) {
    try {
      const CHUNK = 400;
      for (let i = 0; i < prepared.length; i += CHUNK) {
        const chunk = prepared.slice(i, i + CHUNK);
        const batch = writeBatch(state.db);
        for (const item of chunk) {
          const existing = state.fsMappings.get(item.id);
          batch.set(doc(state.db, 'eqIntelMappings', item.id), {
            ...item.basePayload,
            updatedBy: state.user.uid,
            created_at: existing?.created_at || serverTimestamp(),
            updated_at: serverTimestamp()
          });
        }
        await batch.commit();
      }
      for (const item of prepared) {
        const action = item.conflictDetected ? 'conflict' : (existingIds.has(item.id) ? 'update' : 'create');
        recordMappingHistory(action, item.basePayload, item.basePayload.mapping_notes || item.basePayload.source);
      }
      return { ok: true, count: prepared.length, ids: prepared.map((x) => x.id), conflictCount, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'write', 'eqIntelMappings (batch)');
      throw err;
    }
  } else {
    const now = Date.now();
    for (const item of prepared) {
      const existing = state.localMappings.get(item.id);
      state.localMappings.set(item.id, {
        ...item.basePayload,
        updatedBy: 'local',
        created_at: existing?.created_at || now,
        updated_at: now
      });
      const action = item.conflictDetected ? 'conflict' : (existingIds.has(item.id) ? 'update' : 'create');
      recordMappingHistory(action, item.basePayload, item.basePayload.mapping_notes || item.basePayload.source);
    }
    persistLocalOverrides();
    notify();
    return { ok: true, count: prepared.length, ids: prepared.map((x) => x.id), conflictCount, mode: 'local' };
  }
}

export async function deleteMappingRecord(mappingId) {
  assertAdminWrite();
  const m = getMappings().find((x) => x.mapping_id === mappingId);
  if (!m) return { ok: false };

  if (m._isBaseline) {
    return saveMappingRecord({ ...m, deleted: true });
  }
  if (canWriteFirestore() && state.fsMappings.has(mappingId)) {
    try {
      await deleteDoc(doc(state.db, 'eqIntelMappings', mappingId));
      recordMappingHistory('delete', m, 'ลบรายการ Mapping');
      return { ok: true, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'delete', `eqIntelMappings/${mappingId}`);
      throw err;
    }
  }
  state.localMappings.delete(mappingId);
  persistLocalOverrides();
  recordMappingHistory('delete', m, 'ลบรายการ Mapping');
  notify();
  return { ok: true, mode: 'local' };
}

export async function saveWifiStandardRecord(input) {
  assertAdminWrite();
  const wifiClass = clampStr(input.wifi_class, 60);
  const id = safeId(input.wifi_id || `wifi_${wifiClass.toLowerCase()}`, 'wifi');

  const basePayload = {
    wifi_id: id,
    wifi_generation: clampStr(input.wifi_generation || 'Wi-Fi 6', 60),
    wifi_standard: clampStr(input.wifi_standard || '802.11ax', 60),
    wifi_class: wifiClass,
    frequency_band: clampStr(input.frequency_band || 'Dual Band 2.4 GHz / 5 GHz', 120),
    description: clampStr(input.description, 400),
    deleted: Boolean(input.deleted)
  };

  if (canWriteFirestore()) {
    const fsPayload = {
      ...basePayload,
      updatedBy: state.user.uid,
      updated_at: serverTimestamp()
    };
    try {
      await setDoc(doc(state.db, 'eqIntelWifiStandards', id), fsPayload);
      return { ok: true, id, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'write', `eqIntelWifiStandards/${id}`);
      throw err;
    }
  } else {
    state.localWifi.set(id, { ...basePayload, updatedBy: 'local', updated_at: Date.now() });
    persistLocalOverrides();
    notify();
    return { ok: true, id, mode: 'local' };
  }
}

export async function deleteWifiStandardRecord(wifiId) {
  assertAdminWrite();
  const w = getWifiStandards().find((x) => x.wifi_id === wifiId);
  if (!w) return { ok: false };

  if (w._isBaseline) {
    return saveWifiStandardRecord({ ...w, deleted: true });
  }
  if (canWriteFirestore() && state.fsWifi.has(wifiId)) {
    try {
      await deleteDoc(doc(state.db, 'eqIntelWifiStandards', wifiId));
      return { ok: true, mode: 'firestore' };
    } catch (err) {
      handleFirestoreError(err, 'delete', `eqIntelWifiStandards/${wifiId}`);
      throw err;
    }
  }
  state.localWifi.delete(wifiId);
  persistLocalOverrides();
  notify();
  return { ok: true, mode: 'local' };
}

export async function restoreBaselineRecord(table, id) {
  assertAdminWrite();
  const colMap = {
    packages: { col: 'eqIntelPackages', localKey: 'localPackages' },
    routers: { col: 'eqIntelRouters', localKey: 'localRouters' },
    mappings: { col: 'eqIntelMappings', localKey: 'localMappings' },
    wifi: { col: 'eqIntelWifiStandards', localKey: 'localWifi' }
  };
  const cfg = colMap[table];
  if (!cfg) return;

  state[cfg.localKey].delete(id);
  persistLocalOverrides();

  if (canWriteFirestore()) {
    try {
      await deleteDoc(doc(state.db, cfg.col, id));
    } catch (err) {
      handleFirestoreError(err, 'delete', `${cfg.col}/${id}`);
    }
  }
  notify();
}

// =========================================================================
// AUTOMATIC BACKUP SNAPSHOTS (localStorage)
// =========================================================================

export function getBackups() {
  try {
    const raw = localStorage.getItem(STORAGE_BACKUPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function createAutoBackup(reason = 'Pre-Import Auto Backup') {
  const idx = buildIndexes();
  const snapshot = {
    backup_id: `bak_${Date.now()}`,
    created_at: new Date().toISOString(),
    reason,
    counts: {
      packages: idx.packages.length,
      routers: idx.routers.length,
      mappings: idx.mappings.length,
      wifiStandards: idx.wifiStandards.length
    },
    data: {
      packages: idx.packages.map(stripMeta),
      routers: idx.routers.map(stripMeta),
      mappings: idx.mappings.map(stripMeta),
      wifiStandards: idx.wifiStandards.map(stripMeta)
    }
  };
  const list = [snapshot, ...getBackups()].slice(0, 8);
  try {
    localStorage.setItem(STORAGE_BACKUPS_KEY, JSON.stringify(list));
  } catch {
    // keep trimmed if storage tight
    try {
      localStorage.setItem(STORAGE_BACKUPS_KEY, JSON.stringify(list.slice(0, 2)));
    } catch { /* ignore */ }
  }
  return snapshot;
}

export async function restoreFromBackup(backupId) {
  const bak = getBackups().find((b) => b.backup_id === backupId);
  if (!bak || !bak.data) return { ok: false };
  createAutoBackup('Before Restoring Backup ' + backupId);
  for (const w of bak.data.wifiStandards || []) await saveWifiStandardRecord(w);
  for (const r of bak.data.routers || []) await saveRouterRecord(r);
  for (const p of bak.data.packages || []) await savePackageRecord(p);
  for (const m of bak.data.mappings || []) await saveMappingRecord(m);
  notify();
  return { ok: true, counts: bak.counts };
}

function stripMeta(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (k.startsWith('_') || k === 'created_at' || k === 'updated_at' || k === 'updatedBy') continue;
    out[k] = v;
  }
  return out;
}

// =========================================================================
// EXPORT ENGINE (JSON / CSV / Multi-Sheet Excel .xlsx)
// =========================================================================

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFullJson() {
  const idx = buildIndexes();
  const payload = {
    system: 'อุปกรณ์ & แพ็กเกจ (Router & Package Intelligence System)',
    exported_at: new Date().toISOString(),
    schema_version: '2.0-normalized-4-tables',
    counts: {
      packages: idx.packages.length,
      routers: idx.routers.length,
      mappings: idx.mappings.length,
      wifiStandards: idx.wifiStandards.length
    },
    packages: idx.packages.map(stripMeta),
    routers: idx.routers.map(stripMeta),
    mappings: idx.mappings.map(stripMeta),
    wifiStandards: idx.wifiStandards.map(stripMeta)
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `equipment-packages-backup-${dateTag}.json`);
}

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCombinedExportRows(idx = buildIndexes()) {
  const rows = [];
  for (const pkg of idx.packages) {
    const ms = idx.mappingsByPkg.get(pkg.package_id) || [];
    if (!ms.length) {
      rows.push({
        package_id: pkg.package_id,
        package_name_original: pkg.package_name_original,
        package_group: pkg.package_group,
        download_speed: pkg.download_speed || 0,
        upload_speed: pkg.upload_speed || 0,
        monthly_price: pkg.monthly_price || 0,
        contract_months: pkg.contract_months || 0,
        package_status: pkg.package_status,
        is_byod: pkg.is_byod ? 'Yes' : 'No',
        mapping_id: '',
        mapping_type: pkg.is_byod ? 'BYOD' : '',
        mapping_status: pkg.is_byod ? 'BYOD' : 'Missing Mapping',
        mapping_scope: '',
        role: '',
        unit_count: 0,
        router_id: '',
        router_brand: '',
        router_model: pkg.is_byod ? 'BYOD (Customer Own Router)' : 'ยังไม่มีข้อมูลยืนยัน',
        hardware_revision: '',
        wifi_generation: '',
        wifi_standard: '',
        wifi_class: '',
        frequency_band: '',
        source: pkg.source || '',
        source_url: '',
        evidence_description: pkg.is_byod ? 'แพ็กเกจนี้เป็น BYOD ลูกค้าใช้อุปกรณ์ Router ของตนเอง' : getMissingMappingReason(pkg),
        effective_date: '',
        expiry_date: '',
        service_area: '',
        last_verified_date: '',
        mapping_notes: pkg.notes || ''
      });
      continue;
    }
    for (const m of ms) {
      const r = m.router || {};
      rows.push({
        package_id: pkg.package_id,
        package_name_original: pkg.package_name_original,
        package_group: pkg.package_group,
        download_speed: pkg.download_speed || 0,
        upload_speed: pkg.upload_speed || 0,
        monthly_price: pkg.monthly_price || 0,
        contract_months: pkg.contract_months || 0,
        package_status: pkg.package_status,
        is_byod: pkg.is_byod ? 'Yes' : 'No',
        mapping_id: m.mapping_id,
        mapping_type: m.mapping_type || '',
        mapping_status: m.mapping_status || '',
        mapping_scope: m.mapping_scope || '',
        role: m.role || '',
        unit_count: m.unit_count ?? 1,
        router_id: m.router_id,
        router_brand: r.brand || '',
        router_model: r.model_original || '',
        hardware_revision: m.hardware_revision || r.hardware_revision || '',
        wifi_generation: m.wifi_generation_override || r.wifi_generation || '',
        wifi_standard: r.wifi_standard || '',
        wifi_class: m.wifi_class_override || r.wifi_class || '',
        frequency_band: r.frequency_band || '',
        source: m.source || '',
        source_url: m.source_url || '',
        evidence_description: m.evidence_description || '',
        effective_date: m.effective_date || '',
        expiry_date: m.expiry_date || '',
        service_area: m.service_area || '',
        last_verified_date: m.last_verified_date || '',
        mapping_notes: m.mapping_notes || ''
      });
    }
  }
  return rows;
}

export function buildAuditSummaryRows(idx = buildIndexes()) {
  const stats = getDashboardStats(idx);
  const c = stats.audit.checklists;
  return [
    { metric_group: 'Packages', metric_name: '1. Package ทั้งหมด', count: stats.totalPackages },
    { metric_group: 'Packages', metric_name: '2. Package ที่มี Router Mapping', count: stats.mappedPackagesCount },
    { metric_group: 'Packages', metric_name: '3. Package ที่ไม่มี Mapping (Non-BYOD)', count: stats.unmappedNonByodPackages },
    { metric_group: 'Packages', metric_name: '4. Package ที่ Confirmed', count: stats.confirmedPackagesCount },
    { metric_group: 'Packages', metric_name: '5. Package ที่ Family Level', count: stats.familyPackagesCount },
    { metric_group: 'Packages', metric_name: '6. Package ที่ Unverified', count: stats.unverifiedPackagesCount },
    { metric_group: 'Packages', metric_name: '7. Package ที่เป็น BYOD', count: stats.byodCount },
    { metric_group: 'Routers', metric_name: '8. Router ทั้งหมด', count: stats.totalRouters },
    { metric_group: 'Routers', metric_name: '9. Router ที่มี Wi-Fi Class ยืนยันแล้ว', count: stats.confirmedWifiClassRouters },
    { metric_group: 'Routers', metric_name: '10. Router ที่ยังไม่มี/ยังไม่ยืนยัน Wi-Fi Class', count: stats.unconfirmedWifiClassRouters },
    { metric_group: 'Mappings', metric_name: '11. Mapping ที่มี Source URL', count: stats.mappingsWithSourceUrlCount },
    { metric_group: 'Mappings', metric_name: '12. Mapping ที่ไม่มี Source URL', count: stats.mappingsWithoutSourceUrlCount },
    { metric_group: 'Mappings', metric_name: '13. Mapping ที่หมดอายุหรือไม่ทราบช่วงเวลาที่มีผล', count: stats.mappingsExpiredOrUnknownCount },
    { metric_group: 'Mappings', metric_name: 'Mapping ทั้งหมด', count: stats.totalMappings },
    { metric_group: 'Mappings', metric_name: 'Mapping: Confirmed', count: stats.confirmedMappings },
    { metric_group: 'Mappings', metric_name: 'Mapping: Family Level', count: stats.familyMappings },
    { metric_group: 'Mappings', metric_name: 'Mapping: Unverified', count: stats.unverifiedMappings },
    { metric_group: 'Mappings', metric_name: 'Mapping: Conflict', count: stats.conflictMappings },
    { metric_group: 'Checklist', metric_name: 'Package ที่ผูกกับ Router ที่ไม่ทราบ Wi-Fi Class', count: c.packagesWithUnknownClassRouter.length },
    { metric_group: 'Checklist', metric_name: 'Package ที่มี Router มากกว่า 1 รายการ', count: c.packagesWithMultipleRouters.length },
    { metric_group: 'Checklist', metric_name: 'Package ที่มีความสัมพันธ์ขัดแย้ง / รอยืนยันรุ่น', count: c.packagesWithConflictingMappings.length },
    { metric_group: 'Checklist', metric_name: 'Mapping ที่ยังไม่ระบุ Hardware Revision', count: c.mappingsMissingHwRevision.length },
    { metric_group: 'Checklist', metric_name: 'Package สถานะ Pending Verification', count: c.packagesPotentiallyMissing.length }
  ];
}

export function exportFullAuditJson() {
  const idx = buildIndexes();
  const stats = getDashboardStats(idx);
  const payload = {
    report: 'Full Package-Router-WiFi Class Audit Report',
    exported_at: new Date().toISOString(),
    summary: buildAuditSummaryRows(idx),
    missing_mappings: stats.audit.groupD.map((item) => ({
      package_id: item.pkg.package_id,
      package_name_original: item.pkg.package_name_original,
      package_group: item.pkg.package_group,
      speed: item.speed,
      price: item.price,
      status: item.mappingStatus,
      reason: item.reason
    })),
    unverified_or_conflict_mappings: idx.resolvedMappings
      .filter((m) => m.mapping_status === 'Unverified' || m.mapping_status === 'Conflict')
      .map((m) => ({
        mapping_id: m.mapping_id,
        package_name_original: m.pkg?.package_name_original || '',
        router_model: m.router?.model_original || m.router_id,
        mapping_type: m.mapping_type,
        mapping_status: m.mapping_status,
        mapping_scope: m.mapping_scope,
        source: m.source,
        source_url: m.source_url,
        mapping_notes: m.mapping_notes
      })),
    unconfirmed_routers: stats.audit.unconfirmedWifiClassRoutersList.map((r) => ({
      router_id: r.router_id,
      brand: r.brand,
      model_original: r.model_original,
      wifi_class: r.wifi_class || '',
      specification_status: r.specification_status,
      specification_notes: r.specification_notes || ''
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `equipment-full-audit-${dateTag}.json`);
}

export function exportTableCsv(tableName) {
  const idx = buildIndexes();
  let rows = [];
  if (tableName === 'packages') rows = idx.packages.map(stripMeta);
  else if (tableName === 'routers') rows = idx.routers.map(stripMeta);
  else if (tableName === 'mappings') {
    rows = idx.resolvedMappings.map((m) => ({
      ...stripMeta(m),
      package_name_original: m.pkg?.package_name_original || '',
      router_model: m.router ? `${m.router.brand} ${m.router.model_original}` : '',
      wifi_class: m.wifi_class_override || m.router?.wifi_class || ''
    }));
  } else if (tableName === 'wifiStandards') rows = idx.wifiStandards.map(stripMeta);
  else if (tableName === 'combined') rows = buildCombinedExportRows(idx);
  else if (tableName === 'unverifiedMappings') {
    rows = idx.resolvedMappings
      .filter((m) => m.mapping_status === 'Unverified' || m.mapping_status === 'Conflict')
      .map((m) => ({
        mapping_id: m.mapping_id,
        package_id: m.package_id,
        package_name_original: m.pkg?.package_name_original || '',
        router_id: m.router_id,
        router_model: m.router ? `${m.router.brand} ${m.router.model_original}` : '',
        wifi_class: m.wifi_class_override || m.router?.wifi_class || '',
        mapping_type: m.mapping_type,
        mapping_status: m.mapping_status,
        mapping_scope: m.mapping_scope,
        source: m.source || '',
        source_url: m.source_url || '',
        evidence_description: m.evidence_description || '',
        mapping_notes: m.mapping_notes || ''
      }));
  } else if (tableName === 'missingMappings') {
    const audit = getAuditReport(idx);
    rows = audit.groupD.map((item) => ({
      package_id: item.pkg.package_id,
      package_name: item.pkg.package_name_original,
      package_group: item.pkg.package_group,
      package_speed: item.speed,
      package_price: item.price,
      router_mapping_status: item.mappingStatus,
      reason: item.reason
    }));
  } else if (tableName === 'fullAudit') {
    rows = buildAuditSummaryRows(idx);
  }

  if (!rows.length) return false;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `equipment-${tableName}-${dateTag}.csv`);
  return true;
}

export function exportAllExcel() {
  const XLSX = window.XLSX;
  if (!XLSX) {
    throw new Error('ไม่พบไลบรารี Excel (SheetJS) กรุณารีเฟรชหน้าเว็บ');
  }
  const idx = buildIndexes();
  const audit = getAuditReport(idx);
  const wb = XLSX.utils.book_new();
  const addSheet = (name, rows) => {
    const safeRows = rows.length ? rows : [{ info: 'ไม่มีข้อมูล' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  };
  addSheet('Package_Master', idx.packages.map(stripMeta));
  addSheet('Router_Master', idx.routers.map(stripMeta));
  addSheet('Package_Router_Mapping', idx.resolvedMappings.map((m) => ({
    ...stripMeta(m),
    package_name_original: m.pkg?.package_name_original || '',
    router_brand: m.router?.brand || '',
    router_model: m.router?.model_original || '',
    wifi_class: m.wifi_class_override || m.router?.wifi_class || ''
  })));
  addSheet('Combined_Pkg_Router_WiFi', buildCombinedExportRows(idx));
  addSheet('Unverified_Mappings', idx.resolvedMappings
    .filter((m) => m.mapping_status === 'Unverified' || m.mapping_status === 'Conflict')
    .map((m) => ({
      mapping_id: m.mapping_id,
      package_name_original: m.pkg?.package_name_original || '',
      router_model: m.router ? `${m.router.brand} ${m.router.model_original}` : '',
      mapping_type: m.mapping_type,
      mapping_status: m.mapping_status,
      mapping_scope: m.mapping_scope,
      source: m.source || '',
      source_url: m.source_url || '',
      mapping_notes: m.mapping_notes || ''
    })));
  addSheet('Missing_Mappings', audit.groupD.map((item) => ({
    package_id: item.pkg.package_id,
    package_name: item.pkg.package_name_original,
    package_group: item.pkg.package_group,
    package_speed: item.speed,
    package_price: item.price,
    router_mapping_status: item.mappingStatus,
    reason: item.reason
  })));
  addSheet('Audit_Summary', buildAuditSummaryRows(idx));
  addSheet('WiFi_Standard_Master', idx.wifiStandards.map(stripMeta));

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `equipment-packages-master-${dateTag}.xlsx`);
}

// =========================================================================
// IMPORT PIPELINE (CSV / JSON / Excel .xlsx -> Preview -> Validate -> Backup -> Apply)
// =========================================================================

function parseCsvText(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // skip
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1)
    .filter((r) => r.some((c) => String(c || '').trim() !== ''))
    .map((r) => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] !== undefined ? r[idx].trim() : ''; });
      return obj;
    });
}

function validateTableRows(table, rawRows, idx) {
  const validRows = [];
  const duplicates = [];
  const missingFieldRows = [];
  const warnings = [];
  const errors = [];

  const existingPkgIds = new Set(idx.packages.map((p) => p.package_id));
  const existingPkgNames = new Set(idx.packages.map((p) => p.package_name_original.toLowerCase()));
  const existingRouterIds = new Set(idx.routers.map((r) => r.router_id));
  const existingRouterModels = new Set(idx.routers.map((r) => `${r.brand} ${r.model_original}`.toLowerCase()));
  const existingRouterOrigOnly = new Set(idx.routers.map((r) => String(r.model_original || '').trim().toLowerCase()));
  const existingMapIds = new Set(idx.mappings.map((m) => m.mapping_id));
  const existingWifiIds = new Set(idx.wifiStandards.map((w) => w.wifi_id));

  const seenInBatchIds = new Set();
  const seenInBatchModels = new Set();
  let unverifiedWifiClassCount = 0;
  let invalidCategoryCount = 0;
  let missingHwRevCount = 0;

  rawRows.forEach((row, i) => {
    const rowNum = i + 1;
    if (table === 'packages') {
      const name = String(row.package_name_original || '').trim();
      if (!name) {
        missingFieldRows.push({ rowNum, field: 'package_name_original', reason: 'ต้องระบุชื่อแพ็กเกจต้นฉบับ' });
        errors.push(`แถว ${rowNum}: ขาด package_name_original`);
        return;
      }
      const id = row.package_id ? safeId(row.package_id, 'pkg') : makeSafeId('pkg', name);
      const isDup = existingPkgIds.has(id) || existingPkgNames.has(name.toLowerCase()) || seenInBatchIds.has(id);
      if (isDup) duplicates.push({ rowNum, id, label: name });
      seenInBatchIds.add(id);
      validRows.push({ ...row, package_id: id, package_name_original: name, _isDup: isDup });
    } else if (table === 'routers') {
      const model = String(row.model_original || '').trim();
      const brand = String(row.brand || '').trim();
      if (!model || !brand) {
        missingFieldRows.push({ rowNum, field: !brand ? 'brand' : 'model_original', reason: 'ต้องระบุ brand และ model_original' });
        errors.push(`แถว ${rowNum}: ขาด brand หรือ model_original`);
        return;
      }
      const id = row.router_id ? safeId(row.router_id, 'rtr') : makeSafeId('rtr', `${brand}_${model}`);
      const modelKey = model.toLowerCase();
      const brandModelKey = `${brand} ${model}`.toLowerCase();
      const isDup = existingRouterIds.has(id) || existingRouterModels.has(brandModelKey) || existingRouterOrigOnly.has(modelKey) || seenInBatchIds.has(id) || seenInBatchModels.has(modelKey);
      if (isDup) duplicates.push({ rowNum, id, label: `${brand} ${model}` });
      seenInBatchIds.add(id);
      seenInBatchModels.add(modelKey);

      const eqCat = String(row.equipment_category || '').trim();
      if (eqCat && !VALID_EQUIPMENT_CATEGORIES.has(eqCat)) {
        invalidCategoryCount++;
        warnings.push(`แถว ${rowNum} (${model}): equipment_category "${eqCat}" ไม่อยู่ในรายการมาตรฐาน — จะจัดกลุ่มอัตโนมัติ`);
      }
      const isNonWifi = eqCat === 'ONU' || eqCat === 'SFU';
      const wCls = String(row.wifi_class || '').trim();
      if (isNonWifi && wCls) {
        warnings.push(`แถว ${rowNum} (${model}): อุปกรณ์กลุ่ม ${eqCat} จะไม่ถูกกำหนด Wi-Fi Class "${wCls}" (ล้างค่า Wi-Fi Class อัตโนมัติ)`);
      }
      if (!isNonWifi && !wCls) {
        unverifiedWifiClassCount++;
      }
      if (!String(row.hardware_revision || '').trim()) {
        missingHwRevCount++;
      }

      validRows.push({
        ...row,
        router_id: id,
        brand,
        model_original: model,
        normalized_model_name: String(row.normalized_model_name || `${brand} ${model}`).trim(),
        equipment_category: VALID_EQUIPMENT_CATEGORIES.has(eqCat) ? eqCat : 'Wi-Fi Router',
        wifi_class: isNonWifi ? '' : wCls,
        _isDup: isDup
      });
    } else if (table === 'mappings') {
      const pkgId = String(row.package_id || '').trim();
      const routerId = String(row.router_id || '').trim();
      if (!pkgId || !routerId) {
        missingFieldRows.push({ rowNum, field: 'package_id / router_id', reason: 'ต้องระบุ package_id และ router_id' });
        errors.push(`แถว ${rowNum}: ขาด package_id หรือ router_id`);
        return;
      }
      const id = row.mapping_id ? safeId(row.mapping_id, 'map') : `map_${safeId(pkgId, 'p')}__${safeId(routerId, 'r')}`;
      const isDup = existingMapIds.has(id);
      if (isDup) duplicates.push({ rowNum, id, label: `${pkgId} ↔ ${routerId}` });
      validRows.push({ ...row, mapping_id: id, package_id: pkgId, router_id: routerId, _isDup: isDup });
    } else if (table === 'wifiStandards') {
      const cls = String(row.wifi_class || '').trim();
      if (!cls) {
        missingFieldRows.push({ rowNum, field: 'wifi_class', reason: 'ต้องระบุ wifi_class' });
        errors.push(`แถว ${rowNum}: ขาด wifi_class`);
        return;
      }
      const id = row.wifi_id ? safeId(row.wifi_id, 'wifi') : `wifi_${cls.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      const isDup = existingWifiIds.has(id);
      if (isDup) duplicates.push({ rowNum, id, label: cls });
      validRows.push({ ...row, wifi_id: id, wifi_class: cls, _isDup: isDup });
    } else if (table === 'evidence') {
      const mapId = String(row.mapping_id || '').trim();
      if (!mapId) {
        missingFieldRows.push({ rowNum, field: 'mapping_id', reason: 'ต้องระบุ mapping_id สำหรับอัปเดตหลักฐาน/Source URL' });
        errors.push(`แถว ${rowNum}: ขาด mapping_id`);
        return;
      }
      if (!existingMapIds.has(mapId)) {
        missingFieldRows.push({ rowNum, field: 'mapping_id', reason: `ไม่พบ mapping_id "${mapId}" ในฐานข้อมูลเดิม` });
        errors.push(`แถว ${rowNum}: ไม่พบ mapping_id ${mapId}`);
        return;
      }
      validRows.push({ ...row, mapping_id: mapId, _isDup: false });
    }
  });

  const checklist = [
    { key: 'duplicate', label: 'Duplicate Check', status: duplicates.length ? 'warn' : 'ok', detail: duplicates.length ? `พบรายการซ้ำ ${duplicates.length} รายการ (โหมดเริ่มต้นจะข้ามไม่เขียนทับ)` : 'ไม่พบรายการซ้ำ' },
    { key: 'missing_model', label: 'Missing Model / Required Fields', status: missingFieldRows.length ? 'risk' : 'ok', detail: missingFieldRows.length ? `พบแถวขาดฟิลด์บังคับ ${missingFieldRows.length} แถว (ถูกกันออก)` : 'ครบทุกแถว' },
    { key: 'wifi_class', label: 'Wi-Fi Class Check', status: unverifiedWifiClassCount ? 'warn' : 'ok', detail: table === 'routers' ? (unverifiedWifiClassCount ? `รอตรวจสอบ Wi-Fi Class ${unverifiedWifiClassCount} รุ่น (ไม่เดาค่าอัตโนมัติ)` : 'ระบุ Wi-Fi Class ครบ/แยก ONU-SFU ถูกต้อง') : 'N/A' },
    { key: 'hw_revision', label: 'Hardware Revision Check', status: missingHwRevCount && table === 'routers' ? 'info' : 'ok', detail: table === 'routers' ? (missingHwRevCount ? `ไม่ระบุ Hardware Revision ${missingHwRevCount} รุ่น (อนุญาตให้เว้นว่างตามหลักฐาน)` : 'ระบุครบทุกรุ่น') : 'N/A' },
    { key: 'mapping', label: 'Package Mapping Preservation', status: 'ok', detail: `สงวน Mapping เดิมครบ ${idx.resolvedMappings.length} รายการ (Non-destructive)` },
    { key: 'equipment_category', label: 'Equipment Category Check', status: invalidCategoryCount ? 'warn' : 'ok', detail: table === 'routers' ? (invalidCategoryCount ? `ปรับหมวดหมู่อัตโนมัติ ${invalidCategoryCount} แถว` : 'ผ่านมาตรฐาน 6 หมวดหมู่ครบถ้วน') : 'N/A' },
    { key: 'search_index', label: 'Search Index Readiness', status: validRows.length ? 'ok' : 'warn', detail: validRows.length ? `พร้อมดัชนีค้นหา ${validRows.length} แถวทันทีหลังบันทึก` : 'ไม่มีแถวพร้อมนำเข้า' }
  ];

  return { validRows, duplicates, missingFieldRows, warnings, errors, checklist };
}

export async function parseImportFile(file, targetTable = 'auto') {
  const ext = String(file.name || '').toLowerCase().split('.').pop();
  const idx = buildIndexes();
  const batches = [];

  if (ext === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      const tbl = targetTable === 'auto' ? detectTableFromRow(parsed[0]) : targetTable;
      batches.push({ table: tbl, ...validateTableRows(tbl, parsed, idx), totalRows: parsed.length });
    } else if (parsed && typeof parsed === 'object') {
      const keyMap = [
        ['packages', 'packages'],
        ['routers', 'routers'],
        ['mappings', 'mappings'],
        ['wifiStandards', 'wifiStandards'],
        ['evidence', 'evidence']
      ];
      for (const [k, tbl] of keyMap) {
        if (Array.isArray(parsed[k]) && parsed[k].length) {
          batches.push({ table: tbl, ...validateTableRows(tbl, parsed[k], idx), totalRows: parsed[k].length });
        }
      }
    }
  } else if (ext === 'csv') {
    const text = await file.text();
    const rows = parseCsvText(text);
    const tbl = targetTable === 'auto' ? detectTableFromRow(rows[0]) : targetTable;
    batches.push({ table: tbl, ...validateTableRows(tbl, rows, idx), totalRows: rows.length });
  } else if (ext === 'xlsx' || ext === 'xls') {
    const XLSX = window.XLSX;
    if (!XLSX) throw new Error('ไม่พบไลบรารี Excel (SheetJS)');
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheetTableMap = {
      package_master: 'packages',
      packages: 'packages',
      router_master: 'routers',
      routers: 'routers',
      package_router_mapping: 'mappings',
      mappings: 'mappings',
      wifi_standard_master: 'wifiStandards',
      wifistandards: 'wifiStandards',
      source_evidence: 'evidence',
      evidence: 'evidence'
    };
    for (const sheetName of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
      if (!rows.length) continue;
      const mapped = sheetTableMap[sheetName.toLowerCase().replace(/\s+/g, '_')];
      const tbl = targetTable !== 'auto' ? targetTable : (mapped || detectTableFromRow(rows[0]));
      batches.push({ table: tbl, sheetName, ...validateTableRows(tbl, rows, idx), totalRows: rows.length });
    }
  } else {
    throw new Error('รองรับเฉพาะไฟล์ .json, .csv และ .xlsx เท่านั้น');
  }

  return {
    fileName: file.name,
    ext,
    batches,
    totalValid: batches.reduce((s, b) => s + b.validRows.length, 0),
    totalDuplicates: batches.reduce((s, b) => s + b.duplicates.length, 0),
    totalMissing: batches.reduce((s, b) => s + b.missingFieldRows.length, 0),
    allWarnings: batches.flatMap((b) => (b.warnings || []).map((w) => `[${b.table}] ${w}`)),
    allErrors: batches.flatMap((b) => b.errors.map((e) => `[${b.table}] ${e}`))
  };
}

function detectTableFromRow(row) {
  if (!row || typeof row !== 'object') return 'packages';
  if ('package_name_original' in row) return 'packages';
  if ('model_original' in row) return 'routers';
  if ('mapping_id' in row && ('source_url' in row || 'evidence_description' in row) && !('package_id' in row)) return 'evidence';
  if ('mapping_status' in row || ('package_id' in row && 'router_id' in row)) return 'mappings';
  if ('wifi_class' in row && 'wifi_standard' in row) return 'wifiStandards';
  return 'packages';
}

export async function applyImportPreview(preview, duplicateMode = 'skip') {
  if (!preview || !preview.batches?.length) return { applied: 0, skipped: 0 };

  // Always auto-backup before modifying data
  const backup = createAutoBackup(`Auto-Backup before importing ${preview.fileName}`);

  let applied = 0;
  let skipped = 0;
  const existingMapById = new Map(getMappings().map((m) => [m.mapping_id, m]));

  for (const batch of preview.batches) {
    for (const row of batch.validRows) {
      if (row._isDup && duplicateMode === 'skip') {
        skipped++;
        continue;
      }
      if (batch.table === 'packages') await savePackageRecord(row);
      else if (batch.table === 'routers') await saveRouterRecord(row);
      else if (batch.table === 'mappings') await saveMappingRecord(row);
      else if (batch.table === 'wifiStandards') await saveWifiStandardRecord(row);
      else if (batch.table === 'evidence') {
        const cur = existingMapById.get(row.mapping_id);
        if (cur) {
          await saveMappingRecord({
            ...cur,
            source: row.source || cur.source,
            source_url: row.source_url !== undefined && row.source_url !== '' ? row.source_url : cur.source_url,
            evidence_description: row.evidence_description !== undefined && row.evidence_description !== '' ? row.evidence_description : cur.evidence_description,
            effective_date: row.effective_date !== undefined && row.effective_date !== '' ? row.effective_date : cur.effective_date,
            expiry_date: row.expiry_date !== undefined && row.expiry_date !== '' ? row.expiry_date : cur.expiry_date,
            service_area: row.service_area !== undefined && row.service_area !== '' ? row.service_area : cur.service_area,
            hardware_revision: row.hardware_revision !== undefined && row.hardware_revision !== '' ? row.hardware_revision : cur.hardware_revision,
            last_verified_date: row.last_verified_date !== undefined && row.last_verified_date !== '' ? row.last_verified_date : cur.last_verified_date
          });
        }
      }
      applied++;
    }
  }

  notify();
  return { applied, skipped, backupId: backup.backup_id };
}
