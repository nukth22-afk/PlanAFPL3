// =========================================================================
// View Renderers for All 10 Views + Detail Drawer
// อุปกรณ์ & แพ็กเกจ (Router & Package Intelligence System)
// =========================================================================

import {
  PACKAGE_GROUPS,
  MODEL_NOT_SPECIFIED_ID,
  MAPPING_TYPES,
  MAPPING_STATUSES,
  MAPPING_SCOPES,
  SPEC_STATUSES,
  EQUIPMENT_CATEGORIES,
  MESH_STREAMS,
  EXCLUSIVE_HG8145X6N_ROUTER_ID,
  EXCLUSIVE_HG8145X6N_PACKAGE_SET
} from '../data/baseline.js';
import {
  escapeHtml,
  highlightMatch,
  scorePackageMatch,
  scoreRouterMatch,
  runUniversalSearch
} from '../core/search.js';
import {
  formatRouterDisplayName,
  formatGeneralCompatibilityLabel,
  getRouterGeneralSpeedTier,
  isHomeFibreLanPackage,
  resolveQuerySpeedMapping
} from '../core/speed-mapping.js';
import {
  state,
  canEditCatalog,
  buildIndexes,
  getDashboardStats,
  detectDuplicatePackages,
  getBackups,
  getServiceDevices,
  getMappingHistory,
  isMappingExpired,
  isMappingUnknownPeriod,
  formatTimestamp
} from '../core/store.js';

export const PAGE_META = {
  'dashboard': { title: 'Dashboard', subtitle: 'ภาพรวมฐานข้อมูลอุปกรณ์ Router, แพ็กเกจอินเทอร์เน็ต และความสัมพันธ์ (Mapping)' },
  'universal-search': { title: 'ค้นหาข้อมูล', subtitle: 'ค้นหาเชื่อมโยง 3 ทาง: แพ็กเกจ ↔ รุ่น Router ↔ Wi-Fi Class ในช่องเดียว' },
  'package-search': { title: 'ค้นหาแพ็กเกจ', subtitle: 'ค้นหาและกรองแพ็กเกจอินเทอร์เน็ต — แสดงชื่อแพ็กเกจต้นฉบับครบ 100% ไม่ตัดทอน' },
  'router-search': { title: 'ค้นหา Router', subtitle: 'ตรวจสอบสเปก Router และรายการแพ็กเกจทั้งหมดที่ยืนยันความสัมพันธ์กับรุ่นนั้น' },
  'wifi-class-search': { title: 'ค้นหา Wi-Fi Class', subtitle: 'จัดกลุ่ม Router ตามมาตรฐาน Wi-Fi Class และยี่ห้อ พร้อมแสดงแพ็กเกจที่รองรับ' },
  'package-master': { title: 'Package Master', subtitle: 'จัดการฐานข้อมูลแพ็กเกจทั้งหมด พร้อมระบบตรวจจับรายการซ้ำ' },
  'router-master': { title: 'Router Master', subtitle: 'จัดการฐานข้อมูลรุ่น Router, Alias, Hardware Revision และสถานะการยืนยันสเปก' },
  'mapping-master': { title: 'Package Router Mapping', subtitle: 'จัดการความสัมพันธ์แบบ Many-to-Many พร้อมสถานะการยืนยันและขอบเขต' },
  'data-management': { title: 'จัดการข้อมูล', subtitle: 'นำเข้า / ส่งออกไฟล์ CSV, JSON, Excel (.xlsx) พร้อมตรวจความถูกต้องและสำรองข้อมูลอัตโนมัติ' },
  'settings': { title: 'ตั้งค่าโปรแกรม', subtitle: 'กำหนดค่าการแสดงผล, โหมดสี และจัดการตารางมาตรฐาน Wi-Fi Class ที่ขยายเพิ่มได้' }
};

// =========================================================================
// SHARED FORMATTING HELPERS
// =========================================================================

function statusBadgeHtml(status) {
  const s = String(status || 'Unverified');
  let cls = 'status-tag';
  let label = s;
  if (s === 'Confirmed' || s === 'Verified' || s === 'Active') cls += ' status-confirmed';
  else if (s === 'Family Level' || s === 'Family Verified') cls += ' status-family';
  else if (s === 'Unverified' || s === 'Pending Verification') {
    cls += ' status-unverified';
    if (s === 'Pending Verification') label = 'ต้องตรวจสอบแหล่งข้อมูลก่อนยืนยัน';
  }
  else if (s === 'Conflict') cls += ' status-conflict';
  else if (s === 'BYOD') cls += ' status-byod';
  else if (s === 'Not Applicable') cls += ' status-na';
  else if (s === 'Purge' || s === 'Incomplete') cls += ' status-purge';
  return `<span class="${cls}">${escapeHtml(label)}</span>`;
}

function mappingTypeBadgeHtml(type) {
  const t = String(type || 'Bundled Router');
  return `<span class="type-chip">${escapeHtml(t)}</span>`;
}

function formatMappingQuantity(m) {
  const n = Number(m?.unit_count || 0);
  return n > 0 ? `${n} ตัว` : 'Unknown / Not Specified';
}

function mappingPriorityBadgeHtml(m) {
  if (!m) return '';
  if (m.mapping_status === 'Conflict' || m._exclusiveConflict) {
    return `<span class="status-tag status-conflict" title="Conflict / Needs Review">Conflict / Needs Review</span>`;
  }
  if (m.is_exclusive || m.mapping_priority === 'EXCLUSIVE') {
    return `<span class="status-tag status-confirmed" title="EXCLUSIVE / HIGHEST PRIORITY — ห้ามใช้รุ่นอื่นแทน">Special / Exclusive Package Mapping</span>`;
  }
  if (m.mapping_priority === 'SPECIAL' || m.mapping_type === 'FTTR Main Router' || m.mapping_type === 'FTTR Sub Router') {
    const isFttr = m.mapping_type === 'FTTR Main Router' || m.mapping_type === 'FTTR Sub Router';
    return `<span class="status-tag status-family" title="Home FibreLan Special Mapping — ไม่ใช้ General Speed Mapping แทน">${isFttr ? 'Home FibreLan Special Mapping' : 'Special Package Mapping'}</span>`;
  }
  return '';
}

function sourceLinkHtml(url, label = 'ดูแหล่งอ้างอิง') {
  const raw = String(url || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return '';
  return `<a class="source-link" href="${escapeHtml(raw)}" target="_blank" rel="noopener noreferrer"><i data-lucide="external-link" style="width:12px;height:12px"></i>${escapeHtml(label)}</a>`;
}

function specValueHtml(val) {
  const s = String(val ?? '').trim();
  if (!s || s === 'Unverified') {
    return `<div class="spec-cell-val unconfirmed">ยังไม่มีข้อมูลยืนยัน</div>`;
  }
  return `<div class="spec-cell-val">${escapeHtml(s)}</div>`;
}

function isNonWifiEquipment(router) {
  return router.equipment_category === 'ONU' || router.equipment_category === 'SFU';
}

function routerWifiClassBadgeHtml(router) {
  if (isNonWifiEquipment(router)) {
    return `<span class="status-tag status-na">${escapeHtml(router.equipment_category)} (Non-WiFi)</span>`;
  }
  if (!String(router.wifi_class || '').trim()) {
    return `<span class="status-tag status-unverified">Unknown / Awaiting Verification</span>`;
  }
  return `<span class="status-tag status-family">${escapeHtml(router.wifi_class)}</span>`;
}

function routerCapabilityChipsHtml(router) {
  const chips = [];
  if (router.equipment_category) {
    chips.push(`<span class="type-chip">${escapeHtml(router.equipment_category)}</span>`);
  }
  if (router.mesh_stream) {
    chips.push(`<span class="type-chip">MESH ${escapeHtml(router.mesh_stream)}</span>`);
  }
  if (router.voip_support === 'Yes') {
    chips.push(`<span class="status-tag status-confirmed">VOIP</span>`);
  }
  if (router.eai_support === 'Yes') {
    chips.push(`<span class="status-tag status-family">eAI</span>`);
  }
  return chips.join('');
}

function routerCompatibilityBadgeHtml(router) {
  const code = String(router?.general_compatibility || '').trim();
  if (!code) return '';
  const label = formatGeneralCompatibilityLabel(code);
  if (!label) return '';
  const cls = code === 'NONE' ? 'status-unverified' : 'status-confirmed';
  return `<span class="status-tag ${cls}" title="General Package Compatibility Rule">${escapeHtml(label)}</span>`;
}

function renderGeneralCompatiblePackagesSection(router, generalPkgs, { previewLimit = 0, cardMode = false } = {}) {
  if (!generalPkgs || !generalPkgs.length) return '';
  const tier = generalPkgs[0]?.tier || getRouterGeneralSpeedTier(router);
  const isCondoTier = tier === 'CONDO_LOW_SPEED';
  const tierText = isCondoTier
    ? 'Condo / Low-Speed (<100 Mbps)'
    : (tier === 'GT_1000' ? 'Download > 1000 Mbps' : 'Download ≤ 1000 Mbps');
  const visible = previewLimit > 0 ? generalPkgs.slice(0, previewLimit) : generalPkgs;
  const copyAll = generalPkgs.map((item) => item.pkg.package_name_original).join('\n');
  const compatLabel = formatGeneralCompatibilityLabel(router?.general_compatibility)
    || (isCondoTier
      ? 'Condo / Low-Speed Package (<100 Mbps)'
      : `General Package ${tier === 'GT_1000' ? '>1000 Mbps' : '≤1000 Mbps'}`);
  const rowBadgeText = isCondoTier
    ? 'Condo / Low-Speed Mapping'
    : `General Compatibility (${tierText})`;
  const rowTypeChip = isCondoTier
    ? 'Eligible / Compatible — ไม่ใช่ Bundled เฉพาะรุ่น'
    : 'Compatible — ไม่ใช่ Bundled เฉพาะรุ่น';

  const rowsHtml = `
    <div style="display:flex;flex-direction:column;gap:6px">
      ${visible.map(({ pkg, speedRule }) => `
        <div class="pkg-router-row" style="background:var(--eq-surface)">
          <div style="flex:1;min-width:0">
            <div class="pkg-full-name" style="font-size:13.5px">${escapeHtml(pkg.package_name_original)}</div>
            <div class="meta-line" style="font-size:11.5px;margin-top:2px">
              <span class="status-tag status-family">${escapeHtml(rowBadgeText)}</span>
              <span class="type-chip">${escapeHtml(rowTypeChip)}</span>
              <span class="mono">${escapeHtml(speedDisplay(pkg))}</span>
              ${pkg.monthly_price ? `<span class="meta-dot">·</span><span class="mono">${escapeHtml(priceDisplay(pkg))}</span>` : ''}
              <span class="meta-dot">·</span>
              <span>${escapeHtml(pkg.package_group)}</span>
              ${speedRule?.speed?.download ? `<span class="meta-dot">·</span><span class="mono">DL ${speedRule.speed.download} Mbps</span>` : ''}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
            <button type="button" class="btn btn-xs" data-copy="${escapeHtml(pkg.package_name_original)}" data-copy-label="ชื่อแพ็กเกจเต็ม">คัดลอก</button>
            <button type="button" class="btn btn-xs btn-soft" data-open-drawer="package" data-id="${escapeHtml(pkg.package_id)}">ดูแพ็กเกจ</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  if (cardMode) {
    return `
      <div class="card" style="margin-top:16px">
        <div class="card-header">
          <div>
            <h2 class="card-title">
              <i data-lucide="gauge" style="width:16px;height:16px;color:var(--eq-blue)"></i>
              ${isCondoTier
                ? `ส่วนที่ 3 — แพ็กเกจกลุ่ม Condo / Low-Speed ที่รองรับ (${generalPkgs.length} แพ็กเกจ · ${escapeHtml(tierText)})`
                : `ส่วนที่ 3 — แพ็กเกจทั่วไปที่รองรับตามกฎ General Compatibility (${generalPkgs.length} แพ็กเกจ · ${escapeHtml(tierText)})`}
            </h2>
            <div style="font-size:12px;color:var(--eq-muted);margin-top:3px">
              ${isCondoTier
                ? `กฎ Compatibility: <strong>${escapeHtml(compatLabel)}</strong> — แสดงแพ็กเกจที่มีคำว่า "Condo Package" (ไม่จำกัดความเร็ว) หรือ Download &lt; 100 Mbps ในฐานะ <strong>Eligible / Compatible Router</strong> (ไม่ทับ Exact / Exclusive / Special / BYOD / Home FibreLan และไม่ใช่ Bundled เฉพาะแพ็กเกจ)`
                : `กฎ Compatibility: <strong>${escapeHtml(compatLabel)}</strong> — แสดงเฉพาะแพ็กเกจทั่วไปที่ยังไม่มี Exact / Exclusive / Special / Family Mapping และไม่ใช่ BYOD / Home FibreLan (ไม่ใช่ Bundled Router เฉพาะแพ็กเกจ)`}
            </div>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-sm btn-soft" data-copy="${escapeHtml(copyAll)}" data-copy-label="รายชื่อแพ็กเกจที่รองรับ (${generalPkgs.length} รายการ)">
              <i data-lucide="copy-check" style="width:13px;height:13px"></i>
              ${isCondoTier ? `Copy All Condo/Low-Speed (${generalPkgs.length})` : `Copy All General (${generalPkgs.length})`}
            </button>
          </div>
        </div>
        <div class="card-body">
          ${rowsHtml}
        </div>
      </div>
    `;
  }

  return `
    <div style="border-top:1px dashed var(--eq-border);padding-top:10px;margin-top:10px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span style="font-size:11.5px;font-weight:700;color:var(--eq-blue)">${isCondoTier ? `แพ็กเกจกลุ่ม Condo / Low-Speed ที่รองรับ (${generalPkgs.length} แพ็กเกจ)` : `แพ็กเกจทั่วไปที่รองรับตามกฎ ${escapeHtml(compatLabel)} (${generalPkgs.length} แพ็กเกจ)`}</span>
          <span style="font-size:11px;color:var(--eq-muted)">· ไม่รวม Exact / Exclusive / Special / BYOD / Home FibreLan</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <button type="button" class="btn btn-xs" data-copy="${escapeHtml(copyAll)}" data-copy-label="รายชื่อแพ็กเกจที่รองรับ (${generalPkgs.length} รายการ)">คัดลอกทั้งหมด (${generalPkgs.length})</button>
          ${previewLimit > 0 && generalPkgs.length > previewLimit ? `<button type="button" class="btn btn-xs btn-soft" data-jump-router="${escapeHtml(router.router_id)}">ดูทั้งหมด ${generalPkgs.length} แพ็กเกจ</button>` : ''}
        </div>
      </div>
      ${rowsHtml}
      ${previewLimit > 0 && generalPkgs.length > previewLimit ? `
        <div style="margin-top:8px;text-align:right">
          <button type="button" class="btn btn-xs btn-soft" data-jump-router="${escapeHtml(router.router_id)}">แสดงครบทั้ง ${generalPkgs.length} แพ็กเกจในหน้าค้นหา Router →</button>
        </div>
      ` : ''}
    </div>
  `;
}

function speedDisplay(pkg) {
  if (!pkg.download_speed && !pkg.upload_speed) return 'ไม่ระบุความเร็ว';
  return `${pkg.download_speed}/${pkg.upload_speed} Mbps`;
}

function priceDisplay(pkg) {
  if (!pkg.monthly_price) return 'ไม่ระบุราคา';
  return `${Number(pkg.monthly_price).toLocaleString()} THB/เดือน`;
}

function contractDisplay(pkg) {
  if (!pkg.contract_months) return 'ไม่ระบุสัญญา';
  return `สัญญา ${pkg.contract_months} เดือน`;
}

function isSmartBackupPkg(pkg) {
  return /SmartBackup/i.test(pkg.package_name_original || '') || /SmartBackup/i.test(pkg.bundled_devices || '');
}

function hasRouterCaution(router) {
  return router.specification_status === 'Pending Verification'
    || router.specification_status === 'Incomplete'
    || /ระวัง|รอยืนยัน|ข้อควรระวัง|Lot|Sticker|ไม่ชัดเจน/i.test(router.specification_notes || '');
}

function renderBarChart(items, maxVal, colorClass = '') {
  if (!items.length) return `<div class="empty-state">ไม่มีข้อมูล</div>`;
  const denom = Math.max(1, maxVal || items[0][1] || 1);
  return `
    <div class="bar-chart-list">
      ${items.map(([label, count]) => {
        const pct = Math.max(3, Math.round((count / denom) * 100));
        return `
          <div class="bar-row">
            <div class="bar-row-top">
              <span class="bar-row-label">${escapeHtml(label)}</span>
              <span class="bar-row-val">${count}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${colorClass}" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderSpeedMappingCard(speedMapping, { compact = false } = {}) {
  if (!speedMapping) return '';

  if (speedMapping.mode === 'fibrelan_exception') {
    const dlTxt = speedMapping.speed?.download ? `${speedMapping.speed.download} Mbps` : 'ไม่ระบุ';
    const ulTxt = speedMapping.speed?.upload ? `${speedMapping.speed.upload} Mbps` : 'ไม่ระบุ';
    return `
      <div class="notice-banner notice-warn" style="${compact ? 'margin-top:10px' : 'margin-bottom:16px'}">
        <i data-lucide="alert-triangle" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
        <div>
          <strong>ข้อยกเว้น Home FibreLan / FibreLan (FTTR Exception):</strong>
          ${speedMapping.speed?.download ? `<span class="mono">Download ${escapeHtml(dlTxt)} / Upload ${escapeHtml(ulTxt)}</span> · ` : ''}
          ${escapeHtml(speedMapping.ruleReason)}
          ${speedMapping.routers?.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
              ${speedMapping.routers.slice(0, 8).map((r) => `
                <button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}" style="font-size:12px">
                  ${escapeHtml(formatRouterDisplayName(r))}${r.equipment_category ? ` (${escapeHtml(r.equipment_category)})` : ''}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  if (speedMapping.mode === 'condo_low_speed') {
    const dl = speedMapping.speed?.download || 0;
    const ul = speedMapping.speed?.upload || 0;
    const routers = speedMapping.routers || [];
    const reasonTag = speedMapping.condoReason === 'condo_and_low_speed'
      ? 'Condo Package + Download < 100 Mbps'
      : (speedMapping.condoReason === 'condo' ? 'Condo Package (ทุกความเร็ว)' : `Low-Speed (< 100 Mbps · DL ${dl} Mbps)`);

    if (compact) {
      return `
        <div class="pkg-router-links" style="border-top:1px dashed var(--eq-border);padding-top:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="status-tag status-confirmed">${escapeHtml(speedMapping.ruleLabel || 'Condo / Low-Speed Router Mapping')}</span>
              <span class="type-chip">${escapeHtml(reasonTag)}</span>
              ${dl > 0 ? `<span class="mono" style="font-size:11.5px;color:var(--eq-text-2)">Download ${dl} Mbps${ul ? ` / Upload ${ul} Mbps` : ''}</span>` : ''}
            </div>
            <span style="font-size:11px;color:var(--eq-muted)">Eligible / Compatible (${routers.length} รุ่น · ไม่ใช่ Bundled ทั้งหมด · ไม่ใช้ AX3000/AX5400 ทั่วไป)</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${routers.map((r) => {
              const label = formatRouterDisplayName(r);
              const clsTag = r.wifi_class ? ` (${r.wifi_class})` : ' (Unknown / Awaiting)';
              return `
                <button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}" style="font-size:12px">
                  ${escapeHtml(label)}${escapeHtml(clsTag)}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    return `
      <section class="card" style="margin-bottom:16px">
        <div class="card-header">
          <div>
            <h2 class="card-title">
              <i data-lucide="building-2" style="width:16px;height:16px;color:var(--eq-blue)"></i>
              ${escapeHtml(speedMapping.ruleLabel || 'Condo / Low-Speed Router Mapping')}
            </h2>
            ${speedMapping.query ? `<div style="font-size:12.5px;color:var(--eq-text-2);margin-top:3px">Package / คำค้น: <strong>${escapeHtml(speedMapping.query)}</strong></div>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="status-tag status-confirmed">${escapeHtml(reasonTag)}</span>
            <span class="type-chip">Eligible / Compatible — ไม่ใช่ Bundled ทั้งหมด</span>
          </div>
        </div>
        <div class="card-body">
          <div class="spec-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px">
            <div class="spec-cell">
              <div class="spec-cell-label">กลุ่มกฎ Mapping</div>
              <div class="spec-cell-val" style="color:var(--eq-blue)">Condo / Low-Speed</div>
            </div>
            <div class="spec-cell">
              <div class="spec-cell-label">Download</div>
              <div class="spec-cell-val mono">${dl > 0 ? `${dl} Mbps` : 'ไม่จำกัดความเร็ว'}</div>
            </div>
            <div class="spec-cell">
              <div class="spec-cell-label">Upload</div>
              <div class="spec-cell-val mono">${ul > 0 ? `${ul} Mbps` : 'ไม่ระบุ'}</div>
            </div>
            <div class="spec-cell">
              <div class="spec-cell-label">Router ที่รองรับในกลุ่ม</div>
              <div class="spec-cell-val mono">${routers.length} รุ่น</div>
            </div>
          </div>

          <div class="notice-banner notice-info" style="margin-bottom:12px;font-size:12.5px">
            <i data-lucide="info" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
            <div>
              <strong>${escapeHtml(speedMapping.ruleLabel)}:</strong> ${escapeHtml(speedMapping.ruleReason)}
            </div>
          </div>

          <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">
            รายชื่อ Router Master กลุ่ม Condo / Low-Speed (${routers.length} รุ่น — Eligible / Compatible Router · ไม่รวม AX3000 / AX5400 ทั่วไป)
          </div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${routers.map((r, i) => {
              const label = formatRouterDisplayName(r);
              return `
                <div class="pkg-router-row" style="background:var(--eq-surface-2)">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;flex:1">
                    <span class="mono" style="font-size:11.5px;color:var(--eq-muted);min-width:20px">${i + 1}.</span>
                    <button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}">${escapeHtml(label)}</button>
                    ${routerWifiClassBadgeHtml(r)}
                    ${routerCompatibilityBadgeHtml(r)}
                    ${routerCapabilityChipsHtml(r)}
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                    ${statusBadgeHtml(r.specification_status)}
                    <button type="button" class="btn btn-xs btn-soft" data-jump-router="${escapeHtml(r.router_id)}">ดูสเปก</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    `;
  }

  if (speedMapping.mode !== 'general_speed') return '';

  const dl = speedMapping.speed?.download || 0;
  const ul = speedMapping.speed?.upload || 0;
  const wifiClass = speedMapping.wifiClass || '';
  const extraClasses = speedMapping.extraCompatibilityClasses || [];
  const routers = speedMapping.routers || [];

  if (compact) {
    return `
      <div class="pkg-router-links" style="border-top:1px dashed var(--eq-border);padding-top:10px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="status-tag status-family">${escapeHtml(speedMapping.ruleLabel || 'General Speed Mapping')}</span>
            <span class="mono" style="font-size:12px;font-weight:700;color:var(--eq-blue)">Wi-Fi Class: ${escapeHtml(wifiClass)}${extraClasses.length ? ` (+ ${escapeHtml(extraClasses.join(', '))})` : ''}</span>
            <span class="mono" style="font-size:11.5px;color:var(--eq-text-2)">Download ${dl} Mbps${ul ? ` / Upload ${ul} Mbps` : ''}</span>
          </div>
          <span style="font-size:11px;color:var(--eq-muted)">อ้างอิง Router Master (${routers.length} รุ่น) · ไม่ใช่ Bundled Router เฉพาะรุ่น</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${routers.map((r) => {
            const label = formatRouterDisplayName(r);
            const clsTag = (r.wifi_class && String(r.wifi_class).toUpperCase() !== String(wifiClass).toUpperCase())
              ? ` (${r.wifi_class})`
              : (r.mesh_stream ? ` (MESH ${r.mesh_stream})` : '');
            const isExModel = r.router_id === EXCLUSIVE_HG8145X6N_ROUTER_ID;
            const isFttrModel = r.equipment_category === 'FTTR Main' || r.equipment_category === 'FTTR Sub';
            const compatTag = r.general_compatibility === 'LTE_1000' ? ' · ≤1000 Mbps' : '';
            const tag = isExModel ? ' · Exclusive 13 โปร' : (isFttrModel ? ` · ${r.equipment_category}` : compatTag);
            return `
              <button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}" style="font-size:12px">
                ${escapeHtml(label)}${escapeHtml(clsTag)}${escapeHtml(tag)}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  return `
    <section class="card" style="margin-bottom:16px">
      <div class="card-header">
        <div>
          <h2 class="card-title">
            <i data-lucide="gauge" style="width:16px;height:16px;color:var(--eq-blue)"></i>
            Speed-Based Router Mapping — ${escapeHtml(speedMapping.ruleLabel || `General Speed Mapping (${wifiClass})`)}
          </h2>
          ${speedMapping.query ? `<div style="font-size:12.5px;color:var(--eq-text-2);margin-top:3px">Package / คำค้น: <strong>${escapeHtml(speedMapping.query)}</strong></div>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span class="status-tag status-family">${escapeHtml(wifiClass)}</span>
          ${extraClasses.map((ec) => `<span class="status-tag status-confirmed">${escapeHtml(ec)} (Compatible)</span>`).join('')}
          <button type="button" class="btn btn-xs btn-soft" data-jump-wifi="${escapeHtml(wifiClass)}">ดูคลาส ${escapeHtml(wifiClass)}</button>
        </div>
      </div>
      <div class="card-body">
        <div class="spec-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px">
          <div class="spec-cell">
            <div class="spec-cell-label">Download</div>
            <div class="spec-cell-val mono">${dl} Mbps</div>
          </div>
          <div class="spec-cell">
            <div class="spec-cell-label">Upload</div>
            <div class="spec-cell-val mono">${ul > 0 ? `${ul} Mbps` : 'ไม่ระบุ'}</div>
          </div>
          <div class="spec-cell">
            <div class="spec-cell-label">Wi-Fi Class</div>
            <div class="spec-cell-val mono" style="color:var(--eq-blue)">${escapeHtml(wifiClass)}${extraClasses.length ? ` + ${escapeHtml(extraClasses.join(', '))}` : ''}</div>
          </div>
          <div class="spec-cell">
            <div class="spec-cell-label">Router Master ที่รองรับ</div>
            <div class="spec-cell-val mono">${routers.length} รุ่น</div>
          </div>
        </div>

        <div class="notice-banner notice-info" style="margin-bottom:12px;font-size:12.5px">
          <i data-lucide="info" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
          <div>
            <strong>${escapeHtml(speedMapping.ruleLabel)}:</strong> ${escapeHtml(speedMapping.ruleReason)}
          </div>
        </div>

        <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">
          ${dl > 1000
            ? `รุ่น Router จาก Router Master ที่มี Wi-Fi Class = ${escapeHtml(wifiClass)} (${routers.length} รุ่น)`
            : `รุ่น Router จาก Router Master ในกลุ่ม ${escapeHtml(wifiClass)} และรุ่นที่รองรับ General Package ≤1000 Mbps (${routers.length} รุ่น)`}
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${routers.map((r, i) => {
            const label = formatRouterDisplayName(r);
            const isExModel = r.router_id === EXCLUSIVE_HG8145X6N_ROUTER_ID;
            const isFttrModel = r.equipment_category === 'FTTR Main' || r.equipment_category === 'FTTR Sub';
            return `
              <div class="pkg-router-row" style="background:var(--eq-surface-2)">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;flex:1">
                  <span class="mono" style="font-size:11.5px;color:var(--eq-muted);min-width:20px">${i + 1}.</span>
                  <button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}">${escapeHtml(label)}</button>
                  ${routerWifiClassBadgeHtml(r)}
                  ${routerCompatibilityBadgeHtml(r)}
                  ${routerCapabilityChipsHtml(r)}
                  ${isExModel ? `<span class="status-tag status-confirmed">มีกฎ Exclusive 13 แพ็กเกจเฉพาะ</span>` : ''}
                  ${isFttrModel ? `<span class="status-tag status-unverified">เฉพาะ Home FibreLan / FTTR</span>` : ''}
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                  ${statusBadgeHtml(r.specification_status)}
                  <button type="button" class="btn btn-xs btn-soft" data-jump-router="${escapeHtml(r.router_id)}">ดูสเปก</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderMappingRowHtml(m) {
  const r = m.router;
  const isClassOnly = m.router_id === MODEL_NOT_SPECIFIED_ID || r._isClassOnly;
  const isGroupLevel = m.mapping_scope === 'Package Group' || m.mapping_status === 'Family Level';
  const isExclusive = Boolean(m.is_exclusive || m.mapping_priority === 'EXCLUSIVE');
  const isConflict = Boolean(m.mapping_status === 'Conflict' || m._exclusiveConflict);
  const wifiGen = m.wifi_generation_override || r.wifi_generation || '';
  const wifiCls = m.wifi_class_override || r.wifi_class || '';
  const wifiLabel = [wifiGen, wifiCls].filter(Boolean).join(' · ') || 'ยังไม่ยืนยัน Class';
  const qtyText = formatMappingQuantity(m);
  const extraCaps = [];
  if (!isClassOnly && r.mesh_stream) extraCaps.push(`MESH ${r.mesh_stream}`);
  if (!isClassOnly && r.eai_support === 'Yes' && r.voip_support === 'Yes') extraCaps.push('eAI + VOIP');
  else {
    if (!isClassOnly && r.eai_support === 'Yes') extraCaps.push('eAI');
    if (!isClassOnly && r.voip_support === 'Yes') extraCaps.push('VOIP');
  }
  return `
    <div class="pkg-router-row">
      <div style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
          ${isClassOnly
            ? `<span style="font-weight:700;color:var(--eq-text)">Model Not Specified</span>`
            : `<button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}">${escapeHtml(formatRouterDisplayName(r))}</button>`
          }
          <span class="mono" style="font-size:11.5px;color:var(--eq-blue);font-weight:700">${escapeHtml(wifiLabel)}</span>
          ${extraCaps.length ? `<span class="type-chip">${escapeHtml(extraCaps.join(' · '))}</span>` : ''}
          <span class="mono" style="font-size:11.5px;color:${m.unit_count > 0 ? 'var(--eq-text-2)' : 'var(--eq-muted)'}">จำนวน: ${escapeHtml(qtyText)}</span>
          ${mappingPriorityBadgeHtml(m)}
          ${mappingTypeBadgeHtml(m.mapping_type)}
          <span style="font-size:11.5px;color:var(--eq-muted)">(${escapeHtml(m.mapping_scope)}${isGroupLevel ? ' — ระดับกลุ่ม ไม่ใช่รุ่นตรง' : ''})</span>
        </div>
        ${isExclusive ? `<div style="font-size:11.5px;color:var(--eq-ok)"><strong>EXCLUSIVE / HIGHEST PRIORITY:</strong> ใช้เฉพาะรุ่นนี้เท่านั้น (ห้ามใช้ AX3000 รุ่นอื่นหรือ General Fallback แทน)</div>` : ''}
        ${isConflict ? `<div style="font-size:11.5px;color:var(--eq-risk)"><strong>Conflict / Needs Review:</strong> ${escapeHtml(m._conflictReason || m.mapping_notes || 'ตรวจพบความขัดแย้งกับ Exclusive Router Mapping')}</div>` : ''}
        ${isClassOnly ? `<div style="font-size:11.5px;color:var(--eq-info)">ยืนยัน Wi-Fi Class ได้ แต่ยังไม่สามารถยืนยัน Hardware Model</div>` : ''}
        ${m.source_url ? `<div style="font-size:11.5px">${sourceLinkHtml(m.source_url, m.source || 'แหล่งอ้างอิงทางการ')}</div>` : ''}
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
        ${statusBadgeHtml(m.mapping_status)}
      </div>
    </div>
  `;
}

function renderPackageCard(pkg, idx, query = '') {
  const maps = (idx.mappingsByPkg.get(pkg.package_id) || [])
    .filter((m) => state.showUnverifiedDefault || m.mapping_status !== 'Unverified');
  const speedRule = idx.speedRuleByPkg?.get(pkg.package_id) || null;

  const metaParts = [
    escapeHtml(pkg.package_group),
    `<strong class="mono">${escapeHtml(speedDisplay(pkg))}</strong>`,
    `<strong class="mono">${escapeHtml(priceDisplay(pkg))}</strong>`,
    escapeHtml(contractDisplay(pkg))
  ];
  if (pkg.ais_playbox) metaParts.push(`PLAYBOX: <strong>${escapeHtml(pkg.ais_playbox)}</strong>`);
  if (pkg.mobile_sim_details) metaParts.push(`SIM: <strong>${escapeHtml(pkg.mobile_sim_details)}</strong>`);

  const byodHtml = pkg.is_byod ? `
    <div class="notice-banner notice-byod" style="margin-top:10px">
      <i data-lucide="info" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
      <div>
        <strong>แพ็กเกจนี้เป็น BYOD ลูกค้าใช้อุปกรณ์ Router ของตนเอง</strong> · ไม่มี Router แถมจากแพ็กเกจ · <strong>Mapping Status = BYOD</strong>
      </div>
    </div>
  ` : '';

  const smartBackupHtml = isSmartBackupPkg(pkg) ? `
    <div class="notice-banner notice-info" style="margin-top:10px">
      <i data-lucide="shield-plus" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
      <div>
        <strong>รายละเอียดอุปกรณ์เสริม SmartBackup:</strong>
        อุปกรณ์: <b>${escapeHtml(pkg.bundled_devices || 'SmartBackup Dongle (USB 2.0)')}</b> ·
        ซิมสำรอง: <b>${escapeHtml(pkg.mobile_sim_details || 'SIM อินเทอร์เน็ตสำรอง 20GB')}</b>
        ${pkg.entertainment_details ? ` · ความบันเทิง: <b>${escapeHtml(pkg.entertainment_details)}</b>` : ''}
      </div>
    </div>
  ` : '';

  // Strictly separate Bundled/Exclusive/FTTR mappings from Compatible-only mappings
  const bundledMaps = maps.filter((m) => m.mapping_type !== 'Compatible Router');
  const compatibleMaps = maps.filter((m) => m.mapping_type === 'Compatible Router');

  let routersHtml = '';
  if (!pkg.is_byod) {
    const blocks = [];
    if (speedRule && speedRule.mode === 'condo_low_speed') {
      blocks.push(renderSpeedMappingCard(speedRule, { compact: true }));
      if (bundledMaps.length) {
        blocks.push(`
          <div class="pkg-router-links" style="border-top:1px dashed var(--eq-border);padding-top:8px">
            <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">ข้อมูลอ้างอิงระดับ Family Level เดิม (${bundledMaps.length} รายการ)</div>
            ${bundledMaps.map((m) => renderMappingRowHtml(m)).join('')}
          </div>
        `);
      }
    } else if (bundledMaps.length) {
      blocks.push(`
        <div class="pkg-router-links">
          <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">Bundled / Exclusive / FTTR Router (${bundledMaps.length} รายการ)</div>
          ${bundledMaps.map((m) => renderMappingRowHtml(m)).join('')}
        </div>
      `);
    } else if (speedRule && (speedRule.mode === 'general_speed' || speedRule.mode === 'fibrelan_exception')) {
      blocks.push(renderSpeedMappingCard(speedRule, { compact: true }));
    } else {
      blocks.push(`
        <div class="pkg-router-links">
          <div class="meta-line" style="font-size:12px">
            <i data-lucide="alert-circle" style="width:14px;height:14px;color:var(--eq-muted)"></i>
            <span>ยังไม่มีข้อมูลยืนยัน Router ที่มากับแพ็กเกจนี้</span>
            ${canEditCatalog() ? `<button type="button" class="btn btn-xs" data-open-mapping-modal="" data-preset-pkg="${escapeHtml(pkg.package_id)}">+ ผูก Router / คลาส</button>` : ''}
          </div>
        </div>
      `);
    }

    if (compatibleMaps.length) {
      blocks.push(`
        <div class="pkg-router-links" style="border-top:1px dashed var(--eq-border);padding-top:8px">
          <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">Compatible Router — รุ่นรองรับ/ทดแทน ไม่ใช่ Bundled Router (${compatibleMaps.length} รายการ)</div>
          ${compatibleMaps.map((m) => renderMappingRowHtml(m)).join('')}
        </div>
      `);
    }
    routersHtml = blocks.join('');
  }

  return `
    <article class="pkg-card">
      <div class="pkg-card-top">
        <div style="min-width:0;flex:1">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
            ${statusBadgeHtml(pkg.is_byod ? 'BYOD' : pkg.package_status)}
            ${isHomeFibreLanPackage(pkg.package_name_original, pkg) ? `<span class="type-chip">ประเภท: Home FibreLan</span>` : ''}
            <span class="mono" style="font-size:11px;color:var(--eq-muted)">${escapeHtml(pkg.package_id)}</span>
          </div>
          <div class="pkg-full-name">${query ? highlightMatch(pkg.package_name_original, query) : escapeHtml(pkg.package_name_original)}</div>
        </div>
        <div class="pkg-card-actions">
          <button type="button" class="btn btn-sm" data-copy="${escapeHtml(pkg.package_name_original)}" data-copy-label="ชื่อแพ็กเกจเต็ม">
            <i data-lucide="copy" style="width:13px;height:13px"></i>
            คัดลอกชื่อเต็ม
          </button>
          <button type="button" class="btn btn-sm btn-soft" data-open-drawer="package" data-id="${escapeHtml(pkg.package_id)}">
            รายละเอียด
          </button>
        </div>
      </div>

      <div class="meta-line">
        ${metaParts.join('<span class="meta-dot">·</span>')}
      </div>

      ${pkg.entertainment_details && !isSmartBackupPkg(pkg) ? `<div style="margin-top:6px;font-size:12.5px;color:var(--eq-text-2)"><strong>ความบันเทิง:</strong> ${escapeHtml(pkg.entertainment_details)}</div>` : ''}
      ${pkg.promotion_details ? `<div style="margin-top:4px;font-size:12.5px;color:var(--eq-text-2)"><strong>โปรโมชัน:</strong> ${escapeHtml(pkg.promotion_details)}</div>` : ''}
      ${pkg.notes ? `<div style="margin-top:4px;font-size:12px;color:var(--eq-muted)"><strong>หมายเหตุ:</strong> ${escapeHtml(pkg.notes)}</div>` : ''}

      ${byodHtml}
      ${smartBackupHtml}
      ${routersHtml}
    </article>
  `;
}

// =========================================================================
// VIEW 1: DASHBOARD
// =========================================================================

function renderAuditChecklistsSection(stats) {
  const c = stats.audit.checklists;
  const activeTab = state.auditChecklistTab || 'packagesWithoutRouter';

  const tabs = [
    { id: 'packagesWithoutRouter', label: '1. แพ็กเกจยังไม่มี Router', count: c.packagesWithoutRouter.length },
    { id: 'packagesWithUnknownClassRouter', label: '2. ผูก Router ไม่ทราบ Class', count: c.packagesWithUnknownClassRouter.length },
    { id: 'routersWithoutSpec', label: '3. Router ขาด Spec', count: c.routersWithoutSpec.length },
    { id: 'packagesWithMultipleRouters', label: '4. แพ็กเกจมี >1 Router', count: c.packagesWithMultipleRouters.length },
    { id: 'packagesWithConflictingMappings', label: '5. ขัดแย้ง / รอยืนยันรุ่น', count: c.packagesWithConflictingMappings.length },
    { id: 'mappingsMissingHwRevision', label: '6. ขาด HW Revision', count: c.mappingsMissingHwRevision.length },
    { id: 'mappingsOutdatedOrMissingSource', label: '7. ขาด Source URL / หมดอายุ', count: c.mappingsOutdatedOrMissingSource.length },
    { id: 'packagesPotentiallyMissing', label: '8. แพ็กเกจ Pending', count: c.packagesPotentiallyMissing.length }
  ];

  let bodyHtml = '';

  if (activeTab === 'packagesWithoutRouter') {
    const mq = String(state.missingMappingQuery || '').trim().toLowerCase();
    const mg = String(state.missingMappingGroup || '');
    const missingRows = c.packagesWithoutRouter.filter((item) => {
      if (mg && item.pkg.package_group !== mg) return false;
      if (mq) {
        const hay = `${item.pkg.package_name_original} ${item.pkg.package_id} ${item.speed} ${item.price} ${item.reason}`.toLowerCase();
        return hay.includes(mq);
      }
      return true;
    });
    bodyHtml = `
      <div class="card-header" style="border-top:none;padding-top:10px;padding-bottom:10px;background:var(--eq-surface-2)">
        <div style="display:flex;gap:10px;flex-wrap:wrap;flex:1;align-items:center">
          <input type="text" class="input" id="missingMappingSearch" value="${escapeHtml(state.missingMappingQuery || '')}" placeholder="ค้นหาในรายการ Missing Mapping (ชื่อแพ็กเกจ, ความเร็ว, ราคา)..." style="max-width:380px">
          <select class="select" id="missingMappingGroup" style="max-width:260px">
            <option value="">ทุกกลุ่มแพ็กเกจ</option>
            ${PACKAGE_GROUPS.map((g) => `<option value="${escapeHtml(g)}" ${mg === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}
          </select>
        </div>
        <span class="mono" style="font-size:12px;color:var(--eq-muted)">แสดง ${missingRows.length} / ${c.packagesWithoutRouter.length} รายการ</span>
      </div>
      <div class="table-wrap" style="max-height:460px;overflow-y:auto">
        <table class="data-table">
          <thead>
            <tr>
              <th style="min-width:320px">Package Name (ชื่อเต็มต้นฉบับ)</th>
              <th>ความเร็ว / ราคา</th>
              <th>สถานะ</th>
              <th style="min-width:240px">เหตุผลที่ยังไม่มี Mapping</th>
              <th style="text-align:right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            ${missingRows.length ? missingRows.map((item) => `
              <tr>
                <td>
                  <div class="pkg-full-name" style="font-size:13px">${escapeHtml(item.pkg.package_name_original)}</div>
                  <div class="meta-line" style="font-size:11px;margin-top:2px">
                    <span class="mono">${escapeHtml(item.pkg.package_id)}</span>
                    <span class="meta-dot">·</span>
                    <span>${escapeHtml(item.pkg.package_group)}</span>
                  </div>
                </td>
                <td class="mono" style="white-space:nowrap;font-size:12px">${escapeHtml(item.speed)}<div style="color:var(--eq-muted)">${escapeHtml(item.price)}</div></td>
                <td style="white-space:nowrap">${statusBadgeHtml(item.pkg.package_status === 'Pending Verification' ? 'Pending Verification' : 'Unverified')}</td>
                <td style="font-size:12px;color:var(--eq-text-2)">${escapeHtml(item.reason)}</td>
                <td style="text-align:right;white-space:nowrap">
                  <button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(item.pkg.package_id)}">ดู</button>
                  ${canEditCatalog() ? `<button type="button" class="btn btn-xs btn-soft" data-open-mapping-modal="" data-preset-pkg="${escapeHtml(item.pkg.package_id)}">+ ผูก Router/คลาส</button>` : ''}
                </td>
              </tr>
            `).join('') : `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--eq-muted)">ไม่พบรายการที่ตรงกับคำค้น</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'packagesWithUnknownClassRouter') {
    const rows = c.packagesWithUnknownClassRouter;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>แพ็กเกจ</th><th>Router ที่ผูก (ไม่ทราบ / รอยืนยัน Wi-Fi Class)</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((item) => `
              <tr>
                <td><div class="pkg-full-name" style="font-size:13px">${escapeHtml(item.pkg.package_name_original)}</div></td>
                <td>
                  ${item.mappings.map((m) => `
                    <div style="font-size:12px;margin-bottom:4px">
                      <strong>${escapeHtml(m.router.brand)} ${escapeHtml(m.router.model_original)}</strong>
                      ${statusBadgeHtml(m.router.specification_status)}
                      <span style="color:var(--eq-muted)">Class: ${escapeHtml(m.router.wifi_class || 'ไม่ระบุ')}</span>
                    </div>
                  `).join('')}
                </td>
                <td style="text-align:right;white-space:nowrap">
                  <button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(item.pkg.package_id)}">ดูแพ็กเกจ</button>
                </td>
              </tr>
            `).join('') : `<tr><td colspan="3" style="text-align:center;padding:24px;color:var(--eq-muted)">ไม่พบแพ็กเกจที่ผูกกับ Router ที่ไม่ทราบ Wi-Fi Class</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'routersWithoutSpec') {
    const rows = c.routersWithoutSpec;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>ยี่ห้อ / รุ่น Router</th><th>Wi-Fi Class</th><th>สถานะสเปก</th><th>หมายเหตุ / ข้อควรระวัง</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((r) => `
              <tr>
                <td><strong>${escapeHtml(r.brand)} ${escapeHtml(r.model_original)}</strong><div class="mono" style="font-size:11px;color:var(--eq-muted)">${escapeHtml(r.router_id)}</div></td>
                <td class="mono">${escapeHtml(r.wifi_class || 'ไม่ระบุ')}</td>
                <td>${statusBadgeHtml(r.specification_status)}</td>
                <td style="font-size:12px;color:var(--eq-text-2)">${escapeHtml(r.specification_notes || 'ยังไม่มีข้อมูลยืนยันสเปกครบถ้วน')}</td>
                <td style="text-align:right;white-space:nowrap">
                  <button type="button" class="btn btn-xs" data-jump-router="${escapeHtml(r.router_id)}">ดูสเปก</button>
                  ${canEditCatalog() ? `<button type="button" class="btn btn-xs btn-soft" data-open-router-modal="${escapeHtml(r.router_id)}">แก้ไข</button>` : ''}
                </td>
              </tr>
            `).join('') : `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--eq-muted)">ทุกรุ่นมีข้อมูลสเปกครบถ้วนแล้ว</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'packagesWithMultipleRouters') {
    const rows = c.packagesWithMultipleRouters;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>แพ็กเกจ</th><th>จำนวน</th><th>รายการ Router / Class ที่ผูกไว้</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((item) => `
              <tr>
                <td><div class="pkg-full-name" style="font-size:13px">${escapeHtml(item.pkg.package_name_original)}</div></td>
                <td class="mono" style="font-weight:700">${item.mappings.length}</td>
                <td>
                  ${item.mappings.map((m) => `
                    <div style="font-size:12px;margin-bottom:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                      <strong>${escapeHtml(m.router_id === MODEL_NOT_SPECIFIED_ID ? `Model Not Specified (${m.wifi_class_override || '-'})` : `${m.router.brand} ${m.router.model_original}`)}</strong>
                      ${mappingTypeBadgeHtml(m.mapping_type)}
                      ${statusBadgeHtml(m.mapping_status)}
                    </div>
                  `).join('')}
                </td>
                <td style="text-align:right"><button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(item.pkg.package_id)}">ดู</button></td>
              </tr>
            `).join('') : `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--eq-muted)">ไม่มีแพ็กเกจที่ผูก Router มากกว่า 1 รายการ</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'packagesWithConflictingMappings') {
    const rows = c.packagesWithConflictingMappings;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>แพ็กเกจ</th><th>สถานะความสัมพันธ์ทั้งหมด</th><th>เหตุผลที่ต้องตรวจสอบ</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((item) => `
              <tr>
                <td><div class="pkg-full-name" style="font-size:13px">${escapeHtml(item.pkg.package_name_original)}</div></td>
                <td>
                  ${item.mappings.map((m) => `
                    <div style="font-size:12px;margin-bottom:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                      <span>${escapeHtml(m.router_id === MODEL_NOT_SPECIFIED_ID ? `Model Not Specified (${m.wifi_class_override || '-'})` : `${m.router.brand} ${m.router.model_original}`)}</span>
                      ${statusBadgeHtml(m.mapping_status)}
                    </div>
                  `).join('')}
                </td>
                <td style="font-size:12px;color:var(--eq-text-2)">${escapeHtml(item.reason)}</td>
                <td style="text-align:right"><button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(item.pkg.package_id)}">ดู</button></td>
              </tr>
            `).join('') : `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--eq-muted)">ไม่พบแพ็กเกจที่มีความสัมพันธ์ขัดแย้ง</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'mappingsMissingHwRevision') {
    const rows = c.mappingsMissingHwRevision;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>แพ็กเกจ</th><th>Router / Class</th><th>สถานะ</th><th>ประเภท</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((m) => `
              <tr>
                <td><div class="pkg-full-name" style="font-size:12.5px">${escapeHtml(m.pkg.package_name_original)}</div></td>
                <td style="font-size:12.5px">${escapeHtml(m.router_id === MODEL_NOT_SPECIFIED_ID ? `Model Not Specified (${m.wifi_class_override || '-'})` : `${m.router.brand} ${m.router.model_original}`)}</td>
                <td>${statusBadgeHtml(m.mapping_status)}</td>
                <td>${mappingTypeBadgeHtml(m.mapping_type)}</td>
                <td style="text-align:right;white-space:nowrap">
                  ${canEditCatalog() ? `<button type="button" class="btn btn-xs" data-open-mapping-modal="${escapeHtml(m.mapping_id)}">เพิ่ม HW Rev</button>` : `<button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">ดู</button>`}
                </td>
              </tr>
            `).join('') : `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--eq-muted)">ทุก Mapping ระบุ Hardware Revision ครบแล้ว</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'mappingsOutdatedOrMissingSource') {
    const rows = c.mappingsOutdatedOrMissingSource;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>แพ็กเกจ</th><th>Router / Class</th><th>สถานะ</th><th>ประเด็นหลักฐาน / ระยะเวลา</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((m) => {
              const expired = isMappingExpired(m);
              const missingUrl = !String(m.source_url || '').trim();
              const issue = [missingUrl ? 'ยังไม่มี Source URL' : '', expired ? `หมดอายุ (${m.expiry_date})` : ''].filter(Boolean).join(' · ');
              return `
                <tr>
                  <td><div class="pkg-full-name" style="font-size:12.5px">${escapeHtml(m.pkg.package_name_original)}</div></td>
                  <td style="font-size:12.5px">${escapeHtml(m.router_id === MODEL_NOT_SPECIFIED_ID ? `Model Not Specified (${m.wifi_class_override || '-'})` : `${m.router.brand} ${m.router.model_original}`)}</td>
                  <td>${statusBadgeHtml(m.mapping_status)}</td>
                  <td style="font-size:12px;color:var(--eq-warn)">${escapeHtml(issue)}</td>
                  <td style="text-align:right;white-space:nowrap">
                    ${canEditCatalog() ? `<button type="button" class="btn btn-xs" data-open-mapping-modal="${escapeHtml(m.mapping_id)}">แนบหลักฐาน</button>` : `<button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">ดู</button>`}
                  </td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--eq-muted)">ทุก Mapping มี Source URL และยังไม่หมดอายุ</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'packagesPotentiallyMissing') {
    const rows = c.packagesPotentiallyMissing;
    bodyHtml = `
      <div class="table-wrap" style="max-height:440px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>Package Name (Pending Verification)</th><th>กลุ่ม</th><th>หมายเหตุ / สิ่งที่ต้องตรวจสอบ</th><th style="text-align:right">จัดการ</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((item) => `
              <tr>
                <td><div class="pkg-full-name" style="font-size:13px">${escapeHtml(item.pkg.package_name_original)}</div></td>
                <td style="font-size:12px">${escapeHtml(item.pkg.package_group)}</td>
                <td style="font-size:12px;color:var(--eq-text-2)">${escapeHtml(item.reason)}</td>
                <td style="text-align:right;white-space:nowrap">
                  <button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(item.pkg.package_id)}">ดู</button>
                  ${canEditCatalog() ? `<button type="button" class="btn btn-xs btn-soft" data-open-pkg-modal="${escapeHtml(item.pkg.package_id)}">แก้ไข</button>` : ''}
                </td>
              </tr>
            `).join('') : `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--eq-muted)">ไม่มีแพ็กเกจสถานะ Pending Verification</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  return `
    <section class="card" id="missingMappingAuditCard" style="margin-top:18px">
      <div class="card-header">
        <h2 class="card-title">
          <i data-lucide="clipboard-list" style="width:16px;height:16px;color:var(--eq-blue)"></i>
          Data Audit Checklists (8 รายการตรวจสอบความสมบูรณ์ข้อมูล)
        </h2>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-xs" data-export-csv="missingMappings">
            <i data-lucide="file-spreadsheet" style="width:13px;height:13px"></i>
            CSV Missing Mapping
          </button>
          <button type="button" class="btn btn-xs" data-export-csv="unverifiedMappings">
            <i data-lucide="alert-triangle" style="width:13px;height:13px"></i>
            CSV Unverified / Conflict
          </button>
          <button type="button" class="btn btn-xs btn-soft" id="btnExportAuditJson">
            <i data-lucide="file-json" style="width:13px;height:13px"></i>
            JSON Audit Report
          </button>
        </div>
      </div>
      <div style="padding:12px 16px;border-bottom:1px solid var(--eq-border)">
        <div class="checklist-tabs">
          ${tabs.map((t) => `
            <button type="button" class="checklist-tab ${activeTab === t.id ? 'active' : ''}" data-audit-tab="${escapeHtml(t.id)}">
              <span>${escapeHtml(t.label)}</span>
              <span class="checklist-tab-count">${t.count}</span>
            </button>
          `).join('')}
        </div>
      </div>
      ${bodyHtml}
    </section>
  `;
}

function renderDashboard(idx) {
  const stats = getDashboardStats(idx);

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">อุปกรณ์ &amp; แพ็กเกจ — Data Audit Dashboard</h1>
        <p class="page-subtitle">Router &amp; Package Intelligence System — ศูนย์ตรวจสอบความสัมพันธ์ Package ↔ Router ↔ Wi-Fi Class และหลักฐานอ้างอิง</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-nav-jump="universal-search">
          <i data-lucide="search" style="width:15px;height:15px"></i>
          ค้นหาข้อมูล 3 ทาง
        </button>
        ${canEditCatalog() ? `
          <button type="button" class="btn" data-open-pkg-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่มแพ็กเกจ
          </button>
          <button type="button" class="btn" data-open-router-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่ม Router
          </button>
        ` : ''}
        <button type="button" class="btn" data-nav-jump="data-management">
          <i data-lucide="download" style="width:15px;height:15px"></i>
          ${canEditCatalog() ? 'Import / Export' : 'Export ข้อมูล'}
        </button>
      </div>
    </div>

    <!-- 13 Data Audit Dashboard KPIs (PART 9) -->
    <section class="audit-kpi-grid">
      <button type="button" class="kpi-card" data-nav-jump="package-search">
        <div class="kpi-label"><span>1. แพ็กเกจทั้งหมด</span><i data-lucide="package" style="width:15px;height:15px;color:var(--eq-blue)"></i></div>
        <div class="kpi-value">${stats.totalPackages}</div>
        <div class="kpi-sub">ฐานข้อมูล Package Master (ต้นฉบับครบ 100%)</div>
      </button>

      <button type="button" class="kpi-card" data-jump-pkg-mapped="yes">
        <div class="kpi-label"><span>2. แพ็กเกจที่มี Mapping แล้ว</span><i data-lucide="link-2" style="width:15px;height:15px;color:var(--eq-blue)"></i></div>
        <div class="kpi-value">${stats.mappedPackagesCount}</div>
        <div class="kpi-sub">รวม ${stats.totalMappings} ความสัมพันธ์ (Class-only ${stats.classOnlyMappings})</div>
      </button>

      <button type="button" class="kpi-card" data-jump-missing-mappings="1">
        <div class="kpi-label"><span>3. แพ็กเกจยังไม่มี Mapping</span><i data-lucide="file-warning" style="width:15px;height:15px;color:var(--eq-risk)"></i></div>
        <div class="kpi-value">${stats.unmappedNonByodPackages}</div>
        <div class="kpi-sub">ไม่รวม BYOD · ไม่เดา Router จากความเร็ว</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-status="Confirmed">
        <div class="kpi-label"><span>4. Confirmed Mapping</span><i data-lucide="check-circle-2" style="width:15px;height:15px;color:var(--eq-ok)"></i></div>
        <div class="kpi-value">${stats.confirmedPackagesCount}</div>
        <div class="kpi-sub">แพ็กเกจยืนยันแล้ว (${stats.confirmedMappings} ความสัมพันธ์)</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-status="Family Level">
        <div class="kpi-label"><span>5. Family Level Mapping</span><i data-lucide="git-branch" style="width:15px;height:15px;color:var(--eq-info)"></i></div>
        <div class="kpi-value">${stats.familyPackagesCount}</div>
        <div class="kpi-sub">แพ็กเกจยืนยันระดับกลุ่ม (${stats.familyMappings} ความสัมพันธ์)</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-status="Unverified">
        <div class="kpi-label"><span>6. Unverified Mapping</span><i data-lucide="alert-triangle" style="width:15px;height:15px;color:var(--eq-warn)"></i></div>
        <div class="kpi-value">${stats.unverifiedPackagesCount}</div>
        <div class="kpi-sub">รอยืนยันหลักฐาน (${stats.unverifiedMappings} ความสัมพันธ์)</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-status="Conflict">
        <div class="kpi-label"><span>7. Conflict Mapping</span><i data-lucide="shield-x" style="width:15px;height:15px;color:var(--eq-risk)"></i></div>
        <div class="kpi-value">${stats.conflictPackagesCount}</div>
        <div class="kpi-sub">ข้อมูลขัดแย้ง (${stats.conflictMappings} ความสัมพันธ์)</div>
      </button>

      <button type="button" class="kpi-card" data-jump-byod-packages="1">
        <div class="kpi-label"><span>8. แพ็กเกจ BYOD</span><i data-lucide="shield-alert" style="width:15px;height:15px;color:var(--eq-violet)"></i></div>
        <div class="kpi-value">${stats.byodCount}</div>
        <div class="kpi-sub">ลูกค้าใช้ Router ส่วนตัว (ไม่มีแถม)</div>
      </button>

      <button type="button" class="kpi-card" data-nav-jump="router-search">
        <div class="kpi-label"><span>9. รุ่น Router ทั้งหมด</span><i data-lucide="cpu" style="width:15px;height:15px;color:var(--eq-blue)"></i></div>
        <div class="kpi-value">${stats.totalRouters}</div>
        <div class="kpi-sub">ยืนยัน Wi-Fi Class แล้ว ${stats.confirmedWifiClassRouters} รุ่น</div>
      </button>

      <button type="button" class="kpi-card" data-jump-unconfirmed-wifi="1">
        <div class="kpi-label"><span>10. Router ยังไม่ยืนยัน Class</span><i data-lucide="help-circle" style="width:15px;height:15px;color:var(--eq-warn)"></i></div>
        <div class="kpi-value">${stats.unconfirmedWifiClassRouters}</div>
        <div class="kpi-sub">ว่าง ${stats.routersEmptyWifiClassCount} · รอยืนยันสเปก ${stats.routersPendingWifiClassCount} รุ่น</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-source="with_url">
        <div class="kpi-label"><span>11. Mapping มี Source URL</span><i data-lucide="globe" style="width:15px;height:15px;color:var(--eq-ok)"></i></div>
        <div class="kpi-value">${stats.mappingsWithSourceUrlCount}</div>
        <div class="kpi-sub">แนบลิงก์อ้างอิงทางการตรวจสอบย้อนกลับได้</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-source="without_url">
        <div class="kpi-label"><span>12. Mapping ขาด Source URL</span><i data-lucide="link-2-off" style="width:15px;height:15px;color:var(--eq-warn)"></i></div>
        <div class="kpi-value">${stats.mappingsWithoutSourceUrlCount}</div>
        <div class="kpi-sub">ควรแนบลิงก์หรือเอกสารยืนยันเพิ่มเติม</div>
      </button>

      <button type="button" class="kpi-card" data-jump-mapping-source="expired_or_unknown">
        <div class="kpi-label"><span>13. หมดอายุ / ไม่ระบุช่วงเวลา</span><i data-lucide="calendar-clock" style="width:15px;height:15px;color:var(--eq-muted)"></i></div>
        <div class="kpi-value">${stats.mappingsExpiredOrUnknownCount}</div>
        <div class="kpi-sub">Mapping ที่หมดอายุหรือยังไม่ระบุ Effective/Expiry</div>
      </button>
    </section>

    <!-- Honest Audit Status Banner -->
    <div class="notice-banner ${stats.unmappedNonByodPackages > 0 || stats.unverifiedMappings > 0 || stats.conflictMappings > 0 ? 'notice-warn' : 'notice-ok'}" style="margin-bottom:18px">
      <i data-lucide="clipboard-check" style="width:17px;height:17px;flex-shrink:0;margin-top:2px"></i>
      <div>
        <strong>สรุปสถานะ Audit:</strong>
        Confirmed <b>${stats.confirmedPackagesCount}</b> แพ็กเกจ (รวม Exact Class ${stats.classOnlyMappings} รายการ) ·
        BYOD <b>${stats.byodCount}</b> ·
        Family Level <b>${stats.familyPackagesCount}</b> ·
        Unverified <b>${stats.unverifiedPackagesCount}</b> ·
        Conflict <b>${stats.conflictPackagesCount}</b> ·
        ยังไม่มี Mapping <b>${stats.unmappedNonByodPackages}</b> แพ็กเกจ ·
        Bundled/FTTR <b>${stats.bundledMappings}</b> vs Compatible <b>${stats.compatibleMappings}</b>
        <span style="opacity:0.9">(ระบบไม่สร้าง Mapping ปลอม ไม่เดา Hardware Model และแยก Compatible ออกจาก Bundled อย่างชัดเจน)</span>
      </div>
    </div>

    <!-- Data-Driven Analytics Section -->
    <section class="analytics-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="layers" style="width:16px;height:16px;color:var(--eq-blue)"></i> แพ็กเกจแยกตามกลุ่ม (Packages by Group)</h2>
          <button type="button" class="btn btn-xs" data-nav-jump="package-search">ดูทั้งหมด</button>
        </div>
        <div class="card-body">
          ${renderBarChart(stats.byGroup, stats.byGroup[0]?.[1])}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="building-2" style="width:16px;height:16px;color:var(--eq-blue)"></i> Router แยกตามยี่ห้อ (Routers by Brand)</h2>
          <button type="button" class="btn btn-xs" data-nav-jump="router-search">ดูทั้งหมด</button>
        </div>
        <div class="card-body">
          ${renderBarChart(stats.byBrand, stats.byBrand[0]?.[1], 'ok')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="wifi" style="width:16px;height:16px;color:var(--eq-blue)"></i> Router แยกตาม Wi-Fi Class</h2>
          <button type="button" class="btn btn-xs" data-nav-jump="wifi-class-search">เปิดหน้าค้นหา Wi-Fi</button>
        </div>
        <div class="card-body">
          ${renderBarChart(stats.byWifiClass, stats.byWifiClass[0]?.[1], 'violet')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="radio" style="width:16px;height:16px;color:var(--eq-blue)"></i> ประเภทอุปกรณ์ (Equipment Category) &amp; สถานะสเปก</h2>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:16px">
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">แยกตามประเภทอุปกรณ์ (แยก ONU/SFU ออกจาก Wi-Fi Router ชัดเจน)</div>
            ${renderBarChart(stats.byEquipmentCategory, stats.byEquipmentCategory[0]?.[1])}
          </div>
          <div style="border-top:1px solid var(--eq-border);padding-top:14px">
            <div style="font-size:12px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">Wi-Fi Generation</div>
            ${renderBarChart(stats.byWifiGen, stats.byWifiGen[0]?.[1], 'ok')}
          </div>
          <div style="border-top:1px solid var(--eq-border);padding-top:14px">
            <div style="font-size:12px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">สถานะความสมบูรณ์ของสเปก Router</div>
            ${renderBarChart(stats.bySpecStatus, stats.bySpecStatus[0]?.[1], 'warn')}
          </div>
        </div>
      </div>
    </section>

    <!-- Bottom Row: Mapping Coverage & Recently Updated -->
    <section class="analytics-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="git-compare" style="width:16px;height:16px;color:var(--eq-blue)"></i> สถานะความสัมพันธ์ Package ↔ Router</h2>
          <button type="button" class="btn btn-xs" data-nav-jump="mapping-master">จัดการ Mapping</button>
        </div>
        <div class="card-body">
          ${renderBarChart([
            ['Confirmed (ยืนยัน Exact Model / Exact Class)', stats.confirmedMappings],
            ['Family Level (ยืนยันระดับกลุ่ม/ตระกูล)', stats.familyMappings],
            ['Unverified (รอยืนยันเอกสาร)', stats.unverifiedMappings],
            ['Conflict (ข้อมูลขัดแย้ง/ต้องตรวจสอบ)', stats.conflictMappings],
            ['แพ็กเกจที่มี Mapping แล้ว', stats.mappedPackagesCount],
            ['แพ็กเกจที่ไม่ใช่ BYOD และยังไม่มี Mapping', stats.unmappedNonByodPackages]
          ], Math.max(stats.totalMappings, stats.totalPackages))}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="clock" style="width:16px;height:16px;color:var(--eq-blue)"></i> รายการอัปเดตล่าสุด (Recently Updated)</h2>
          <button type="button" class="btn btn-xs" data-nav-jump="data-management">สำรองข้อมูล</button>
        </div>
        <div class="card-body">
          ${stats.recent.length
            ? `<div style="display:flex;flex-direction:column;gap:8px">
                ${stats.recent.map((item) => `
                  <div class="pkg-router-row">
                    <div style="min-width:0">
                      <span class="status-tag" style="margin-right:6px">${escapeHtml(item.type)}</span>
                      <span style="font-weight:600;word-break:break-word">${escapeHtml(item.title)}</span>
                    </div>
                    <span class="mono" style="font-size:11.5px;color:var(--eq-muted)">${escapeHtml(formatTimestamp(item.rawTs))}</span>
                  </div>
                `).join('')}
              </div>`
            : `<div class="empty-state">
                <strong>ยังไม่มีรายการแก้ไขเพิ่มเติมจากฐานข้อมูลตั้งต้น</strong>
                <span>ข้อมูล Baseline ทั้งหมด ${stats.totalPackages} แพ็กเกจ · ${stats.totalRouters} Router · ${stats.totalMappings} Mapping พร้อมใช้งานทันที</span>
              </div>`
          }
        </div>
      </div>
    </section>

    ${renderAuditChecklistsSection(stats)}
  `;
}

// =========================================================================
// VIEW 2: UNIVERSAL SEARCH (3-WAY CONNECTED)
// =========================================================================

function renderUniversalSearch(idx) {
  const q = state.universalQuery;
  const res = runUniversalSearch({
    query: q,
    packages: idx.packages,
    routers: idx.routers,
    mappings: idx.mappings,
    wifiStandards: idx.wifiStandards
  });

  const examples = [
    '3BB FTTx 1500M/500M (GIGA Super Mesh 24M) (1099Baht) 24Month (CUR)',
    '1500M/500M',
    '1000M/500M',
    '500M/500M',
    'Condo Package 1000/500',
    'FiberHome HG180',
    'ZTE F6107A',
    'Huawei HG8245W5',
    'HG8145X6N',
    'POWER4 Advance 1000/1000 Mbps 1299THB 24Months',
    'BYOD'
  ];

  const intentLabelMap = {
    speed_mapping: 'ตรวจพบเงื่อนไข Condo / Low-Speed หรือความเร็ว Download จากชื่อแพ็กเกจ — แสดงผล Router Mapping จาก Router Master โดยตรง (ไม่ทับ Exact / Exclusive / Special Mapping)',
    wifi_class: 'ตรวจพบการค้นหาแบบ Wi-Fi Class — แสดงมาตรฐาน Wi-Fi และ Router ที่เกี่ยวข้องก่อน',
    router: 'ตรวจพบการค้นหาแบบรุ่น Router — แสดงรุ่น Router และแพ็กเกจทั้งหมดที่รองรับก่อน',
    package: 'ตรวจพบการค้นหาแบบชื่อแพ็กเกจ — แสดงรายการแพ็กเกจแบบเต็มก่อน',
    mixed: 'แสดงผลลัพธ์เชื่อมโยงทุกประเภท (Wi-Fi Class, Router และแพ็กเกจ)'
  };

  const wifiSection = res.wifiMatches.length ? `
    <section class="card" style="margin-bottom:16px">
      <div class="card-header">
        <h2 class="card-title"><i data-lucide="wifi" style="width:16px;height:16px;color:var(--eq-blue)"></i> Wi-Fi Class ที่ตรงกัน (${res.wifiMatches.length})</h2>
      </div>
      <div class="card-body">
        <div class="wifi-selector-grid" style="margin-bottom:0">
          ${res.wifiMatches.map((w) => {
            const matchedRouters = idx.routers.filter((r) => !isNonWifiEquipment(r) && String(r.wifi_class || '').toLowerCase() === String(w.wifi_class || '').toLowerCase());
            const uniquePkgIds = new Set();
            for (const r of matchedRouters) {
              for (const m of (idx.mappingsByRouter.get(r.router_id) || [])) uniquePkgIds.add(m.package_id);
            }
            return `
              <button type="button" class="wifi-class-btn" data-jump-wifi="${escapeHtml(w.wifi_class)}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                  <span class="wifi-class-name">${highlightMatch(w.wifi_class, q)}</span>
                  <span class="mono" style="font-size:12px;color:var(--eq-blue);font-weight:700">${matchedRouters.length} รุ่น · ${uniquePkgIds.size} โปร</span>
                </div>
                <div class="meta-line" style="margin-top:4px">${escapeHtml(w.wifi_generation)} · ${escapeHtml(w.wifi_standard)}</div>
                <div style="font-size:12px;color:var(--eq-muted);margin-top:4px">${escapeHtml(w.description || '')}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  ` : '';

  const routerSection = res.routerMatches.length ? `
    <section class="card" style="margin-bottom:16px">
      <div class="card-header">
        <h2 class="card-title"><i data-lucide="cpu" style="width:16px;height:16px;color:var(--eq-blue)"></i> รุ่น Router ที่ตรงกัน (${res.routerMatches.length})</h2>
      </div>
      <div class="card-body">
        <div class="pkg-list">
          ${res.routerMatches.map(({ router: r }) => {
            const maps = (idx.mappingsByRouter.get(r.router_id) || [])
              .filter((m) => state.showUnverifiedDefault || m.mapping_status !== 'Unverified');
            const generalPkgs = idx.generalCompatiblePkgsByRouter?.get(r.router_id) || [];
            const allPkgNames = maps.map((m) => m.pkg.package_name_original).join('\n');
            return `
              <article class="pkg-card" style="background:var(--eq-surface-2)">
                <div class="pkg-card-top">
                  <div style="min-width:0">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                      <span class="pkg-full-name" style="font-size:15.5px">${highlightMatch(`${r.brand} ${r.model_original}`, q)}</span>
                      ${routerWifiClassBadgeHtml(r)}
                      ${routerCompatibilityBadgeHtml(r)}
                      ${routerCapabilityChipsHtml(r)}
                      ${statusBadgeHtml(r.specification_status)}
                    </div>
                    <div class="meta-line">
                      <span>${escapeHtml(isNonWifiEquipment(r) ? (r.onu_sfu_type || 'ONU / SFU (Non-WiFi)') : (r.wifi_generation || 'Unknown / Awaiting Verification'))}</span>
                      <span class="meta-dot">·</span>
                      <span>${escapeHtml(r.router_type || 'ยังไม่ยืนยันประเภท')}</span>
                      ${r.wan_port_speed ? `<span class="meta-dot">·</span><span>WAN: ${escapeHtml(r.wan_port_speed)}</span>` : ''}
                      ${r.model_aliases ? `<span class="meta-dot">·</span><span>Alias: ${highlightMatch(r.model_aliases, q)}</span>` : ''}
                    </div>
                  </div>
                  <div class="pkg-card-actions">
                    ${maps.length ? `<button type="button" class="btn btn-xs" data-copy="${escapeHtml(allPkgNames)}" data-copy-label="รายชื่อแพ็กเกจทั้งหมด (${maps.length} รายการ)">คัดลอกแพ็กเกจที่ผูก (${maps.length})</button>` : ''}
                    <button type="button" class="btn btn-sm btn-soft" data-jump-router="${escapeHtml(r.router_id)}">ดูสเปก &amp; แพ็กเกจ</button>
                  </div>
                </div>
                ${maps.some((m) => m.is_exclusive || m.mapping_priority === 'EXCLUSIVE') ? `
                  <div class="notice-banner notice-info" style="margin-bottom:10px">
                    <i data-lucide="shield-check" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
                    <div>
                      <strong>Special / Exclusive Package Mapping (${maps.filter((m) => m.is_exclusive || m.mapping_priority === 'EXCLUSIVE').length} แพ็กเกจ · EXCLUSIVE / HIGHEST PRIORITY):</strong>
                      ${escapeHtml(r.brand)} ${escapeHtml(r.model_original)} (${escapeHtml([r.wifi_generation, r.wifi_class].filter(Boolean).join(' '))}${r.mesh_stream ? ` · MESH ${escapeHtml(r.mesh_stream)}` : ''}${r.eai_support === 'Yes' && r.voip_support === 'Yes' ? ' · eAI + VOIP' : ''}) — ห้ามใช้ AX3000 รุ่นอื่นแทน
                    </div>
                  </div>
                ` : ''}
                ${hasRouterCaution(r) && r.specification_notes ? `
                  <div class="notice-banner notice-warn" style="margin-bottom:10px">
                    <i data-lucide="alert-triangle" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
                    <span>${escapeHtml(r.specification_notes)}</span>
                  </div>
                ` : ''}
                ${maps.length
                  ? `<div style="display:flex;flex-direction:column;gap:6px">
                      <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">แพ็กเกจที่มี Explicit Mapping (${maps.length} แพ็กเกจ — ชื่อเต็มต้นฉบับ)</div>
                      ${maps.map((m) => `
                        <div class="pkg-router-row" style="background:var(--eq-surface)">
                          <div style="flex:1;min-width:0">
                            <div class="pkg-full-name" style="font-size:13.5px">${escapeHtml(m.pkg.package_name_original)}</div>
                            <div class="meta-line" style="font-size:11.5px;margin-top:2px">
                              ${statusBadgeHtml(m.mapping_status)}
                              ${mappingPriorityBadgeHtml(m)}
                              <span>${escapeHtml(m.mapping_scope)}</span>
                              <span class="meta-dot">·</span>
                              <span>${escapeHtml(m.role)} · จำนวน: <strong class="mono">${escapeHtml(formatMappingQuantity(m))}</strong></span>
                            </div>
                          </div>
                          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                            <button type="button" class="btn btn-xs" data-copy="${escapeHtml(m.pkg.package_name_original)}" data-copy-label="ชื่อแพ็กเกจ">คัดลอก</button>
                            <button type="button" class="btn btn-xs btn-soft" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">ดูแพ็กเกจ</button>
                          </div>
                        </div>
                      `).join('')}
                    </div>`
                  : `<div style="font-size:12.5px;color:var(--eq-muted);padding-top:4px">ยังไม่มี Explicit Mapping เฉพาะแพ็กเกจสำหรับ Router รุ่นนี้</div>`
                }
                ${renderGeneralCompatiblePackagesSection(r, generalPkgs, { previewLimit: 8 })}
              </article>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  ` : '';

  const packageSection = res.packageMatches.length ? `
    <section class="card" style="margin-bottom:16px">
      <div class="card-header">
        <h2 class="card-title"><i data-lucide="package" style="width:16px;height:16px;color:var(--eq-blue)"></i> แพ็กเกจที่ตรงกัน (${res.packageMatches.length})</h2>
      </div>
      <div class="card-body">
        <div class="pkg-list">
          ${res.packageMatches.map(({ pkg }) => renderPackageCard(pkg, idx, q)).join('')}
        </div>
      </div>
    </section>
  ` : '';

  const showSpeedCard = Boolean(
    res.speedMapping && (
      res.speedMapping.mode === 'condo_low_speed'
      || res.speedMapping.mode === 'general_speed'
      || res.speedMapping.mode === 'fibrelan_exception'
    )
  );
  const speedMappingSection = showSpeedCard ? renderSpeedMappingCard(res.speedMapping) : '';

  let orderedSections = '';
  if (res.intent === 'speed_mapping') orderedSections = speedMappingSection + packageSection + routerSection + wifiSection;
  else if (res.intent === 'wifi_class') orderedSections = wifiSection + routerSection + packageSection + speedMappingSection;
  else if (res.intent === 'router') orderedSections = routerSection + wifiSection + packageSection + speedMappingSection;
  else orderedSections = speedMappingSection + packageSection + routerSection + wifiSection;

  const hasAnyResult = Boolean(res.wifiMatches.length || res.routerMatches.length || res.packageMatches.length || showSpeedCard);

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">ค้นหาข้อมูล (Universal Search)</h1>
        <p class="page-subtitle">ค้นหาได้ทันทีทั้งชื่อแพ็กเกจเต็ม/บางส่วน, Condo Package, ความเร็ว (เช่น 50/20, 1000M/500M, 1500M/500M), รุ่น Router, Alias หรือ Wi-Fi Class</p>
      </div>
    </div>

    <section class="hero-search-card">
      <div class="hero-search-input-wrap">
        <i data-lucide="search" class="hero-search-icon" style="width:19px;height:19px"></i>
        <input type="text" id="universalSearchInput" value="${escapeHtml(q)}" placeholder="พิมพ์ชื่อแพ็กเกจ (เช่น Condo Package 1000/500, 50/20, 1500M/500M), รุ่น Router (FiberHome HG180, ZXHN H267A), Wi-Fi Class..." autocomplete="off">
        ${q ? `<button type="button" class="btn btn-sm hero-search-clear" id="btnClearUniversal">ล้างคำค้น</button>` : ''}
      </div>
      <div class="quick-examples">
        <span>ตัวอย่างคำค้นด่วน:</span>
        ${examples.map((ex) => `<button type="button" class="quick-example-btn" data-quick-universal="${escapeHtml(ex)}">${escapeHtml(ex)}</button>`).join('')}
      </div>
    </section>

    ${!q
      ? `<div class="empty-state">
          <strong>พร้อมค้นหาเชื่อมโยง 3 ทาง + Condo / Low-Speed &amp; Speed-Based Router Mapping</strong>
          <span>วางชื่อแพ็กเกจ เช่น Condo Package 1000/500, 50/20 (&lt;100 Mbps → กลุ่ม Condo/Low-Speed), 100–1000 Mbps (→ AX3000) หรือ &gt;1000 Mbps (→ AX5400) เพื่อดึงรุ่น Router จาก Router Master ทันที</span>
        </div>`
      : !hasAnyResult
        ? `<div class="empty-state">
            <strong>ไม่พบข้อมูลที่ตรงกับ “${escapeHtml(q)}”</strong>
            <span>ลองตรวจสอบตัวสะกด หรือระบุความเร็ว Download/Upload เช่น 50/20, 1500M/500M หรือเลขรุ่น Router</span>
          </div>`
        : `
          <div class="notice-banner notice-info" style="margin-bottom:14px">
            <i data-lucide="sparkles" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
            <div>
              <strong>${escapeHtml(intentLabelMap[res.intent] || intentLabelMap.mixed)}</strong> —
              พบ Wi-Fi Class <b>${res.wifiMatches.length}</b> · Router <b>${res.routerMatches.length}</b> · แพ็กเกจ <b>${res.packageMatches.length}</b>${showSpeedCard && res.speedMapping?.mode === 'condo_low_speed' ? ` · <b>${escapeHtml(res.speedMapping.ruleLabel)} (${res.speedMapping.routers.length} รุ่น)</b>` : (showSpeedCard && res.speedMapping?.wifiClass ? ` · General Speed Mapping: <b>${escapeHtml(res.speedMapping.wifiClass)} (${res.speedMapping.routers.length} รุ่น)</b>` : '')}
            </div>
          </div>
          ${orderedSections}
        `
    }
  `;
}

// =========================================================================
// VIEW 3: PACKAGE SEARCH (FULL FILTERS & SORTING)
// =========================================================================

function getFilteredPackages(idx) {
  const f = state.pkgFilters;
  const routerById = idx.routerById;

  const list = [];
  for (const pkg of idx.packages) {
    const maps = idx.mappingsByPkg.get(pkg.package_id) || [];
    if (f.group && pkg.package_group !== f.group) continue;
    if (f.downloadSpeed) {
      const dl = Number(pkg.download_speed || 0);
      if (f.downloadSpeed === '2000+' && dl < 2000) continue;
      if (f.downloadSpeed === '1000-1999' && (dl < 1000 || dl >= 2000)) continue;
      if (f.downloadSpeed === '500-999' && (dl < 500 || dl >= 1000)) continue;
      if (f.downloadSpeed === '<500' && (dl === 0 || dl >= 500)) continue;
    }
    if (f.uploadSpeed) {
      const ul = Number(pkg.upload_speed || 0);
      if (f.uploadSpeed === '1000+' && ul < 1000) continue;
      if (f.uploadSpeed === '500-999' && (ul < 500 || ul >= 1000)) continue;
      if (f.uploadSpeed === '<500' && (ul === 0 || ul >= 500)) continue;
    }
    if (f.priceRange) {
      const pr = Number(pkg.monthly_price || 0);
      if (f.priceRange === '<500' && (pr === 0 || pr >= 500)) continue;
      if (f.priceRange === '500-899' && (pr < 500 || pr > 899)) continue;
      if (f.priceRange === '900-1299' && (pr < 900 || pr > 1299)) continue;
      if (f.priceRange === '1300+' && pr < 1300) continue;
    }
    if (f.contractMonths && String(pkg.contract_months || 0) !== f.contractMonths) continue;
    if (f.hasPlaybox === 'yes' && !pkg.ais_playbox) continue;
    if (f.hasPlaybox === 'no' && pkg.ais_playbox) continue;
    if (f.hasSim === 'yes' && !pkg.mobile_sim_details) continue;
    if (f.hasSim === 'no' && pkg.mobile_sim_details) continue;
    if (f.hasEntertainment === 'yes' && !pkg.entertainment_details) continue;
    if (f.isByod === 'yes' && !pkg.is_byod) continue;
    if (f.isByod === 'no' && pkg.is_byod) continue;
    if (f.hasMapping === 'yes' && maps.length === 0) continue;
    if (f.hasMapping === 'no' && maps.length > 0) continue;
    if (f.mappingStatus) {
      if (f.mappingStatus === 'BYOD') {
        if (!pkg.is_byod) continue;
      } else if (!maps.some((m) => m.mapping_status === f.mappingStatus)) {
        continue;
      }
    }

    const linkedText = maps.map((m) => {
      const r = m.router || routerById.get(m.router_id);
      const cls = m.wifi_class_override || r?.wifi_class || '';
      const gen = m.wifi_generation_override || r?.wifi_generation || '';
      return [r?.brand, r?.model_original, cls, gen, m.mapping_type].filter(Boolean).join(' ');
    }).join(' ');

    const match = scorePackageMatch(pkg, f.q, linkedText);
    if (!match.matched) continue;
    list.push({ pkg, score: match.score, matchType: match.matchType, mappingCount: maps.length });
  }

  list.sort((a, b) => {
    if (f.q && a.score !== b.score) return b.score - a.score;
    switch (f.sort) {
      case 'name_desc': return b.pkg.package_name_original.localeCompare(a.pkg.package_name_original);
      case 'price_asc': return (a.pkg.monthly_price || 999999) - (b.pkg.monthly_price || 999999);
      case 'price_desc': return (b.pkg.monthly_price || 0) - (a.pkg.monthly_price || 0);
      case 'dl_desc': return (b.pkg.download_speed || 0) - (a.pkg.download_speed || 0);
      case 'ul_desc': return (b.pkg.upload_speed || 0) - (a.pkg.upload_speed || 0);
      case 'mapping_desc': return b.mappingCount - a.mappingCount || a.pkg.package_name_original.localeCompare(b.pkg.package_name_original);
      default: return a.pkg.package_name_original.localeCompare(b.pkg.package_name_original);
    }
  });

  return list;
}

function renderPackageSearch(idx) {
  const f = state.pkgFilters;
  const results = getFilteredPackages(idx);

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">ค้นหาแพ็กเกจ (Package Search)</h1>
        <p class="page-subtitle">แสดงชื่อแพ็กเกจต้นฉบับ 100% ทุกตัวอักษร — ไม่ตัดทอน ไม่รวมรายการซ้ำอัตโนมัติ</p>
      </div>
      <div class="page-actions">
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-pkg-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่มแพ็กเกจใหม่
          </button>
        ` : ''}
      </div>
    </div>

    <section class="filter-panel">
      <div class="filter-grid">
        <div class="filter-field" style="grid-column:span 2">
          <label for="pkgFilterQ">คำค้นหา (ชื่อเต็ม, ความเร็ว, ราคา, สัญญา, สิทธิประโยชน์, รุ่น Router)</label>
          <input type="text" class="input" id="pkgFilterQ" data-pkg-filter="q" value="${escapeHtml(f.q)}" placeholder="เช่น POWER4 Advance 1299THB, Home FibreLan PLUS III, SmartBackup, BYOD...">
        </div>
        <div class="filter-field">
          <label for="pkgFilterGroup">กลุ่มแพ็กเกจ</label>
          <select class="select" id="pkgFilterGroup" data-pkg-filter="group">
            <option value="">ทุกกลุ่มแพ็กเกจ</option>
            ${PACKAGE_GROUPS.map((g) => `<option value="${escapeHtml(g)}" ${f.group === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label for="pkgFilterSort">เรียงลำดับ</label>
          <select class="select" id="pkgFilterSort" data-pkg-filter="sort">
            <option value="name_asc" ${f.sort === 'name_asc' ? 'selected' : ''}>ชื่อแพ็กเกจ (A-Z)</option>
            <option value="name_desc" ${f.sort === 'name_desc' ? 'selected' : ''}>ชื่อแพ็กเกจ (Z-A)</option>
            <option value="price_asc" ${f.sort === 'price_asc' ? 'selected' : ''}>ราคาต่อเดือน (ต่ำ → สูง)</option>
            <option value="price_desc" ${f.sort === 'price_desc' ? 'selected' : ''}>ราคาต่อเดือน (สูง → ต่ำ)</option>
            <option value="dl_desc" ${f.sort === 'dl_desc' ? 'selected' : ''}>Download Speed (สูง → ต่ำ)</option>
            <option value="ul_desc" ${f.sort === 'ul_desc' ? 'selected' : ''}>Upload Speed (สูง → ต่ำ)</option>
            <option value="mapping_desc" ${f.sort === 'mapping_desc' ? 'selected' : ''}>จำนวน Router Mapping (มาก → น้อย)</option>
          </select>
        </div>

        <div class="filter-field">
          <label>Download Speed</label>
          <select class="select" data-pkg-filter="downloadSpeed">
            <option value="">ทุกความเร็ว DL</option>
            <option value="2000+" ${f.downloadSpeed === '2000+' ? 'selected' : ''}>2000 Mbps ขึ้นไป</option>
            <option value="1000-1999" ${f.downloadSpeed === '1000-1999' ? 'selected' : ''}>1000 – 1999 Mbps</option>
            <option value="500-999" ${f.downloadSpeed === '500-999' ? 'selected' : ''}>500 – 999 Mbps</option>
            <option value="<500" ${f.downloadSpeed === '<500' ? 'selected' : ''}>ต่ำกว่า 500 Mbps</option>
          </select>
        </div>
        <div class="filter-field">
          <label>Upload Speed</label>
          <select class="select" data-pkg-filter="uploadSpeed">
            <option value="">ทุกความเร็ว UL</option>
            <option value="1000+" ${f.uploadSpeed === '1000+' ? 'selected' : ''}>1000 Mbps ขึ้นไป</option>
            <option value="500-999" ${f.uploadSpeed === '500-999' ? 'selected' : ''}>500 – 999 Mbps</option>
            <option value="<500" ${f.uploadSpeed === '<500' ? 'selected' : ''}>ต่ำกว่า 500 Mbps</option>
          </select>
        </div>
        <div class="filter-field">
          <label>ช่วงราคา (THB/เดือน)</label>
          <select class="select" data-pkg-filter="priceRange">
            <option value="">ทุกราคา</option>
            <option value="<500" ${f.priceRange === '<500' ? 'selected' : ''}>ต่ำกว่า 500 THB</option>
            <option value="500-899" ${f.priceRange === '500-899' ? 'selected' : ''}>500 – 899 THB</option>
            <option value="900-1299" ${f.priceRange === '900-1299' ? 'selected' : ''}>900 – 1,299 THB</option>
            <option value="1300+" ${f.priceRange === '1300+' ? 'selected' : ''}>1,300 THB ขึ้นไป</option>
          </select>
        </div>
        <div class="filter-field">
          <label>สัญญา (เดือน)</label>
          <select class="select" data-pkg-filter="contractMonths">
            <option value="">ทุกสัญญา</option>
            <option value="12" ${f.contractMonths === '12' ? 'selected' : ''}>12 เดือน</option>
            <option value="24" ${f.contractMonths === '24' ? 'selected' : ''}>24 เดือน</option>
          </select>
        </div>

        <div class="filter-field">
          <label>AIS PLAYBOX</label>
          <select class="select" data-pkg-filter="hasPlaybox">
            <option value="">ทั้งหมด</option>
            <option value="yes" ${f.hasPlaybox === 'yes' ? 'selected' : ''}>มี AIS PLAYBOX</option>
            <option value="no" ${f.hasPlaybox === 'no' ? 'selected' : ''}>ไม่มี AIS PLAYBOX</option>
          </select>
        </div>
        <div class="filter-field">
          <label>Mobile SIM / เน็ตมือถือ</label>
          <select class="select" data-pkg-filter="hasSim">
            <option value="">ทั้งหมด</option>
            <option value="yes" ${f.hasSim === 'yes' ? 'selected' : ''}>มี SIM</option>
            <option value="no" ${f.hasSim === 'no' ? 'selected' : ''}>ไม่มี SIM</option>
          </select>
        </div>
        <div class="filter-field">
          <label>BYOD &amp; ความบันเทิง</label>
          <select class="select" data-pkg-filter="isByod">
            <option value="">ทั้งหมด (รวม BYOD)</option>
            <option value="yes" ${f.isByod === 'yes' ? 'selected' : ''}>เฉพาะแพ็กเกจ BYOD</option>
            <option value="no" ${f.isByod === 'no' ? 'selected' : ''}>ไม่รวม BYOD</option>
          </select>
        </div>
        <div class="filter-field">
          <label>สถานะ Router Mapping</label>
          <select class="select" data-pkg-filter="mappingStatus">
            <option value="">ทุกสถานะ Mapping</option>
            ${MAPPING_STATUSES.map((st) => `<option value="${escapeHtml(st)}" ${f.mappingStatus === st ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="filter-footer">
        <div class="meta-line">
          <span>แสดง <strong class="mono">${results.length}</strong> จากทั้งหมด <strong class="mono">${idx.packages.length}</strong> แพ็กเกจ</span>
          <span class="meta-dot">·</span>
          <label class="form-check" style="font-size:12px">
            <input type="checkbox" data-pkg-filter-bool="hasEntertainment" ${f.hasEntertainment === 'yes' ? 'checked' : ''}>
            <span>เฉพาะที่มีความบันเทิง (HBO/Netflix/PLAY/GIGATV)</span>
          </label>
          <label class="form-check" style="font-size:12px">
            <input type="checkbox" data-pkg-filter-bool="hasMapping" ${f.hasMapping === 'yes' ? 'checked' : ''}>
            <span>เฉพาะที่มี Mapping แล้ว</span>
          </label>
        </div>
        <button type="button" class="btn btn-sm" id="btnClearPkgFilters">
          <i data-lucide="rotate-ccw" style="width:13px;height:13px"></i>
          ล้างตัวกรองทั้งหมด
        </button>
      </div>
    </section>

    ${(() => {
      const qSpeed = f.q ? resolveQuerySpeedMapping({
        query: f.q,
        packageMatches: results,
        mappingsByPkg: idx.mappingsByPkg,
        routers: idx.routers
      }) : null;
      const showQSpeed = Boolean(
        qSpeed && (qSpeed.mode === 'condo_low_speed' || qSpeed.mode === 'general_speed' || qSpeed.mode === 'fibrelan_exception')
      );
      return `
        ${showQSpeed ? renderSpeedMappingCard(qSpeed) : ''}
        <div class="pkg-list">
          ${results.length
            ? results.map(({ pkg }) => renderPackageCard(pkg, idx, f.q)).join('')
            : (showQSpeed
              ? ''
              : `<div class="empty-state">
                  <strong>ไม่พบแพ็กเกจที่ตรงตามเงื่อนไขตัวกรอง</strong>
                  <span>กด “ล้างตัวกรองทั้งหมด” เพื่อดูรายการแพ็กเกจทั้งหมด ${idx.packages.length} รายการ</span>
                </div>`)
          }
        </div>
      `;
    })()}
  `;
}

// =========================================================================
// VIEW 4: ROUTER SEARCH (SPECS + FULL ASSOCIATED PACKAGES)
// =========================================================================

function getFilteredRouters(idx) {
  const f = state.routerFilters;
  const list = [];

  for (const r of idx.routers) {
    if (f.brand && r.brand !== f.brand) continue;
    if (f.equipmentCategory && r.equipment_category !== f.equipmentCategory) continue;
    if (f.wifiGen && r.wifi_generation !== f.wifiGen) continue;
    if (f.wifiStandard && r.wifi_standard !== f.wifiStandard) continue;
    if (f.wifiClass) {
      if (f.wifiClass === '__unconfirmed__') {
        if (isNonWifiEquipment(r) || String(r.wifi_class || '').trim() !== '') continue;
      } else if (isNonWifiEquipment(r) || String(r.wifi_class || '').toLowerCase() !== f.wifiClass.toLowerCase()) {
        continue;
      }
    }
    if (f.frequencyBand && !String(r.frequency_band || '').toLowerCase().includes(f.frequencyBand.toLowerCase())) continue;
    if (f.meshSupport && r.mesh_support !== f.meshSupport) continue;
    if (f.meshStream && r.mesh_stream !== f.meshStream) continue;
    if (f.voipSupport && r.voip_support !== f.voipSupport) continue;
    if (f.eaiSupport && r.eai_support !== f.eaiSupport) continue;
    if (f.fttrSupport && r.fttr_support !== f.fttrSupport) continue;
    if (f.specStatus && r.specification_status !== f.specStatus) continue;

    const match = scoreRouterMatch(r, f.q);
    if (!match.matched) continue;
    const mappingCount = (idx.mappingsByRouter.get(r.router_id) || []).length;
    list.push({ router: r, score: match.score, mappingCount });
  }

  list.sort((a, b) => {
    if (f.q && a.score !== b.score) return b.score - a.score;
    switch (f.sort) {
      case 'model_asc': return a.router.model_original.localeCompare(b.router.model_original);
      case 'wifi_class': return String(a.router.wifi_class || 'ZZZ').localeCompare(String(b.router.wifi_class || 'ZZZ')) || a.router.model_original.localeCompare(b.router.model_original);
      case 'mapping_desc': return b.mappingCount - a.mappingCount || a.router.model_original.localeCompare(b.router.model_original);
      default: return a.router.brand.localeCompare(b.router.brand) || a.router.model_original.localeCompare(b.router.model_original);
    }
  });

  return list;
}

function renderRouterDetailContent(router, idx) {
  const allMaps = idx.mappingsByRouter.get(router.router_id) || [];
  const generalPkgs = idx.generalCompatiblePkgsByRouter?.get(router.router_id) || [];
  const effectiveTier = getRouterGeneralSpeedTier(router);
  const compatSummary = formatGeneralCompatibilityLabel(router.general_compatibility)
    || (effectiveTier === 'CONDO_LOW_SPEED'
      ? 'Condo / Low-Speed Package (<100 Mbps)'
      : effectiveTier === 'LTE_1000'
        ? 'General Package ≤1000 Mbps (ตามคลาส AX3000)'
        : effectiveTier === 'GT_1000'
          ? 'General Package >1000 Mbps (ตามคลาส AX5400)'
          : 'เฉพาะ Mapping ที่ระบุรุ่น');

  const filteredMaps = allMaps.filter((m) => {
    if (state.routerAssocStatusFilter !== 'all') {
      return m.mapping_status === state.routerAssocStatusFilter;
    }
    return state.showUnverifiedDefault || m.mapping_status !== 'Unverified';
  });

  const allCopyText = filteredMaps.map((m) => m.pkg.package_name_original).join('\n');

  return `
    <div class="card" style="margin-bottom:16px">
      <div class="card-header">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2 class="card-title" style="font-size:18px">${escapeHtml(router.brand)} ${escapeHtml(router.model_original)}</h2>
            ${routerWifiClassBadgeHtml(router)}
            ${routerCompatibilityBadgeHtml(router)}
            ${routerCapabilityChipsHtml(router)}
            ${statusBadgeHtml(router.specification_status)}
          </div>
          <div class="meta-line" style="margin-top:4px">
            <span class="mono">${escapeHtml(router.router_id)}</span>
            ${router.normalized_model_name ? `<span class="meta-dot">·</span><span>Normalized: ${escapeHtml(router.normalized_model_name)}</span>` : ''}
            ${router.model_aliases ? `<span class="meta-dot">·</span><span>Alias: ${escapeHtml(router.model_aliases)}</span>` : ''}
            ${router.hardware_revision ? `<span class="meta-dot">·</span><span>HW Rev: ${escapeHtml(router.hardware_revision)}</span>` : ''}
          </div>
        </div>
        <div class="page-actions">
          ${canEditCatalog() ? `
            <button type="button" class="btn btn-sm" data-open-router-modal="${escapeHtml(router.router_id)}">
              <i data-lucide="pencil" style="width:13px;height:13px"></i>
              แก้ไขสเปก
            </button>
            <button type="button" class="btn btn-sm btn-soft" data-open-mapping-modal="" data-preset-router="${escapeHtml(router.router_id)}">
              <i data-lucide="link-2" style="width:13px;height:13px"></i>
              + ผูกแพ็กเกจ
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card-body">
        ${allMaps.some((m) => m.is_exclusive || m.mapping_priority === 'EXCLUSIVE') ? `
          <div class="notice-banner notice-info" style="margin-bottom:14px">
            <i data-lucide="shield-check" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
            <div>
              <strong>Special / Exclusive Package Mapping (${allMaps.filter((m) => m.is_exclusive || m.mapping_priority === 'EXCLUSIVE').length} แพ็กเกจ · EXCLUSIVE / HIGHEST PRIORITY):</strong>
              ${escapeHtml(router.brand)} ${escapeHtml(router.model_original)} · ${escapeHtml([router.wifi_generation, router.wifi_class].filter(Boolean).join(' '))}${router.mesh_stream ? ` · MESH ${escapeHtml(router.mesh_stream)}` : ''}${router.eai_support === 'Yes' && router.voip_support === 'Yes' ? ' · eAI + VOIP' : ''} — ล็อกสิทธิ์เฉพาะรุ่น ห้ามใช้ AX3000 รุ่นอื่นหรือ General Fallback แทน (แสดงจำนวน Router เฉพาะแพ็กเกจที่มีหลักฐานชัดเจน ส่วนที่เหลือแสดง Unknown / Not Specified)
            </div>
          </div>
        ` : ''}
        ${hasRouterCaution(router) && router.specification_notes ? `
          <div class="notice-banner notice-warn" style="margin-bottom:14px">
            <i data-lucide="alert-triangle" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
            <div>
              <strong>ข้อควรระวัง / หมายเหตุสเปกรุ่นนี้:</strong> ${escapeHtml(router.specification_notes)}
            </div>
          </div>
        ` : ''}

        <!-- PART 1: Router Specifications -->
        <div style="font-size:12px;font-weight:700;color:var(--eq-muted);margin-bottom:10px">ส่วนที่ 1 — ข้อมูลจำเพาะของอุปกรณ์ (Equipment &amp; Router Specifications)</div>
        <div class="spec-grid">
          <div class="spec-cell"><div class="spec-cell-label">Brand</div>${specValueHtml(router.brand)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Model (Original)</div>${specValueHtml(router.model_original)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Normalized Model Name</div>${specValueHtml(router.normalized_model_name)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Equipment Category</div>${specValueHtml(router.equipment_category)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Generation</div>${isNonWifiEquipment(router) ? `<div class="spec-cell-val unconfirmed">Not Applicable (ONU/SFU)</div>` : specValueHtml(router.wifi_generation)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Standard</div>${isNonWifiEquipment(router) ? `<div class="spec-cell-val unconfirmed">Not Applicable (ONU/SFU)</div>` : specValueHtml(router.wifi_standard)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Class</div>${isNonWifiEquipment(router) ? `<div class="spec-cell-val unconfirmed">Not Applicable (ONU/SFU)</div>` : (String(router.wifi_class || '').trim() ? specValueHtml(router.wifi_class) : `<div class="spec-cell-val unconfirmed">Unknown / Awaiting Verification</div>`)}</div>
          <div class="spec-cell"><div class="spec-cell-label">General Package Compatibility</div><div class="spec-cell-val" style="color:${effectiveTier ? 'var(--eq-blue)' : 'var(--eq-muted)'}">${escapeHtml(compatSummary)}</div></div>
          <div class="spec-cell"><div class="spec-cell-label">MESH Stream</div>${specValueHtml(router.mesh_stream ? `MESH ${router.mesh_stream}` : (router.mesh_support === 'Yes' ? 'Yes (ยังไม่ระบุ Stream)' : router.mesh_support))}</div>
          <div class="spec-cell"><div class="spec-cell-label">VOIP / eAI Support</div><div class="spec-cell-val">VOIP: ${escapeHtml(router.voip_support || 'Unverified')} · eAI: ${escapeHtml(router.eai_support || 'Unverified')}</div></div>
          <div class="spec-cell"><div class="spec-cell-label">ONU / SFU Type</div>${specValueHtml(router.onu_sfu_type || (isNonWifiEquipment(router) ? router.equipment_category : 'ไม่ใช่อุปกรณ์ ONU/SFU แยก'))}</div>
          <div class="spec-cell"><div class="spec-cell-label">WAN Port Speed</div>${specValueHtml(router.wan_port_speed)}</div>
          <div class="spec-cell"><div class="spec-cell-label">LAN Port Speed</div>${specValueHtml(router.lan_port_speed)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Frequency Band</div>${specValueHtml(router.frequency_band)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Speed</div>${specValueHtml(router.wifi_speed)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Ethernet Ports</div>${specValueHtml(router.ethernet_ports)}</div>
          <div class="spec-cell"><div class="spec-cell-label">USB Ports</div>${specValueHtml(router.usb_ports)}</div>
          <div class="spec-cell"><div class="spec-cell-label">Router Type / HW Rev</div><div class="spec-cell-val">${escapeHtml(router.router_type || 'ยังไม่ยืนยัน')}${router.hardware_revision ? ` · ${escapeHtml(router.hardware_revision)}` : ''}</div></div>
          <div class="spec-cell"><div class="spec-cell-label">Mesh / FTTR Support</div><div class="spec-cell-val">Mesh: ${escapeHtml(router.mesh_support || 'Unverified')} · FTTR: ${escapeHtml(router.fttr_support || 'Unverified')}</div></div>
        </div>

        <div class="meta-line" style="margin-top:12px;padding-top:10px;border-top:1px solid var(--eq-border)">
          <span><strong>แหล่งข้อมูลอ้างอิง:</strong> ${escapeHtml(router.specification_source || 'ยังไม่มีข้อมูลยืนยัน')}</span>
          ${router.specification_notes && !hasRouterCaution(router) ? `<span class="meta-dot">·</span><span><strong>หมายเหตุ:</strong> ${escapeHtml(router.specification_notes)}</span>` : ''}
        </div>
      </div>
    </div>

    <!-- PART 2: Associated Packages (Explicit Mapping) -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">
            <i data-lucide="package-check" style="width:16px;height:16px;color:var(--eq-blue)"></i>
            ส่วนที่ 2 — แพ็กเกจที่มี Explicit Mapping กับ Router รุ่นนี้ (${filteredMaps.length}/${allMaps.length} รายการ)
          </h2>
        </div>
        <div class="page-actions">
          <select class="select" id="routerAssocStatusSelect" style="width:auto;height:30px;font-size:12px">
            <option value="all" ${state.routerAssocStatusFilter === 'all' ? 'selected' : ''}>ทุกสถานะ (${allMaps.length})</option>
            <option value="Confirmed" ${state.routerAssocStatusFilter === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
            <option value="Family Level" ${state.routerAssocStatusFilter === 'Family Level' ? 'selected' : ''}>Family Level</option>
            <option value="Unverified" ${state.routerAssocStatusFilter === 'Unverified' ? 'selected' : ''}>Unverified</option>
            <option value="Conflict" ${state.routerAssocStatusFilter === 'Conflict' ? 'selected' : ''}>Conflict</option>
          </select>
          ${filteredMaps.length ? `
            <button type="button" class="btn btn-sm btn-primary" data-copy="${escapeHtml(allCopyText)}" data-copy-label="รายชื่อแพ็กเกจทั้งหมด (${filteredMaps.length} รายการ)">
              <i data-lucide="copy-check" style="width:13px;height:13px"></i>
              Copy All Package Names (${filteredMaps.length})
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card-body">
        ${filteredMaps.length
          ? `<div style="display:flex;flex-direction:column;gap:10px">
              ${filteredMaps.map((m) => `
                <div class="assoc-pkg-item">
                  <div class="assoc-pkg-head">
                    <div style="min-width:0;flex:1">
                      <div class="pkg-full-name">${escapeHtml(m.pkg.package_name_original)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap">
                      <button type="button" class="btn btn-xs" data-copy="${escapeHtml(m.pkg.package_name_original)}" data-copy-label="ชื่อแพ็กเกจเต็ม">
                        <i data-lucide="copy" style="width:12px;height:12px"></i>
                        Copy Package Name
                      </button>
                      <button type="button" class="btn btn-xs btn-soft" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">
                        View Package Detail
                      </button>
                    </div>
                  </div>
                  <div class="meta-line">
                    ${statusBadgeHtml(m.mapping_status)}
                    ${mappingPriorityBadgeHtml(m)}
                    ${mappingTypeBadgeHtml(m.mapping_type)}
                    <span>ขอบเขต: <strong>${escapeHtml(m.mapping_scope)}</strong></span>
                    <span class="meta-dot">·</span>
                    <span>บทบาท: <strong>${escapeHtml(m.role)}</strong> · จำนวน: <strong class="mono">${escapeHtml(formatMappingQuantity(m))}</strong></span>
                    <span class="meta-dot">·</span>
                    <span>${escapeHtml(m.pkg.package_group)}</span>
                    <span class="meta-dot">·</span>
                    <span class="mono">${escapeHtml(speedDisplay(m.pkg))}</span>
                    <span class="meta-dot">·</span>
                    <span class="mono">${escapeHtml(priceDisplay(m.pkg))}</span>
                    ${m.source_url ? `<span class="meta-dot">·</span>${sourceLinkHtml(m.source_url, 'Source URL')}` : ''}
                  </div>
                  ${m.mapping_notes ? `<div style="font-size:12px;color:var(--eq-muted)">หมายเหตุความสัมพันธ์: ${escapeHtml(m.mapping_notes)}</div>` : ''}
                </div>
              `).join('')}
            </div>`
          : `<div class="empty-state">
              <strong>ยังไม่มีข้อมูล Explicit Mapping เฉพาะแพ็กเกจสำหรับ Router รุ่นนี้</strong>
              <span>${generalPkgs.length ? `ดูรายการแพ็กเกจทั่วไปที่รองรับตามกฎ General Compatibility (${generalPkgs.length} แพ็กเกจ) ในส่วนที่ 3 ด้านล่าง` : 'ระบบจะไม่เดาหรือสร้างความสัมพันธ์โดยไม่มีหลักฐานอ้างอิง · สามารถกด “+ ผูกแพ็กเกจ” เมื่อมีเอกสารยืนยันจากผู้ให้บริการ'}</span>
            </div>`
        }
      </div>
    </div>

    ${renderGeneralCompatiblePackagesSection(router, generalPkgs, { previewLimit: 0, cardMode: true })}
  `;
}

function renderRouterSearch(idx) {
  const f = state.routerFilters;
  const results = getFilteredRouters(idx);
  const brands = Array.from(new Set(idx.routers.map((r) => r.brand).filter(Boolean))).sort();
  const gens = Array.from(new Set(idx.routers.map((r) => r.wifi_generation).filter(Boolean))).sort();
  const stds = Array.from(new Set(idx.routers.map((r) => r.wifi_standard).filter(Boolean))).sort();

  let activeRouter = results.find((x) => x.router.router_id === state.selectedRouterId)?.router;
  if (!activeRouter && results.length) {
    activeRouter = results[0].router;
    state.selectedRouterId = activeRouter.router_id;
  }

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">ค้นหา Router (Router Model Search)</h1>
        <p class="page-subtitle">ค้นหาด้วยรุ่น Router หรือ Alias เช่น HG8145X6, HG8145B7N, T632AN, OptiXstar F30 — แสดงสเปกจริงและแพ็กเกจทั้งหมดที่เกี่ยวข้อง</p>
      </div>
      <div class="page-actions">
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-router-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่มรุ่น Router ใหม่
          </button>
        ` : ''}
      </div>
    </div>

    <section class="filter-panel">
      <div class="filter-grid">
        <div class="filter-field" style="grid-column:span 2">
          <label for="routerFilterQ">ค้นหารุ่น Router / Alias / Wi-Fi Class / VOIP / eAI / 4x4 / ONU-SFU</label>
          <input type="text" class="input" id="routerFilterQ" data-router-filter="q" value="${escapeHtml(f.q)}" placeholder="เช่น AX5400, AX3000, BE3600, HG8145X6N, VOIP, eAI, 4x4, 2x2, SFU, FTTR...">
        </div>
        <div class="filter-field">
          <label>ยี่ห้อ (Brand)</label>
          <select class="select" data-router-filter="brand">
            <option value="">ทุกยี่ห้อ</option>
            ${brands.map((b) => `<option value="${escapeHtml(b)}" ${f.brand === b ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label>ประเภทอุปกรณ์ (Equipment Category)</label>
          <select class="select" data-router-filter="equipmentCategory">
            <option value="">ทุกประเภทอุปกรณ์</option>
            ${EQUIPMENT_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${f.equipmentCategory === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>

        <div class="filter-field">
          <label>Wi-Fi Generation</label>
          <select class="select" data-router-filter="wifiGen">
            <option value="">ทุก Generation</option>
            ${gens.map((g) => `<option value="${escapeHtml(g)}" ${f.wifiGen === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label>Wi-Fi Class</label>
          <select class="select" data-router-filter="wifiClass">
            <option value="">ทุก Wi-Fi Class</option>
            ${idx.wifiStandards.map((w) => `<option value="${escapeHtml(w.wifi_class)}" ${f.wifiClass === w.wifi_class ? 'selected' : ''}>${escapeHtml(w.wifi_class)}</option>`).join('')}
            <option value="__unconfirmed__" ${f.wifiClass === '__unconfirmed__' ? 'selected' : ''}>Unknown / Awaiting Verification</option>
          </select>
        </div>
        <div class="filter-field">
          <label>MESH Stream</label>
          <select class="select" data-router-filter="meshStream">
            <option value="">ทั้งหมด</option>
            ${MESH_STREAMS.filter(Boolean).map((ms) => `<option value="${escapeHtml(ms)}" ${f.meshStream === ms ? 'selected' : ''}>MESH ${escapeHtml(ms)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label>สถานะการยืนยันสเปก</label>
          <select class="select" data-router-filter="specStatus">
            <option value="">ทุกสถานะ</option>
            ${SPEC_STATUSES.map((s) => `<option value="${escapeHtml(s)}" ${f.specStatus === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
          </select>
        </div>

        <div class="filter-field">
          <label>VOIP Support</label>
          <select class="select" data-router-filter="voipSupport">
            <option value="">ทั้งหมด</option>
            <option value="Yes" ${f.voipSupport === 'Yes' ? 'selected' : ''}>VOIP: Yes</option>
            <option value="No" ${f.voipSupport === 'No' ? 'selected' : ''}>VOIP: No</option>
            <option value="Unverified" ${f.voipSupport === 'Unverified' ? 'selected' : ''}>VOIP: Unverified</option>
          </select>
        </div>
        <div class="filter-field">
          <label>eAI Support</label>
          <select class="select" data-router-filter="eaiSupport">
            <option value="">ทั้งหมด</option>
            <option value="Yes" ${f.eaiSupport === 'Yes' ? 'selected' : ''}>eAI: Yes</option>
            <option value="No" ${f.eaiSupport === 'No' ? 'selected' : ''}>eAI: No</option>
            <option value="Unverified" ${f.eaiSupport === 'Unverified' ? 'selected' : ''}>eAI: Unverified</option>
          </select>
        </div>
        <div class="filter-field">
          <label>เรียงลำดับ</label>
          <select class="select" data-router-filter="sort">
            <option value="brand_asc" ${f.sort === 'brand_asc' ? 'selected' : ''}>ยี่ห้อ &amp; รุ่น (A-Z)</option>
            <option value="model_asc" ${f.sort === 'model_asc' ? 'selected' : ''}>ชื่อรุ่น (A-Z)</option>
            <option value="wifi_class" ${f.sort === 'wifi_class' ? 'selected' : ''}>Wi-Fi Class</option>
            <option value="mapping_desc" ${f.sort === 'mapping_desc' ? 'selected' : ''}>จำนวนแพ็กเกจที่ผูก (มาก → น้อย)</option>
          </select>
        </div>
        <div class="filter-field" style="justify-content:flex-end">
          <button type="button" class="btn btn-sm" id="btnClearRouterFilters" style="height:36px">
            <i data-lucide="rotate-ccw" style="width:13px;height:13px"></i>
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      </div>
    </section>

    <section class="router-split">
      <!-- Left Rail -->
      <div class="router-rail">
        <div style="padding:11px 14px;border-bottom:1px solid var(--eq-border);font-size:12px;font-weight:700;color:var(--eq-muted);display:flex;justify-content:space-between">
          <span>รายชื่อรุ่นอุปกรณ์</span>
          <span class="mono">${results.length} รุ่น</span>
        </div>
        ${results.length
          ? results.map(({ router: r, mappingCount }) => {
              const genCount = (idx.generalCompatiblePkgsByRouter?.get(r.router_id) || []).length;
              return `
              <button type="button" class="router-rail-item ${activeRouter && activeRouter.router_id === r.router_id ? 'active' : ''}" data-select-router="${escapeHtml(r.router_id)}">
                <div class="router-rail-head">
                  <span class="router-rail-model">${f.q ? highlightMatch(`${r.brand} ${r.model_original}`, f.q) : escapeHtml(`${r.brand} ${r.model_original}`)}</span>
                  <span class="mono" style="font-size:11.5px;color:var(--eq-blue);font-weight:700">${mappingCount}${genCount ? ` + ${genCount}` : ''} โปร</span>
                </div>
                <div class="meta-line" style="font-size:11.5px">
                  <span>${escapeHtml(isNonWifiEquipment(r) ? `${r.equipment_category} (Non-WiFi)` : (r.wifi_class || 'Unknown / Awaiting'))}</span>
                  ${r.general_compatibility === 'CONDO_LOW_SPEED' ? `<span class="meta-dot">·</span><span style="color:var(--eq-blue);font-weight:600">Condo / &lt;100M</span>` : ''}
                  ${r.general_compatibility === 'LTE_1000' ? `<span class="meta-dot">·</span><span style="color:var(--eq-ok);font-weight:600">≤1000 Mbps</span>` : ''}
                  ${r.mesh_stream ? `<span class="meta-dot">·</span><span>${escapeHtml(r.mesh_stream)}</span>` : ''}
                  ${r.voip_support === 'Yes' ? `<span class="meta-dot">·</span><span>VOIP</span>` : ''}
                  ${r.eai_support === 'Yes' ? `<span class="meta-dot">·</span><span>eAI</span>` : ''}
                  <span class="meta-dot">·</span>
                  <span>${escapeHtml(r.equipment_category || 'Wi-Fi Router')}</span>
                </div>
              </button>
            `;
            }).join('')
          : `<div style="padding:24px 16px;text-align:center;color:var(--eq-muted);font-size:13px">ไม่พบรุ่น Router ที่ตรงตามตัวกรอง</div>`
        }
      </div>

      <!-- Right Detail Panel -->
      <div>
        ${activeRouter
          ? renderRouterDetailContent(activeRouter, idx)
          : `<div class="empty-state"><strong>เลือกรุ่น Router จากรายการด้านซ้ายเพื่อดูสเปกและแพ็กเกจทั้งหมด</strong></div>`
        }
      </div>
    </section>
  `;
}

// =========================================================================
// VIEW 5: WI-FI CLASS SEARCH (GROUPED BY BRAND + FULL PACKAGE NAMES)
// =========================================================================

function renderWifiClassSearch(idx) {
  const selected = state.selectedWifiClass || 'AX3000';
  const unconfirmedRouters = idx.routers.filter((r) =>
    !isNonWifiEquipment(r)
    && (!String(r.wifi_class || '').trim()
      || r.specification_status === 'Pending Verification'
      || r.specification_status === 'Incomplete')
  );
  const onuSfuDevices = idx.routers.filter((r) => isNonWifiEquipment(r));

  const activeRouters = selected === '__unconfirmed__'
    ? unconfirmedRouters
    : selected === '__onu_sfu__'
      ? onuSfuDevices
      : idx.routers.filter((r) => !isNonWifiEquipment(r) && String(r.wifi_class || '').toLowerCase() === selected.toLowerCase());

  const classOnlyMaps = selected === '__unconfirmed__'
    ? []
    : idx.resolvedMappings.filter((m) =>
        m.router_id === MODEL_NOT_SPECIFIED_ID
        && String(m.wifi_class_override || '').toLowerCase() === selected.toLowerCase()
        && (state.showUnverifiedDefault || m.mapping_status !== 'Unverified')
      );

  const activeStd = idx.wifiStandards.find((w) => w.wifi_class.toLowerCase() === selected.toLowerCase());

  // Group by Brand
  const byBrand = new Map();
  for (const r of activeRouters) {
    const b = r.brand || 'ไม่ระบุ';
    if (!byBrand.has(b)) byBrand.set(b, []);
    byBrand.get(b).push(r);
  }
  const brandOrder = ['Huawei', 'ZTE', 'T3', 'FiberHome', 'TP-Link', 'Humax', 'Linksys'];
  const sortedBrands = Array.from(byBrand.entries()).sort((a, b) => {
    const ia = brandOrder.indexOf(a[0]);
    const ib = brandOrder.indexOf(b[0]);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a[0].localeCompare(b[0]);
  });

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">ค้นหาตาม Wi-Fi Class</h1>
        <p class="page-subtitle">เลือกมาตรฐาน Wi-Fi Class เพื่อดูรุ่น Router แยกตามยี่ห้อ และแพ็กเกจที่ยืนยันเฉพาะ Wi-Fi Class (Model Not Specified)</p>
      </div>
      <div class="page-actions">
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-wifi-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่ม Wi-Fi Class ใหม่
          </button>
        ` : ''}
      </div>
    </div>

    <section class="wifi-selector-grid">
      ${idx.wifiStandards.map((w) => {
        const cnt = idx.routers.filter((r) => !isNonWifiEquipment(r) && String(r.wifi_class || '').toLowerCase() === w.wifi_class.toLowerCase()).length;
        const classOnlyCnt = idx.resolvedMappings.filter((m) =>
          m.router_id === MODEL_NOT_SPECIFIED_ID
          && String(m.wifi_class_override || '').toLowerCase() === w.wifi_class.toLowerCase()
        ).length;
        const isAct = selected.toLowerCase() === w.wifi_class.toLowerCase();
        return `
          <button type="button" class="wifi-class-btn ${isAct ? 'active' : ''}" data-select-wifi="${escapeHtml(w.wifi_class)}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <span class="wifi-class-name">${escapeHtml(w.wifi_class)}</span>
              <span class="mono" style="font-size:12px;font-weight:700;color:var(--eq-blue)">${cnt} รุ่น${classOnlyCnt ? ` · +${classOnlyCnt} โปร` : ''}</span>
            </div>
            <div class="meta-line" style="margin-top:4px;font-size:11.5px">
              <span>${escapeHtml(w.wifi_generation)}</span>
              <span class="meta-dot">·</span>
              <span>${escapeHtml(w.wifi_standard)}</span>
            </div>
          </button>
        `;
      }).join('')}
      <button type="button" class="wifi-class-btn ${selected === '__unconfirmed__' ? 'active' : ''}" data-select-wifi="__unconfirmed__">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span class="wifi-class-name" style="font-size:14.5px">Unknown / Awaiting Verification</span>
          <span class="mono" style="font-size:12px;font-weight:700;color:var(--eq-warn)">${unconfirmedRouters.length} รุ่น</span>
        </div>
        <div class="meta-line" style="margin-top:4px;font-size:11.5px">รุ่นที่รอยืนยัน Wi-Fi Class (ไม่รวม ONU/SFU)</div>
      </button>
      <button type="button" class="wifi-class-btn ${selected === '__onu_sfu__' ? 'active' : ''}" data-select-wifi="__onu_sfu__">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span class="wifi-class-name" style="font-size:14.5px">ONU / SFU (Non-WiFi)</span>
          <span class="mono" style="font-size:12px;font-weight:700;color:var(--eq-muted)">${onuSfuDevices.length} รุ่น</span>
        </div>
        <div class="meta-line" style="margin-top:4px;font-size:11.5px">แยกออกจาก Wi-Fi Router (เช่น SFU HPA11)</div>
      </button>
    </section>

    ${activeStd ? `
      <div class="notice-banner notice-info" style="margin-bottom:16px">
        <i data-lucide="wifi" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
        <div>
          <strong>${escapeHtml(activeStd.wifi_class)}</strong> (${escapeHtml(activeStd.wifi_generation)} · ${escapeHtml(activeStd.wifi_standard)} · ${escapeHtml(activeStd.frequency_band)}) — ${escapeHtml(activeStd.description || '')}
        </div>
      </div>
    ` : selected === '__onu_sfu__' ? `
      <div class="notice-banner notice-info" style="margin-bottom:16px">
        <i data-lucide="cpu" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
        <div>
          <strong>อุปกรณ์ ONU / SFU (Non-WiFi Equipment)</strong> — แยกประเภทออกจาก Wi-Fi Router อย่างชัดเจนและไม่นับรวมใน AX5400 / AX3000 หรือ Wi-Fi Class ใด ๆ
        </div>
      </div>
    ` : `
      <div class="notice-banner notice-warn" style="margin-bottom:16px">
        <i data-lucide="alert-triangle" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
        <div>
          <strong>Unknown / Awaiting Verification</strong> — กลุ่มอุปกรณ์ที่ยังไม่มีหลักฐานยืนยัน Wi-Fi Class แน่นอน (เช่น V261A-20, K251S-11, G1611-3BB, OptiXstar F30, T632AN) ระบบจะไม่เดา Wi-Fi Class
        </div>
      </div>
    `}

    ${classOnlyMaps.length ? `
      <section class="brand-section">
        <h2 class="brand-section-title">
          <i data-lucide="shield-check" style="width:16px;height:16px;color:var(--eq-info)"></i>
          แพ็กเกจที่ยืนยันเฉพาะ Wi-Fi Class ${escapeHtml(selected)} — Model Not Specified
          <span class="mono" style="font-size:12.5px;color:var(--eq-muted);font-weight:600">(${classOnlyMaps.length} แพ็กเกจ)</span>
        </h2>
        <div class="notice-banner notice-info" style="margin-bottom:12px;font-size:12.5px">
          <i data-lucide="info" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
          <span><strong>ยืนยัน Wi-Fi Class ได้ แต่ยังไม่สามารถยืนยัน Hardware Model</strong> — แพ็กเกจกลุ่มนี้ระบุเฉพาะมาตรฐาน Wi-Fi Class บนหน้าโปรโมชันทางการ รุ่นฮาร์ดแวร์จริงขึ้นอยู่กับสต็อกและพื้นที่ให้บริการ</span>
        </div>
        <div class="pkg-list">
          ${classOnlyMaps.map((m) => `
            <div class="pkg-router-row" style="background:var(--eq-surface);padding:12px 14px">
              <div style="flex:1;min-width:0">
                <div class="pkg-full-name" style="font-size:13.5px">${escapeHtml(m.pkg.package_name_original)}</div>
                <div class="meta-line" style="font-size:11.5px;margin-top:4px">
                  ${statusBadgeHtml(m.mapping_status)}
                  ${mappingTypeBadgeHtml(m.mapping_type)}
                  <span>ขอบเขต: <strong>${escapeHtml(m.mapping_scope)}</strong></span>
                  <span class="meta-dot">·</span>
                  <span class="mono">${escapeHtml(m.wifi_generation_override || '')} ${escapeHtml(m.wifi_class_override || '')} · จำนวน: ${escapeHtml(formatMappingQuantity(m))}</span>
                  ${m.source_url ? `<span class="meta-dot">·</span>${sourceLinkHtml(m.source_url, m.source || 'Source URL')}` : ''}
                </div>
                ${m.evidence_description ? `<div style="font-size:11.5px;color:var(--eq-muted);margin-top:4px">${escapeHtml(m.evidence_description)}</div>` : ''}
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                <button type="button" class="btn btn-xs" data-copy="${escapeHtml(m.pkg.package_name_original)}" data-copy-label="ชื่อแพ็กเกจ">คัดลอก</button>
                <button type="button" class="btn btn-xs btn-soft" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">ดูแพ็กเกจ</button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    ` : ''}

    ${sortedBrands.length
      ? sortedBrands.map(([brand, routers]) => `
          <section class="brand-section">
            <h2 class="brand-section-title">
              <i data-lucide="building-2" style="width:16px;height:16px;color:var(--eq-blue)"></i>
              ${escapeHtml(brand)}
              <span class="mono" style="font-size:12.5px;color:var(--eq-muted);font-weight:600">(${routers.length} รุ่น)</span>
            </h2>
            <div class="wifi-router-grid">
              ${routers.map((r) => {
                const maps = (idx.mappingsByRouter.get(r.router_id) || [])
                  .filter((m) => state.showUnverifiedDefault || m.mapping_status !== 'Unverified');
                const generalPkgs = idx.generalCompatiblePkgsByRouter?.get(r.router_id) || [];
                const copyAll = maps.map((m) => m.pkg.package_name_original).join('\n');
                return `
                  <article class="pkg-card">
                    <div class="pkg-card-top">
                      <div style="min-width:0">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                          <span class="pkg-full-name" style="font-size:15.5px">${escapeHtml(r.brand)} ${escapeHtml(r.model_original)}</span>
                          ${routerWifiClassBadgeHtml(r)}
                          ${routerCompatibilityBadgeHtml(r)}
                          ${routerCapabilityChipsHtml(r)}
                          ${statusBadgeHtml(r.specification_status)}
                        </div>
                        <div class="meta-line" style="font-size:12px">
                          <span>${escapeHtml(r.router_type || 'ยังไม่ยืนยันประเภท')}</span>
                          <span class="meta-dot">·</span>
                          <span>${escapeHtml(r.ethernet_ports || 'ยังไม่ยืนยันพอร์ต')}</span>
                        </div>
                      </div>
                      <div class="pkg-card-actions">
                        <button type="button" class="btn btn-xs btn-soft" data-jump-router="${escapeHtml(r.router_id)}">ดูสเปกเต็ม</button>
                      </div>
                    </div>

                    ${hasRouterCaution(r) && r.specification_notes ? `
                      <div class="notice-banner notice-warn" style="margin-bottom:10px;font-size:12px">
                        <i data-lucide="alert-triangle" style="width:14px;height:14px;flex-shrink:0;margin-top:2px"></i>
                        <span>${escapeHtml(r.specification_notes)}</span>
                      </div>
                    ` : ''}

                    <div style="border-top:1px dashed var(--eq-border);padding-top:10px;margin-top:6px">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
                        <span style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">แพ็กเกจที่มี Explicit Mapping (${maps.length} รายการ)</span>
                        ${maps.length ? `<button type="button" class="btn btn-xs" data-copy="${escapeHtml(copyAll)}" data-copy-label="รายชื่อแพ็กเกจ (${maps.length} รายการ)">คัดลอกทั้งหมด</button>` : ''}
                      </div>
                      ${maps.length
                        ? `<div style="display:flex;flex-direction:column;gap:6px">
                            ${maps.map((m) => {
                              const isGroupLevel = m.mapping_scope === 'Package Group' || m.mapping_status === 'Family Level';
                              return `
                                <div class="pkg-router-row">
                                  <div style="flex:1;min-width:0">
                                    <div class="pkg-full-name" style="font-size:13px">${escapeHtml(m.pkg.package_name_original)}</div>
                                    <div style="margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                                      ${statusBadgeHtml(m.mapping_status)}
                                      ${mappingPriorityBadgeHtml(m)}
                                      ${mappingTypeBadgeHtml(m.mapping_type)}
                                      <span style="font-size:11px;color:var(--eq-muted)">${escapeHtml(m.mapping_scope)}${isGroupLevel ? ' (ระดับกลุ่ม)' : ''} · ${escapeHtml(m.role)} · จำนวน: ${escapeHtml(formatMappingQuantity(m))}</span>
                                    </div>
                                  </div>
                                  <button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">ดู</button>
                                </div>
                              `;
                            }).join('')}
                          </div>`
                        : `<div style="font-size:12.5px;color:var(--eq-muted)">ยังไม่มี Explicit Mapping เฉพาะแพ็กเกจสำหรับ Router รุ่นนี้</div>`
                      }
                      ${renderGeneralCompatiblePackagesSection(r, generalPkgs, { previewLimit: 5 })}
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </section>
        `).join('')
      : (classOnlyMaps.length ? '' : `<div class="empty-state"><strong>ไม่พบรุ่น Router ใน Wi-Fi Class “${escapeHtml(selected)}”</strong></div>`)
    }
  `;
}

// =========================================================================
// VIEW 6: PACKAGE MASTER (CRUD + DUPLICATE DETECTION)
// =========================================================================

function renderPackageMaster(idx) {
  const { exactDupIds, nearDupIds } = detectDuplicatePackages(idx.packages);
  const q = state.masterPkgQuery;

  const filtered = idx.packages.filter((p) => {
    if (state.masterPkgShowDupOnly && !exactDupIds.has(p.package_id) && !nearDupIds.has(p.package_id)) return false;
    return scorePackageMatch(p, q).matched;
  }).sort((a, b) => a.package_name_original.localeCompare(b.package_name_original));

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Package Master (${idx.packages.length} รายการ)</h1>
        <p class="page-subtitle">จัดการตารางแพ็กเกจหลัก (เพิ่ม / แก้ไข / ลบพร้อมแจ้งเตือนผลกระทบ Mapping / ตรวจจับชื่อซ้ำ)</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn" data-export-csv="packages">
          <i data-lucide="file-spreadsheet" style="width:14px;height:14px"></i>
          Export CSV
        </button>
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-pkg-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่มแพ็กเกจใหม่
          </button>
        ` : ''}
      </div>
    </div>

    ${(exactDupIds.size || nearDupIds.size) ? `
      <div class="notice-banner notice-warn" style="margin-bottom:14px;justify-content:space-between;align-items:center;flex-wrap:wrap">
        <div>
          <strong>Duplicate Detection:</strong> พบชื่อซ้ำตรงกัน <b>${exactDupIds.size}</b> รายการ · ชื่อใกล้เคียงกัน <b>${nearDupIds.size}</b> รายการ (ระบบไม่รวมรายการให้อัตโนมัติเพื่อรักษาความครบถ้วน)
        </div>
        <button type="button" class="btn btn-xs" id="btnToggleDupOnly">
          ${state.masterPkgShowDupOnly ? 'แสดงทั้งหมด' : 'กรองเฉพาะรายการซ้ำ/ใกล้เคียง'}
        </button>
      </div>
    ` : `
      <div class="notice-banner notice-ok" style="margin-bottom:14px">
        <i data-lucide="check-circle-2" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
        <span><strong>Duplicate Detection:</strong> ไม่พบชื่อแพ็กเกจซ้ำตรงกันในตาราง Package Master</span>
      </div>
    `}

    <div class="card">
      <div class="card-header">
        <input type="text" class="input" id="masterPkgSearch" value="${escapeHtml(q)}" placeholder="ค้นหาใน Package Master (ชื่อเต็ม, ID, กลุ่ม)..." style="max-width:440px">
        <span class="mono" style="font-size:12px;color:var(--eq-muted)">แสดง ${filtered.length} / ${idx.packages.length} รายการ</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="min-width:340px">ชื่อแพ็กเกจต้นฉบับ (package_name_original)</th>
              <th>กลุ่มแพ็กเกจ</th>
              <th>ความเร็ว / ราคา</th>
              <th>สถานะ</th>
              <th>Mapping</th>
              <th style="text-align:right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((p) => {
              const mapCnt = (idx.mappingsByPkg.get(p.package_id) || []).length;
              const dupTag = exactDupIds.has(p.package_id)
                ? `<span class="status-tag status-purge">Exact Dup</span>`
                : nearDupIds.has(p.package_id)
                  ? `<span class="status-tag status-unverified">Near Match</span>`
                  : '';
              return `
                <tr>
                  <td>
                    <div class="pkg-full-name" style="font-size:13.5px">${escapeHtml(p.package_name_original)}</div>
                    <div class="meta-line" style="font-size:11.5px;margin-top:3px">
                      <span class="mono">${escapeHtml(p.package_id)}</span>
                      ${dupTag}
                      ${p._isOverridden ? `<span class="status-tag status-family">Edited</span>` : ''}
                    </div>
                  </td>
                  <td style="font-size:12.5px;color:var(--eq-text-2)">${escapeHtml(p.package_group)}</td>
                  <td class="mono" style="font-size:12px;white-space:nowrap">
                    <div>${escapeHtml(speedDisplay(p))}</div>
                    <div style="color:var(--eq-muted)">${escapeHtml(priceDisplay(p))} · ${escapeHtml(contractDisplay(p))}</div>
                  </td>
                  <td>${statusBadgeHtml(p.is_byod ? 'BYOD' : p.package_status)}</td>
                  <td class="mono" style="font-weight:700">${p.is_byod ? 'BYOD' : `${mapCnt} รุ่น`}</td>
                  <td style="text-align:right;white-space:nowrap">
                    <button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(p.package_id)}">ดู</button>
                    ${canEditCatalog() ? `
                      <button type="button" class="btn btn-xs" data-open-pkg-modal="${escapeHtml(p.package_id)}">แก้ไข</button>
                      ${p._isBaseline && p._isOverridden ? `<button type="button" class="btn btn-xs" data-restore-record="packages" data-id="${escapeHtml(p.package_id)}">คืนค่า</button>` : ''}
                      <button type="button" class="btn btn-xs btn-danger" data-confirm-delete="package" data-id="${escapeHtml(p.package_id)}" data-label="${escapeHtml(p.package_name_original)}">ลบ</button>
                    ` : ''}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// =========================================================================
// VIEW 7: ROUTER MASTER (CRUD + ALIAS + LEGACY SERVICE ONTOP)
// =========================================================================

function renderRouterMaster(idx) {
  const q = state.masterRouterQuery;
  const brandFilter = state.masterRouterBrand;
  const brands = Array.from(new Set(idx.routers.map((r) => r.brand).filter(Boolean))).sort();

  const filtered = idx.routers.filter((r) => {
    if (brandFilter && r.brand !== brandFilter) return false;
    return scoreRouterMatch(r, q).matched;
  }).sort((a, b) => a.brand.localeCompare(b.brand) || a.model_original.localeCompare(b.model_original));

  const serviceDevices = getServiceDevices();

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Router Master (${idx.routers.length} รุ่น)</h1>
        <p class="page-subtitle">จัดการตารางอุปกรณ์ Router ทั้งหมด (Model, Alias, Hardware Revision, Wi-Fi Class และสถานะการยืนยันสเปก)</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn" data-export-csv="routers">
          <i data-lucide="file-spreadsheet" style="width:14px;height:14px"></i>
          Export CSV
        </button>
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-router-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่มรุ่น Router ใหม่
          </button>
        ` : ''}
      </div>
    </div>

    <div class="card" style="margin-bottom:18px">
      <div class="card-header">
        <div style="display:flex;gap:10px;flex-wrap:wrap;flex:1">
          <input type="text" class="input" id="masterRouterSearch" value="${escapeHtml(q)}" placeholder="ค้นหารุ่น Router, Alias, พอร์ต, หมายเหตุ..." style="max-width:360px">
          <select class="select" id="masterRouterBrand" style="width:190px">
            <option value="">ทุกยี่ห้อ</option>
            ${brands.map((b) => `<option value="${escapeHtml(b)}" ${brandFilter === b ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('')}
          </select>
        </div>
        <span class="mono" style="font-size:12px;color:var(--eq-muted)">แสดง ${filtered.length} / ${idx.routers.length} รุ่น</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ยี่ห้อ / รุ่น (Original)</th>
              <th>ประเภท &amp; ฟีเจอร์</th>
              <th>Wi-Fi Class &amp; Gen</th>
              <th>พอร์ต (WAN / LAN)</th>
              <th>สถานะสเปก</th>
              <th>Mapping</th>
              <th style="text-align:right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((r) => {
              const mapCnt = (idx.mappingsByRouter.get(r.router_id) || []).length;
              const genCnt = (idx.generalCompatiblePkgsByRouter?.get(r.router_id) || []).length;
              return `
                <tr>
                  <td>
                    <div style="font-weight:700">${escapeHtml(r.brand)} ${escapeHtml(r.model_original)}</div>
                    <div class="meta-line" style="font-size:11.5px;margin-top:2px">
                      <span class="mono">${escapeHtml(r.router_id)}</span>
                      ${r.normalized_model_name && r.normalized_model_name !== `${r.brand} ${r.model_original}` ? `<span class="meta-dot">·</span><span>${escapeHtml(r.normalized_model_name)}</span>` : ''}
                      ${r.hardware_revision ? `<span class="meta-dot">·</span><span>Rev: ${escapeHtml(r.hardware_revision)}</span>` : ''}
                      ${r._isOverridden ? `<span class="status-tag status-family">Edited</span>` : ''}
                    </div>
                  </td>
                  <td>
                    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">${routerCapabilityChipsHtml(r)}${routerCompatibilityBadgeHtml(r)}</div>
                    ${r.onu_sfu_type ? `<div style="font-size:11px;color:var(--eq-muted);margin-top:3px">${escapeHtml(r.onu_sfu_type)}</div>` : ''}
                  </td>
                  <td>
                    <div>${routerWifiClassBadgeHtml(r)}</div>
                    <div style="font-size:11.5px;color:var(--eq-muted);margin-top:3px">${escapeHtml(isNonWifiEquipment(r) ? 'Not Applicable' : `${r.wifi_generation || '-'} ${r.wifi_standard || ''}`)}</div>
                  </td>
                  <td style="font-size:12px;color:var(--eq-text-2);max-width:250px">
                    <div>${escapeHtml(r.wan_port_speed || r.router_type || 'ยังไม่ยืนยัน WAN')}</div>
                    <div style="font-size:11.5px;color:var(--eq-muted)">${escapeHtml(r.lan_port_speed || r.ethernet_ports || 'ยังไม่ยืนยันพอร์ต LAN')}</div>
                  </td>
                  <td>${statusBadgeHtml(r.specification_status)}</td>
                  <td class="mono" style="font-weight:700">
                    <div>${mapCnt} โปร</div>
                    ${genCnt ? `<div style="font-size:11px;font-weight:500;color:var(--eq-blue)">+ ${genCnt} General</div>` : ''}
                  </td>
                  <td style="text-align:right;white-space:nowrap">
                    <button type="button" class="btn btn-xs" data-jump-router="${escapeHtml(r.router_id)}">ดู</button>
                    ${canEditCatalog() ? `
                      <button type="button" class="btn btn-xs" data-open-router-modal="${escapeHtml(r.router_id)}">แก้ไข</button>
                      ${r._isBaseline && r._isOverridden ? `<button type="button" class="btn btn-xs" data-restore-record="routers" data-id="${escapeHtml(r.router_id)}">คืนค่า</button>` : ''}
                      <button type="button" class="btn btn-xs btn-danger" data-confirm-delete="router" data-id="${escapeHtml(r.router_id)}" data-label="${escapeHtml(`${r.brand} ${r.model_original}`)}">ลบ</button>
                    ` : ''}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Preserved Legacy Service OnTop Reference -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title"><i data-lucide="tv" style="width:16px;height:16px;color:var(--eq-blue)"></i> อุปกรณ์เสริม Service OnTop ที่สงวนไว้จากระบบเดิม (${serviceDevices.length} รายการ)</h2>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>รุ่นอุปกรณ์เสริม</th>
              <th>ยี่ห้อ</th>
              <th>ประเภท</th>
              <th>รายละเอียด</th>
            </tr>
          </thead>
          <tbody>
            ${serviceDevices.map((d) => `
              <tr>
                <td style="font-weight:700">${escapeHtml(d.model)}</td>
                <td>${escapeHtml(d.brand)}</td>
                <td><span class="status-tag">${escapeHtml(d.category)}</span></td>
                <td style="color:var(--eq-text-2)">${escapeHtml(d.notes)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// =========================================================================
// VIEW 8: PACKAGE ROUTER MAPPING (MANY-TO-MANY)
// =========================================================================

function renderMappingMaster(idx) {
  const q = state.masterMappingQuery.trim().toLowerCase();
  const statusFilter = state.masterMappingStatus;
  const scopeFilter = state.masterMappingScope;
  const typeFilter = state.masterMappingType;
  const sourceFilter = state.masterMappingSourceFilter;
  const subView = state.masterMappingSubView || 'table';
  const history = getMappingHistory();

  const rows = idx.resolvedMappings.filter((m) => {
    if (state.masterMappingUnverifiedOnly && m.mapping_status !== 'Unverified') return false;
    if (statusFilter && m.mapping_status !== statusFilter) return false;
    if (scopeFilter && m.mapping_scope !== scopeFilter) return false;
    if (typeFilter && m.mapping_type !== typeFilter) return false;
    if (sourceFilter === 'with_url' && !String(m.source_url || '').trim()) return false;
    if (sourceFilter === 'without_url' && String(m.source_url || '').trim()) return false;
    if (sourceFilter === 'expired_or_unknown' && !isMappingExpired(m) && !isMappingUnknownPeriod(m)) return false;
    if (q) {
      const hay = `${m.pkg.package_name_original} ${m.router.brand} ${m.router.model_original} ${m.router.wifi_class} ${m.wifi_class_override} ${m.mapping_type} ${m.mapping_status} ${m.mapping_notes} ${m.source} ${m.source_url} ${m.evidence_description}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Package Router Mapping (${idx.resolvedMappings.length} ความสัมพันธ์)</h1>
        <p class="page-subtitle">จัดการตารางเชื่อมโยงแบบ Many-to-Many พร้อมประเภทความสัมพันธ์, แหล่งอ้างอิง (Source URL) และประวัติการแก้ไข</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn" data-export-csv="combined">
          <i data-lucide="file-spreadsheet" style="width:14px;height:14px"></i>
          Export Combined CSV
        </button>
        <button type="button" class="btn" data-export-csv="mappings">
          <i data-lucide="download" style="width:14px;height:14px"></i>
          Export Mapping CSV
        </button>
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-mapping-modal="">
            <i data-lucide="plus" style="width:15px;height:15px"></i>
            เพิ่มความสัมพันธ์ใหม่
          </button>
        ` : ''}
      </div>
    </div>

    <div class="checklist-tabs" style="margin-bottom:14px">
      <button type="button" class="checklist-tab ${subView === 'table' ? 'active' : ''}" data-mapping-subview="table">
        <span>ตารางความสัมพันธ์</span>
        <span class="checklist-tab-count">${idx.resolvedMappings.length}</span>
      </button>
      <button type="button" class="checklist-tab ${subView === 'history' ? 'active' : ''}" data-mapping-subview="history">
        <span>ประวัติการแก้ไข Mapping</span>
        <span class="checklist-tab-count">${history.length}</span>
      </button>
    </div>

    ${subView === 'history' ? `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="history" style="width:16px;height:16px;color:var(--eq-blue)"></i> ประวัติการเปลี่ยนแปลงความสัมพันธ์ (Mapping Change History)</h2>
          <span class="mono" style="font-size:12px;color:var(--eq-muted)">บันทึกล่าสุด ${history.length} รายการ</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>เวลา</th>
                <th>การดำเนินการ</th>
                <th>Package / Router</th>
                <th>สถานะ / ประเภท</th>
                <th>ผู้ดำเนินการ</th>
                <th>รายละเอียด</th>
              </tr>
            </thead>
            <tbody>
              ${history.length ? history.map((h) => {
                const pkg = idx.pkgById.get(h.package_id);
                const r = h.router_id === MODEL_NOT_SPECIFIED_ID
                  ? { brand: '', model_original: `Model Not Specified (${h.wifi_class_override || '-'})` }
                  : idx.routerById.get(h.router_id);
                return `
                  <tr>
                    <td class="mono" style="white-space:nowrap;font-size:11.5px">${escapeHtml(formatTimestamp(h.timestamp))}</td>
                    <td><span class="type-chip">${escapeHtml(h.action)}</span></td>
                    <td style="font-size:12.5px">
                      <div style="font-weight:600">${escapeHtml(pkg ? pkg.package_name_original : h.package_id)}</div>
                      <div style="color:var(--eq-muted)">${escapeHtml(r ? `${r.brand} ${r.model_original}`.trim() : h.router_id)}</div>
                    </td>
                    <td style="white-space:nowrap">
                      ${h.mapping_status ? statusBadgeHtml(h.mapping_status) : '-'}
                      ${h.mapping_type ? `<div style="margin-top:3px">${mappingTypeBadgeHtml(h.mapping_type)}</div>` : ''}
                    </td>
                    <td class="mono" style="font-size:11.5px">${escapeHtml(h.actor || '-')}</td>
                    <td style="font-size:12px;color:var(--eq-text-2)">${escapeHtml(h.detail || '-')}</td>
                  </tr>
                `;
              }).join('') : `
                <tr><td colspan="6" style="text-align:center;padding:28px;color:var(--eq-muted)">ยังไม่มีประวัติการแก้ไขความสัมพันธ์ในเครื่องนี้</td></tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="card">
        <div class="card-header">
          <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1;align-items:center">
            <input type="text" class="input" id="masterMappingSearch" value="${escapeHtml(state.masterMappingQuery)}" placeholder="ค้นหาชื่อแพ็กเกจ, รุ่น Router, Class, หลักฐาน..." style="max-width:280px">
            <select class="select" id="masterMappingStatus" style="width:150px">
              <option value="">ทุกสถานะ</option>
              ${MAPPING_STATUSES.map((s) => `<option value="${escapeHtml(s)}" ${statusFilter === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
            <select class="select" id="masterMappingType" style="width:170px">
              <option value="">ทุกประเภท Mapping</option>
              ${MAPPING_TYPES.map((t) => `<option value="${escapeHtml(t)}" ${typeFilter === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
            <select class="select" id="masterMappingScope" style="width:150px">
              <option value="">ทุกขอบเขต</option>
              ${MAPPING_SCOPES.map((s) => `<option value="${escapeHtml(s)}" ${scopeFilter === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
            <select class="select" id="masterMappingSourceFilter" style="width:185px">
              <option value="">ทุกหลักฐาน/ช่วงเวลา</option>
              <option value="with_url" ${sourceFilter === 'with_url' ? 'selected' : ''}>มี Source URL</option>
              <option value="without_url" ${sourceFilter === 'without_url' ? 'selected' : ''}>ยังไม่มี Source URL</option>
              <option value="expired_or_unknown" ${sourceFilter === 'expired_or_unknown' ? 'selected' : ''}>หมดอายุ / ไม่ระบุช่วงเวลา</option>
            </select>
            <label class="form-check" style="font-size:12.5px">
              <input type="checkbox" id="chkUnverifiedOnly" ${state.masterMappingUnverifiedOnly ? 'checked' : ''}>
              <span>เฉพาะ Unverified</span>
            </label>
          </div>
          <span class="mono" style="font-size:12px;color:var(--eq-muted)">แสดง ${rows.length} รายการ</span>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>รุ่น Router / Wi-Fi Class</th>
                <th style="min-width:290px">ชื่อแพ็กเกจต้นฉบับ (package_name_original)</th>
                <th>สถานะ / ประเภท / ขอบเขต</th>
                <th>บทบาท / จำนวน</th>
                <th>แหล่งอ้างอิง &amp; หลักฐาน</th>
                <th style="text-align:right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map((m) => {
                const isClassOnly = m.router_id === MODEL_NOT_SPECIFIED_ID || m.router._isClassOnly;
                const wifiCls = m.wifi_class_override || m.router.wifi_class || '';
                const wifiGen = m.wifi_generation_override || m.router.wifi_generation || '';
                const hwRev = m.hardware_revision || m.router.hardware_revision || '';
                return `
                  <tr>
                    <td style="white-space:nowrap">
                      ${isClassOnly
                        ? `<div style="font-weight:700;color:var(--eq-text)">Model Not Specified</div>`
                        : `<button type="button" class="router-link-btn" data-jump-router="${escapeHtml(m.router.router_id)}">${escapeHtml(m.router.brand)} ${escapeHtml(m.router.model_original)}</button>`
                      }
                      <div class="mono" style="font-size:11.5px;color:var(--eq-blue)">${escapeHtml([wifiGen, wifiCls].filter(Boolean).join(' · ') || 'ยังไม่ยืนยัน Class')}</div>
                      ${hwRev ? `<div style="font-size:11px;color:var(--eq-muted)">Rev: ${escapeHtml(hwRev)}</div>` : ''}
                    </td>
                    <td>
                      <div class="pkg-full-name" style="font-size:13px">${escapeHtml(m.pkg.package_name_original)}</div>
                    </td>
                    <td style="white-space:nowrap">
                      <div>${statusBadgeHtml(m.mapping_status)}</div>
                      ${(m.is_exclusive || m.mapping_priority === 'EXCLUSIVE' || m._exclusiveConflict) ? `<div style="margin-top:4px">${mappingPriorityBadgeHtml(m)}</div>` : ''}
                      <div style="margin-top:4px">${mappingTypeBadgeHtml(m.mapping_type)}</div>
                      <div style="font-size:11px;color:var(--eq-muted);margin-top:3px">${escapeHtml(m.mapping_scope)}</div>
                    </td>
                    <td style="white-space:nowrap;font-size:12.5px">
                      <div><strong>${escapeHtml(m.role)}</strong></div>
                      <div class="mono" style="color:var(--eq-muted)">${escapeHtml(formatMappingQuantity(m))}</div>
                    </td>
                    <td style="font-size:12px;color:var(--eq-text-2);max-width:260px">
                      <div>${escapeHtml(m.source || '-')}</div>
                      ${m.source_url ? `<div style="margin-top:2px">${sourceLinkHtml(m.source_url, 'เปิด Source URL')}</div>` : ''}
                      ${m.last_verified_date ? `<div class="mono" style="font-size:11px;color:var(--eq-muted)">Verified: ${escapeHtml(m.last_verified_date)}</div>` : ''}
                      ${m.mapping_notes ? `<div style="color:var(--eq-muted);margin-top:2px">${escapeHtml(m.mapping_notes)}</div>` : ''}
                    </td>
                    <td style="text-align:right;white-space:nowrap">
                      ${canEditCatalog() ? `
                        <button type="button" class="btn btn-xs" data-open-mapping-modal="${escapeHtml(m.mapping_id)}">แก้ไข</button>
                        <button type="button" class="btn btn-xs btn-danger" data-confirm-delete="mapping" data-id="${escapeHtml(m.mapping_id)}" data-label="${escapeHtml(`${isClassOnly ? `Model Not Specified (${wifiCls})` : m.router.model_original} ↔ ${m.pkg.package_name_original}`)}">ลบ</button>
                      ` : `<button type="button" class="btn btn-xs" data-open-drawer="package" data-id="${escapeHtml(m.pkg.package_id)}">ดูแพ็กเกจ</button>`}
                    </td>
                  </tr>
                `;
              }).join('') : `
                <tr><td colspan="6" style="text-align:center;padding:28px;color:var(--eq-muted)">ไม่พบรายการความสัมพันธ์ที่ตรงกับเงื่อนไข</td></tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `}
  `;
}

// =========================================================================
// VIEW 9: DATA MANAGEMENT (IMPORT / EXPORT / BACKUP / MIGRATION REPORT)
// =========================================================================

function renderDataManagement(idx) {
  const stats = getDashboardStats(idx);
  const backups = getBackups();
  const prev = state.pendingImport;

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">จัดการข้อมูล (Data Management)</h1>
        <p class="page-subtitle">Import / Export ไฟล์ JSON, CSV และ Excel (.xlsx 8 ชีต) พร้อมรายงาน Audit, Combined Mapping และสำรองข้อมูลอัตโนมัติ</p>
      </div>
      <div class="page-actions">
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" id="btnManualBackup">
            <i data-lucide="shield-check" style="width:15px;height:15px"></i>
            สร้างจุดสำรองข้อมูลทันที
          </button>
        ` : ''}
      </div>
    </div>

    <div class="analytics-grid">
      <!-- Export Center -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="download" style="width:16px;height:16px;color:var(--eq-blue)"></i> ส่งออกฐานข้อมูล &amp; รายงาน Audit (Export Center)</h2>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
          <p style="margin:0;font-size:13px;color:var(--eq-muted)">ส่งออกทั้ง 4 ตารางหลัก, ตาราง Combined Package + Router + Wi-Fi Class และรายงาน Audit ครบชุด</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button type="button" class="btn btn-primary" id="btnExportJson">
              <i data-lucide="file-json" style="width:15px;height:15px"></i>
              Export Full JSON Backup
            </button>
            <button type="button" class="btn btn-soft" id="btnExportExcel">
              <i data-lucide="file-spreadsheet" style="width:15px;height:15px"></i>
              Export Excel (.xlsx 8 ชีต)
            </button>
            <button type="button" class="btn" id="btnExportAuditJson">
              <i data-lucide="clipboard-check" style="width:15px;height:15px"></i>
              Export Full Audit JSON
            </button>
          </div>
          <div style="border-top:1px solid var(--eq-border);padding-top:12px">
            <div style="font-size:12px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">ส่งออก CSV ตารางหลัก (UTF-8 BOM ภาษาไทย)</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <button type="button" class="btn btn-sm" data-export-csv="packages">CSV: Package Master (${idx.packages.length})</button>
              <button type="button" class="btn btn-sm" data-export-csv="routers">CSV: Router Master (${idx.routers.length})</button>
              <button type="button" class="btn btn-sm" data-export-csv="mappings">CSV: Mapping (${idx.resolvedMappings.length})</button>
              <button type="button" class="btn btn-sm" data-export-csv="wifiStandards">CSV: Wi-Fi Standards (${idx.wifiStandards.length})</button>
            </div>
          </div>
          <div style="border-top:1px solid var(--eq-border);padding-top:12px">
            <div style="font-size:12px;font-weight:700;color:var(--eq-muted);margin-bottom:8px">ส่งออกรายงานความสัมพันธ์ &amp; Audit Reports (CSV)</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <button type="button" class="btn btn-sm btn-soft" data-export-csv="combined">CSV: Combined (Package + Router + Wi-Fi Class)</button>
              <button type="button" class="btn btn-sm" data-export-csv="unverifiedMappings">CSV: Unverified / Conflict Report</button>
              <button type="button" class="btn btn-sm" data-export-csv="missingMappings">CSV: Missing Mapping Report (${stats.unmappedNonByodPackages})</button>
              <button type="button" class="btn btn-sm" data-export-csv="fullAudit">CSV: Full Audit Summary</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Import Wizard -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="upload" style="width:16px;height:16px;color:var(--eq-blue)"></i> นำเข้าข้อมูล (Import Pipeline)</h2>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
          ${canEditCatalog() ? `
            <div class="form-field">
              <label for="importTargetTable">ตารางปลายทาง (Target Table)</label>
              <select class="select" id="importTargetTable">
                <option value="auto">ตรวจจับอัตโนมัติ (แนะนำสำหรับ JSON / Excel หลายชีต)</option>
                <option value="packages">Package Master</option>
                <option value="routers">Router Master</option>
                <option value="mappings">Package Router Mapping</option>
                <option value="evidence">Source / Evidence (อัปเดตหลักฐาน &amp; Source URL โดยไม่ลบ Mapping เดิม)</option>
                <option value="wifiStandards">WiFi Standard Master</option>
              </select>
            </div>

            <label class="dropzone" id="importDropzone" for="importFileInput">
              <i data-lucide="file-up" style="width:28px;height:28px;color:var(--eq-blue);margin-bottom:6px"></i>
              <div style="font-weight:700;color:var(--eq-text)">คลิกเลือกไฟล์ หรือลากไฟล์มาวางที่นี่</div>
              <div style="font-size:12px;color:var(--eq-muted);margin-top:3px">รองรับ .json, .csv และ .xlsx — ระบบตรวจสอบ Preview, รายการซ้ำ, ฟิลด์ขาด และสร้าง Auto-Backup ก่อนบันทึกทุกครั้ง</div>
              <input type="file" id="importFileInput" accept=".json,.csv,.xlsx,.xls" class="hidden">
            </label>
          ` : `
            <div class="notice-banner notice-info">
              <i data-lucide="shield" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
              <span>การนำเข้าข้อมูล (Import) สงวนสิทธิ์เฉพาะผู้ดูแลระบบ · ผู้ใช้งานทั่วไปสามารถค้นหา ดูรายละเอียด คัดลอก และส่งออกข้อมูล (Export JSON / Excel / CSV) ได้ครบทุกตาราง</span>
            </div>
          `}
        </div>
      </div>
    </div>

    ${prev ? `
      <div class="card" style="margin-bottom:18px;border-color:var(--eq-blue)">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="scan-search" style="width:16px;height:16px;color:var(--eq-blue)"></i> Import Preview &amp; Validation Report — ${escapeHtml(prev.fileName)}</h2>
          <button type="button" class="btn btn-xs" id="btnCancelImport">ยกเลิก</button>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
          <div class="meta-line">
            <span>ผ่านการตรวจสอบ: <strong class="mono" style="color:var(--eq-ok)">${prev.totalValid} แถว</strong></span>
            <span class="meta-dot">·</span>
            <span>พบรายการซ้ำ: <strong class="mono" style="color:var(--eq-warn)">${prev.totalDuplicates} แถว</strong></span>
            <span class="meta-dot">·</span>
            <span>ฟิลด์จำเป็นไม่ครบ: <strong class="mono" style="color:var(--eq-risk)">${prev.totalMissing} แถว</strong></span>
          </div>

          ${prev.allErrors.length ? `
            <div class="notice-banner notice-risk">
              <div>
                <strong>รายงานข้อผิดพลาด (${prev.allErrors.length} รายการ — แถวเหล่านี้จะไม่ถูกนำเข้า):</strong>
                <ul style="margin:6px 0 0;padding-left:18px;font-size:12px">
                  ${prev.allErrors.slice(0, 12).map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
                  ${prev.allErrors.length > 12 ? `<li>... และอีก ${prev.allErrors.length - 12} รายการ</li>` : ''}
                </ul>
              </div>
            </div>
          ` : ''}

          ${prev.allWarnings && prev.allWarnings.length ? `
            <div class="notice-banner notice-warn">
              <div>
                <strong>ข้อสังเกตจากการตรวจสอบ 7 จุด (${prev.allWarnings.length} รายการ):</strong>
                <ul style="margin:6px 0 0;padding-left:18px;font-size:12px">
                  ${prev.allWarnings.slice(0, 10).map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
                  ${prev.allWarnings.length > 10 ? `<li>... และอีก ${prev.allWarnings.length - 10} รายการ</li>` : ''}
                </ul>
              </div>
            </div>
          ` : ''}

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>ตาราง</th><th>ทั้งหมด</th><th>ผ่านตรวจสอบ</th><th>ซ้ำกับข้อมูลเดิม</th><th>ข้อมูลไม่ครบ</th></tr>
              </thead>
              <tbody>
                ${prev.batches.map((b) => `
                  <tr>
                    <td><strong>${escapeHtml(b.table)}</strong>${b.sheetName ? ` (${escapeHtml(b.sheetName)})` : ''}</td>
                    <td class="mono">${b.totalRows}</td>
                    <td class="mono" style="color:var(--eq-ok);font-weight:700">${b.validRows.length}</td>
                    <td class="mono" style="color:var(--eq-warn);font-weight:700">${b.duplicates.length}</td>
                    <td class="mono" style="color:var(--eq-risk);font-weight:700">${b.missingFieldRows.length}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          ${prev.batches.some((b) => Array.isArray(b.checklist) && b.checklist.length) ? `
            <div style="display:flex;flex-direction:column;gap:8px;padding-top:6px">
              <div style="font-size:12px;font-weight:700;color:var(--eq-muted)">Post-Import Validation Checklist (ตรวจ 7 จุดอัตโนมัติ)</div>
              ${prev.batches.filter((b) => Array.isArray(b.checklist) && b.checklist.length).map((b) => `
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px">
                  ${b.checklist.map((item) => `
                    <div class="pkg-router-row" style="padding:7px 10px;font-size:12px">
                      <span>${escapeHtml(item.label)}</span>
                      <span class="status-tag ${item.ok ? 'status-confirmed' : 'status-unverified'}">${escapeHtml(item.detail)}</span>
                    </div>
                  `).join('')}
                </div>
              `).join('')}
            </div>
          ` : ''}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--eq-border)">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <label class="form-check"><input type="radio" name="importDupMode" value="skip" checked> ข้ามรายการที่ซ้ำ (ไม่เขียนทับข้อมูลเดิม)</label>
              <label class="form-check"><input type="radio" name="importDupMode" value="overwrite"> เขียนทับรายการที่ซ้ำ (สำรองข้อมูลเดิมอัตโนมัติ)</label>
            </div>
            <button type="button" class="btn btn-primary" id="btnConfirmImport" ${prev.totalValid === 0 ? 'disabled' : ''}>
              <i data-lucide="check" style="width:15px;height:15px"></i>
              ยืนยันนำเข้าข้อมูล (${prev.totalValid} แถว)
            </button>
          </div>
        </div>
      </div>
    ` : ''}

    <!-- Backup History & Legacy Migration Summary -->
    <div class="analytics-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="history" style="width:16px;height:16px;color:var(--eq-blue)"></i> ประวัติสำรองข้อมูลอัตโนมัติ (${backups.length})</h2>
        </div>
        <div class="card-body">
          ${backups.length
            ? `<div style="display:flex;flex-direction:column;gap:8px">
                ${backups.map((b) => `
                  <div class="pkg-router-row">
                    <div>
                      <div style="font-weight:600;font-size:13px">${escapeHtml(b.reason)}</div>
                      <div class="meta-line" style="font-size:11.5px">
                        <span class="mono">${escapeHtml(formatTimestamp(b.created_at))}</span>
                        <span class="meta-dot">·</span>
                        <span>Pkg ${b.counts?.packages ?? 0} · Router ${b.counts?.routers ?? 0} · Map ${b.counts?.mappings ?? 0}</span>
                      </div>
                    </div>
                    <button type="button" class="btn btn-xs btn-soft" data-restore-backup="${escapeHtml(b.backup_id)}">กู้คืนชุดนี้</button>
                  </div>
                `).join('')}
              </div>`
            : `<div class="empty-state"><strong>ยังไม่มีจุดสำรองข้อมูลในเครื่อง</strong><span>ระบบจะสร้าง Auto-Backup ให้อัตโนมัติทุกครั้งก่อนการ Import</span></div>`
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="database-zap" style="width:16px;height:16px;color:var(--eq-blue)"></i> รายงานการถ่ายโอนข้อมูลเดิม (Zero Data Loss)</h2>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:10px;font-size:13px">
          <div class="pkg-router-row"><span>แพ็กเกจต้นฉบับ PART 11 (Verbatim 100%)</span><strong class="mono">${stats.migrationSummary.part11VerbatimPackageCount} รายการ</strong></div>
          <div class="pkg-router-row"><span>แพ็กเกจที่สงวนไว้จากระบบเดิม (Legacy Preserved)</span><strong class="mono">${stats.migrationSummary.legacyPreservedPackageCount} รายการ</strong></div>
          <div class="pkg-router-row"><span>รุ่นอุปกรณ์ทั้งหมดใน Router Master (PART 10 + PART 12 + Legacy)</span><strong class="mono">${stats.totalRouters} รุ่น</strong></div>
          <div class="pkg-router-row"><span>อัปเดต PART 10 Router Master (เพิ่มใหม่ / อัปเดตสเปกเดิมไม่ซ้ำ / รอยืนยัน Wi-Fi Class)</span><strong class="mono">+${stats.migrationSummary.part10RouterUpdate?.newlyAddedModels?.length ?? 2} / ${stats.migrationSummary.part10RouterUpdate?.matchedExistingReusedCount ?? 28} / ${stats.unconfirmedWifiClassRouters} รุ่น</strong></div>
          <div class="pkg-router-row"><span>Exclusive Router Mapping Hotfix (Huawei HG8145X6N · AX3000)</span><strong class="mono">${stats.migrationSummary.exclusiveHg8145x6nHotfix?.exclusivePackageCount ?? 13} แพ็กเกจ (ยืนยันจำนวน ${stats.migrationSummary.exclusiveHg8145x6nHotfix?.confirmedQuantityCount ?? 2} / Unknown ${stats.migrationSummary.exclusiveHg8145x6nHotfix?.unknownQuantityCount ?? 11})</strong></div>
          <div class="pkg-router-row"><span>อุปกรณ์เสริม Service OnTop ที่สงวนไว้</span><strong class="mono">${stats.migrationSummary.totalServiceOnTopDevices} รายการ</strong></div>
          <div class="pkg-router-row"><span>Legacy Firestore Bridge (equipmentRouters / equipmentPackages)</span><strong class="mono">${state.legacyFsRouters.size} / ${state.legacyFsPackages.size} เอกสาร</strong></div>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// VIEW 10: SETTINGS + EXTENSIBLE WIFI STANDARD MASTER
// =========================================================================

function renderSettings(idx) {
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">ตั้งค่าโปรแกรม (Settings)</h1>
        <p class="page-subtitle">กำหนดค่าการแสดงผล และบริหารจัดการตารางมาตรฐาน Wi-Fi Class ที่รองรับการขยายในอนาคต</p>
      </div>
    </div>

    <div class="analytics-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="sliders-horizontal" style="width:16px;height:16px;color:var(--eq-blue)"></i> การแสดงผลและการทำงาน</h2>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
          <div class="pkg-router-row">
            <div>
              <div style="font-weight:700">โหมดสีหน้าจอ (Light / Dark Mode)</div>
              <div style="font-size:12px;color:var(--eq-muted)">ซิงก์อัตโนมัติตามปุ่มโหมดมืด/สว่างบนแถบเมนูหลักร่วมกับโปรแกรมอื่นทั้งหมด</div>
            </div>
            <span class="status-tag status-family">ซิงก์จากแถบหลัก</span>
          </div>

          <div class="pkg-router-row">
            <div>
              <div style="font-weight:700">พับแถบเมนูด้านซ้ายอัตโนมัติ</div>
              <div style="font-size:12px;color:var(--eq-muted)">เพิ่มพื้นที่หน้าจอสำหรับดูตารางข้อมูลขนาดกว้าง</div>
            </div>
            <label class="form-check">
              <input type="checkbox" id="chkSettingCollapse" ${state.sidebarCollapsed ? 'checked' : ''}>
              <span>พับ Sidebar</span>
            </label>
          </div>

          <div class="pkg-router-row">
            <div>
              <div style="font-weight:700">แสดงรายการ Mapping สถานะ Unverified ในผลการค้นหา</div>
              <div style="font-size:12px;color:var(--eq-muted)">หากปิดไว้ จะแสดงเฉพาะรายการ Confirmed และ Family Level ในหน้าค้นหา</div>
            </div>
            <label class="form-check">
              <input type="checkbox" id="chkSettingShowUnverified" ${state.showUnverifiedDefault ? 'checked' : ''}>
              <span>แสดง Unverified</span>
            </label>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="cloud" style="width:16px;height:16px;color:var(--eq-blue)"></i> สถานะระบบฐานข้อมูล</h2>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:10px;font-size:13px">
          <div class="pkg-router-row"><span>ชื่อระบบ</span><strong>อุปกรณ์ &amp; แพ็กเกจ (Router &amp; Package Intelligence System)</strong></div>
          <div class="pkg-router-row"><span>โหมดการเชื่อมต่อ</span><strong>${state.dbStatus === 'live' ? 'Firebase Firestore Live Sync' : 'Local / Hub Verified Mode'}</strong></div>
          <div class="pkg-router-row"><span>บัญชีผู้ใช้ที่ล็อกอิน</span><span class="mono">${escapeHtml(state.user?.email || (state.hubAdmin ? 'Hub Verified Admin' : '-'))}</span></div>
          <div class="pkg-router-row"><span>ซิงก์ล่าสุด</span><span class="mono">${escapeHtml(formatTimestamp(state.lastSyncAt))}</span></div>
        </div>
      </div>
    </div>

    <!-- Extensible WiFi Standard Master Table -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title"><i data-lucide="wifi" style="width:16px;height:16px;color:var(--eq-blue)"></i> WiFi Standard Master (มาตรฐาน Wi-Fi Class ที่รองรับ)</h2>
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-sm btn-primary" data-open-wifi-modal="">
            <i data-lucide="plus" style="width:14px;height:14px"></i>
            เพิ่ม Wi-Fi Class ใหม่
          </button>
        ` : ''}
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Wi-Fi Class</th>
              <th>Generation</th>
              <th>Standard</th>
              <th>Frequency Band</th>
              <th>คำอธิบาย</th>
              ${canEditCatalog() ? `<th style="text-align:right">จัดการ</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${idx.wifiStandards.map((w) => `
              <tr>
                <td class="mono" style="font-weight:700">${escapeHtml(w.wifi_class)}</td>
                <td>${escapeHtml(w.wifi_generation)}</td>
                <td class="mono">${escapeHtml(w.wifi_standard)}</td>
                <td>${escapeHtml(w.frequency_band || '-')}</td>
                <td style="font-size:12.5px;color:var(--eq-text-2)">${escapeHtml(w.description || '-')}</td>
                ${canEditCatalog() ? `
                  <td style="text-align:right;white-space:nowrap">
                    <button type="button" class="btn btn-xs" data-open-wifi-modal="${escapeHtml(w.wifi_id)}">แก้ไข</button>
                    <button type="button" class="btn btn-xs btn-danger" data-confirm-delete="wifi" data-id="${escapeHtml(w.wifi_id)}" data-label="${escapeHtml(w.wifi_class)}">ลบ</button>
                  </td>
                ` : ''}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// =========================================================================
// MAIN VIEW ROUTER + DETAIL DRAWER RENDERER
// =========================================================================

export function renderActiveView() {
  const idx = buildIndexes();
  let html = '';
  switch (state.page) {
    case 'universal-search': html = renderUniversalSearch(idx); break;
    case 'package-search': html = renderPackageSearch(idx); break;
    case 'router-search': html = renderRouterSearch(idx); break;
    case 'wifi-class-search': html = renderWifiClassSearch(idx); break;
    case 'package-master': html = renderPackageMaster(idx); break;
    case 'router-master': html = renderRouterMaster(idx); break;
    case 'mapping-master': html = renderMappingMaster(idx); break;
    case 'data-management': html = renderDataManagement(idx); break;
    case 'settings': html = renderSettings(idx); break;
    default: html = renderDashboard(idx); break;
  }
  return { html, idx };
}

export function renderDrawerContent(idx) {
  if (!state.drawer) return null;
  if (state.drawer.type === 'package') {
    const pkg = idx.pkgById.get(state.drawer.id);
    if (!pkg) return null;
    const maps = idx.mappingsByPkg.get(pkg.package_id) || [];
    const speedRule = idx.speedRuleByPkg?.get(pkg.package_id) || null;
    const bundledMaps = maps.filter((m) => m.mapping_type !== 'Compatible Router');
    const compatibleMaps = maps.filter((m) => m.mapping_type === 'Compatible Router');

    // Aggregate Wi-Fi specs from linked routers / class-only overrides
    const wifiRows = [];
    const seenWifi = new Set();
    for (const m of maps) {
      const r = m.router;
      const gen = m.wifi_generation_override || r.wifi_generation || '';
      const std = r.wifi_standard || '';
      const cls = m.wifi_class_override || r.wifi_class || '';
      const band = r.frequency_band || '';
      const key = `${gen}|${std}|${cls}|${band}`;
      if ((gen || std || cls || band) && !seenWifi.has(key)) {
        seenWifi.add(key);
        wifiRows.push({ gen, std, cls, band, status: m.mapping_status, scope: m.mapping_scope });
      }
    }

    const renderDrawerMappingCard = (m) => {
      const r = m.router;
      const isClassOnly = m.router_id === MODEL_NOT_SPECIFIED_ID || r._isClassOnly;
      const isExclusive = Boolean(m.is_exclusive || m.mapping_priority === 'EXCLUSIVE');
      const isConflict = Boolean(m.mapping_status === 'Conflict' || m._exclusiveConflict);
      const hwRev = m.hardware_revision || r.hardware_revision || '';
      return `
        <div class="mapping-detail-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                ${isClassOnly
                  ? `<strong style="font-size:14px">Model Not Specified</strong>`
                  : `<button type="button" class="router-link-btn" data-jump-router="${escapeHtml(r.router_id)}" style="font-size:14px">${escapeHtml(formatRouterDisplayName(r))}</button>`
                }
                ${mappingPriorityBadgeHtml(m)}
                ${mappingTypeBadgeHtml(m.mapping_type)}
                ${!isClassOnly ? routerCapabilityChipsHtml(r) : ''}
              </div>
              <div class="meta-line" style="font-size:11.5px;margin-top:4px">
                <span>ผู้ผลิต: <strong>${escapeHtml(isClassOnly ? 'ยังไม่ระบุผู้ผลิต' : r.brand)}</strong></span>
                <span class="meta-dot">·</span>
                <span>จำนวน: <strong class="mono">${escapeHtml(formatMappingQuantity(m))}</strong></span>
                <span class="meta-dot">·</span>
                <span>บทบาท: <strong>${escapeHtml(m.role)}</strong></span>
                <span class="meta-dot">·</span>
                <span>ขอบเขต: <strong>${escapeHtml(m.mapping_scope)}</strong></span>
                ${hwRev ? `<span class="meta-dot">·</span><span>HW Rev: <strong class="mono">${escapeHtml(hwRev)}</strong></span>` : ''}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              ${statusBadgeHtml(m.mapping_status)}
              ${canEditCatalog() ? `<button type="button" class="btn btn-xs" data-open-mapping-modal="${escapeHtml(m.mapping_id)}">แก้ไข</button>` : ''}
            </div>
          </div>
          ${isExclusive ? `
            <div class="notice-banner notice-info" style="margin-top:8px;padding:7px 10px;font-size:12px">
              <i data-lucide="shield-check" style="width:14px;height:14px;flex-shrink:0;margin-top:2px"></i>
              <span><strong>Special / Exclusive Package Mapping (EXCLUSIVE / HIGHEST PRIORITY):</strong> แพ็กเกจนี้กำหนดให้ใช้เฉพาะ ${escapeHtml(formatRouterDisplayName(r))} (${escapeHtml([r.wifi_generation, r.wifi_class].filter(Boolean).join(' '))}${r.mesh_stream ? ` · MESH ${escapeHtml(r.mesh_stream)}` : ''}${r.eai_support === 'Yes' && r.voip_support === 'Yes' ? ' · eAI + VOIP' : ''}) เท่านั้น ห้ามใช้รุ่นอื่นแทน</span>
            </div>
          ` : ''}
          ${isConflict ? `
            <div class="notice-banner notice-warn" style="margin-top:8px;padding:7px 10px;font-size:12px">
              <i data-lucide="alert-triangle" style="width:14px;height:14px;flex-shrink:0;margin-top:2px"></i>
              <span><strong>Conflict / Needs Review:</strong> ${escapeHtml(m._conflictReason || m.mapping_notes || 'ตรวจพบความขัดแย้งกับ Exclusive Router Mapping')}</span>
            </div>
          ` : ''}
          ${isClassOnly ? `
            <div class="notice-banner notice-info" style="margin-top:8px;padding:7px 10px;font-size:12px">
              <i data-lucide="info" style="width:14px;height:14px;flex-shrink:0;margin-top:2px"></i>
              <span>ยืนยัน Wi-Fi Class ได้ แต่ยังไม่สามารถยืนยัน Hardware Model</span>
            </div>
          ` : ''}
          ${m.mapping_notes ? `<div style="font-size:12px;color:var(--eq-text-2);margin-top:6px"><strong>หมายเหตุ:</strong> ${escapeHtml(m.mapping_notes)}</div>` : ''}
        </div>
      `;
    };

    const drawerRouterCountLabel = pkg.is_byod
      ? 'BYOD'
      : (speedRule?.mode === 'condo_low_speed'
        ? `Condo / Low-Speed · ${speedRule.routers.length} รุ่น`
        : (bundledMaps.length
          ? `${maps.length}`
          : (speedRule?.mode === 'general_speed' ? `General ${speedRule.wifiClass} · ${speedRule.routers.length} รุ่น` : `${maps.length}`)));

    return {
      eyebrow: `${statusBadgeHtml(pkg.is_byod ? 'BYOD' : pkg.package_status)} <span class="mono">${escapeHtml(pkg.package_id)}</span> <span class="meta-dot">·</span> <span>${escapeHtml(pkg.package_group)}</span>`,
      title: pkg.package_name_original,
      body: `
        <!-- SECTION 1: PACKAGE INFORMATION -->
        <section class="detail-section">
          <div class="detail-section-head">
            <span class="detail-section-title">SECTION 1: PACKAGE INFORMATION</span>
            ${statusBadgeHtml(pkg.is_byod ? 'BYOD' : pkg.package_status)}
          </div>
          <div class="detail-section-body">
            ${isSmartBackupPkg(pkg) ? `
              <div class="notice-banner notice-info" style="margin-bottom:10px">
                <i data-lucide="shield-plus" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
                <div>
                  <strong>ชุด SmartBackup แยกสิทธิ์ชัดเจน:</strong><br>
                  1) อุปกรณ์: ${escapeHtml(pkg.bundled_devices || 'SmartBackup Dongle (USB 2.0)')}<br>
                  2) ซิมสำรอง: ${escapeHtml(pkg.mobile_sim_details || 'SIM อินเทอร์เน็ตสำรอง 20GB')}<br>
                  3) ความบันเทิง: ${escapeHtml(pkg.entertainment_details || 'ตามรายละเอียดแพ็กเกจ')}
                </div>
              </div>
            ` : ''}
            <div class="spec-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
              <div class="spec-cell"><div class="spec-cell-label">Package Group</div>${specValueHtml(pkg.package_group)}</div>
              <div class="spec-cell"><div class="spec-cell-label">Package Status</div>${specValueHtml(pkg.package_status)}</div>
              <div class="spec-cell"><div class="spec-cell-label">Download Speed</div><div class="spec-cell-val mono">${pkg.download_speed ? `${pkg.download_speed} Mbps` : (speedRule?.speed?.download ? `${speedRule.speed.download} Mbps` : 'ยังไม่ระบุ')}</div></div>
              <div class="spec-cell"><div class="spec-cell-label">Upload Speed</div><div class="spec-cell-val mono">${pkg.upload_speed ? `${pkg.upload_speed} Mbps` : (speedRule?.speed?.upload ? `${speedRule.speed.upload} Mbps` : 'ยังไม่ระบุ')}</div></div>
              <div class="spec-cell"><div class="spec-cell-label">Monthly Price</div><div class="spec-cell-val mono">${escapeHtml(priceDisplay(pkg))}</div></div>
              <div class="spec-cell"><div class="spec-cell-label">Contract</div><div class="spec-cell-val mono">${escapeHtml(contractDisplay(pkg))}</div></div>
              <div class="spec-cell"><div class="spec-cell-label">AIS PLAYBOX</div>${specValueHtml(pkg.ais_playbox || 'ไม่มี')}</div>
              <div class="spec-cell"><div class="spec-cell-label">Mobile SIM</div>${specValueHtml(pkg.mobile_sim_details || 'ไม่มี')}</div>
              <div class="spec-cell" style="grid-column:span 2"><div class="spec-cell-label">Bundled Devices</div>${specValueHtml(pkg.bundled_devices || 'ไม่ระบุ')}</div>
              <div class="spec-cell" style="grid-column:span 2"><div class="spec-cell-label">Entertainment Details</div>${specValueHtml(pkg.entertainment_details || 'ไม่มี')}</div>
              <div class="spec-cell" style="grid-column:span 2"><div class="spec-cell-label">Promotion Details</div>${specValueHtml(pkg.promotion_details || 'ไม่มี')}</div>
              <div class="spec-cell" style="grid-column:span 2"><div class="spec-cell-label">Notes</div>${specValueHtml(pkg.notes || '-')}</div>
            </div>
          </div>
        </section>

        <!-- SECTION 2: ROUTER INFORMATION -->
        <section class="detail-section">
          <div class="detail-section-head">
            <span class="detail-section-title">SECTION 2: ROUTER INFORMATION (${escapeHtml(drawerRouterCountLabel)})</span>
            ${!pkg.is_byod && canEditCatalog() ? `<button type="button" class="btn btn-xs btn-soft" data-open-mapping-modal="" data-preset-pkg="${escapeHtml(pkg.package_id)}">+ เพิ่มความสัมพันธ์</button>` : ''}
          </div>
          <div class="detail-section-body">
            ${pkg.is_byod ? `
              <div class="notice-banner notice-byod">
                <i data-lucide="info" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
                <div>
                  <strong>แพ็กเกจนี้เป็น BYOD ลูกค้าใช้อุปกรณ์ Router ของตนเอง</strong><br>
                  <span>Mapping Type: BYOD · ไม่มีอุปกรณ์ Router แถมมากับแพ็กเกจนี้</span>
                </div>
              </div>
            ` : `
              <div style="display:flex;flex-direction:column;gap:10px">
                ${speedRule?.mode === 'condo_low_speed'
                  ? `${renderSpeedMappingCard(speedRule)}${bundledMaps.length ? `
                      <div style="border-top:1px dashed var(--eq-border);padding-top:10px;display:flex;flex-direction:column;gap:8px">
                        <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">ข้อมูลอ้างอิงระดับ Family Level เดิม (${bundledMaps.length} รายการ)</div>
                        ${bundledMaps.map((m) => renderDrawerMappingCard(m)).join('')}
                      </div>
                    ` : ''}`
                  : (bundledMaps.length
                    ? bundledMaps.map((m) => renderDrawerMappingCard(m)).join('')
                    : (speedRule && (speedRule.mode === 'general_speed' || speedRule.mode === 'fibrelan_exception')
                      ? renderSpeedMappingCard(speedRule)
                      : `<div class="notice-banner notice-warn">
                          <i data-lucide="alert-circle" style="width:16px;height:16px;flex-shrink:0;margin-top:2px"></i>
                          <div><strong>ยังไม่มีข้อมูลยืนยัน Router ที่มากับแพ็กเกจนี้</strong><br><span>ระบบไม่เดารุ่น Router จากความเร็วแพ็กเกจ — กรุณาเพิ่มข้อมูลเมื่อมีหลักฐานยืนยันทางการ</span></div>
                        </div>`))
                }
                ${compatibleMaps.length ? `
                  <div style="border-top:1px dashed var(--eq-border);padding-top:10px;display:flex;flex-direction:column;gap:8px">
                    <div style="font-size:11.5px;font-weight:700;color:var(--eq-muted)">Compatible Router — รุ่นรองรับ/ทดแทน (ไม่ใช่ Bundled Router)</div>
                    ${compatibleMaps.map((m) => renderDrawerMappingCard(m)).join('')}
                  </div>
                ` : ''}
              </div>
            `}
          </div>
        </section>

        <!-- SECTION 3: WI-FI INFORMATION -->
        <section class="detail-section">
          <div class="detail-section-head">
            <span class="detail-section-title">SECTION 3: WI-FI INFORMATION</span>
          </div>
          <div class="detail-section-body">
            ${pkg.is_byod
              ? `<div style="font-size:12.5px;color:var(--eq-muted)">แพ็กเกจนี้เป็น BYOD — มาตรฐาน Wi-Fi ขึ้นอยู่กับอุปกรณ์ Router ส่วนตัวของลูกค้า</div>`
              : (wifiRows.length
                ? `<div style="display:flex;flex-direction:column;gap:8px">
                    ${wifiRows.map((w) => `
                      <div class="spec-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
                        <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Generation</div>${specValueHtml(w.gen)}</div>
                        <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Standard</div>${specValueHtml(w.std)}</div>
                        <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Class</div><div class="spec-cell-val mono">${escapeHtml(w.cls || 'ยังไม่ยืนยัน Class')}</div></div>
                        <div class="spec-cell"><div class="spec-cell-label">Frequency Band</div>${specValueHtml(w.band)}</div>
                      </div>
                    `).join('')}
                  </div>`
                : (speedRule?.mode === 'condo_low_speed'
                  ? `<div class="spec-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
                      <div class="spec-cell"><div class="spec-cell-label">กลุ่ม Mapping</div><div class="spec-cell-val" style="color:var(--eq-blue)">${escapeHtml(speedRule.ruleLabel)}</div></div>
                      <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Class ในกลุ่มรุ่นที่รองรับ</div><div class="spec-cell-val">AX1800 (SR1041Y) · AC1200 (HG180Ev2) · Unknown / Awaiting Verification (HG180, ZXHN H267A)</div></div>
                    </div>`
                  : (speedRule?.mode === 'general_speed'
                    ? `<div class="spec-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
                        <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Generation</div><div class="spec-cell-val">${escapeHtml(speedRule.wifiGeneration || 'Wi-Fi 6')}</div></div>
                        <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Standard</div><div class="spec-cell-val mono">${escapeHtml(speedRule.wifiStandard || '802.11ax')}</div></div>
                        <div class="spec-cell"><div class="spec-cell-label">Wi-Fi Class (General Speed Mapping)</div><div class="spec-cell-val mono" style="color:var(--eq-blue)">${escapeHtml(speedRule.wifiClass)}</div></div>
                        <div class="spec-cell"><div class="spec-cell-label">เงื่อนไขความเร็ว</div><div class="spec-cell-val mono">Download ${speedRule.speed.download} Mbps</div></div>
                      </div>`
                    : `<div style="font-size:12.5px;color:var(--eq-muted)">ยังไม่มีข้อมูลยืนยัน Wi-Fi Generation / Wi-Fi Class สำหรับแพ็กเกจนี้</div>`))
              )
            }
          </div>
        </section>

        <!-- SECTION 4: SOURCE & VERIFICATION -->
        <section class="detail-section">
          <div class="detail-section-head">
            <span class="detail-section-title">SECTION 4: SOURCE &amp; VERIFICATION</span>
          </div>
          <div class="detail-section-body" style="display:flex;flex-direction:column;gap:10px">
            <div class="spec-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
              <div class="spec-cell"><div class="spec-cell-label">Package Source</div>${specValueHtml(pkg.source)}</div>
              <div class="spec-cell"><div class="spec-cell-label">Last Updated</div><div class="spec-cell-val mono">${escapeHtml(formatTimestamp(pkg.updated_at))}</div></div>
            </div>
            ${maps.length ? maps.map((m) => {
              const label = m.router_id === MODEL_NOT_SPECIFIED_ID
                ? `Model Not Specified (${m.wifi_class_override || '-'})`
                : `${m.router.brand} ${m.router.model_original}`;
              const expired = isMappingExpired(m);
              return `
                <div class="mapping-detail-card" style="font-size:12px">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;flex-wrap:wrap">
                    <strong>${escapeHtml(label)}</strong>
                    ${statusBadgeHtml(m.mapping_status)}
                  </div>
                  <div style="color:var(--eq-text-2)"><strong>Source:</strong> ${escapeHtml(m.source || 'ไม่ระบุ')}</div>
                  ${m.source_url ? `<div style="margin-top:3px"><strong>Source URL:</strong> ${sourceLinkHtml(m.source_url, m.source_url)}</div>` : `<div style="color:var(--eq-muted);margin-top:2px"><strong>Source URL:</strong> ยังไม่ได้แนบลิงก์อ้างอิง</div>`}
                  ${m.evidence_description ? `<div style="color:var(--eq-text-2);margin-top:3px"><strong>Evidence:</strong> ${escapeHtml(m.evidence_description)}</div>` : ''}
                  <div class="meta-line" style="font-size:11.5px;margin-top:4px">
                    <span>Last Verified: <strong class="mono">${escapeHtml(m.last_verified_date || 'ไม่ระบุ')}</strong></span>
                    <span class="meta-dot">·</span>
                    <span>Effective: <strong class="mono">${escapeHtml(m.effective_date || 'ไม่ระบุ')}</strong></span>
                    <span class="meta-dot">·</span>
                    <span>Expiry: <strong class="mono" style="${expired ? 'color:var(--eq-risk)' : ''}">${escapeHtml(m.expiry_date || 'ไม่ระบุ')}${expired ? ' (หมดอายุ)' : ''}</strong></span>
                    ${m.service_area ? `<span class="meta-dot">·</span><span>Area: <strong>${escapeHtml(m.service_area)}</strong></span>` : ''}
                  </div>
                </div>
              `;
            }).join('') : `<div style="font-size:12px;color:var(--eq-muted)">ยังไม่มีรายการหลักฐานความสัมพันธ์ Router สำหรับแพ็กเกจนี้</div>`}
          </div>
        </section>
      `,
      footer: `
        <button type="button" class="btn" data-copy="${escapeHtml(pkg.package_name_original)}" data-copy-label="ชื่อแพ็กเกจเต็ม">
          <i data-lucide="copy" style="width:14px;height:14px"></i>
          คัดลอกชื่อแพ็กเกจเต็ม
        </button>
        ${canEditCatalog() ? `
          <button type="button" class="btn btn-primary" data-open-pkg-modal="${escapeHtml(pkg.package_id)}">
            <i data-lucide="pencil" style="width:14px;height:14px"></i>
            แก้ไขแพ็กเกจนี้
          </button>
        ` : ''}
      `
    };
  }
  return null;
}
