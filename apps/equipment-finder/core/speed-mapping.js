// =========================================================================
// Speed-Based General Router Mapping & Compatibility Engine (Dynamic from Router Master)
// อุปกรณ์ & แพ็กเกจ (Router & Package Intelligence System)
// =========================================================================
//
// Resolution Priority (strictly enforced — General NEVER overrides specific):
//   0. BYOD (Customer's own router — no general/condo mapping)
//   1. Exact Package Mapping (EXACT / Confirmed Exact Model or Exact Class)
//   2. Exclusive Router Mapping (EXCLUSIVE / HIGHEST PRIORITY — exact model lock)
//   3. Special Package Mapping (SPECIAL / FTTR Main & Sub / Home FibreLan + FibreLan Exception Guard)
//   4. Condo / Low-Speed Mapping (Condition A: name contains "Condo Package" [any speed, case-insensitive]
//      OR Condition B: Download < 100 Mbps -> ONLY Condo / Low-Speed Router Master group:
//      FiberHome SR1041Y, FiberHome HG180, FiberHome HG180Ev2, ZTE ZXHN H267A — NEVER AX3000/AX5400 general)
//   5. Package Family / Prefix Mapping (FAMILY / existing family-level bundled mappings)
//   6. General Speed Mapping & Compatibility (dynamic from Router Master — never creates fake
//      per-package bundled mappings and never guesses a single hardware model):
//        - Download 100..1000 Mbps -> AX3000 group + routers with General Package <=1000 Mbps
//          compatibility (ZTE F6107A, Huawei HG8245W5 [AC2100], T3 T632AM, T3 T632AM-3BB, T3 T632AN)
//        - Download >  1000 Mbps   -> AX5400 group only (NEVER includes <=1000 Mbps or Condo/Low-Speed routers)
// =========================================================================

const AX5400_CANONICAL_ORDER = [
  't3_t640a',
  't3_t640as',
  'humax_hps11_2g',
  'humax_hps11',
  'linksys_e5750'
];

const LTE_1000_COMPATIBLE_ORDER = [
  'f6107a',        // ZTE F6107A (AX3000 · Wi-Fi 6)
  'hg8245w5',      // Huawei HG8245W5 (AC2100 · Wi-Fi 5)
  't3_t632am',     // T3 T632AM (AX3000 · Wi-Fi 6)
  't3_t632am_3bb', // T3 T632AM-3BB (AX3000 · Wi-Fi 6)
  't3_t632an'      // T3 T632AN (AX3000 · Wi-Fi 6)
];

const CONDO_LOW_SPEED_ORDER = [
  'sr1041y',        // FiberHome SR1041Y (AX1800 · Wi-Fi 6)
  'fh_hg180',       // FiberHome HG180 (Unknown / Awaiting Verification)
  'fh_hg180ev2',    // FiberHome HG180Ev2 (AC1200 · Wi-Fi 5)
  'zte_zxhn_h267a'  // ZTE ZXHN H267A (Unknown / Awaiting Verification)
];

/**
 * Format router display name without repeating brand prefix when model_original
 * already includes the brand (e.g., brand="T3", model="T3 T640A" -> "T3 T640A").
 */
export function formatRouterDisplayName(router) {
  if (!router) return '';
  const brand = String(router.brand || '').trim();
  const model = String(router.model_original || '').trim();
  if (!brand) return model;
  if (!model) return brand;
  if (model.toLowerCase().startsWith(brand.toLowerCase() + ' ') || model.toLowerCase() === brand.toLowerCase()) {
    return model;
  }
  return `${brand} ${model}`;
}

/**
 * Human-readable Thai/EN label for Router Master general_compatibility enum.
 */
export function formatGeneralCompatibilityLabel(code) {
  switch (String(code || '').trim()) {
    case 'LTE_1000':
      return 'General Package ≤1000 Mbps';
    case 'GT_1000':
      return 'General Package >1000 Mbps';
    case 'CONDO_LOW_SPEED':
      return 'Condo / Low-Speed Package (<100 Mbps)';
    case 'NONE':
      return 'เฉพาะ Mapping ระบุรุ่น';
    default:
      return '';
  }
}

function toMbps(numStr, unitStr) {
  const n = parseFloat(numStr);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const u = String(unitStr || '').trim().toLowerCase();
  if (u.startsWith('g')) return Math.round(n * 1000);
  return Math.round(n);
}

/**
 * Parse Download & Upload speeds (in Mbps) directly from a package name or query.
 * Supports:
 *   - 500M/500M, 1000M/500M, 1500M/500M, 2000M/1000M
 *   - 1000/500 Mbps, 1500/500Mbps, 2000/1000, 50/20 Mbps
 *   - 2Gbps/1Gbps, 1.5Gbps/500Mbps, 2G/1G
 *   - Standalone Gbps/Mbps (e.g. "2Gbps", "1500 Mbps") — ignores contract months like "24M" or "12M"
 */
export function parsePackageSpeed(text, fallbackDl = 0, fallbackUl = 0) {
  const raw = String(text || '').trim();

  if (raw) {
    // Pattern 1: Explicit speed pair with unit on either or both sides (e.g. 1500M/500M, 1000/500Mbps, 2Gbps/1Gbps, 1.5G/500M)
    const pairWithUnitRe = /\b(\d+(?:\.\d+)?)\s*(gbps|mbps|g|m)?\s*\/\s*(\d+(?:\.\d+)?)\s*(gbps|mbps|g|m)\b/i;
    const m1 = raw.match(pairWithUnitRe);
    if (m1) {
      const ulUnit = m1[4] || 'm';
      const dlUnit = m1[2] || (ulUnit.toLowerCase().startsWith('g') && parseFloat(m1[1]) <= 20 ? 'g' : 'm');
      const dl = toMbps(m1[1], dlUnit);
      const ul = toMbps(m1[3], ulUnit);
      if (dl >= 10 && ul >= 5) {
        return { download: dl, upload: ul, source: 'name', matchedText: m1[0].trim() };
      }
    }

    // Pattern 2: Unit on left side of pair (e.g. 1500M/500, 2Gbps/1000)
    const pairLeftUnitRe = /\b(\d+(?:\.\d+)?)\s*(gbps|mbps|g|m)\s*\/\s*(\d+(?:\.\d+)?)\b/i;
    const m2 = raw.match(pairLeftUnitRe);
    if (m2) {
      const dl = toMbps(m2[1], m2[2]);
      const ulUnit = (m2[2].toLowerCase().startsWith('g') && parseFloat(m2[3]) <= 20) ? 'g' : 'm';
      const ul = toMbps(m2[3], ulUnit);
      if (dl >= 10 && ul >= 5) {
        return { download: dl, upload: ul, source: 'name', matchedText: m2[0].trim() };
      }
    }

    // Pattern 3: Bare numeric speed pair (e.g. 1500/500, 1000/200, 500/500, 50/20, 30/10, 90/30)
    // Exclude dates like 12/2025 or 01/05 by requiring dl >= ul and sensible broadband ranges
    const barePairRe = /\b(\d{2,4})\s*\/\s*(\d{1,4})\b(?!\s*\/\s*\d)/;
    const m3 = raw.match(barePairRe);
    if (m3) {
      const dl = parseInt(m3[1], 10);
      const ul = parseInt(m3[2], 10);
      if (dl >= 10 && dl <= 10000 && ul >= 5 && ul <= 10000 && dl >= ul) {
        return { download: dl, upload: ul, source: 'name', matchedText: m3[0].trim() };
      }
    }

    // Pattern 4: Standalone explicit Gbps/Mbps download speed (NEVER match bare "24M" or "12M" months!)
    const singleSpeedRe = /\b(\d+(?:\.\d+)?)\s*(gbps|mbps)\b/i;
    const m4 = raw.match(singleSpeedRe);
    if (m4) {
      const dl = toMbps(m4[1], m4[2]);
      if (dl >= 10 && dl <= 10000) {
        return { download: dl, upload: Number(fallbackUl) > 0 ? Number(fallbackUl) : 0, source: 'name', matchedText: m4[0].trim() };
      }
    }
  }

  const fDl = Number(fallbackDl) || 0;
  const fUl = Number(fallbackUl) || 0;
  if (fDl > 0) {
    return { download: fDl, upload: fUl, source: 'fields', matchedText: fUl > 0 ? `${fDl}/${fUl} Mbps` : `${fDl} Mbps` };
  }

  return { download: 0, upload: 0, source: 'none', matchedText: '' };
}

/**
 * Check if a package name/record belongs to Home FibreLan / FibreLan (FTTR exception).
 */
export function isHomeFibreLanPackage(text, pkg = null) {
  const name = String(text || pkg?.package_name_original || '');
  const grp = String(pkg?.package_group || '');
  return /home\s*fibre\s*lan|fibre\s*lan/i.test(name) || grp.includes('FTTR');
}

/**
 * Check if a package name/record is BYOD.
 */
export function isByodPackage(text, pkg = null) {
  const name = String(text || pkg?.package_name_original || '');
  return Boolean(pkg?.is_byod) || /\bBYOD\b/i.test(name);
}

/**
 * Condition A: Condo Package — package name contains "Condo Package" (case-insensitive, any speed).
 */
export function isCondoPackage(text, pkg = null) {
  const name = String(text || pkg?.package_name_original || '');
  return /\bcondo\s+package\b/i.test(name);
}

/**
 * Condition B: Low-Speed Package — Download speed strictly below 100 Mbps (e.g., 30/10, 50/20, 70/30, 90/30).
 * 100 Mbps is NOT Low-Speed!
 */
export function isLowSpeedDownload(downloadMbps) {
  const dl = Number(downloadMbps) || 0;
  return dl > 0 && dl < 100;
}

/**
 * General Speed Mapping Class rule:
 *   - Download <= 1000 Mbps -> AX3000
 *   - Download >  1000 Mbps -> AX5400
 */
export function getGeneralWifiClassByDownload(downloadMbps) {
  const dl = Number(downloadMbps) || 0;
  if (dl <= 0) return null;
  return dl > 1000 ? 'AX5400' : 'AX3000';
}

function isNonWifiDevice(router) {
  return router?.equipment_category === 'ONU' || router?.equipment_category === 'SFU';
}

function isFttrDevice(router) {
  return router?.equipment_category === 'FTTR Main' || router?.equipment_category === 'FTTR Sub';
}

/**
 * Retrieve all Router Master models matching a target Wi-Fi Class dynamically.
 */
export function getGeneralRoutersForClass(wifiClass, routers = []) {
  const target = String(wifiClass || '').trim().toUpperCase();
  if (!target) return [];

  const matched = (routers || []).filter(
    (r) => r && !isNonWifiDevice(r) && String(r.wifi_class || '').trim().toUpperCase() === target
  );

  if (target === 'AX5400') {
    matched.sort((a, b) => {
      const ia = AX5400_CANONICAL_ORDER.indexOf(a.router_id);
      const ib = AX5400_CANONICAL_ORDER.indexOf(b.router_id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return formatRouterDisplayName(a).localeCompare(formatRouterDisplayName(b));
    });
    return matched;
  }

  if (target === 'AX3000') {
    matched.sort((a, b) => {
      const fa = isFttrDevice(a) ? 1 : 0;
      const fb = isFttrDevice(b) ? 1 : 0;
      if (fa !== fb) return fa - fb;
      return formatRouterDisplayName(a).localeCompare(formatRouterDisplayName(b));
    });
    return matched;
  }

  return matched.sort((a, b) => formatRouterDisplayName(a).localeCompare(formatRouterDisplayName(b)));
}

/**
 * Retrieve all Router Master models designated for Condo / Low-Speed (<100 Mbps) packages.
 * Dynamically pulls routers with general_compatibility === 'CONDO_LOW_SPEED'
 * (FiberHome SR1041Y, FiberHome HG180, FiberHome HG180Ev2, ZTE ZXHN H267A).
 * NEVER pulls general AX3000 / AX5400 routers.
 */
export function getCondoLowSpeedRouters(routers = []) {
  const matched = (routers || []).filter(
    (r) => r && !isNonWifiDevice(r) && String(r.general_compatibility || '').trim() === 'CONDO_LOW_SPEED'
  );
  matched.sort((a, b) => {
    const oa = CONDO_LOW_SPEED_ORDER.indexOf(a.router_id);
    const ob = CONDO_LOW_SPEED_ORDER.indexOf(b.router_id);
    if (oa !== -1 && ob !== -1) return oa - ob;
    if (oa !== -1) return -1;
    if (ob !== -1) return 1;
    return formatRouterDisplayName(a).localeCompare(formatRouterDisplayName(b));
  });
  return matched;
}

/**
 * Retrieve all General Package compatible routers for a given Download speed (Mbps):
 * - Download <= 1000 Mbps:
 *     Includes all non-ONU/SFU routers where general_compatibility is NOT 'NONE', 'GT_1000', or 'CONDO_LOW_SPEED'
 *     AND (wifi_class === 'AX3000' OR general_compatibility === 'LTE_1000').
 *     Explicitly includes ZTE F6107A (AX3000), Huawei HG8245W5 (AC2100),
 *     T3 T632AM (AX3000), T3 T632AM-3BB (AX3000), T3 T632AN (AX3000),
 *     alongside the rest of the AX3000 Router Master group.
 * - Download > 1000 Mbps:
 *     Includes ONLY AX5400 (or general_compatibility === 'GT_1000') routers,
 *     strictly EXCLUDING any LTE_1000, CONDO_LOW_SPEED, or NONE router.
 */
export function getGeneralRoutersForDownload(downloadMbps, routers = []) {
  const dl = Number(downloadMbps) || 0;
  if (dl <= 0) return [];

  if (dl > 1000) {
    const matched = (routers || []).filter((r) => {
      if (!r || isNonWifiDevice(r)) return false;
      const compat = String(r.general_compatibility || '').trim();
      if (compat === 'NONE' || compat === 'LTE_1000' || compat === 'CONDO_LOW_SPEED') return false;
      const cls = String(r.wifi_class || '').trim().toUpperCase();
      return cls === 'AX5400' || compat === 'GT_1000';
    });
    matched.sort((a, b) => {
      const ia = AX5400_CANONICAL_ORDER.indexOf(a.router_id);
      const ib = AX5400_CANONICAL_ORDER.indexOf(b.router_id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return formatRouterDisplayName(a).localeCompare(formatRouterDisplayName(b));
    });
    return matched;
  }

  // Download <= 1000 Mbps: AX3000 group + explicit General Package <=1000 Mbps compatible routers (incl. Huawei HG8245W5 AC2100)
  const matched = (routers || []).filter((r) => {
    if (!r || isNonWifiDevice(r)) return false;
    const compat = String(r.general_compatibility || '').trim();
    if (compat === 'NONE' || compat === 'GT_1000' || compat === 'CONDO_LOW_SPEED') return false;
    const cls = String(r.wifi_class || '').trim().toUpperCase();
    return compat === 'LTE_1000' || cls === 'AX3000';
  });

  matched.sort((a, b) => {
    const fa = isFttrDevice(a) ? 1 : 0;
    const fb = isFttrDevice(b) ? 1 : 0;
    if (fa !== fb) return fa - fb;

    const ca = a.general_compatibility === 'LTE_1000' ? 0 : 1;
    const cb = b.general_compatibility === 'LTE_1000' ? 0 : 1;
    if (ca !== cb) return ca - cb;

    const oa = LTE_1000_COMPATIBLE_ORDER.indexOf(a.router_id);
    const ob = LTE_1000_COMPATIBLE_ORDER.indexOf(b.router_id);
    if (oa !== -1 && ob !== -1) return oa - ob;
    if (oa !== -1) return -1;
    if (ob !== -1) return 1;

    return formatRouterDisplayName(a).localeCompare(formatRouterDisplayName(b));
  });

  return matched;
}

/**
 * Determine a router's effective dynamic compatibility tier for reverse lookup (Router -> Packages):
 *   - 'CONDO_LOW_SPEED' if explicitly marked general_compatibility === 'CONDO_LOW_SPEED'
 *   - 'LTE_1000'        if explicitly marked general_compatibility === 'LTE_1000' OR standard non-FTTR AX3000 router
 *   - 'GT_1000'         if explicitly marked general_compatibility === 'GT_1000' OR standard non-FTTR AX5400 router
 *   - ''                if ONU/SFU, FTTR-only, general_compatibility === 'NONE', or other class without general rule
 */
export function getRouterGeneralSpeedTier(router) {
  if (!router || isNonWifiDevice(router)) return '';
  const compat = String(router.general_compatibility || '').trim();
  if (compat === 'NONE') return '';
  if (compat === 'CONDO_LOW_SPEED' || compat === 'LTE_1000' || compat === 'GT_1000') return compat;
  if (isFttrDevice(router)) return '';
  const cls = String(router.wifi_class || '').trim().toUpperCase();
  if (cls === 'AX5400') return 'GT_1000';
  if (cls === 'AX3000') return 'LTE_1000';
  return '';
}

/**
 * Reverse lookup: find all dynamically compatible packages for a router:
 *   - tier === 'CONDO_LOW_SPEED': returns all packages resolved to `condo_low_speed`
 *     (Condo Package OR Download < 100 Mbps, excluding Exact/Exclusive/Special/BYOD/Home FibreLan).
 *   - tier === 'LTE_1000': returns all unmapped `general_speed` packages with 100 <= Download <= 1000 Mbps.
 *   - tier === 'GT_1000': returns all unmapped `general_speed` packages with Download > 1000 Mbps.
 *
 * Returns an array of `{ pkg, speedRule, tier }` sorted by download speed then package_name_original.
 * These are strictly Eligible / Compatible matches — NEVER Bundled Router mappings.
 */
export function getGeneralCompatiblePackagesForRouter(router, packages = [], speedRuleByPkg = new Map()) {
  const tier = getRouterGeneralSpeedTier(router);
  if (!tier) return [];

  const results = [];
  for (const pkg of packages || []) {
    if (!pkg) continue;
    const rule = speedRuleByPkg.get(pkg.package_id);
    if (!rule) continue;

    if (tier === 'CONDO_LOW_SPEED') {
      if (rule.mode === 'condo_low_speed') {
        results.push({ pkg, speedRule: rule, tier });
      }
      continue;
    }

    // Strict guard: ONLY unmapped general_speed packages qualify for LTE_1000 / GT_1000!
    if (rule.mode !== 'general_speed') continue;
    const dl = Number(rule.speed?.download) || 0;
    if (dl <= 0) continue;

    if (tier === 'LTE_1000' && dl <= 1000) {
      results.push({ pkg, speedRule: rule, tier });
    } else if (tier === 'GT_1000' && dl > 1000) {
      results.push({ pkg, speedRule: rule, tier });
    }
  }

  results.sort((a, b) =>
    (Number(a.speedRule.speed?.download) || 0) - (Number(b.speedRule.speed?.download) || 0) ||
    String(a.pkg.package_name_original || '').localeCompare(String(b.pkg.package_name_original || ''))
  );
  return results;
}

/**
 * Resolve the authoritative Router Mapping rule for a Package record (from Package Master).
 * NEVER lets General Speed Mapping override Exact, Exclusive, Special, Family, BYOD,
 * or Home FibreLan / FibreLan rules.
 * NEVER treats Compatible-only mappings as Bundled Router.
 */
export function resolvePackageRouterRule(pkg, pkgMappings = [], routers = []) {
  const pkgName = String(pkg?.package_name_original || '');
  const speed = parsePackageSpeed(pkgName, pkg?.download_speed, pkg?.upload_speed);

  if (isByodPackage(pkgName, pkg)) {
    return {
      mode: 'byod',
      speed,
      wifiClass: null,
      routers: [],
      ruleLabel: 'BYOD (ลูกค้าใช้อุปกรณ์ Router ของตนเอง)',
      ruleReason: 'แพ็กเกจ BYOD ไม่ใช้ General Speed Mapping และไม่มี Router แถมจากแพ็กเกจ'
    };
  }

  const activeMaps = (pkgMappings || []).filter((m) => m && m.mapping_status !== 'Conflict' && !m._exclusiveConflict);
  const bundledOrPrimary = activeMaps.filter((m) => m.mapping_type !== 'Compatible Router');
  const compatibleOnly = activeMaps.filter((m) => m.mapping_type === 'Compatible Router');

  // 1. Exclusive Router Mapping (HIGHEST PRIORITY)
  const exclusiveMaps = activeMaps.filter((m) => m.is_exclusive || m.mapping_priority === 'EXCLUSIVE');
  if (exclusiveMaps.length > 0) {
    return {
      mode: 'exclusive',
      speed,
      wifiClass: exclusiveMaps[0].wifi_class_override || exclusiveMaps[0].router?.wifi_class || null,
      routers: exclusiveMaps.map((m) => m.router).filter(Boolean),
      ruleLabel: 'Exclusive Router Mapping (HIGHEST PRIORITY)',
      ruleReason: 'แพ็กเกจนี้มีกฎ Exclusive Router Mapping — แสดงเฉพาะรุ่นที่กำหนด ห้ามใช้ General Speed Mapping แทน'
    };
  }

  // 2. Special Package Mapping (SPECIAL / FTTR Main & Sub — e.g. Home FibreLan Special Mapping)
  const specialMaps = bundledOrPrimary.filter(
    (m) => m.mapping_priority === 'SPECIAL' || m.mapping_type === 'FTTR Main Router' || m.mapping_type === 'FTTR Sub Router'
  );
  if (specialMaps.length > 0) {
    const isFl = isHomeFibreLanPackage(pkgName, pkg);
    return {
      mode: 'special',
      speed,
      wifiClass: specialMaps[0].wifi_class_override || specialMaps[0].router?.wifi_class || null,
      routers: specialMaps.map((m) => m.router).filter(Boolean),
      ruleLabel: isFl ? 'Home FibreLan Special Mapping' : 'Special Package Mapping',
      ruleReason: isFl
        ? 'แพ็กเกจประเภท Home FibreLan ใช้กฎ Home FibreLan Special Mapping (FTTR Main / Sub) — ห้ามใช้ General Speed Mapping แทน'
        : 'แพ็กเกจนี้มี Special Mapping — แสดงอุปกรณ์และตัวเลือกตามข้อมูลเฉพาะ'
    };
  }

  // 3. Exact Package Mapping (Confirmed Exact Model / Exact Class, excluding Compatible-only)
  const exactMaps = bundledOrPrimary.filter(
    (m) => m.mapping_priority === 'EXACT' || (m.mapping_status === 'Confirmed' && (m.mapping_scope === 'Exact Model' || m.mapping_scope === 'Exact Class'))
  );
  if (exactMaps.length > 0) {
    return {
      mode: 'exact',
      speed,
      wifiClass: exactMaps[0].wifi_class_override || exactMaps[0].router?.wifi_class || null,
      routers: exactMaps.map((m) => m.router).filter(Boolean),
      ruleLabel: 'Exact Package Mapping',
      ruleReason: 'แพ็กเกจนี้มี Exact Package Mapping — ใช้ข้อมูลยืนยันเฉพาะแพ็กเกจก่อน General Speed Mapping'
    };
  }

  // 3.5. Home FibreLan / FibreLan Exception Guard (MUST check BEFORE Condo/Low-Speed & General Speed Mapping!)
  if (isHomeFibreLanPackage(pkgName, pkg)) {
    const fttrRouters = (routers || []).filter(
      (r) => r && (r.equipment_category === 'FTTR Main' || r.equipment_category === 'FTTR Sub' || r.fttr_support === 'Yes')
    );
    return {
      mode: 'fibrelan_exception',
      speed,
      wifiClass: null,
      routers: fttrRouters,
      compatibleOnly,
      ruleLabel: 'Home FibreLan / FTTR Exception Rule',
      ruleReason: 'แพ็กเกจที่มีคำว่า Home FibreLan หรือ FibreLan ต้องตรวจสอบกฎเฉพาะของชุด FTTR (Main / Sub Router) ก่อน — ระบบไม่ใช้ General Speed Mapping โดยตรง'
    };
  }

  // 4. Condo / Low-Speed Mapping (Priority 4 — ABOVE Package Family & General Speed Mapping!)
  //    Condition A: Name contains "Condo Package" (any Download speed, case-insensitive)
  //    Condition B: Download speed < 100 Mbps (strictly < 100; 100 Mbps is NOT Low-Speed)
  const isCondo = isCondoPackage(pkgName, pkg);
  const isLowSpeed = isLowSpeedDownload(speed.download);
  if (isCondo || isLowSpeed) {
    const condoRouters = getCondoLowSpeedRouters(routers);
    const condoReason = isCondo && isLowSpeed
      ? 'condo_and_low_speed'
      : (isCondo ? 'condo' : 'low_speed');
    return {
      mode: 'condo_low_speed',
      condoReason,
      speed,
      wifiClass: null,
      routers: condoRouters,
      compatibleOnly,
      ruleLabel: isCondo && isLowSpeed
        ? 'Condo & Low-Speed Router Mapping (<100 Mbps)'
        : (isCondo ? 'Condo Package Router Mapping' : 'Low-Speed Package Router Mapping (<100 Mbps)'),
      ruleReason: isCondo && isLowSpeed
        ? `เข้าเงื่อนไขทั้งชื่อมีคำว่า "Condo Package" และ Download ${speed.download} Mbps (< 100 Mbps) → แสดงเฉพาะกลุ่ม Condo / Low-Speed Router (${condoRouters.length} รุ่น) ในฐานะ Eligible / Compatible Router (ไม่ใช่ Bundled ที่แถมพร้อมกันทั้งหมด และไม่ดึง AX3000 / AX5400 ทั่วไปมาใช้แทน)`
        : isCondo
          ? `ชื่อแพ็กเกจมีคำว่า "Condo Package"${speed.download > 0 ? ` (Download ${speed.download} Mbps — ไม่จำกัดความเร็ว)` : ''} → แสดงเฉพาะกลุ่ม Condo / Low-Speed Router (${condoRouters.length} รุ่น) ในฐานะ Eligible / Compatible Router (ไม่ใช่ Bundled ที่แถมพร้อมกันทั้งหมด และไม่ดึง AX3000 / AX5400 ทั่วไปมาใช้แทน)`
          : `ความเร็ว Download ${speed.download} Mbps (< 100 Mbps) → เข้ากลุ่ม Low-Speed Package แสดงเฉพาะกลุ่ม Condo / Low-Speed Router (${condoRouters.length} รุ่น) ในฐานะ Eligible / Compatible Router (ไม่ใช่ Bundled ที่แถมพร้อมกันทั้งหมด และไม่ดึง AX3000 / AX5400 ทั่วไปมาใช้แทน)`
    };
  }

  // 5. Package Family / Prefix Mapping (non-Compatible bundled family mappings)
  if (bundledOrPrimary.length > 0) {
    return {
      mode: 'family',
      speed,
      wifiClass: bundledOrPrimary[0].wifi_class_override || bundledOrPrimary[0].router?.wifi_class || null,
      routers: bundledOrPrimary.map((m) => m.router).filter(Boolean),
      ruleLabel: 'Package Family Mapping',
      ruleReason: 'แพ็กเกจนี้มีข้อมูล Mapping ระดับกลุ่มแพ็กเกจ (Family Level) ที่บันทึกไว้แล้ว'
    };
  }

  // 6. General Speed Mapping & Compatibility (dynamic from Router Master; no per-package mapping required)
  const wifiClass = getGeneralWifiClassByDownload(speed.download);
  if (wifiClass) {
    const matchedRouters = getGeneralRoutersForDownload(speed.download, routers);
    const extraClasses = [...new Set(
      matchedRouters
        .map((r) => String(r.wifi_class || '').trim().toUpperCase())
        .filter((c) => c && c !== wifiClass)
    )];
    return {
      mode: 'general_speed',
      speed,
      wifiClass,
      extraCompatibilityClasses: extraClasses,
      wifiGeneration: extraClasses.length ? 'Wi-Fi 6 / Wi-Fi 5 (Compatible)' : 'Wi-Fi 6',
      wifiStandard: extraClasses.length ? '802.11ax / 802.11ac' : '802.11ax',
      routers: matchedRouters,
      compatibleOnly,
      ruleLabel: speed.download > 1000
        ? `General Speed Mapping (${wifiClass})`
        : `General Speed & Compatibility (${wifiClass}${extraClasses.length ? ' + ' + extraClasses.join(', ') : ''})`,
      ruleReason: speed.download > 1000
        ? `Download ${speed.download} Mbps (> 1000 Mbps) → Wi-Fi Class ${wifiClass} · ดึง Router Master ทุกรุ่นในคลาส ${wifiClass} (ไม่รวมรุ่น General ≤1000 Mbps และไม่ใช่ Bundled Router เฉพาะแพ็กเกจ)`
        : `Download ${speed.download} Mbps (≤ 1000 Mbps) → กลุ่ม ${wifiClass} และรุ่นที่มีกฎ General Package ≤1000 Mbps Compatibility (เช่น ZTE F6107A, Huawei HG8245W5 [AC2100], T3 T632AM, T3 T632AM-3BB, T3 T632AN) · ไม่ใช่ Bundled Router เฉพาะแพ็กเกจและไม่ทับ Exclusive/Exact/Special Mapping`
    };
  }

  return {
    mode: 'none',
    speed,
    wifiClass: null,
    routers: [],
    compatibleOnly,
    ruleLabel: 'ไม่มีข้อมูลความเร็วสำหรับ General Speed Mapping',
    ruleReason: 'ไม่สามารถอ่านความเร็ว Download จากชื่อแพ็กเกจหรือข้อมูลสปีดได้'
  };
}

/**
 * Evaluate ANY free-text search query (full package name, partial name, or speed pair)
 * using Speed-Based Router Mapping & Compatibility without requiring the package to exist in Package Master.
 *
 * Returns null if the query contains no detectable speed and is not a FibreLan query,
 * OR suppresses General Speed Mapping if the query directly matches an existing Exclusive/Exact/Special/Family/BYOD package.
 */
export function resolveQuerySpeedMapping({ query, packageMatches = [], mappingsByPkg = new Map(), routers = [] }) {
  const q = String(query || '').trim();
  if (!q) return null;

  const speed = parsePackageSpeed(q, 0, 0);
  const isFibreLan = isHomeFibreLanPackage(q, null);
  const isByod = isByodPackage(q, null);
  const isCondo = isCondoPackage(q, null);
  const isLowSpeed = isLowSpeedDownload(speed.download);

  if (!speed.download && !isFibreLan && !isCondo) return null;

  const exactMatchedPkg = packageMatches.find((m) => m.matchType === 'exact')?.pkg || null;
  if (exactMatchedPkg) {
    const existingMaps = mappingsByPkg.get(exactMatchedPkg.package_id) || [];
    const pkgRule = resolvePackageRouterRule(exactMatchedPkg, existingMaps, routers);
    if (['byod', 'exclusive', 'exact', 'special', 'family'].includes(pkgRule.mode)) {
      return {
        ...pkgRule,
        query: q,
        matchedExistingPkg: exactMatchedPkg,
        suppressedGeneral: true
      };
    }
  }

  if (isByod) {
    return {
      mode: 'byod',
      query: q,
      speed,
      wifiClass: null,
      routers: [],
      matchedExistingPkg: exactMatchedPkg,
      suppressedGeneral: true,
      ruleLabel: 'BYOD Exception',
      ruleReason: 'ตรวจพบคำว่า BYOD — ลูกค้าใช้อุปกรณ์ Router ของตนเอง ระบบไม่ใช้ General Speed Mapping'
    };
  }

  if (isFibreLan) {
    const fttrRouters = (routers || []).filter(
      (r) => r && (r.equipment_category === 'FTTR Main' || r.equipment_category === 'FTTR Sub' || r.fttr_support === 'Yes')
    );
    return {
      mode: 'fibrelan_exception',
      query: q,
      speed,
      wifiClass: null,
      routers: fttrRouters,
      matchedExistingPkg: exactMatchedPkg,
      suppressedGeneral: true,
      ruleLabel: 'Home FibreLan / FTTR Exception Rule',
      ruleReason: 'ตรวจพบคำว่า Home FibreLan / FibreLan — ต้องตรวจสอบกฎเฉพาะของชุด FTTR (Main / Sub Router) ก่อน ไม่ใช้ General Speed Mapping แทน'
    };
  }

  // Priority 4: Condo / Low-Speed Router Mapping (BEFORE General Speed Mapping!)
  if (isCondo || isLowSpeed) {
    const condoRouters = getCondoLowSpeedRouters(routers);
    const condoReason = isCondo && isLowSpeed
      ? 'condo_and_low_speed'
      : (isCondo ? 'condo' : 'low_speed');
    return {
      mode: 'condo_low_speed',
      condoReason,
      query: q,
      speed,
      wifiClass: null,
      routers: condoRouters,
      matchedExistingPkg: exactMatchedPkg,
      suppressedGeneral: false,
      ruleLabel: isCondo && isLowSpeed
        ? 'Condo & Low-Speed Router Mapping (<100 Mbps)'
        : (isCondo ? 'Condo Package Router Mapping' : 'Low-Speed Package Router Mapping (<100 Mbps)'),
      ruleReason: isCondo && isLowSpeed
        ? `ตรวจพบคำว่า "Condo Package" และความเร็ว Download ${speed.download} Mbps (< 100 Mbps) → แสดงเฉพาะกลุ่ม Condo / Low-Speed Router (${condoRouters.length} รุ่น) ในฐานะ Eligible / Compatible Router (ไม่ดึง AX3000 / AX5400 ทั่วไปมาใช้แทน)`
        : isCondo
          ? `ตรวจพบคำว่า "Condo Package"${speed.download > 0 ? ` (Download ${speed.download} Mbps — ไม่จำกัดความเร็ว)` : ''} → แสดงเฉพาะกลุ่ม Condo / Low-Speed Router (${condoRouters.length} รุ่น) ในฐานะ Eligible / Compatible Router (ไม่ดึง AX3000 / AX5400 ทั่วไปมาใช้แทน)`
          : `ความเร็ว Download ${speed.download} Mbps (< 100 Mbps) → เข้ากลุ่ม Low-Speed Package แสดงเฉพาะกลุ่ม Condo / Low-Speed Router (${condoRouters.length} รุ่น) ในฐานะ Eligible / Compatible Router (ไม่ดึง AX3000 / AX5400 ทั่วไปมาใช้แทน)`
    };
  }

  const wifiClass = getGeneralWifiClassByDownload(speed.download);
  if (!wifiClass) return null;

  const matchedRouters = getGeneralRoutersForDownload(speed.download, routers);
  const extraClasses = [...new Set(
    matchedRouters
      .map((r) => String(r.wifi_class || '').trim().toUpperCase())
      .filter((c) => c && c !== wifiClass)
  )];

  return {
    mode: 'general_speed',
    query: q,
    speed,
    wifiClass,
    extraCompatibilityClasses: extraClasses,
    wifiGeneration: extraClasses.length ? 'Wi-Fi 6 / Wi-Fi 5 (Compatible)' : 'Wi-Fi 6',
    wifiStandard: extraClasses.length ? '802.11ax / 802.11ac' : '802.11ax',
    routers: matchedRouters,
    matchedExistingPkg: exactMatchedPkg,
    suppressedGeneral: false,
    ruleLabel: speed.download > 1000
      ? `General Speed Mapping (${wifiClass})`
      : `General Speed & Compatibility (${wifiClass}${extraClasses.length ? ' + ' + extraClasses.join(', ') : ''})`,
    ruleReason: speed.download > 1000
      ? `Download ${speed.download} Mbps (> 1000 Mbps) → Wi-Fi Class ${wifiClass} · ดึง Router Master ทุกรุ่นที่มี Wi-Fi Class เป็น ${wifiClass} (ไม่รวมรุ่น General ≤1000 Mbps)`
      : `Download ${speed.download} Mbps (≤ 1000 Mbps) → กลุ่ม ${wifiClass} และรุ่นที่รองรับ General Package ≤1000 Mbps (รวม ZTE F6107A, Huawei HG8245W5 [AC2100], T3 T632AM, T3 T632AM-3BB, T3 T632AN)`
  };
}
