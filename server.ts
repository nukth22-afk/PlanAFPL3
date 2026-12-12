import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import dotenv from 'dotenv';
import * as XLSX from 'xlsx';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function getPort(): number {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    return Number(process.argv[portArgIndex + 1]);
  }
  if (process.env.NODE_ENV === 'production') {
    return Number(process.env.PORT) || 3000;
  }
  return 3000;
}
const app = express();
const PORT = getPort();

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: '10mb' }));

interface LatLon {
  lat: number;
  lon: number;
}

interface RoutePairRequest {
  id?: string;
  origin: LatLon;
  destination: LatLon;
}

// Calculate straight line distance (Haversine) in meters
function haversineMeters(c1: LatLon, c2: LatLon): number {
  const R = 6371000; // meters
  const dLat = (c2.lat - c1.lat) * Math.PI / 180;
  const dLon = (c2.lon - c1.lon) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(c1.lat * Math.PI / 180) * Math.cos(c2.lat * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Routes API helper for a single pair with 4-second timeout
async function callComputeRoute(origin: LatLon, destination: LatLon, apiKey: string) {
  const url = 'https://routes.googleapis.com/directions/v2:computeRoutes';
  const body = {
    origin: {
      location: {
        latLng: {
          latitude: origin.lat,
          longitude: origin.lon,
        },
      },
    },
    destination: {
      location: {
        latLng: {
          latitude: destination.lat,
          longitude: destination.lon,
        },
      },
    },
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000), // 4 seconds max per call
    });

    const status = response.status;
    const data = await response.json().catch(() => ({}));

    if (status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      return {
        status: 429,
        error: 'RESOURCE_EXHAUSTED',
        message: data?.error?.message || 'Quota exceeded for Routes API',
      };
    }

    if (status === 403 || status === 401 || data?.error?.status === 'PERMISSION_DENIED' || data?.error?.status === 'UNAUTHENTICATED') {
      return {
        status,
        error: data?.error?.status || 'PERMISSION_DENIED',
        message: data?.error?.message || 'Permission denied for Routes API',
        permanentError: true,
      };
    }

    if (!response.ok) {
      return {
        status,
        error: data?.error?.status || 'ROUTES_API_ERROR',
        message: data?.error?.message || `HTTP error ${status}`,
      };
    }

    const route = data.routes?.[0];
    if (!route) {
      return {
        status: 404,
        error: 'NO_ROUTE_FOUND',
        message: 'No route found between the points',
      };
    }

    let durationSeconds = 0;
    if (typeof route.duration === 'string') {
      durationSeconds = parseInt(route.duration.replace('s', ''), 10) || 0;
    } else if (typeof route.duration === 'number') {
      durationSeconds = route.duration;
    }

    return {
      status: 200,
      distanceMeters: route.distanceMeters || 0,
      durationSeconds,
      polyline: route.polyline?.encodedPolyline || '',
      source: 'google_maps',
    };
  } catch (err: any) {
    return {
      status: 504,
      error: 'TIMEOUT_OR_NETWORK_ERROR',
      message: err?.message || 'Request timeout',
    };
  }
}

function encodePolyline(coords: Array<{ lat: number; lon: number }>): string {
  function encodeValue(val: number): string {
    let num = Math.round(val * 1e5);
    num = num < 0 ? ~(num << 1) : num << 1;
    let str = '';
    while (num >= 0x20) {
      str += String.fromCharCode((0x20 | (num & 0x1f)) + 63);
      num >>= 5;
    }
    str += String.fromCharCode(num + 63);
    return str;
  }
  let str = '', prevLat = 0, prevLng = 0;
  for (let i = 0; i < coords.length; i++) {
    const lat = coords[i].lat, lng = coords[i].lon;
    str += encodeValue(lat - prevLat);
    str += encodeValue(lng - prevLng);
    prevLat = lat;
    prevLng = lng;
  }
  return str;
}

// Fallback estimation using realistic Bangkok road circuity (1.35x) and average speed (22 km/h in traffic)
function fallbackEstimate(origin: LatLon, destination: LatLon) {
  const directMeters = haversineMeters(origin, destination);
  const roadMeters = Math.round(directMeters * 1.35);
  // Average city driving speed: 22 km/h = 6.11 m/s
  const durationSeconds = Math.round(roadMeters / 6.11) + 120; // +2 mins for intersections/stops
  const pts: Array<{ lat: number; lon: number }> = [];
  const steps = 8;
  for (let s = 0; s <= steps; s++) {
    const f = s / steps;
    const curve = Math.sin(f * Math.PI) * 0.0018;
    pts.push({
      lat: origin.lat + (destination.lat - origin.lat) * f + curve,
      lon: origin.lon + (destination.lon - origin.lon) * f - curve,
    });
  }
  return {
    status: 200,
    distanceMeters: roadMeters,
    durationSeconds,
    polyline: encodePolyline(pts),
    source: 'fallback_estimate',
  };
}

async function getRoadRoute(origin: LatLon, destination: LatLon) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${destination.lon},${destination.lat};${origin.lon},${origin.lat}?overview=full&geometries=polyline`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const data = await res.json();
      if (data && data.code === 'Ok' && data.routes?.[0]) {
        const r = data.routes[0];
        return {
          status: 200,
          distanceMeters: Math.round(r.distance),
          durationSeconds: Math.round(r.duration),
          polyline: r.geometry,
          source: 'osrm',
        };
      }
    }
  } catch {}
  return fallbackEstimate(origin, destination);
}

// Single route calculation endpoint
app.post('/api/routes/compute', async (req: Request, res: Response) => {
  try {
    const { origin, destination } = req.body;
    if (!origin || !destination || origin.lat == null || origin.lon == null || destination.lat == null || destination.lon == null) {
      return res.status(400).json({ error: 'Origin and destination coordinates are required' });
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || (req.headers['x-goog-api-key'] as string);

    if (apiKey) {
      const result = await callComputeRoute(origin, destination, apiKey);
      if (result.status === 429) {
        return res.status(429).json(result);
      }
      if (result.status === 200) {
        return res.json(result);
      }
      const fallback = fallbackEstimate(origin, destination);
      return res.json({
        ...fallback,
        apiWarning: result.message,
      });
    }

    const fallback = await getRoadRoute(origin, destination);
    return res.json(fallback);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Server internal error' });
  }
});

// Batch route calculation endpoint with concurrency and fast failover
app.post('/api/routes/batch', async (req: Request, res: Response) => {
  try {
    const { pairs } = req.body as { pairs: RoutePairRequest[] };
    if (!Array.isArray(pairs) || pairs.length === 0) {
      return res.status(400).json({ error: 'pairs array is required' });
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || (req.headers['x-goog-api-key'] as string);
    const results: Record<string, any> = {};
    let quotaExceeded = false;
    let apiDisabledOrDenied = false;

    // Process in parallel chunks of 5 concurrent requests
    const CHUNK_SIZE = 5;
    for (let i = 0; i < pairs.length; i += CHUNK_SIZE) {
      const chunk = pairs.slice(i, i + CHUNK_SIZE);

      await Promise.all(
        chunk.map(async (p) => {
          const key = p.id || `${p.origin.lat.toFixed(5)},${p.origin.lon.toFixed(5)}->${p.destination.lat.toFixed(5)},${p.destination.lon.toFixed(5)}`;

          if (quotaExceeded || apiDisabledOrDenied || !apiKey) {
            results[key] = {
              ...(await getRoadRoute(p.origin, p.destination)),
              quotaExceeded,
              apiDisabled: apiDisabledOrDenied,
            };
            return;
          }

          try {
            const resSingle = await callComputeRoute(p.origin, p.destination, apiKey);
            if (resSingle.status === 429) {
              quotaExceeded = true;
              results[key] = {
                ...(await getRoadRoute(p.origin, p.destination)),
                quotaExceeded: true,
                error: 'RESOURCE_EXHAUSTED',
              };
            } else if ((resSingle as any).permanentError) {
              apiDisabledOrDenied = true;
              results[key] = {
                ...(await getRoadRoute(p.origin, p.destination)),
                apiWarning: resSingle.message,
              };
            } else if (resSingle.status === 200) {
              results[key] = resSingle;
            } else {
              results[key] = {
                ...(await getRoadRoute(p.origin, p.destination)),
                apiWarning: resSingle.message,
              };
            }
          } catch {
            results[key] = await getRoadRoute(p.origin, p.destination);
          }
        })
      );
    }

    return res.json({
      results,
      quotaExceeded,
      apiDisabled: apiDisabledOrDenied,
      hasApiKey: Boolean(apiKey),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Server internal error' });
  }
});

// Check status endpoint
app.get('/api/routes/status', (_req: Request, res: Response) => {
  const hasKey = Boolean(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY);
  res.json({
    status: 'ok',
    hasKey,
    attribution: 'gmp_mcp_codeassist_v1_aistudio',
  });
});

// Maps client config endpoint
app.get('/api/maps/config', (_req: Request, res: Response) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  res.json({
    apiKey,
    attribution: 'gmp_mcp_codeassist_v1_aistudio',
  });
});

// ===== Real-Time Active Users Presence System =====
interface ActiveSession {
  lastSeen: number;
  res?: Response;
}

const activeSessions = new Map<string, ActiveSession>();
const SESSION_TTL_MS = 150000; // 150 seconds sliding window (survives background tab throttling)

function getActiveUserCount(): number {
  const now = Date.now();
  let count = 0;
  for (const [id, session] of activeSessions.entries()) {
    if (now - session.lastSeen <= SESSION_TTL_MS) {
      count++;
    } else {
      activeSessions.delete(id);
    }
  }
  return Math.max(1, count);
}

function broadcastPresence() {
  const count = getActiveUserCount();
  const payload = `data: ${JSON.stringify({ type: 'presence', count, timestamp: Date.now() })}\n\n`;
  for (const [id, session] of activeSessions.entries()) {
    if (session.res && !session.res.writableEnded) {
      try {
        session.res.write(payload);
      } catch {
        session.res = undefined;
      }
    }
  }
}

// Prune inactive sessions every 5 seconds
setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const [id, session] of activeSessions.entries()) {
    if (now - session.lastSeen > SESSION_TTL_MS) {
      activeSessions.delete(id);
      changed = true;
    }
  }
  if (changed) {
    broadcastPresence();
  }
}, 5000);

// SSE stream for real-time presence updates
app.get('/api/presence/stream', (req: Request, res: Response) => {
  const sessionId = String(req.query.sessionId || '').trim() || `usr_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const existing = activeSessions.get(sessionId);
  if (existing) {
    existing.lastSeen = Date.now();
    existing.res = res;
  } else {
    activeSessions.set(sessionId, { lastSeen: Date.now(), res });
    broadcastPresence();
  }

  // Keep connection alive with periodic comments
  const keepAliveInterval = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAliveInterval);
    const s = activeSessions.get(sessionId);
    if (s && s.res === res) {
      s.res = undefined;
    }
  });
});

// Heartbeat endpoint
app.post('/api/presence/heartbeat', (req: Request, res: Response) => {
  const sessionId = String(req.body?.sessionId || '').trim();
  if (sessionId) {
    const existing = activeSessions.get(sessionId);
    if (existing) {
      existing.lastSeen = Date.now();
    } else {
      activeSessions.set(sessionId, { lastSeen: Date.now() });
      broadcastPresence();
    }
  }
  res.json({ count: getActiveUserCount() });
});

// Leave beacon endpoint (when tab/browser closes)
app.post('/api/presence/leave', (req: Request, res: Response) => {
  let sessionId = '';
  if (req.body && typeof req.body === 'object') {
    sessionId = String(req.body.sessionId || '').trim();
  } else if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      sessionId = String(parsed.sessionId || '').trim();
    } catch {}
  }
  if (sessionId && activeSessions.has(sessionId)) {
    activeSessions.delete(sessionId);
    broadcastPresence();
  }
  res.json({ ok: true, count: getActiveUserCount() });
});

// Presence count query endpoint
app.get('/api/presence/count', (_req: Request, res: Response) => {
  res.json({ count: getActiveUserCount() });
});

// ===== Area ROM Search Cached Google Sheets CSV Endpoint =====
const AREA_ROM_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vTqZ-wlrqIB2aB4GoLiiUNk946EGiHCo0JZxPnDw08KMofmBs9g8z1L6JD2OYTEFaipCKR_AngY6Qv_/pub?output=csv';
const AREA_ROM_CACHE_TTL_MS = 5 * 60 * 1000;
interface AreaRomPayload {
  totalRows: number;
  teams: string[];
  regions: string[];
  rows: Array<[number, number, string, string, string, string]>;
}
let areaRomCache: { fetchedAt: number; payload: AreaRomPayload } | null = null;
let areaRomInFlight: Promise<AreaRomPayload> | null = null;

function parseAreaRomCsvLine(line: string): string[] {
  if (line.indexOf('"') === -1) return line.split(',');
  const cells: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cell);
      cell = '';
    } else {
      cell += ch;
    }
  }
  cells.push(cell);
  return cells;
}

function buildCompactAreaRomPayload(text: string) {
  const rawLines: string[] = [];
  let start = 0;
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (i > start) rawLines.push(text.slice(start, i));
      if (ch === '\r' && text[i + 1] === '\n') i++;
      start = i + 1;
    }
  }
  if (start < text.length) rawLines.push(text.slice(start));

  if (!rawLines.length) {
    return { totalRows: 0, teams: [] as string[], regions: [] as string[], rows: [] as Array<[number, number, string, string, string, string]> };
  }

  const headers = parseAreaRomCsvLine(rawLines[0]).map((h) => h.trim().replace(/^\uFEFF/, ''));
  const idxRegion = headers.indexOf('region');
  const idxTeam = headers.indexOf('team_name');
  const idxDist = headers.indexOf('district_th');
  const idxSub = headers.indexOf('subdistrict_th');
  const idxProv = headers.indexOf('province_en');
  const idxSubEn = headers.indexOf('subdistrict_en');

  const regionDict = new Map<string, number>();
  const teamDict = new Map<string, number>();
  const regions: string[] = [];
  const teams: string[] = [];
  const seen = new Set<string>();
  const rows: Array<[number, number, string, string, string, string]> = [];
  let totalRows = 0;

  const getRegionId = (val: string) => {
    let id = regionDict.get(val);
    if (id === undefined) {
      id = regions.length;
      regions.push(val);
      regionDict.set(val, id);
    }
    return id;
  };
  const getTeamId = (val: string) => {
    let id = teamDict.get(val);
    if (id === undefined) {
      id = teams.length;
      teams.push(val);
      teamDict.set(val, id);
    }
    return id;
  };

  for (let i = 1; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (!line || !line.trim()) continue;
    const cols = parseAreaRomCsvLine(line);
    const region = idxRegion !== -1 && cols[idxRegion] ? cols[idxRegion].trim() : '';
    const team = idxTeam !== -1 && cols[idxTeam] ? cols[idxTeam].trim() : '';
    const dist = idxDist !== -1 && cols[idxDist] ? cols[idxDist].trim() : '';
    const sub = idxSub !== -1 && cols[idxSub] ? cols[idxSub].trim() : '';
    const prov = idxProv !== -1 && cols[idxProv] ? cols[idxProv].trim() : '';
    const subEn = idxSubEn !== -1 && cols[idxSubEn] ? cols[idxSubEn].trim() : '';
    if (!region && !team && !dist && !sub && !prov && !subEn) continue;
    totalRows++;

    const key = `${region}\x1f${team}\x1f${dist}\x1f${sub}\x1f${prov}\x1f${subEn}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push([getRegionId(region), getTeamId(team), dist, sub, prov, subEn]);
  }

  return { totalRows, teams, regions, rows };
}

async function fetchAreaRomPayload(forceRefresh: boolean) {
  if (!forceRefresh && areaRomCache && Date.now() - areaRomCache.fetchedAt < AREA_ROM_CACHE_TTL_MS) {
    return areaRomCache.payload;
  }
  if (!forceRefresh && areaRomInFlight) {
    return areaRomInFlight;
  }
  const job = (async () => {
    const resp = await fetch(`${AREA_ROM_CSV_URL}&t=${Date.now()}`, {
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });
    if (!resp.ok) throw new Error(`Google Sheets HTTP ${resp.status}`);
    const text = await resp.text();
    const payload = buildCompactAreaRomPayload(text);
    if (payload.rows.length > 0) {
      areaRomCache = { fetchedAt: Date.now(), payload };
    }
    return payload;
  })();
  areaRomInFlight = job;
  try {
    return await job;
  } finally {
    if (areaRomInFlight === job) areaRomInFlight = null;
  }
}

async function handleAreaRomData(req: Request, res: Response) {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const payload = await fetchAreaRomPayload(forceRefresh);
    res.json(payload);
  } catch (err: any) {
    if (areaRomCache) {
      return res.json(areaRomCache.payload);
    }
    res.status(502).json({ error: err?.message || 'ไม่สามารถโหลดข้อมูล Area ROM จาก Google Sheets ได้' });
  }
}

app.get('/apps/area-rom/api/data', handleAreaRomData);
app.get('/api/area-rom/data', handleAreaRomData);

// ===== Work Schedule (ตารางทำงาน ทีม Order Management) Endpoints =====
const WORK_SCHEDULE_SHEET_ID =
  (process.env.WORK_SCHEDULE_SPREADSHEET_ID || '1c3XsT4AyLpDgh4rbNhopDiW4fcbx4LcT-yoWjeyIFlw').trim();
const WORK_SCHEDULE_CACHE_TTL_MS = 60 * 1000;

type WorkTeamKey = 'Oursource' | '3BB Tier1' | 'Oursource Dotline' | '3BB Dotline';
interface WorkTeamRoster {
  morning: string[];
  late: string[];
}
interface WorkDaySchedule {
  isoDate: string;
  displayDate: string;
  thaiWeekday: string;
  sheetName: string | null;
  found: boolean;
  reason?: string;
  teams: Record<WorkTeamKey, WorkTeamRoster>;
  totalMorning: number;
  totalLate: number;
}
interface WorkTabInfo {
  sheetId: number;
  title: string;
  monthIndex: number | null;
  year: number | null;
}
interface WorkCachedWorkbook {
  fetchedAt: number;
  tabs: WorkTabInfo[];
  rowsByTitle: Map<string, string[][]>;
}

const WORK_THAI_WEEKDAYS = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];
const WORK_TEAM_KEYS: WorkTeamKey[] = [
  'Oursource',
  '3BB Tier1',
  'Oursource Dotline',
  '3BB Dotline',
];
const WORK_MONTH_PATTERNS: Array<{ index: number; patterns: RegExp[] }> = [
  { index: 0, patterns: [/\bjan(?:uary)?\b/i, /ม\.?\s*ค\.?/, /มกราคม/] },
  { index: 1, patterns: [/\bfeb(?:ruary)?\b/i, /ก\.?\s*พ\.?/, /กุมภาพันธ์/] },
  { index: 2, patterns: [/\bmar(?:ch)?\b/i, /มี\.?\s*ค\.?/, /มีนาคม/] },
  { index: 3, patterns: [/\bapr(?:il)?\b/i, /เม\.?\s*ย\.?/, /เมษายน/] },
  { index: 4, patterns: [/\bmay\b/i, /พ\.?\s*ค\.?/, /พฤษภาคม/] },
  { index: 5, patterns: [/\bjun(?:e)?\b/i, /มิ\.?\s*ย\.?/, /มิถุนายน/] },
  { index: 6, patterns: [/\bjul(?:y)?\b/i, /ก\.?\s*ค\.?/, /กรกฎาคม/] },
  { index: 7, patterns: [/\baug(?:ust)?\b/i, /ส\.?\s*ค\.?/, /สิงหาคม/] },
  { index: 8, patterns: [/\bsep(?:t|tember)?\b/i, /ก\.?\s*ย\.?/, /กันยายน/] },
  { index: 9, patterns: [/\boct(?:ober)?\b/i, /ต\.?\s*ค\.?/, /ตุลาคม/] },
  { index: 10, patterns: [/\bnov(?:ember)?\b/i, /พ\.?\s*ย\.?/, /พฤศจิกายน/] },
  { index: 11, patterns: [/\bdec(?:ember)?\b/i, /ธ\.?\s*ค\.?/, /ธันวาคม/] },
];

let workScheduleCache: WorkCachedWorkbook | null = null;
let workScheduleInFlight: Promise<WorkCachedWorkbook> | null = null;
let workScheduleGasUrl: string = (process.env.GAS_WEB_APP_URL || '').trim();

function isValidWorkGasUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/s/')
    );
  } catch {
    return false;
  }
}

function workCreateEmptyTeams(): Record<WorkTeamKey, WorkTeamRoster> {
  return {
    Oursource: { morning: [], late: [] },
    '3BB Tier1': { morning: [], late: [] },
    'Oursource Dotline': { morning: [], late: [] },
    '3BB Dotline': { morning: [], late: [] },
  };
}

function workParseISODate(isoDate: string) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const year = utcDate.getUTCFullYear();
  const monthIndex = utcDate.getUTCMonth();
  const day = utcDate.getUTCDate();
  const weekdayIndex = utcDate.getUTCDay();
  const displayDate = `${String(day).padStart(2, '0')}/${String(monthIndex + 1).padStart(2, '0')}/${year}`;
  return { year, monthIndex, day, weekdayIndex, displayDate, thaiWeekday: WORK_THAI_WEEKDAYS[weekdayIndex] };
}

function workParseSheetMonthYear(sheetName: string): { monthIndex: number | null; year: number | null } {
  const cleaned = sheetName.replace(/\s+/g, ' ').trim();
  let monthIndex: number | null = null;
  for (const item of WORK_MONTH_PATTERNS) {
    if (item.patterns.some((re) => re.test(cleaned))) {
      monthIndex = item.index;
      break;
    }
  }
  let year: number | null = null;
  const yearMatch = cleaned.match(/\b(20\d{2}|25\d{2})\b/);
  if (yearMatch) {
    const num = Number(yearMatch[1]);
    year = num >= 2400 ? num - 543 : num;
  }
  return { monthIndex, year };
}

function workFindBestSheet(tabs: WorkTabInfo[], year: number, monthIndex: number): WorkTabInfo | null {
  const exactYear = tabs.find((s) => s.monthIndex === monthIndex && s.year === year);
  if (exactYear) return exactYear;
  const yearless = tabs.find((s) => s.monthIndex === monthIndex && s.year === null);
  if (yearless) return yearless;
  return null;
}

function workDetectTeamKey(rawColA: unknown): WorkTeamKey | null {
  const text = String(rawColA ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  if (lower.includes('dotline')) {
    if (lower.includes('3bb')) return '3BB Dotline';
    if (lower.includes('oursource') || lower.includes('outsource')) return 'Oursource Dotline';
  }
  if (lower.includes('3bb') && (lower.includes('tier') || lower.includes('t1'))) return '3BB Tier1';
  if (lower.includes('oursource') || lower.includes('outsource')) return 'Oursource';
  return null;
}

function workIsSummaryOrHeaderRow(rawColB: string, rawColA = ''): boolean {
  const name = rawColB.replace(/\s+/g, ' ').trim();
  const colA = rawColA.replace(/\s+/g, ' ').trim().toLowerCase();
  if (!name || /^\d+$/.test(name)) return true;
  const lower = name.toLowerCase();
  const exactSkips = new Set([
    'man per day', 'man/day', 'man perday', 'เช้า', 'สาย', 'หยุด', 'ลา',
    'ot เช้า', 'ot สาย', '3+, โยกงาน เช้า', '3+, โยกงาน สาย', '3+ เช้า', '3+ สาย',
    'โยกงาน เช้า', 'โยกงาน สาย', 'โทร confirm', 'confirm', 'รวม', 'รวมทั้งหมด',
    'สรุป', 'total', 'summary', 'group', 'day', 'ชื่อ', 'ชื่อพนักงาน', 'พนักงาน',
    'name', 'staff', 'team', 'ทีม', 'ลำดับ', 'no', 'no.', 'หมายเหตุ', 'remark', 'note', '-',
  ]);
  if (exactSkips.has(lower)) return true;
  const partialSkips = [
    'man per day', 'man/day', 'โยกงาน', 'โทร confirm', 'โทรconfirm',
    '3+,', '3+ ', '3+เช้า', '3+สาย', 'รวมกะ', 'รวมพนักงาน', 'สรุปยอด',
  ];
  if (partialSkips.some((kw) => lower.includes(kw))) return true;
  if (
    colA &&
    !workDetectTeamKey(colA) &&
    (colA.includes('man per day') || colA.includes('สรุป') || colA.includes('total') || colA.includes('รวม') || colA.includes('หมายเหตุ'))
  ) {
    return true;
  }
  return false;
}

function workCleanEmployeeName(rawName: string): string {
  return String(rawName ?? '')
    .replace(/\u200B|\uFEFF/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(ี่){2,}/g, 'ี่')
    .replace(/ี+่+/g, 'ี่')
    .replace(/ิ+่+/g, 'ิ่')
    .replace(/([\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])\1+/g, '$1')
    .replace(/พี่ี่/g, 'พี่')
    .trim();
}

function workClassifyShift(rawValue: unknown): 'morning' | 'late' | null {
  const val = String(rawValue ?? '').replace(/\s+/g, ' ').trim();
  if (!val) return null;
  const lower = val.toLowerCase();
  if (lower === 'หยุด' || lower === 'ลา' || lower === 'off' || lower === '-' || lower.startsWith('หยุด') || lower.startsWith('ลา')) {
    return null;
  }
  if (val === 'เช้า' || /^ot\s*เช้า$/i.test(val) || /^เช้า\s*\(?ot\)?$/i.test(val) || lower === 'otเช้า') {
    return 'morning';
  }
  if (val === 'สาย' || /^ot\s*สาย$/i.test(val) || /^สาย\s*\(?ot\)?$/i.test(val) || lower === 'otสาย') {
    return 'late';
  }
  return null;
}

function workParseDayNumber(rawCell: unknown): number | null {
  if (rawCell === null || rawCell === undefined || rawCell === '') return null;
  if (typeof rawCell === 'number' && Number.isFinite(rawCell)) {
    const rounded = Math.round(rawCell);
    return rounded >= 1 && rounded <= 31 ? rounded : null;
  }
  const str = String(rawCell).trim();
  if (/^0?[1-9]$|^[12]\d$|^3[01]$/.test(str)) return parseInt(str, 10);
  const slashMatch = str.match(/^0?([1-9]|[12]\d|3[01])[/.-]\d{1,2}/);
  if (slashMatch) return parseInt(slashMatch[1], 10);
  return null;
}

function workExtractDaySchedule(rows: string[][], isoDate: string, sheetName: string | null): WorkDaySchedule {
  const dateInfo = workParseISODate(isoDate);
  const teams = workCreateEmptyTeams();
  if (!rows || rows.length < 5) {
    return {
      isoDate, displayDate: dateInfo.displayDate, thaiWeekday: dateInfo.thaiWeekday,
      sheetName, found: false, reason: 'ไม่พบข้อมูลแถวตารางงานในชีทนี้', teams, totalMorning: 0, totalLate: 0,
    };
  }

  let dayRowIndex = 3;
  let targetColIndex = -1;
  const searchDayRow = (rIdx: number): number => {
    const row = rows[rIdx];
    if (!row) return -1;
    for (let c = 2; c < row.length; c++) {
      if (workParseDayNumber(row[c]) === dateInfo.day) return c;
    }
    return -1;
  };
  targetColIndex = searchDayRow(3);
  if (targetColIndex === -1) {
    for (const candidateRow of [2, 4, 1, 0]) {
      const foundCol = searchDayRow(candidateRow);
      if (foundCol !== -1) {
        dayRowIndex = candidateRow;
        targetColIndex = foundCol;
        break;
      }
    }
  }
  if (targetColIndex === -1) {
    return {
      isoDate, displayDate: dateInfo.displayDate, thaiWeekday: dateInfo.thaiWeekday,
      sheetName, found: false,
      reason: `ไม่พบคอลัมน์วันที่ ${String(dateInfo.day).padStart(2, '0')} ในชีท ${sheetName ?? ''}`.trim(),
      teams, totalMorning: 0, totalLate: 0,
    };
  }

  let currentTeam: WorkTeamKey | null = null;
  let detectedAnyTeam = false;
  for (let r = dayRowIndex + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawColA = String(row[0] ?? '').trim();
    const rawColB = String(row[1] ?? '').trim();
    if (rawColA) {
      const detected = workDetectTeamKey(rawColA);
      if (detected) {
        currentTeam = detected;
        detectedAnyTeam = true;
      } else if (
        rawColA.toLowerCase() === 'group' ||
        rawColA.toLowerCase().includes('man per day') ||
        rawColA.toLowerCase().includes('total') ||
        rawColA.includes('สรุป') ||
        rawColA.includes('รวม')
      ) {
        currentTeam = null;
        continue;
      }
    }
    if (!currentTeam) continue;
    if (workIsSummaryOrHeaderRow(rawColB, rawColA)) continue;
    const employeeName = workCleanEmployeeName(rawColB);
    if (!employeeName) continue;
    const shiftType = workClassifyShift(row[targetColIndex]);
    if (!shiftType) continue;
    if (!teams[currentTeam][shiftType].includes(employeeName)) {
      teams[currentTeam][shiftType].push(employeeName);
    }
  }

  const totalMorning = WORK_TEAM_KEYS.reduce((sum, key) => sum + teams[key].morning.length, 0);
  const totalLate = WORK_TEAM_KEYS.reduce((sum, key) => sum + teams[key].late.length, 0);
  return {
    isoDate, displayDate: dateInfo.displayDate, thaiWeekday: dateInfo.thaiWeekday,
    sheetName, found: detectedAnyTeam,
    reason: detectedAnyTeam ? undefined : 'ไม่พบกลุ่มทีมหลักในคอลัมน์ A ของชีทนี้',
    teams, totalMorning, totalLate,
  };
}

async function loadWorkScheduleWorkbook(forceRefresh = false): Promise<WorkCachedWorkbook> {
  if (!forceRefresh && workScheduleCache && Date.now() - workScheduleCache.fetchedAt < WORK_SCHEDULE_CACHE_TTL_MS) {
    return workScheduleCache;
  }
  if (!forceRefresh && workScheduleInFlight) {
    return workScheduleInFlight;
  }
  const job = (async (): Promise<WorkCachedWorkbook> => {
    const exportUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(WORK_SCHEDULE_SHEET_ID)}/export?format=xlsx`;
    const resp = await fetch(exportUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
      headers: { 'User-Agent': 'OrderManagementScheduleApp/1.0' },
    });
    if (!resp.ok) {
      throw new Error(`ไม่สามารถดึงข้อมูลจาก Google Sheet ได้ (HTTP ${resp.status})`);
    }
    const ct = resp.headers.get('content-type') || '';
    if (ct.includes('text/html')) {
      throw new Error('Google Sheet นี้ยังไม่ได้เปิดแชร์สาธารณะแบบ "ทุกคนที่มีลิงก์สามารถดูได้"');
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    const wb = XLSX.read(buf, { type: 'buffer', raw: false });
    const tabs: WorkTabInfo[] = [];
    const rowsByTitle = new Map<string, string[][]>();
    wb.SheetNames.forEach((title, idx) => {
      const ws = wb.Sheets[title];
      if (!ws) return;
      const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1, defval: '', raw: false, blankrows: true,
      });
      const normalizedRows = rawRows.map((row) =>
        Array.isArray(row) ? row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))) : []
      );
      const { monthIndex, year } = workParseSheetMonthYear(title);
      tabs.push({ sheetId: idx, title, monthIndex, year });
      rowsByTitle.set(title, normalizedRows);
    });
    const result: WorkCachedWorkbook = { fetchedAt: Date.now(), tabs, rowsByTitle };
    workScheduleCache = result;
    return result;
  })();
  workScheduleInFlight = job;
  try {
    return await job;
  } finally {
    if (workScheduleInFlight === job) workScheduleInFlight = null;
  }
}

async function handleWorkSchedules(req: Request, res: Response) {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const datesParam = String(req.query.dates || '').trim();
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const requestedDates = datesParam
      .split(',')
      .map((d) => d.trim())
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
    const cached = await loadWorkScheduleWorkbook(forceRefresh);
    const schedules: Record<string, WorkDaySchedule> = {};
    for (const isoDate of requestedDates) {
      const info = workParseISODate(isoDate);
      const matched = workFindBestSheet(cached.tabs, info.year, info.monthIndex);
      if (!matched) {
        schedules[isoDate] = {
          isoDate, displayDate: info.displayDate, thaiWeekday: info.thaiWeekday,
          sheetName: null, found: false,
          reason: `ไม่พบชีทของเดือน ${String(info.monthIndex + 1).padStart(2, '0')}/${info.year} ใน Google Sheet`,
          teams: workCreateEmptyTeams(), totalMorning: 0, totalLate: 0,
        };
        continue;
      }
      const rows = cached.rowsByTitle.get(matched.title) || [];
      schedules[isoDate] = workExtractDaySchedule(rows, isoDate, matched.title);
    }
    res.json({
      spreadsheetId: WORK_SCHEDULE_SHEET_ID,
      sheets: cached.tabs,
      schedules,
      fetchedAt: cached.fetchedAt,
      gasUrlConfigured: Boolean(workScheduleGasUrl),
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลจาก Google Sheet' });
  }
}

function handleGetWorkGasConfig(_req: Request, res: Response) {
  res.json({ configured: Boolean(workScheduleGasUrl), gasWebAppUrl: workScheduleGasUrl });
}

function handlePostWorkGasConfig(req: Request, res: Response) {
  const rawUrl = String(req.body?.gasWebAppUrl || '').trim();
  if (!rawUrl) {
    workScheduleGasUrl = '';
    return res.json({ configured: false, gasWebAppUrl: '' });
  }
  if (!isValidWorkGasUrl(rawUrl)) {
    return res.status(400).json({
      error: 'URL ของ Google Apps Script Web App ต้องขึ้นต้นด้วย https://script.google.com/macros/s/',
    });
  }
  workScheduleGasUrl = rawUrl;
  res.json({ configured: true, gasWebAppUrl: workScheduleGasUrl });
}

async function handleWorkGasUpload(req: Request, res: Response) {
  try {
    const targetUrl = String(req.body?.gasWebAppUrl || workScheduleGasUrl || '').trim();
    const sheets = req.body?.sheets;
    if (!targetUrl || !isValidWorkGasUrl(targetUrl)) {
      return res.status(400).json({
        error: 'กรุณาระบุ Google Apps Script Web App URL ที่ถูกต้อง (https://script.google.com/macros/s/...)',
      });
    }
    if (!Array.isArray(sheets) || sheets.length === 0) {
      return res.status(400).json({ error: 'ไม่พบข้อมูลชีทสำหรับอัปเดต' });
    }
    workScheduleGasUrl = targetUrl;
    const gasRes = await fetch(targetUrl, {
      method: 'POST',
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'uploadExcelSheets', sheets }),
    });
    const text = await gasRes.text();
    if (!gasRes.ok) {
      return res.status(502).json({ error: `Google Apps Script ตอบกลับผิดพลาด (HTTP ${gasRes.status})` });
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return res.status(502).json({
        error: 'Apps Script ไม่ได้ส่งผลลัพธ์เป็น JSON กรุณาตรวจสอบว่า Deploy ด้วยสิทธิ์ "Who has access: Anyone"',
      });
    }
    if (parsed.error) {
      return res.status(400).json({ error: String(parsed.error) });
    }
    workScheduleCache = null;
    res.json(parsed);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'ไม่สามารถส่งข้อมูลไปยัง Google Apps Script ได้' });
  }
}

app.get('/apps/work-schedule/api/schedules', handleWorkSchedules);
app.get('/api/schedules', handleWorkSchedules);
app.get('/apps/work-schedule/api/gas/config', handleGetWorkGasConfig);
app.post('/apps/work-schedule/api/gas/config', handlePostWorkGasConfig);
app.post('/apps/work-schedule/api/gas/upload', handleWorkGasUpload);
app.get('/api/gas/config', handleGetWorkGasConfig);
app.post('/api/gas/config', handlePostWorkGasConfig);
app.post('/api/gas/upload', handleWorkGasUpload);

/* ==================== Plan Updater SharePoint Auto-Sync ==================== */

interface PlanSpSource {
  id: 'wnp' | 'ict' | 'origin' | 'kt';
  label: string;
  defaultUrl: string;
}

const PLAN_SP_SOURCES: PlanSpSource[] = [
  {
    id: 'wnp',
    label: 'WNP (BKK)',
    defaultUrl: 'https://mimotech-my.sharepoint.com/:x:/g/personal/prapapow_ais_co_th/IQBVJLbdx2C9Rry6Qn8G6d1kAZxADGPGquSNep44ZEiS3ro?e=apq6jw',
  },
  {
    id: 'ict',
    label: 'ICT (BKK)',
    defaultUrl: 'https://mimotech-my.sharepoint.com/:x:/g/personal/prapapow_ais_co_th/IQAY_jxGRoJTTaB9rm31URioAexzgJBkXO8sJ4606XB3AGM?e=IvidVO',
  },
  {
    id: 'origin',
    label: 'Origin Fiber (BKK)',
    defaultUrl: 'https://mimotech-my.sharepoint.com/:x:/g/personal/prapapow_ais_co_th/IQAUiSPyPnFIRLpC6g9_8zd7AdDF6q4PgYdrWG6kuIu5wrA?e=zsDkPh',
  },
  {
    id: 'kt',
    label: 'KT (รวม BKK / Phra Pradaeng / Samut Prakan)',
    defaultUrl: 'https://mimotech-my.sharepoint.com/:x:/g/personal/prapapow_ais_co_th/IQCg99_RPTS1T5X0ptZSFSUjAeXHiH8XTtjc7gYQBm1-Au0?e=pbqUfE',
  },
];

const PLAN_SP_SOURCE_MAP = new Map<string, PlanSpSource>(PLAN_SP_SOURCES.map((s) => [s.id, s]));
const PLAN_SP_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes (lightweight ZIP index cache, ~100 KB)
const PLAN_SP_MAX_BYTES = 120 * 1024 * 1024; // 120 MB safety cap for fallback full download

interface PlanSpDateSheet {
  sheetName: string;
  isoDate: string;
}

interface ZipEntryMeta {
  name: string;
  method: number;
  compSize: number;
  uncompSize: number;
  localHeaderOff: number;
}

interface PlanSpCachedIndex {
  fetchedAt: number;
  finalUrl: string;
  cookieHeader: string;
  fullBuffer: Buffer | null; // non-null only if server returned full 200 instead of 206 Range
  entries: Map<string, ZipEntryMeta>;
  sheetPathByName: Map<string, string>;
  dateSheets: PlanSpDateSheet[];
  extractedBySheet: Map<string, { nons: string[]; uniqueCount: number; source: 'column' | 'slots' }>;
}

const planSpCache = new Map<string, PlanSpCachedIndex>();
const planSpInFlight = new Map<string, Promise<PlanSpCachedIndex>>();

function isIpLiteral(host: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  if (host.includes(':') || host.startsWith('[')) return true;
  return false;
}

function isAllowedSharePointUrl(rawUrl: string, allowRedirectHost = false): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password) return false;
    if (u.port && u.port !== '443') return false;
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host === 'localhost' || isIpLiteral(host)) return false;
    if (!/^[a-z0-9.-]+$/.test(host)) return false;

    const isBaseAllowed =
      (host.endsWith('.sharepoint.com') && host.length > '.sharepoint.com'.length) ||
      host === 'onedrive.live.com' ||
      host === '1drv.ms';
    if (isBaseAllowed) return true;

    if (allowRedirectHost) {
      return (
        (host.endsWith('.sharepointonline.com') && host.length > '.sharepointonline.com'.length) ||
        (host.endsWith('.svc.ms') && host.length > '.svc.ms'.length) ||
        (host.endsWith('.onedrive.com') && host.length > '.onedrive.com'.length) ||
        (host.endsWith('.officeapps.live.com') && host.length > '.officeapps.live.com'.length)
      );
    }
    return false;
  } catch {
    return false;
  }
}

function getBangkokTodayIso(): string {
  const now = new Date();
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bkk.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseSheetDateToIso(sheetName: string): string | null {
  const s = String(sheetName || '').trim();
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year > 2400) year -= 543;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    let year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (year > 2400) year -= 543;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return null;
}

function normalizeRequestedDateToIso(rawDate: string): string | null {
  const s = String(rawDate || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return parseSheetDateToIso(s);
}

function collectResponseCookies(headers: Headers, jar: Map<string, string>) {
  const anyHeaders = headers as unknown as { getSetCookie?: () => string[] };
  let setCookies: string[] = [];
  if (typeof anyHeaders.getSetCookie === 'function') {
    setCookies = anyHeaders.getSetCookie();
  } else {
    const single = headers.get('set-cookie');
    if (single) setCookies = single.split(/,(?=\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+=)/);
  }
  for (const raw of setCookies) {
    const firstPart = raw.split(';')[0]?.trim();
    if (!firstPart) continue;
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = firstPart.slice(0, eqIdx).trim();
    const val = firstPart.slice(eqIdx + 1).trim();
    if (name) jar.set(name, val);
  }
}

async function readResponseWithLimit(resp: globalThis.Response, maxBytes: number): Promise<Buffer> {
  const contentLen = Number(resp.headers.get('content-length') || '0');
  if (contentLen > maxBytes) {
    throw new Error('ไฟล์ Excel จาก SharePoint มีขนาดใหญ่เกินขีดจำกัดที่กำหนด');
  }
  if (!resp.body) {
    const ab = await resp.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new Error('ไฟล์ Excel จาก SharePoint มีขนาดใหญ่เกินขีดจำกัดที่กำหนด');
    }
    return Buffer.from(ab);
  }
  const reader = resp.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('ไฟล์ Excel จาก SharePoint มีขนาดใหญ่เกินขีดจำกัดที่กำหนด');
      }
      chunks.push(Buffer.from(value));
    }
  }
  return Buffer.concat(chunks, total);
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function parseZipCentralDirectory(cdBuf: Buffer): Map<string, ZipEntryMeta> {
  const entries = new Map<string, ZipEntryMeta>();
  let off = 0;
  while (off + 46 <= cdBuf.length && cdBuf.readUInt32LE(off) === 0x02014b50) {
    const method = cdBuf.readUInt16LE(off + 10);
    const compSize = cdBuf.readUInt32LE(off + 20);
    const uncompSize = cdBuf.readUInt32LE(off + 24);
    const nameLen = cdBuf.readUInt16LE(off + 28);
    const extraLen = cdBuf.readUInt16LE(off + 30);
    const commentLen = cdBuf.readUInt16LE(off + 32);
    const localHeaderOff = cdBuf.readUInt32LE(off + 42);
    const name = cdBuf.slice(off + 46, off + 46 + nameLen).toString('utf8');
    entries.set(name, { name, method, compSize, uncompSize, localHeaderOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function fetchSpRange(finalUrl: string, cookieHeader: string, start: number, end: number): Promise<Buffer> {
  if (!isAllowedSharePointUrl(finalUrl, true)) {
    throw new Error('ปฏิเสธปลายทางที่ไม่ใช่ SharePoint');
  }
  const resp = await fetch(finalUrl, {
    method: 'GET',
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Range: `bytes=${start}-${end}`,
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
  });
  if (resp.status !== 206 && resp.status !== 200) {
    throw new Error(`โหลดข้อมูลบางส่วนจาก SharePoint ไม่สำเร็จ (HTTP ${resp.status})`);
  }
  return readResponseWithLimit(resp, 25 * 1024 * 1024);
}

async function readZipEntryFromIndex(index: PlanSpCachedIndex, entryPath: string): Promise<Buffer> {
  const entry = index.entries.get(entryPath);
  if (!entry) {
    throw new Error(`ไม่พบโครงสร้างไฟล์ ${entryPath} ใน Excel`);
  }
  let raw: Buffer;
  if (index.fullBuffer) {
    raw = index.fullBuffer.subarray(entry.localHeaderOff);
  } else {
    const fetchEnd = entry.localHeaderOff + 30 + entry.name.length + 512 + entry.compSize;
    raw = await fetchSpRange(index.finalUrl, index.cookieHeader, entry.localHeaderOff, fetchEnd);
  }
  if (raw.length < 30 || raw.readUInt32LE(0) !== 0x04034b50) {
    throw new Error(`หัวไฟล์ ZIP ไม่ถูกต้อง (${entryPath})`);
  }
  const nameLen = raw.readUInt16LE(26);
  const extraLen = raw.readUInt16LE(28);
  const dataStart = 30 + nameLen + extraLen;
  const compData = raw.subarray(dataStart, dataStart + entry.compSize);
  if (entry.method === 0) return Buffer.from(compData);
  if (entry.method === 8) return zlib.inflateRawSync(compData);
  throw new Error(`ไม่รองรับรูปแบบการบีบอัด ZIP (${entry.method})`);
}

async function resolveSharePointZipIndex(rawUrl: string): Promise<PlanSpCachedIndex> {
  if (!isAllowedSharePointUrl(rawUrl, false)) {
    throw new Error('ลิงก์ต้องเป็น HTTPS ของ SharePoint หรือ OneDrive เท่านั้น');
  }
  const initialUrl = new URL(rawUrl);
  initialUrl.searchParams.set('download', '1');

  let currentUrl = initialUrl.toString();
  const cookieJar = new Map<string, string>();
  const maxRedirects = 8;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const cookieHeader = Array.from(cookieJar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    const resp = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Range: 'bytes=-65536',
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream,*/*',
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
    });

    collectResponseCookies(resp.headers, cookieJar);

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) {
        throw new Error(`SharePoint ส่งการเปลี่ยนเส้นทางที่ไม่สมบูรณ์ (HTTP ${resp.status})`);
      }
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedSharePointUrl(nextUrl, true)) {
        throw new Error('ปฏิเสธการเปลี่ยนเส้นทางไปยังโดเมนที่ไม่ใช่ SharePoint');
      }
      currentUrl = nextUrl;
      continue;
    }

    if (resp.status === 401 || resp.status === 403) {
      throw new Error('ไม่มีสิทธิ์เข้าถึงไฟล์ SharePoint (กรุณาตรวจสอบว่าเปิดแชร์ลิงก์แบบทุกคนที่มีลิงก์แล้ว)');
    }
    if (resp.status !== 206 && resp.status !== 200) {
      throw new Error(`ดาวน์โหลดไฟล์จาก SharePoint ไม่สำเร็จ (HTTP ${resp.status})`);
    }

    const tailBuf = await readResponseWithLimit(resp, PLAN_SP_MAX_BYTES);
    const eocdOff = tailBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocdOff < 0 || eocdOff + 22 > tailBuf.length) {
      throw new Error('ไฟล์ที่ได้ไม่ใช่ .xlsx (ลิงก์อาจต้องล็อกอินหรือหมดอายุ)');
    }

    const cdSize = tailBuf.readUInt32LE(eocdOff + 12);
    const cdOffset = tailBuf.readUInt32LE(eocdOff + 16);
    if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
      throw new Error('ไฟล์ Excel เป็นรูปแบบ ZIP64 ที่ยังไม่รองรับ');
    }

    const finalCookie = Array.from(cookieJar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    const isFullBody = resp.status === 200;
    const crMatch = (resp.headers.get('content-range') || '').match(/bytes\s+(\d+)-(\d+)\/(\d+)/);
    const tailStart = isFullBody ? 0 : (crMatch ? Number(crMatch[1]) : 0);

    let cdBuf: Buffer;
    if (cdOffset >= tailStart && cdOffset + cdSize <= tailStart + tailBuf.length) {
      cdBuf = tailBuf.subarray(cdOffset - tailStart, cdOffset - tailStart + cdSize);
    } else {
      cdBuf = await fetchSpRange(currentUrl, finalCookie, cdOffset, cdOffset + cdSize - 1);
    }

    const entries = parseZipCentralDirectory(cdBuf);
    const tempIndex: PlanSpCachedIndex = {
      fetchedAt: Date.now(),
      finalUrl: currentUrl,
      cookieHeader: finalCookie,
      fullBuffer: isFullBody ? tailBuf : null,
      entries,
      sheetPathByName: new Map(),
      dateSheets: [],
      extractedBySheet: new Map(),
    };

    const [wbXmlBuf, relsXmlBuf] = await Promise.all([
      readZipEntryFromIndex(tempIndex, 'xl/workbook.xml'),
      readZipEntryFromIndex(tempIndex, 'xl/_rels/workbook.xml.rels'),
    ]);

    const relMap = new Map<string, string>();
    for (const m of relsXmlBuf.toString('utf8').matchAll(/<Relationship\b[^>]*>/g)) {
      const idM = m[0].match(/\bId="([^"]+)"/);
      const tM = m[0].match(/\bTarget="([^"]+)"/);
      if (idM && tM) {
        const cleanTarget = tM[1].replace(/^\//, '').replace(/^xl\//, '');
        relMap.set(idM[1], `xl/${cleanTarget}`);
      }
    }

    for (const m of wbXmlBuf.toString('utf8').matchAll(/<sheet\b[^>]*>/g)) {
      const nameM = m[0].match(/\bname="([^"]+)"/);
      const ridM = m[0].match(/\br:id="([^"]+)"/);
      if (!nameM || !ridM) continue;
      const sheetName = decodeXmlEntities(nameM[1]);
      const targetPath = relMap.get(ridM[1]);
      if (!targetPath) continue;
      tempIndex.sheetPathByName.set(sheetName, targetPath);
      const isoDate = parseSheetDateToIso(sheetName);
      if (isoDate) tempIndex.dateSheets.push({ sheetName, isoDate });
    }
    tempIndex.dateSheets.sort((a, b) => a.isoDate.localeCompare(b.isoDate));

    return tempIndex;
  }

  throw new Error('SharePoint เปลี่ยนเส้นทางหลายครั้งเกินไป');
}

function pruneExpiredPlanSpCache() {
  const now = Date.now();
  for (const [k, v] of planSpCache.entries()) {
    if (now - v.fetchedAt > PLAN_SP_CACHE_TTL_MS) {
      planSpCache.delete(k);
    }
  }
}

async function loadSharePointIndex(sourceId: string, url: string, forceRefresh: boolean): Promise<{ index: PlanSpCachedIndex; cached: boolean }> {
  pruneExpiredPlanSpCache();
  const cacheKey = `${sourceId}|${url}`;
  const existing = planSpCache.get(cacheKey);
  if (!forceRefresh && existing && Date.now() - existing.fetchedAt < PLAN_SP_CACHE_TTL_MS) {
    return { index: existing, cached: true };
  }

  const inflight = planSpInFlight.get(cacheKey);
  if (inflight && !forceRefresh) {
    const index = await inflight;
    return { index, cached: false };
  }

  const job = (async (): Promise<PlanSpCachedIndex> => {
    const index = await resolveSharePointZipIndex(url);
    planSpCache.set(cacheKey, index);
    return index;
  })();

  planSpInFlight.set(cacheKey, job);
  try {
    const index = await job;
    return { index, cached: false };
  } finally {
    if (planSpInFlight.get(cacheKey) === job) {
      planSpInFlight.delete(cacheKey);
    }
  }
}

function parseSharedStringsXml(xml: string): string[] {
  const out: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml)) !== null) {
    let text = '';
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(m[1])) !== null) text += tm[1];
    out.push(decodeXmlEntities(text));
  }
  return out;
}

async function extractPlanSheetNonsFast(
  index: PlanSpCachedIndex,
  sheetName: string
): Promise<{ nons: string[]; uniqueCount: number; source: 'column' | 'slots' }> {
  const targetPath = index.sheetPathByName.get(sheetName);
  if (!targetPath) {
    return { nons: [], uniqueCount: 0, source: 'column' };
  }
  const sheetXml = (await readZipEntryFromIndex(index, targetPath)).toString('utf8');

  // Fast Path: read Column A direct/cached formula values (no need to download multi-MB sharedStrings.xml!)
  const colANons: string[] = [];
  const cRe = /<c\b([^>]*[^/])>([\s\S]*?)<\/c>/g;
  let m: RegExpExecArray | null;
  while ((m = cRe.exec(sheetXml)) !== null) {
    const attrs = m[1];
    const refM = attrs.match(/\br="([A-Z]+)(\d+)"/);
    if (!refM || refM[1] !== 'A') continue;
    const tM = attrs.match(/\bt="([^"]+)"/);
    const type = tM ? tM[1] : '';
    if (type === 's') continue;
    const vM = m[2].match(/<v>([\s\S]*?)<\/v>/);
    if (!vM) continue;
    const val = decodeXmlEntities(vM[1]).trim();
    if (/^[1-9]\d{7,11}$/.test(val)) {
      colANons.push(val);
    }
  }

  if (colANons.length > 0) {
    return {
      nons: colANons,
      uniqueCount: new Set(colANons).size,
      source: 'column',
    };
  }

  // Fallback Path (only if Column A has 0 values): read sharedStrings.xml and scan slot cells (s1/880...)
  const sstBuf = index.entries.has('xl/sharedStrings.xml')
    ? await readZipEntryFromIndex(index, 'xl/sharedStrings.xml')
    : null;
  const sst = sstBuf ? parseSharedStringsXml(sstBuf.toString('utf8')) : [];
  const slotNons: string[] = [];
  const cRe2 = /<c\b([^>]*[^/])>([\s\S]*?)<\/c>/g;
  while ((m = cRe2.exec(sheetXml)) !== null) {
    const attrs = m[1];
    const inner = m[2];
    const tM = attrs.match(/\bt="([^"]+)"/);
    const type = tM ? tM[1] : '';
    let text = '';
    if (type === 'inlineStr') {
      const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let tm: RegExpExecArray | null;
      while ((tm = tRe.exec(inner)) !== null) text += tm[1];
      text = decodeXmlEntities(text).trim();
    } else {
      const vM = inner.match(/<v>([\s\S]*?)<\/v>/);
      if (!vM) continue;
      text = type === 's' ? (sst[Number(vM[1])] || '').trim() : decodeXmlEntities(vM[1]).trim();
    }
    if (!text || !text.includes('/')) continue;
    const seg = (text.split('/')[1] || '').trim();
    if (/^[1-9]\d{7,11}$/.test(seg)) {
      slotNons.push(seg);
    } else {
      const hits = text.match(/\b(?:88\d{8}|89\d{8}|9\d{9})\b/g);
      if (hits) slotNons.push(...hits);
    }
  }

  return {
    nons: slotNons,
    uniqueCount: new Set(slotNons).size,
    source: 'slots',
  };
}

function handlePlanSpConfig(_req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    todayIso: getBangkokTodayIso(),
    sources: PLAN_SP_SOURCES,
  });
}

async function handlePlanSpSync(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const rawDate = typeof body.date === 'string' ? body.date.trim() : '';
    const requestedIso = normalizeRequestedDateToIso(rawDate) || getBangkokTodayIso();
    const forceRefresh = body.refresh === true || body.refresh === '1' || body.refresh === 'true';
    const customUrls = (body.customUrls && typeof body.customUrls === 'object' && !Array.isArray(body.customUrls))
      ? (body.customUrls as Record<string, unknown>)
      : {};

    const requestedIds = Array.isArray(body.teamIds) && body.teamIds.length > 0
      ? body.teamIds.map((x) => String(x)).filter((id) => PLAN_SP_SOURCE_MAP.has(id))
      : PLAN_SP_SOURCES.map((s) => s.id);

    if (requestedIds.length === 0) {
      return res.status(400).json({ error: 'ไม่พบรหัสทีมที่รองรับ' });
    }

    const allDatesSet = new Set<string>();
    const teamResults: Record<string, unknown> = {};

    await Promise.all(
      requestedIds.map(async (id) => {
        const preset = PLAN_SP_SOURCE_MAP.get(id)!;
        const customRaw = typeof customUrls[id] === 'string' ? (customUrls[id] as string).trim() : '';
        const targetUrl = customRaw || preset.defaultUrl;

        if (!isAllowedSharePointUrl(targetUrl, false)) {
          teamResults[id] = {
            ok: false,
            label: preset.label,
            error: 'ลิงก์ไม่ถูกต้อง (ต้องเป็น https://*.sharepoint.com หรือ OneDrive)',
          };
          return;
        }

        try {
          const { index, cached } = await loadSharePointIndex(id, targetUrl, forceRefresh);
          const recentDates = index.dateSheets.slice(-30).map((d) => d.isoDate).reverse();
          recentDates.forEach((d) => allDatesSet.add(d));

          let matched = index.dateSheets.find((d) => d.isoDate === requestedIso);
          let fallbackUsed = false;
          if (!matched && !rawDate && index.dateSheets.length > 0) {
            matched = index.dateSheets[index.dateSheets.length - 1];
            fallbackUsed = true;
          }

          if (!matched) {
            const latestIso = index.dateSheets.length > 0 ? index.dateSheets[index.dateSheets.length - 1].isoDate : null;
            teamResults[id] = {
              ok: false,
              label: preset.label,
              cached,
              fetchedAt: index.fetchedAt,
              availableDates: recentDates,
              error: `ไม่พบชีทของวันที่ ${requestedIso}` + (latestIso ? ` (ชีทล่าสุดในไฟล์คือ ${latestIso})` : ''),
            };
            return;
          }

          let extracted = index.extractedBySheet.get(matched.sheetName);
          if (!extracted) {
            extracted = await extractPlanSheetNonsFast(index, matched.sheetName);
            index.extractedBySheet.set(matched.sheetName, extracted);
          }
          teamResults[id] = {
            ok: true,
            label: preset.label,
            sheetName: matched.sheetName,
            isoDate: matched.isoDate,
            fallbackUsed,
            nons: extracted.nons,
            count: extracted.nons.length,
            uniqueCount: extracted.uniqueCount,
            source: extracted.source,
            cached,
            fetchedAt: index.fetchedAt,
            availableDates: recentDates,
          };
        } catch (err: any) {
          teamResults[id] = {
            ok: false,
            label: preset.label,
            error: err?.message || 'ดึงข้อมูลจาก SharePoint ไม่สำเร็จ',
          };
        }
      })
    );

    const availableDates = Array.from(allDatesSet).sort((a, b) => b.localeCompare(a));
    res.json({
      requestedDate: requestedIso,
      availableDates,
      syncedAt: Date.now(),
      teams: teamResults,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'เกิดข้อผิดพลาดระหว่างดึงข้อมูล SharePoint' });
  }
}

app.get('/api/plan-updater/sharepoint/config', handlePlanSpConfig);
app.post('/api/plan-updater/sharepoint/sync', handlePlanSpSync);
app.get('/apps/plan-updater/api/sharepoint/config', handlePlanSpConfig);
app.post('/apps/plan-updater/api/sharepoint/sync', handlePlanSpSync);

async function startServer() {
  app.get('/firebase-applet-config.json', (_req: Request, res: Response) => {
    res.sendFile(path.resolve(__dirname, 'firebase-applet-config.json'));
  });
  app.use('/apps', express.static(path.resolve(__dirname, 'apps'), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html') || filePath.endsWith('.js')) {
        res.setHeader('Cache-Control', 'no-store');
      }
    },
  }));

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
