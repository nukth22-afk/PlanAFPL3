import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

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
