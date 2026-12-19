// =========================================================================
// Search & Normalization Engine — Router & Package Intelligence System
// =========================================================================

import { resolveQuerySpeedMapping } from './speed-mapping.js';

/**
 * Normalize text strictly for search indexing & matching.
 * NEVER use this output to replace package_name_original or model_original in UI!
 */
export function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\b(\d{2,4})\s*m\s*\/\s*(\d{2,4})\s*m\b/gi, '$1/$2 $1 $2 mbps $1m/$2m')
    .replace(/(\d)(thb|baht|b|months?|m|mbps|gbps|room|rooms|gb|router|ai)\b/gi, '$1 $2')
    .replace(/\b(from|month|discount|promotion)(\d)/gi, '$1 $2')
    .replace(/(\d)(m)\/(\d)(m)\b/gi, '$1000/$3000 $1m/$3m')
    .replace(/[\-_/(),.+:|•·\[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compact alphanumeric-only form for matching joined strings like
 * "1299THB" vs "1299 THB", "24Months" vs "24 Months", "2Room" vs "2 room".
 */
export function compactSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙]+/g, '');
}

export function tokenizeQuery(query) {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function highlightMatch(text, rawQuery) {
  const safe = escapeHtml(text);
  const q = String(rawQuery || '').trim();
  if (!q || q.length < 2) return safe;

  const escapedFull = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fullRe = new RegExp(`(${escapedFull})`, 'ig');
  if (fullRe.test(safe)) {
    return safe.replace(fullRe, '<mark class="search-hl">$1</mark>');
  }

  const tokens = q
    .split(/[\s\-_/(),.+]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  if (!tokens.length) return safe;
  const pattern = tokens
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  try {
    const re = new RegExp(`(${pattern})`, 'ig');
    return safe.replace(re, '<mark class="search-hl">$1</mark>');
  } catch {
    return safe;
  }
}

/**
 * Priority scoring for Package search:
 * 1. Exact Match (1000)
 * 2. Name Match / Compact Exact Match (750)
 * 3. Partial Name Match (500)
 * 4. Alias / Group Match (320)
 * 5. Multi-field Keyword Match (160)
 */
export function scorePackageMatch(pkg, rawQuery, linkedRouterText = '') {
  const q = String(rawQuery || '').trim();
  if (!q) return { matched: true, score: 1, matchType: 'all' };

  const qLower = q.toLowerCase();
  const qNorm = normalizeSearchText(q);
  const qCompact = compactSearchText(q);
  const tokens = tokenizeQuery(q);

  const orig = String(pkg.package_name_original || '');
  const origLower = orig.toLowerCase();
  const origNorm = normalizeSearchText(orig);
  const origCompact = compactSearchText(orig);

  if (origLower === qLower) {
    return { matched: true, score: 1000, matchType: 'exact' };
  }
  if (origNorm === qNorm || (qCompact.length >= 4 && origCompact === qCompact)) {
    return { matched: true, score: 920, matchType: 'exact' };
  }
  // Boost exact download/upload speed pair search (e.g., "1000/500", "1500M/500M", "2000M/1000M")
  const speedPairMatch = q.match(/^(\d{2,4})\s*m?\s*\/\s*(\d{2,4})\s*(?:m|mbps)?$/i);
  if (speedPairMatch && pkg.download_speed && pkg.upload_speed) {
    const qDl = parseInt(speedPairMatch[1], 10);
    const qUl = parseInt(speedPairMatch[2], 10);
    if (Number(pkg.download_speed) === qDl && Number(pkg.upload_speed) === qUl) {
      return { matched: true, score: 860, matchType: 'speed_exact' };
    }
  }

  // Boost exact monthly price search (e.g., "399", "899Baht", "(899Baht)", "899 THB")
  const priceOnlyMatch = q.match(/^\(?(\d{3,4})(?:\s*(?:thb|baht|บาท))?\)?$/i);
  if (priceOnlyMatch && pkg.monthly_price && Number(pkg.monthly_price) === parseInt(priceOnlyMatch[1], 10)) {
    return { matched: true, score: 840, matchType: 'price_exact' };
  }

  if (origLower.startsWith(qLower) || origNorm.startsWith(qNorm)) {
    return { matched: true, score: 780, matchType: 'name' };
  }
  if (origLower.includes(qLower) || origNorm.includes(qNorm) || (qCompact.length >= 4 && origCompact.includes(qCompact))) {
    return { matched: true, score: 660, matchType: 'name' };
  }

  const nameTokensHit = tokens.length > 0 && tokens.every((t) => origNorm.includes(t) || origCompact.includes(compactSearchText(t)));
  if (nameTokensHit) {
    return { matched: true, score: 540, matchType: 'partial' };
  }

  const searchIdx = normalizeSearchText(pkg.package_name_search || '');
  if (searchIdx && (searchIdx.includes(qNorm) || (tokens.length > 0 && tokens.every((t) => searchIdx.includes(t))))) {
    return { matched: true, score: 340, matchType: 'alias' };
  }

  const fullHaystack = normalizeSearchText([
    orig,
    pkg.package_name_search,
    pkg.package_id,
    pkg.package_group,
    pkg.download_speed ? `${pkg.download_speed} ${pkg.download_speed} mbps ${pkg.download_speed}/${pkg.upload_speed} ${pkg.download_speed}/${pkg.upload_speed} mbps` : '',
    pkg.upload_speed ? `${pkg.upload_speed} ${pkg.upload_speed} mbps` : '',
    pkg.monthly_price ? `${pkg.monthly_price} ${pkg.monthly_price} thb ${pkg.monthly_price} baht ${pkg.monthly_price} บาท` : '',
    pkg.contract_months ? `${pkg.contract_months} ${pkg.contract_months} months ${pkg.contract_months} month ${pkg.contract_months} เดือน` : '',
    pkg.promotion_details,
    pkg.bundled_devices,
    pkg.ais_playbox,
    pkg.mobile_sim_details,
    pkg.entertainment_details,
    pkg.package_status,
    pkg.is_byod ? 'byod ส่วนตัว' : '',
    pkg.notes,
    pkg.source,
    linkedRouterText
  ].join(' '));
  const fullCompact = compactSearchText(fullHaystack);

  if (tokens.length > 0 && tokens.every((t) => fullHaystack.includes(t) || fullCompact.includes(compactSearchText(t)))) {
    return { matched: true, score: 180, matchType: 'keyword' };
  }

  return { matched: false, score: 0, matchType: 'none' };
}

/**
 * Priority scoring for Router search:
 * 1. Exact Model / Normalized Model Match (1000)
 * 2. Model Prefix / Contains Match (720)
 * 3. Wi-Fi Class Exact Match (620) — strictly isolated (never returns ONU/SFU or cross-class note mentions)
 * 4. Structured Equipment Feature / Category Match (520) — VOIP, eAI, 2x2, 4x4, SFU, ONU, FTTR Main/Sub
 * 5. Alias Match (420)
 * 6. Brand / Spec / Keyword Match (180)
 */
export function scoreRouterMatch(router, rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return { matched: true, score: 1, matchType: 'all' };

  const qLower = q.toLowerCase();
  const qNorm = normalizeSearchText(q);
  const qCompact = compactSearchText(q);
  const tokens = tokenizeQuery(q);

  const model = String(router.model_original || '');
  const modelLower = model.toLowerCase();
  const modelNorm = normalizeSearchText(model);
  const modelCompact = compactSearchText(model);

  const normModel = String(router.normalized_model_name || '');
  const normModelLower = normModel.toLowerCase();
  const normModelCompact = compactSearchText(normModel);

  const fullBrandModel = `${router.brand || ''} ${model}`.trim().toLowerCase();
  const eqCategory = String(router.equipment_category || '');
  const eqCategoryLower = eqCategory.toLowerCase();
  const isNonWifiDevice = eqCategory === 'ONU' || eqCategory === 'SFU';
  const wifiClassLower = String(router.wifi_class || '').toLowerCase().replace(/\*/g, '').trim();
  const wifiClassCompact = compactSearchText(wifiClassLower);

  // Strict Wi-Fi Class query isolation (e.g., AX5400, AX3000, AX1800, BE3600, AC1200)
  // Guarantees SFU HPA11 (ONU/SFU) and cross-class note references NEVER leak into class searches
  if (/^(ac|ax|axe|be)\d{3,5}$/i.test(qCompact)) {
    if (isNonWifiDevice) return { matched: false, score: 0, matchType: 'none' };
    if (wifiClassCompact && wifiClassCompact === qCompact) {
      return { matched: true, score: 620, matchType: 'wifi_class' };
    }
    return { matched: false, score: 0, matchType: 'none' };
  }

  if (modelLower === qLower || fullBrandModel === qLower || (normModelLower && normModelLower === qLower)) {
    return { matched: true, score: 1000, matchType: 'exact' };
  }
  if (modelNorm === qNorm || (qCompact.length >= 3 && (modelCompact === qCompact || normModelCompact === qCompact))) {
    return { matched: true, score: 940, matchType: 'exact' };
  }
  if (modelLower.startsWith(qLower) || modelCompact.startsWith(qCompact) || (normModelCompact && normModelCompact.startsWith(qCompact))) {
    return { matched: true, score: 800, matchType: 'model' };
  }
  if (modelLower.includes(qLower) || modelNorm.includes(qNorm) || (qCompact.length >= 3 && (modelCompact.includes(qCompact) || normModelCompact.includes(qCompact)))) {
    return { matched: true, score: 700, matchType: 'model' };
  }

  if (wifiClassLower && (wifiClassLower === qLower || wifiClassLower === qNorm)) {
    return { matched: true, score: 620, matchType: 'wifi_class' };
  }

  // Exact feature / equipment category queries (VOIP, eAI, 4x4, 2x2, SFU, ONU, FTTR Main, FTTR Sub)
  if (qNorm === 'voip') {
    return router.voip_support === 'Yes'
      ? { matched: true, score: 540, matchType: 'feature' }
      : { matched: false, score: 0, matchType: 'none' };
  }
  if (qNorm === 'eai') {
    return router.eai_support === 'Yes'
      ? { matched: true, score: 540, matchType: 'feature' }
      : { matched: false, score: 0, matchType: 'none' };
  }
  if (qCompact === '4x4' || qCompact === '2x2' || qCompact === 'mesh4x4' || qCompact === 'mesh2x2') {
    const streamTarget = qCompact.includes('4x4') ? '4x4' : '2x2';
    return String(router.mesh_stream || '').toLowerCase() === streamTarget
      ? { matched: true, score: 540, matchType: 'feature' }
      : { matched: false, score: 0, matchType: 'none' };
  }
  if (eqCategoryLower && (eqCategoryLower === qLower || normalizeSearchText(eqCategoryLower) === qNorm)) {
    return { matched: true, score: 520, matchType: 'category' };
  }

  const aliasesNorm = normalizeSearchText(router.model_aliases || '');
  const aliasesCompact = compactSearchText(router.model_aliases || '');
  if (aliasesNorm && (aliasesNorm.includes(qNorm) || (qCompact.length >= 3 && aliasesCompact.includes(qCompact)))) {
    return { matched: true, score: 420, matchType: 'alias' };
  }

  const hay = normalizeSearchText([
    router.brand,
    model,
    normModel,
    router.model_aliases,
    router.hardware_revision,
    router.wifi_generation,
    router.wifi_standard,
    router.wifi_class,
    eqCategory,
    router.mesh_stream ? `mesh ${router.mesh_stream} ${router.mesh_stream}` : '',
    router.voip_support === 'Yes' ? 'voip voice' : '',
    router.eai_support === 'Yes' ? 'eai ai' : '',
    router.onu_sfu_type,
    router.wan_port_speed ? `wan ${router.wan_port_speed}` : '',
    router.lan_port_speed ? `lan ${router.lan_port_speed}` : '',
    router.frequency_band,
    router.wifi_speed,
    router.ethernet_ports,
    router.usb_ports,
    router.router_type,
    router.mesh_support === 'Yes' ? 'mesh' : '',
    router.fttr_support === 'Yes' ? 'fttr' : '',
    router.specification_status,
    router.specification_notes,
    router.specification_source
  ].join(' '));
  const hayCompact = compactSearchText(hay);

  if (tokens.length > 0 && tokens.every((t) => hay.includes(t) || hayCompact.includes(compactSearchText(t)))) {
    return { matched: true, score: 180, matchType: 'keyword' };
  }

  return { matched: false, score: 0, matchType: 'none' };
}

/**
 * Universal Search across Wi-Fi Standards, Routers, and Packages.
 * Auto-classifies intent while keeping every matching entity accessible.
 */
export function runUniversalSearch({ query, packages, routers, mappings, wifiStandards }) {
  const q = String(query || '').trim();
  const qLower = q.toLowerCase();
  const qNorm = normalizeSearchText(q);
  const qCompact = compactSearchText(q);

  if (!q) {
    return {
      query: '',
      intent: 'empty',
      wifiMatches: [],
      routerMatches: [],
      packageMatches: [],
      speedMapping: null
    };
  }

  // Build quick router lookup per package for multi-field package search (respecting Exclusive Priority & isolating conflicts)
  const routerById = new Map(routers.map((r) => [r.router_id, r]));
  const mappingsByPkg = new Map();
  const exclusiveRouterIds = new Set();
  for (const m of mappings) {
    if (m.mapping_status === 'Conflict' || m._exclusiveConflict) continue;
    const enriched = m.router ? m : { ...m, router: routerById.get(m.router_id) || null };
    if (!mappingsByPkg.has(m.package_id)) mappingsByPkg.set(m.package_id, []);
    mappingsByPkg.get(m.package_id).push(enriched);
    if (m.is_exclusive || m.mapping_priority === 'EXCLUSIVE') {
      exclusiveRouterIds.add(m.router_id);
    }
  }

  const pkgRouterText = new Map();
  for (const [pkgId, list] of mappingsByPkg.entries()) {
    const exclusiveOnly = list.filter((m) => m.is_exclusive || m.mapping_priority === 'EXCLUSIVE');
    const effective = exclusiveOnly.length ? exclusiveOnly : list;
    const parts = [];
    for (const m of effective) {
      const r = routerById.get(m.router_id);
      if (r) {
        parts.push(
          `${r.brand} ${r.model_original} ${r.normalized_model_name || ''} ${r.wifi_class} ${r.wifi_generation} ${r.equipment_category || ''} ${r.mesh_stream || ''} ${r.voip_support === 'Yes' ? 'voip' : ''} ${r.eai_support === 'Yes' ? 'eai' : ''} ${m.mapping_type || ''} ${m.is_exclusive || m.mapping_priority === 'EXCLUSIVE' ? 'exclusive special' : ''} ${m.wifi_class_override || ''} ${m.wifi_generation_override || ''}`
        );
      } else if (m.router_id === 'model_not_specified' || m.wifi_class_override || m.wifi_generation_override) {
        parts.push(
          `model not specified ${m.wifi_class_override || ''} ${m.wifi_generation_override || ''} ${m.mapping_type || ''}`
        );
      }
    }
    pkgRouterText.set(pkgId, parts.join(' '));
  }

  // 1. Match Wi-Fi Classes (from extensible WiFi Standard Master + any class present on routers)
  const wifiMatches = wifiStandards.filter((w) => {
    const cls = String(w.wifi_class || '').toLowerCase();
    const gen = String(w.wifi_generation || '').toLowerCase();
    const std = String(w.wifi_standard || '').toLowerCase();
    const hay = normalizeSearchText(`${cls} ${gen} ${std} ${w.frequency_band} ${w.description}`);
    return cls === qLower || cls.includes(qLower) || std === qLower || gen === qLower || (qCompact.length >= 3 && compactSearchText(cls) === qCompact) || (qNorm.length >= 3 && hay.includes(qNorm));
  });

  // 2. Match Routers
  const routerMatches = [];
  for (const r of routers) {
    const res = scoreRouterMatch(r, q);
    if (res.matched) {
      routerMatches.push({ router: r, ...res });
    }
  }
  routerMatches.sort(
    (a, b) =>
      b.score - a.score ||
      (exclusiveRouterIds.has(b.router.router_id) ? 1 : 0) - (exclusiveRouterIds.has(a.router.router_id) ? 1 : 0) ||
      a.router.model_original.localeCompare(b.router.model_original)
  );

  // 3. Match Packages
  const packageMatches = [];
  for (const p of packages) {
    const res = scorePackageMatch(p, q, pkgRouterText.get(p.package_id) || '');
    if (res.matched) {
      packageMatches.push({ pkg: p, ...res });
    }
  }
  packageMatches.sort((a, b) => b.score - a.score || a.pkg.package_name_original.localeCompare(b.pkg.package_name_original));

  // 4. Dynamic Speed-Based Router Mapping (reads Download speed from any package name or query;
  //    never overrides Exact / Exclusive / Special / BYOD / Home FibreLan rules)
  const speedMapping = resolveQuerySpeedMapping({
    query: q,
    packageMatches,
    mappingsByPkg,
    routers
  });

  // Auto-detect primary intent
  const exactWifi = wifiMatches.some((w) => String(w.wifi_class || '').toLowerCase() === qLower || compactSearchText(w.wifi_class) === qCompact);
  const exactRouter = routerMatches.some((m) => m.score >= 700);
  const exactPackage = packageMatches.some((m) => m.score >= 540);

  let intent = 'mixed';
  if (exactWifi) intent = 'wifi_class';
  else if (exactRouter && !exactPackage) intent = 'router';
  else if (exactPackage && !exactRouter) intent = 'package';
  else if (speedMapping && !speedMapping.suppressedGeneral && !exactPackage && !exactRouter) intent = 'speed_mapping';
  else if (routerMatches.length && !packageMatches.length) intent = 'router';
  else if (packageMatches.length && !routerMatches.length) intent = 'package';
  else if (speedMapping) intent = 'speed_mapping';

  return {
    query: q,
    intent,
    wifiMatches,
    routerMatches,
    packageMatches,
    speedMapping
  };
}
