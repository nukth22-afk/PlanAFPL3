// =========================================================================
// Main Controller & Event Wiring — อุปกรณ์ & แพ็กเกจ
// Router & Package Intelligence System
// =========================================================================

import { PACKAGE_GROUPS, WIFI_CLASS_GROUPS, MODEL_NOT_SPECIFIED_ID } from './data/baseline.js';
import {
  state,
  subscribe,
  updatePrefs,
  buildIndexes,
  inferWifiMetaFromClass,
  initFirebaseAndAuth,
  savePackageRecord,
  deletePackageRecord,
  saveRouterRecord,
  deleteRouterRecord,
  saveMappingRecord,
  saveMappingBatch,
  deleteMappingRecord,
  saveWifiStandardRecord,
  deleteWifiStandardRecord,
  restoreBaselineRecord,
  getDeleteImpact,
  createAutoBackup,
  restoreFromBackup,
  exportFullJson,
  exportFullAuditJson,
  exportTableCsv,
  exportAllExcel,
  parseImportFile,
  applyImportPreview
} from './core/store.js';
import { escapeHtml } from './core/search.js';
import { PAGE_META, renderActiveView, renderDrawerContent } from './ui/views.js';

// =========================================================================
// TOAST & CLIPBOARD
// =========================================================================

let toastTimer = null;

export function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

async function copyText(text, label = '') {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(`คัดลอก${label ? ' ' + label : ''}เรียบร้อย`);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(`คัดลอก${label ? ' ' + label : ''}เรียบร้อย`);
    } catch {
      showToast('ไม่สามารถคัดลอกข้อความได้');
    }
    ta.remove();
  }
}

// =========================================================================
// SIDEBAR & ACCESS GATE
// =========================================================================

function applySidebarState() {
  const shell = document.getElementById('appShell');
  if (!shell) return;
  shell.classList.toggle('sidebar-collapsed', Boolean(state.sidebarCollapsed));
  shell.classList.toggle('mobile-open', Boolean(state.mobileMenuOpen));
  const btn = document.getElementById('btnToggleSidebar');
  if (btn) {
    btn.innerHTML = `<i data-lucide="${state.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close'}" style="width:16px;height:16px"></i>`;
    refreshIcons();
  }
}

function setAccessGate(mode, title, desc) {
  const gate = document.getElementById('adminAccessGate');
  const shell = document.getElementById('appShell');
  const tEl = document.getElementById('accessGateTitle');
  const dEl = document.getElementById('accessGateDesc');
  if (mode === 'granted') {
    gate?.classList.add('hidden');
    shell?.classList.remove('hidden');
  } else {
    shell?.classList.add('hidden');
    gate?.classList.remove('hidden');
    if (tEl && title) tEl.textContent = title;
    if (dEl && desc) dEl.textContent = desc;
  }
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

// =========================================================================
// RENDER PIPELINE (WITH ACTIVE INPUT FOCUS PRESERVATION)
// =========================================================================

function captureFocus() {
  const active = document.activeElement;
  if (!active || !active.id) return null;
  if (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA') return null;
  return {
    id: active.id,
    start: active.selectionStart,
    end: active.selectionEnd
  };
}

function restoreFocus(snap) {
  if (!snap || !snap.id) return;
  const el = document.getElementById(snap.id);
  if (!el) return;
  el.focus({ preventScroll: true });
  if (typeof snap.start === 'number' && typeof el.setSelectionRange === 'function') {
    try { el.setSelectionRange(snap.start, snap.end); } catch { /* ignore */ }
  }
}

function renderAll() {
  const focusSnap = captureFocus();

  const { html, idx } = renderActiveView();
  const viewport = document.getElementById('mainViewport');
  if (viewport) viewport.innerHTML = html;

  // Update sidebar active state & live counts
  document.querySelectorAll('#sidebarNav [data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === state.page);
  });
  const setCount = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setCount('navCountPkg', idx.packages.length);
  setCount('navCountRouter', idx.routers.length);
  setCount('navCountWifi', idx.wifiStandards.length);
  setCount('navCountMap', idx.resolvedMappings.length);

  // Update Topbar Breadcrumb & DB status
  const crumb = document.getElementById('topbarBreadcrumb');
  if (crumb) crumb.textContent = PAGE_META[state.page]?.title || 'Dashboard';

  const dbChip = document.getElementById('dbStatusChip');
  const dbLabel = document.getElementById('dbStatusLabel');
  if (dbChip && dbLabel) {
    dbChip.classList.remove('live', 'local', 'error');
    if (state.dbStatus === 'live') {
      dbChip.classList.add('live');
      dbLabel.textContent = 'Firestore Live';
    } else if (state.dbStatus === 'local') {
      dbChip.classList.add('local');
      dbLabel.textContent = 'Local Ready';
    } else {
      dbLabel.textContent = 'กำลังเชื่อมต่อ...';
    }
  }

  // Update Drawer
  renderDrawer(idx);

  // Update Icons & restore active input cursor
  refreshIcons();
  restoreFocus(focusSnap);
}

function renderDrawer(idx = buildIndexes()) {
  const backdrop = document.getElementById('drawerBackdrop');
  const drawer = document.getElementById('detailDrawer');
  const data = renderDrawerContent(idx);
  if (!data) {
    backdrop?.classList.remove('open');
    drawer?.classList.remove('open');
    drawer?.setAttribute('aria-hidden', 'true');
    return;
  }
  document.getElementById('drawerEyebrow').innerHTML = data.eyebrow;
  document.getElementById('drawerTitle').textContent = data.title;
  document.getElementById('drawerBody').innerHTML = data.body;
  document.getElementById('drawerFooter').innerHTML = data.footer;
  backdrop?.classList.add('open');
  drawer?.classList.add('open');
  drawer?.setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  state.drawer = null;
  renderDrawer();
}

function navigateTo(page) {
  state.page = page;
  state.mobileMenuOpen = false;
  applySidebarState();
  renderAll();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// =========================================================================
// MODALS (PACKAGE / ROUTER / MAPPING / WIFI / CONFIRM DELETE)
// =========================================================================

function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

function openPackageModal(pkgId = '') {
  const idx = buildIndexes();
  const pkg = pkgId ? idx.pkgById.get(pkgId) : null;

  const groupSel = document.getElementById('pfGroup');
  groupSel.innerHTML = PACKAGE_GROUPS.map((g) => `<option value="${g}">${g}</option>`).join('');
  if (pkg && !PACKAGE_GROUPS.includes(pkg.package_group)) {
    const opt = document.createElement('option');
    opt.value = pkg.package_group;
    opt.textContent = pkg.package_group;
    groupSel.appendChild(opt);
  }

  document.getElementById('pkgModalTitle').textContent = pkg ? 'แก้ไขข้อมูลแพ็กเกจ' : 'เพิ่มแพ็กเกจใหม่';
  document.getElementById('pfId').value = pkg ? pkg.package_id : '';
  document.getElementById('pfOriginalName').value = pkg ? pkg.package_name_original : '';
  groupSel.value = pkg ? pkg.package_group : PACKAGE_GROUPS[0];
  document.getElementById('pfStatus').value = pkg ? pkg.package_status : 'Active';
  document.getElementById('pfDl').value = pkg ? (pkg.download_speed || 0) : 1000;
  document.getElementById('pfUl').value = pkg ? (pkg.upload_speed || 0) : 1000;
  document.getElementById('pfPrice').value = pkg ? (pkg.monthly_price || 0) : 0;
  document.getElementById('pfContract').value = pkg ? (pkg.contract_months || 0) : 24;
  document.getElementById('pfPlaybox').value = pkg ? (pkg.ais_playbox || '') : '';
  document.getElementById('pfSim').value = pkg ? (pkg.mobile_sim_details || '') : '';
  document.getElementById('pfBundled').value = pkg ? (pkg.bundled_devices || '') : '';
  document.getElementById('pfEnt').value = pkg ? (pkg.entertainment_details || '') : '';
  document.getElementById('pfPromo').value = pkg ? (pkg.promotion_details || '') : '';
  document.getElementById('pfSource').value = pkg ? (pkg.source || '') : 'Admin UI';
  document.getElementById('pfByod').checked = Boolean(pkg && pkg.is_byod);
  document.getElementById('pfNotes').value = pkg ? (pkg.notes || '') : '';

  openModal('pkgModal');
}

function openRouterModal(routerId = '') {
  const idx = buildIndexes();
  const r = routerId ? idx.routerById.get(routerId) : null;

  const dl = document.getElementById('wifiClassDatalist');
  dl.innerHTML = idx.wifiStandards.map((w) => `<option value="${w.wifi_class}"></option>`).join('');

  document.getElementById('routerModalTitle').textContent = r ? `แก้ไข Router: ${r.brand} ${r.model_original}` : 'เพิ่มรุ่น Router ใหม่';
  document.getElementById('rfId').value = r ? r.router_id : '';
  document.getElementById('rfBrand').value = r ? r.brand : '';
  document.getElementById('rfModel').value = r ? r.model_original : '';
  document.getElementById('rfHwRev').value = r ? (r.hardware_revision || '') : '';
  document.getElementById('rfNormalizedModel').value = r ? (r.normalized_model_name || '') : '';
  document.getElementById('rfEquipCategory').value = r ? (r.equipment_category || 'Wi-Fi Router') : 'Wi-Fi Router';
  document.getElementById('rfAliases').value = r ? (r.model_aliases || '') : '';
  document.getElementById('rfWifiGen').value = r ? (r.wifi_generation || '') : '';
  document.getElementById('rfWifiStd').value = r ? (r.wifi_standard || '') : '';
  document.getElementById('rfWifiClass').value = r ? (r.wifi_class || '') : '';
  document.getElementById('rfBand').value = r ? (r.frequency_band || '') : '';
  document.getElementById('rfSpeed').value = r ? (r.wifi_speed || '') : '';
  document.getElementById('rfPorts').value = r ? (r.ethernet_ports || '') : '';
  document.getElementById('rfWanSpeed').value = r ? (r.wan_port_speed || '') : '';
  document.getElementById('rfLanSpeed').value = r ? (r.lan_port_speed || '') : '';
  document.getElementById('rfUsb').value = r ? (r.usb_ports || '') : '';
  document.getElementById('rfType').value = r ? (r.router_type || '') : '';
  document.getElementById('rfOnuSfuType').value = r ? (r.onu_sfu_type || '') : '';
  document.getElementById('rfMesh').value = r ? (r.mesh_support || 'Unverified') : 'Unverified';
  document.getElementById('rfMeshStream').value = r ? (r.mesh_stream || '') : '';
  document.getElementById('rfFttr').value = r ? (r.fttr_support || 'No') : 'No';
  document.getElementById('rfVoip').value = r ? (r.voip_support || 'Unverified') : 'Unverified';
  document.getElementById('rfEai').value = r ? (r.eai_support || 'Unverified') : 'Unverified';
  document.getElementById('rfSpecStatus').value = r ? (r.specification_status || 'Pending Verification') : 'Pending Verification';
  document.getElementById('rfSource').value = r ? (r.specification_source || '') : '';
  document.getElementById('rfGeneralCompat').value = r ? (r.general_compatibility || '') : '';
  document.getElementById('rfNotes').value = r ? (r.specification_notes || '') : '';

  openModal('routerModal');
}

const mappingModalState = {
  selectedClasses: new Set(),
  selectedRouterIds: new Set(),
  classOnlyMode: false,
  showUnclassed: false,
  editMappingId: '',
  editOriginalRouterId: '',
  editOriginalClass: ''
};

function normalizeWifiClassKey(cls) {
  return String(cls || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getRoutersGroupedByWifiClass(routers) {
  const byClass = new Map();
  const unclassed = [];
  const sorted = [...routers].sort((a, b) => a.brand.localeCompare(b.brand) || a.model_original.localeCompare(b.model_original));
  for (const r of sorted) {
    const key = normalizeWifiClassKey(r.wifi_class);
    if (!key) {
      unclassed.push(r);
      continue;
    }
    if (!byClass.has(key)) byClass.set(key, []);
    byClass.get(key).push(r);
  }
  return { byClass, unclassed };
}

function getAllWifiClassGroupsForPicker(idx) {
  const canonicalSet = new Set();
  const groups = WIFI_CLASS_GROUPS.map((g) => {
    g.classes.forEach((c) => canonicalSet.add(normalizeWifiClassKey(c)));
    return { ...g, classes: [...g.classes] };
  });

  const extraClasses = [];
  const seenExtra = new Set();
  for (const w of idx.wifiStandards) {
    const key = normalizeWifiClassKey(w.wifi_class);
    if (key && !canonicalSet.has(key) && !seenExtra.has(key)) {
      seenExtra.add(key);
      extraClasses.push(String(w.wifi_class).trim().toUpperCase());
    }
  }
  for (const r of idx.routers) {
    const key = normalizeWifiClassKey(r.wifi_class);
    if (key && !canonicalSet.has(key) && !seenExtra.has(key)) {
      seenExtra.add(key);
      extraClasses.push(key);
    }
  }
  if (extraClasses.length) {
    groups.push({
      id: 'wifi_custom',
      label: 'คลาสเพิ่มเติมในระบบ',
      generation: 'Custom',
      standard: 'Custom',
      classes: extraClasses.sort()
    });
  }
  return groups;
}

function renderMappingClassPickerAndRouters() {
  const idx = buildIndexes();
  const { byClass, unclassed } = getRoutersGroupedByWifiClass(idx.routers);
  const groups = getAllWifiClassGroupsForPicker(idx);
  const selectedPkgId = document.getElementById('mfPackageId')?.value || '';
  const pkgMaps = idx.mappingsByPkg.get(selectedPkgId) || [];
  const existingRouterIds = new Set(pkgMaps.filter((x) => x.router_id !== MODEL_NOT_SPECIFIED_ID).map((x) => x.router_id));
  const existingClassOnlyKeys = new Set(pkgMaps.filter((x) => x.router_id === MODEL_NOT_SPECIFIED_ID).map((x) => normalizeWifiClassKey(x.wifi_class_override)));
  const isClassOnly = Boolean(mappingModalState.classOnlyMode);

  const pickerEl = document.getElementById('mfClassPicker');
  if (pickerEl) {
    pickerEl.innerHTML = groups.map((g) => {
      const groupRouterTotal = g.classes.reduce((sum, cls) => sum + (byClass.get(normalizeWifiClassKey(cls))?.length || 0), 0);
      return `
        <div class="class-group-block">
          <div class="class-group-head">
            <span class="class-group-title">${escapeHtml(g.label)}</span>
            <span class="class-group-sub">${escapeHtml(g.standard)} · พบในฐานข้อมูล ${groupRouterTotal} รุ่น</span>
          </div>
          <div class="class-chip-grid">
            ${g.classes.map((cls) => {
              const key = normalizeWifiClassKey(cls);
              const count = byClass.get(key)?.length || 0;
              const checked = mappingModalState.selectedClasses.has(key);
              const chipState = checked ? 'selected' : (count > 0 || isClassOnly ? 'has-routers' : 'empty-class');
              return `
                <label class="class-chip ${chipState}">
                  <input type="checkbox" data-map-class="${escapeHtml(key)}" ${checked ? 'checked' : ''}>
                  <span class="class-chip-name">${escapeHtml(cls)}</span>
                  <span class="class-chip-count">${count}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');
  }

  // Gather matched routers from selected classes
  const orderedSelectedClasses = [];
  const seenCls = new Set();
  for (const g of groups) {
    for (const cls of g.classes) {
      const key = normalizeWifiClassKey(cls);
      if (mappingModalState.selectedClasses.has(key) && !seenCls.has(key)) {
        seenCls.add(key);
        orderedSelectedClasses.push({ label: cls, key, routers: byClass.get(key) || [] });
      }
    }
  }

  const matchedAllRouters = orderedSelectedClasses.flatMap((c) => c.routers);
  const emptySelectedClasses = orderedSelectedClasses.filter((c) => c.routers.length === 0);
  const selectedCount = mappingModalState.selectedRouterIds.size;

  const summaryEl = document.getElementById('mfClassSummary');
  const clearBtn = document.getElementById('btnClearMappingClasses');
  if (summaryEl) {
    if (isClassOnly) {
      if (mappingModalState.selectedClasses.size > 0) {
        summaryEl.textContent = `เลือกแล้ว ${mappingModalState.selectedClasses.size} คลาส (Model Not Specified)`;
        summaryEl.classList.add('active');
      } else {
        summaryEl.textContent = 'ยังไม่ได้เลือกคลาส (โหมดเฉพาะ Wi-Fi Class)';
        summaryEl.classList.remove('active');
      }
    } else if (mappingModalState.selectedClasses.size > 0 || selectedCount > 0) {
      summaryEl.textContent = `เลือกแล้ว ${mappingModalState.selectedClasses.size} คลาส · Router ${selectedCount} รุ่น`;
      summaryEl.classList.add('active');
    } else {
      summaryEl.textContent = 'ยังไม่ได้เลือกคลาส';
      summaryEl.classList.remove('active');
    }
  }
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', mappingModalState.selectedClasses.size === 0 && selectedCount === 0);
  }

  const actionsEl = document.getElementById('mfMatchedRouterActions');
  if (actionsEl) {
    actionsEl.innerHTML = isClassOnly ? '' : `
      ${matchedAllRouters.length > 0 ? `
        <button type="button" class="btn btn-xs" id="btnSelectAllMatchedRouters">เลือกทั้งหมด (${matchedAllRouters.length})</button>
        <button type="button" class="btn btn-xs" id="btnUnselectAllMatchedRouters">ไม่เลือกทั้งหมด</button>
      ` : ''}
      ${unclassed.length > 0 ? `
        <button type="button" class="btn btn-xs ${mappingModalState.showUnclassed ? 'btn-soft' : ''}" id="btnToggleUnclassedRouters">
          รุ่นไม่ระบุคลาส (${unclassed.length})
        </button>
      ` : ''}
    `;
  }

  const boxEl = document.getElementById('mfMatchedRoutersBox');
  if (boxEl) {
    if (isClassOnly) {
      const selectedClsLabels = orderedSelectedClasses.map((c) => {
        const already = existingClassOnlyKeys.has(c.key) && c.key !== mappingModalState.editOriginalClass;
        return `${c.label}${already ? ' (ผูกอยู่แล้ว)' : ''}`;
      });
      boxEl.innerHTML = `
        <div class="notice-banner notice-info" style="margin:0;font-size:12.5px">
          <i data-lucide="info" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i>
          <div>
            <strong>โหมดผูกเฉพาะ Wi-Fi Class (Model Not Specified)</strong><br>
            <span>ยืนยัน Wi-Fi Class ได้ แต่ยังไม่สามารถยืนยัน Hardware Model — ระบบจะบันทึกโดยไม่เดายี่ห้อ/รุ่นฮาร์ดแวร์</span>
            ${selectedClsLabels.length ? `<div style="margin-top:6px">คลาสที่จะบันทึก: <strong class="mono">${escapeHtml(selectedClsLabels.join(', '))}</strong></div>` : '<div style="margin-top:6px;color:var(--eq-muted)">กรุณาติ๊กเลือกคลาส Wi-Fi ด้านบนอย่างน้อย 1 คลาส</div>'}
          </div>
        </div>
      `;
    } else {
      const blocks = [];

      if (orderedSelectedClasses.length === 0 && !mappingModalState.showUnclassed) {
        blocks.push(`
          <div class="matched-routers-empty">
            ติ๊กเลือกคลาส Wi-Fi ด้านบน (เลือกได้หลายคลาส เช่น AX3000, BE3600) ระบบจะดึงรุ่น Router ที่สัมพันธ์ในฐานข้อมูลมาเลือกให้อัตโนมัติ หรือติ๊ก “ผูกเฉพาะ Wi-Fi Class (Model Not Specified)” หากยังไม่ยืนยันรุ่นฮาร์ดแวร์
          </div>
        `);
      } else {
        for (const grp of orderedSelectedClasses) {
          if (!grp.routers.length) continue;
          blocks.push(`
            <div class="matched-router-group">
              <div class="matched-router-group-head">
                <span class="badge-wifi">${escapeHtml(grp.label)}</span>
                <span class="matched-router-group-count">${grp.routers.length} รุ่นในฐานข้อมูล</span>
              </div>
              <div class="matched-router-grid">
                ${grp.routers.map((r) => {
                  const isChecked = mappingModalState.selectedRouterIds.has(r.router_id);
                  const alreadyLinked = existingRouterIds.has(r.router_id);
                  return `
                    <label class="matched-router-item ${isChecked ? 'checked' : ''}">
                      <input type="checkbox" data-map-router="${escapeHtml(r.router_id)}" ${isChecked ? 'checked' : ''}>
                      <span class="matched-router-text">
                        <strong>${escapeHtml(r.brand)}</strong> ${escapeHtml(r.model_original)}
                      </span>
                      ${alreadyLinked ? '<span class="matched-linked-tag">ผูกอยู่แล้ว</span>' : ''}
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          `);
        }

        if (emptySelectedClasses.length > 0) {
          blocks.push(`
            <div class="notice-banner notice-warn" style="padding:8px 11px;font-size:12px">
              คลาส <strong>${escapeHtml(emptySelectedClasses.map((c) => c.label).join(', '))}</strong> ยังไม่มีรุ่น Router ในฐานข้อมูล Router Master (สามารถติ๊ก “ผูกเฉพาะ Wi-Fi Class (Model Not Specified)” ด้านบนได้ทันที หรือเพิ่มรุ่น Router ในหน้า Router Master)
            </div>
          `);
        }

        if (mappingModalState.showUnclassed && unclassed.length > 0) {
          blocks.push(`
            <div class="matched-router-group">
              <div class="matched-router-group-head">
                <span class="status-badge status-pending">รุ่นไม่ระบุคลาส (SFU / FTTR / ONR)</span>
                <span class="matched-router-group-count">${unclassed.length} รุ่น</span>
              </div>
              <div class="matched-router-grid">
                ${unclassed.map((r) => {
                  const isChecked = mappingModalState.selectedRouterIds.has(r.router_id);
                  const alreadyLinked = existingRouterIds.has(r.router_id);
                  return `
                    <label class="matched-router-item ${isChecked ? 'checked' : ''}">
                      <input type="checkbox" data-map-router="${escapeHtml(r.router_id)}" ${isChecked ? 'checked' : ''}>
                      <span class="matched-router-text">
                        <strong>${escapeHtml(r.brand)}</strong> ${escapeHtml(r.model_original)}
                      </span>
                      ${alreadyLinked ? '<span class="matched-linked-tag">ผูกอยู่แล้ว</span>' : ''}
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          `);
        }
      }

      boxEl.innerHTML = blocks.join('');
    }
  }

  const submitBtn = document.getElementById('mfSubmitBtn');
  if (submitBtn) {
    if (isClassOnly) {
      const cCount = mappingModalState.selectedClasses.size;
      submitBtn.textContent = cCount > 0 ? `บันทึกเฉพาะคลาส (${cCount} คลาส)` : 'บันทึกความสัมพันธ์';
    } else {
      submitBtn.textContent = selectedCount > 0
        ? `บันทึกความสัมพันธ์ (${selectedCount} รุ่น)`
        : 'บันทึกความสัมพันธ์';
    }
  }
  refreshIcons();
}

function openMappingModal(mappingId = '', presetPkg = '', presetRouter = '') {
  const idx = buildIndexes();
  const m = mappingId ? idx.resolvedMappings.find((x) => x.mapping_id === mappingId) : null;

  const pkgSel = document.getElementById('mfPackageId');
  const sortedPkgs = [...idx.packages].sort((a, b) => a.package_name_original.localeCompare(b.package_name_original));
  pkgSel.innerHTML = sortedPkgs.map((p) => {
    const opt = document.createElement('option');
    opt.value = p.package_id;
    opt.textContent = p.package_name_original;
    return opt.outerHTML;
  }).join('');

  const todayIso = new Date().toISOString().slice(0, 10);
  document.getElementById('mappingModalTitle').textContent = m ? 'แก้ไขความสัมพันธ์ Package ↔ Router' : 'เพิ่มความสัมพันธ์ Package ↔ Router';
  document.getElementById('mfId').value = m ? m.mapping_id : '';
  pkgSel.value = m ? m.package_id : (presetPkg || sortedPkgs[0]?.package_id || '');
  document.getElementById('mfType').value = m ? (m.mapping_type || 'Bundled Router') : 'Bundled Router';
  document.getElementById('mfStatus').value = m ? m.mapping_status : 'Confirmed';
  document.getElementById('mfScope').value = m ? m.mapping_scope : 'Model Family';
  const prioritySel = document.getElementById('mfPriority');
  if (prioritySel) prioritySel.value = m ? (m.is_exclusive ? 'EXCLUSIVE' : (m.mapping_priority || 'EXACT')) : 'EXACT';
  document.getElementById('mfRole').value = m ? m.role : 'Primary';
  document.getElementById('mfUnits').value = m ? (m.unit_count ?? 0) : 0;
  document.getElementById('mfHwRev').value = m ? (m.hardware_revision || '') : '';
  document.getElementById('mfSource').value = m ? (m.source || '') : 'Admin Verification';
  document.getElementById('mfSourceUrl').value = m ? (m.source_url || '') : '';
  document.getElementById('mfEvidence').value = m ? (m.evidence_description || '') : '';
  document.getElementById('mfEffectiveDate').value = m ? (m.effective_date || '') : '';
  document.getElementById('mfExpiryDate').value = m ? (m.expiry_date || '') : '';
  document.getElementById('mfLastVerifiedDate').value = m ? (m.last_verified_date || '') : todayIso;
  document.getElementById('mfServiceArea').value = m ? (m.service_area || '') : '';
  document.getElementById('mfNotes').value = m ? (m.mapping_notes || '') : '';

  // Initialize class & router selection state
  mappingModalState.selectedClasses.clear();
  mappingModalState.selectedRouterIds.clear();
  mappingModalState.showUnclassed = false;
  mappingModalState.classOnlyMode = false;
  mappingModalState.editMappingId = m ? m.mapping_id : '';
  mappingModalState.editOriginalRouterId = m ? m.router_id : '';
  mappingModalState.editOriginalClass = '';

  const classOnlyCheckbox = document.getElementById('mfClassOnlyMode');

  if (m && m.router_id === MODEL_NOT_SPECIFIED_ID) {
    mappingModalState.classOnlyMode = true;
    if (classOnlyCheckbox) classOnlyCheckbox.checked = true;
    const clsKey = normalizeWifiClassKey(m.wifi_class_override);
    if (clsKey) {
      mappingModalState.selectedClasses.add(clsKey);
      mappingModalState.editOriginalClass = clsKey;
    }
  } else {
    if (classOnlyCheckbox) classOnlyCheckbox.checked = false;
    const targetRouterId = m ? m.router_id : presetRouter;
    if (targetRouterId) {
      const targetRouter = idx.routerById.get(targetRouterId);
      if (targetRouter) {
        const clsKey = normalizeWifiClassKey(targetRouter.wifi_class);
        if (clsKey) {
          mappingModalState.selectedClasses.add(clsKey);
        } else {
          mappingModalState.showUnclassed = true;
        }
        mappingModalState.selectedRouterIds.add(targetRouter.router_id);
      }
    }
  }

  renderMappingClassPickerAndRouters();
  openModal('mappingModal');
}

function openWifiModal(wifiId = '') {
  const idx = buildIndexes();
  const w = wifiId ? idx.wifiStandards.find((x) => x.wifi_id === wifiId) : null;

  document.getElementById('wifiModalTitle').textContent = w ? `แก้ไข Wi-Fi Class: ${w.wifi_class}` : 'เพิ่ม Wi-Fi Class ใหม่';
  document.getElementById('wfId').value = w ? w.wifi_id : '';
  document.getElementById('wfClass').value = w ? w.wifi_class : '';
  document.getElementById('wfGen').value = w ? w.wifi_generation : 'Wi-Fi 6';
  document.getElementById('wfStd').value = w ? w.wifi_standard : '802.11ax';
  document.getElementById('wfBand').value = w ? (w.frequency_band || '') : 'Dual Band 2.4 GHz / 5 GHz';
  document.getElementById('wfDesc').value = w ? (w.description || '') : '';

  openModal('wifiModal');
}

let pendingConfirmAction = null;

function openConfirmDelete(type, id, label) {
  const impact = getDeleteImpact(type, id);
  document.getElementById('confirmTitle').textContent = 'ยืนยันการลบข้อมูล';
  document.getElementById('confirmMessage').textContent = `ต้องการลบรายการ “${label}” ใช่หรือไม่?`;
  const box = document.getElementById('confirmImpactBox');
  if (impact.relatedCount > 0) {
    box.textContent = impact.message;
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }

  pendingConfirmAction = async () => {
    try {
      if (type === 'package') await deletePackageRecord(id);
      else if (type === 'router') await deleteRouterRecord(id);
      else if (type === 'mapping') await deleteMappingRecord(id);
      else if (type === 'wifi') await deleteWifiStandardRecord(id);
      if (state.drawer && state.drawer.id === id) closeDrawer();
      showToast('ลบข้อมูลเรียบร้อย');
      renderAll();
    } catch {
      showToast('ลบข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์');
    }
  };
  openModal('confirmModal');
}

// =========================================================================
// FORM SUBMISSIONS
// =========================================================================

document.getElementById('pkgForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const name = document.getElementById('pfOriginalName').value.trim();
  if (!name) { showToast('กรุณากรอกชื่อแพ็กเกจต้นฉบับ'); return; }
  const btn = document.getElementById('pfSubmitBtn');
  btn.disabled = true;
  try {
    await savePackageRecord({
      package_id: document.getElementById('pfId').value.trim(),
      package_name_original: name,
      package_group: document.getElementById('pfGroup').value,
      package_status: document.getElementById('pfStatus').value,
      download_speed: document.getElementById('pfDl').value,
      upload_speed: document.getElementById('pfUl').value,
      monthly_price: document.getElementById('pfPrice').value,
      contract_months: document.getElementById('pfContract').value,
      ais_playbox: document.getElementById('pfPlaybox').value,
      mobile_sim_details: document.getElementById('pfSim').value,
      bundled_devices: document.getElementById('pfBundled').value,
      entertainment_details: document.getElementById('pfEnt').value,
      promotion_details: document.getElementById('pfPromo').value,
      source: document.getElementById('pfSource').value,
      is_byod: document.getElementById('pfByod').checked,
      notes: document.getElementById('pfNotes').value,
      deleted: false
    });
    closeModal('pkgModal');
    showToast('บันทึกข้อมูลแพ็กเกจเรียบร้อย');
    renderAll();
  } catch {
    showToast('บันทึกข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ผู้ดูแลระบบ');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('routerForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const brand = document.getElementById('rfBrand').value.trim();
  const model = document.getElementById('rfModel').value.trim();
  if (!brand || !model) { showToast('กรุณากรอกยี่ห้อและชื่อรุ่น Router'); return; }
  const btn = document.getElementById('rfSubmitBtn');
  btn.disabled = true;
  try {
    const res = await saveRouterRecord({
      router_id: document.getElementById('rfId').value.trim(),
      brand,
      model_original: model,
      hardware_revision: document.getElementById('rfHwRev').value,
      normalized_model_name: document.getElementById('rfNormalizedModel').value,
      equipment_category: document.getElementById('rfEquipCategory').value,
      model_aliases: document.getElementById('rfAliases').value,
      wifi_generation: document.getElementById('rfWifiGen').value,
      wifi_standard: document.getElementById('rfWifiStd').value,
      wifi_class: document.getElementById('rfWifiClass').value,
      frequency_band: document.getElementById('rfBand').value,
      wifi_speed: document.getElementById('rfSpeed').value,
      ethernet_ports: document.getElementById('rfPorts').value,
      wan_port_speed: document.getElementById('rfWanSpeed').value,
      lan_port_speed: document.getElementById('rfLanSpeed').value,
      usb_ports: document.getElementById('rfUsb').value,
      router_type: document.getElementById('rfType').value,
      onu_sfu_type: document.getElementById('rfOnuSfuType').value,
      mesh_support: document.getElementById('rfMesh').value,
      mesh_stream: document.getElementById('rfMeshStream').value,
      fttr_support: document.getElementById('rfFttr').value,
      voip_support: document.getElementById('rfVoip').value,
      eai_support: document.getElementById('rfEai').value,
      specification_status: document.getElementById('rfSpecStatus').value,
      specification_source: document.getElementById('rfSource').value,
      general_compatibility: document.getElementById('rfGeneralCompat').value,
      specification_notes: document.getElementById('rfNotes').value,
      deleted: false
    });
    state.selectedRouterId = res.id;
    closeModal('routerModal');
    showToast('บันทึกข้อมูล Router เรียบร้อย');
    renderAll();
  } catch {
    showToast('บันทึกข้อมูล Router ไม่สำเร็จ');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('mappingForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const pkgId = document.getElementById('mfPackageId').value;
  const sourceUrl = document.getElementById('mfSourceUrl').value.trim();

  if (!pkgId) {
    showToast('กรุณาเลือกแพ็กเกจ');
    return;
  }
  if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) {
    showToast('Source URL ต้องขึ้นต้นด้วย http:// หรือ https://');
    return;
  }

  const isClassOnly = Boolean(mappingModalState.classOnlyMode);
  const selectedClasses = Array.from(mappingModalState.selectedClasses);
  const routerIds = Array.from(mappingModalState.selectedRouterIds);

  if (isClassOnly && !selectedClasses.length) {
    showToast('กรุณาเลือกคลาส Wi-Fi อย่างน้อย 1 คลาส สำหรับโหมด Model Not Specified');
    return;
  }
  if (!isClassOnly && !routerIds.length) {
    if (selectedClasses.length > 0) {
      showToast('คลาสที่เลือกยังไม่มีรุ่น Router ที่ถูกเลือก กรุณาเลือกคลาสที่มีรุ่น Router หรือติ๊กโหมดผูกเฉพาะ Wi-Fi Class');
    } else {
      showToast('กรุณาเลือกคลาส Wi-Fi อย่างน้อย 1 คลาส');
    }
    return;
  }

  const idx = buildIndexes();
  const existingPkgMaps = idx.mappingsByPkg.get(pkgId) || [];

  const mappingPriority = document.getElementById('mfPriority')?.value || 'EXACT';
  const common = {
    package_id: pkgId,
    mapping_type: document.getElementById('mfType').value,
    mapping_status: document.getElementById('mfStatus').value,
    mapping_scope: document.getElementById('mfScope').value,
    mapping_priority: mappingPriority,
    is_exclusive: mappingPriority === 'EXCLUSIVE',
    role: document.getElementById('mfRole').value,
    unit_count: document.getElementById('mfUnits').value,
    hardware_revision: document.getElementById('mfHwRev').value.trim(),
    source: document.getElementById('mfSource').value.trim(),
    source_url: sourceUrl,
    evidence_description: document.getElementById('mfEvidence').value.trim(),
    effective_date: document.getElementById('mfEffectiveDate').value,
    expiry_date: document.getElementById('mfExpiryDate').value,
    last_verified_date: document.getElementById('mfLastVerifiedDate').value,
    service_area: document.getElementById('mfServiceArea').value.trim(),
    mapping_notes: document.getElementById('mfNotes').value.trim(),
    deleted: false
  };

  let records = [];
  let skippedDupCount = 0;

  if (isClassOnly) {
    for (const clsKey of selectedClasses) {
      const existingSame = existingPkgMaps.find((x) =>
        x.router_id === MODEL_NOT_SPECIFIED_ID
        && normalizeWifiClassKey(x.wifi_class_override) === clsKey
      );
      const isEditingThis = Boolean(
        mappingModalState.editMappingId
        && mappingModalState.editOriginalRouterId === MODEL_NOT_SPECIFIED_ID
        && clsKey === mappingModalState.editOriginalClass
      );
      if (existingSame && !isEditingThis && existingSame.mapping_id !== mappingModalState.editMappingId) {
        skippedDupCount += 1;
        continue;
      }
      const meta = inferWifiMetaFromClass(clsKey);
      records.push({
        ...common,
        mapping_id: isEditingThis ? mappingModalState.editMappingId : '',
        router_id: MODEL_NOT_SPECIFIED_ID,
        mapping_scope: common.mapping_scope || 'Exact Class',
        wifi_class_override: clsKey,
        wifi_generation_override: meta.generation || ''
      });
    }
  } else {
    for (const routerId of routerIds) {
      const existingSame = existingPkgMaps.find((x) => x.router_id === routerId);
      const isEditingThis = Boolean(mappingModalState.editMappingId && routerId === mappingModalState.editOriginalRouterId);
      if (existingSame && !isEditingThis && existingSame.mapping_id !== mappingModalState.editMappingId) {
        skippedDupCount += 1;
        continue;
      }
      records.push({
        ...common,
        mapping_id: isEditingThis ? mappingModalState.editMappingId : '',
        router_id: routerId,
        wifi_class_override: '',
        wifi_generation_override: ''
      });
    }
  }

  if (!records.length) {
    showToast('รายการที่เลือกทั้งหมดผูกกับแพ็กเกจนี้อยู่แล้ว (ป้องกันข้อมูลซ้ำ)');
    return;
  }

  const btn = document.getElementById('mfSubmitBtn');
  btn.disabled = true;
  try {
    const res = await saveMappingBatch(records);
    closeModal('mappingModal');
    const suffix = skippedDupCount > 0 ? ` (ข้ามรายการที่ผูกซ้ำ ${skippedDupCount})` : '';
    if (res?.conflictCount > 0) {
      showToast(`ตรวจพบ Conflict กับ Exclusive Router Mapping (${res.conflictCount} รายการ) — ระบบติดสถานะ Conflict / Needs Review ให้แล้ว`);
    } else if (isClassOnly) {
      showToast(`บันทึกเฉพาะคลาสสำเร็จ ${records.length} รายการ (${selectedClasses.join(', ')})${suffix}`);
    } else {
      showToast(`บันทึกความสัมพันธ์สำเร็จ ${records.length} รุ่น${selectedClasses.length ? ` (${selectedClasses.join(', ')})` : ''}${suffix}`);
    }
    renderAll();
  } catch {
    showToast('บันทึกความสัมพันธ์ไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ผู้ดูแลระบบ');
  } finally {
    btn.disabled = false;
  }
});

// Mapping Modal interactive class & router selection listeners
document.getElementById('mfPackageId').addEventListener('change', () => {
  renderMappingClassPickerAndRouters();
});

document.getElementById('mfClassOnlyMode').addEventListener('change', (ev) => {
  mappingModalState.classOnlyMode = Boolean(ev.target.checked);
  if (mappingModalState.classOnlyMode) {
    document.getElementById('mfScope').value = 'Exact Class';
  }
  renderMappingClassPickerAndRouters();
});

document.getElementById('btnClearMappingClasses').addEventListener('click', () => {
  mappingModalState.selectedClasses.clear();
  mappingModalState.selectedRouterIds.clear();
  renderMappingClassPickerAndRouters();
});

document.getElementById('mfClassPicker').addEventListener('change', (ev) => {
  const input = ev.target.closest('input[data-map-class]');
  if (!input) return;
  const clsKey = input.dataset.mapClass;
  const idx = buildIndexes();
  const { byClass } = getRoutersGroupedByWifiClass(idx.routers);
  const classRouters = byClass.get(clsKey) || [];

  if (input.checked) {
    mappingModalState.selectedClasses.add(clsKey);
    for (const r of classRouters) {
      mappingModalState.selectedRouterIds.add(r.router_id);
    }
  } else {
    mappingModalState.selectedClasses.delete(clsKey);
    for (const r of classRouters) {
      mappingModalState.selectedRouterIds.delete(r.router_id);
    }
  }
  renderMappingClassPickerAndRouters();
});

document.getElementById('mfMatchedRoutersBox').addEventListener('change', (ev) => {
  const input = ev.target.closest('input[data-map-router]');
  if (!input) return;
  const rId = input.dataset.mapRouter;
  if (input.checked) {
    mappingModalState.selectedRouterIds.add(rId);
  } else {
    mappingModalState.selectedRouterIds.delete(rId);
  }
  renderMappingClassPickerAndRouters();
});

document.getElementById('mfMatchedRouterActions').addEventListener('click', (ev) => {
  if (ev.target.closest('#btnSelectAllMatchedRouters')) {
    const idx = buildIndexes();
    const { byClass } = getRoutersGroupedByWifiClass(idx.routers);
    for (const clsKey of mappingModalState.selectedClasses) {
      for (const r of (byClass.get(clsKey) || [])) {
        mappingModalState.selectedRouterIds.add(r.router_id);
      }
    }
    renderMappingClassPickerAndRouters();
    return;
  }
  if (ev.target.closest('#btnUnselectAllMatchedRouters')) {
    const idx = buildIndexes();
    const { byClass } = getRoutersGroupedByWifiClass(idx.routers);
    for (const clsKey of mappingModalState.selectedClasses) {
      for (const r of (byClass.get(clsKey) || [])) {
        mappingModalState.selectedRouterIds.delete(r.router_id);
      }
    }
    renderMappingClassPickerAndRouters();
    return;
  }
  if (ev.target.closest('#btnToggleUnclassedRouters')) {
    mappingModalState.showUnclassed = !mappingModalState.showUnclassed;
    renderMappingClassPickerAndRouters();
  }
});

document.getElementById('wifiForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const cls = document.getElementById('wfClass').value.trim();
  if (!cls) { showToast('กรุณากรอกชื่อ Wi-Fi Class'); return; }
  const btn = document.getElementById('wfSubmitBtn');
  btn.disabled = true;
  try {
    await saveWifiStandardRecord({
      wifi_id: document.getElementById('wfId').value.trim(),
      wifi_class: cls,
      wifi_generation: document.getElementById('wfGen').value,
      wifi_standard: document.getElementById('wfStd').value,
      frequency_band: document.getElementById('wfBand').value,
      description: document.getElementById('wfDesc').value,
      deleted: false
    });
    state.selectedWifiClass = cls;
    closeModal('wifiModal');
    showToast(`บันทึก Wi-Fi Class ${cls} เรียบร้อย`);
    renderAll();
  } catch {
    showToast('บันทึก Wi-Fi Class ไม่สำเร็จ');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('confirmOkBtn').addEventListener('click', async () => {
  const fn = pendingConfirmAction;
  pendingConfirmAction = null;
  closeModal('confirmModal');
  if (fn) await fn();
});

// =========================================================================
// SHELL CONTROLS & GLOBAL SEARCH
// =========================================================================

document.getElementById('btnToggleSidebar').addEventListener('click', () => {
  updatePrefs({ sidebarCollapsed: !state.sidebarCollapsed });
  applySidebarState();
});

document.getElementById('btnMobileMenu').addEventListener('click', () => {
  state.mobileMenuOpen = !state.mobileMenuOpen;
  applySidebarState();
});

document.getElementById('sidebarBackdrop').addEventListener('click', () => {
  state.mobileMenuOpen = false;
  applySidebarState();
});

document.getElementById('btnTopbarSettings').addEventListener('click', () => {
  navigateTo('settings');
});

document.getElementById('btnCloseDrawer').addEventListener('click', closeDrawer);
document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);

const globalSearchInput = document.getElementById('globalSearchInput');
globalSearchInput.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    state.universalQuery = globalSearchInput.value.trim();
    navigateTo('universal-search');
  }
});
globalSearchInput.addEventListener('input', () => {
  if (state.page === 'universal-search') {
    state.universalQuery = globalSearchInput.value;
    renderAll();
  }
});

// =========================================================================
// DELEGATED CLICK / INPUT / CHANGE / FILE HANDLERS
// =========================================================================

document.addEventListener('click', async (ev) => {
  const target = ev.target;

  // Sidebar navigation
  const navBtn = target.closest('[data-nav]');
  if (navBtn) {
    navigateTo(navBtn.dataset.nav);
    return;
  }

  const jumpPage = target.closest('[data-nav-jump]');
  if (jumpPage) {
    navigateTo(jumpPage.dataset.navJump);
    return;
  }

  // KPI Quick Jumps & Audit Tabs
  const auditTabBtn = target.closest('[data-audit-tab]');
  if (auditTabBtn) {
    state.auditChecklistTab = auditTabBtn.dataset.auditTab;
    renderAll();
    return;
  }
  const mapSubViewBtn = target.closest('[data-mapping-subview]');
  if (mapSubViewBtn) {
    state.masterMappingSubView = mapSubViewBtn.dataset.mappingSubview;
    renderAll();
    return;
  }
  const jumpMapStatus = target.closest('[data-jump-mapping-status]');
  if (jumpMapStatus) {
    const st = jumpMapStatus.dataset.jumpMappingStatus || '';
    state.masterMappingStatus = st;
    state.masterMappingUnverifiedOnly = st === 'Unverified';
    state.masterMappingSourceFilter = '';
    state.masterMappingSubView = 'table';
    navigateTo('mapping-master');
    return;
  }
  const jumpMapSource = target.closest('[data-jump-mapping-source]');
  if (jumpMapSource) {
    state.masterMappingSourceFilter = jumpMapSource.dataset.jumpMappingSource || '';
    state.masterMappingStatus = '';
    state.masterMappingUnverifiedOnly = false;
    state.masterMappingSubView = 'table';
    navigateTo('mapping-master');
    return;
  }
  const jumpPkgMapped = target.closest('[data-jump-pkg-mapped]');
  if (jumpPkgMapped) {
    state.pkgFilters.hasMapping = jumpPkgMapped.dataset.jumpPkgMapped || 'yes';
    state.pkgFilters.isByod = '';
    navigateTo('package-search');
    return;
  }
  if (target.closest('[data-jump-unverified-mappings]')) {
    state.masterMappingUnverifiedOnly = true;
    state.masterMappingStatus = 'Unverified';
    state.masterMappingSourceFilter = '';
    state.masterMappingSubView = 'table';
    navigateTo('mapping-master');
    return;
  }
  if (target.closest('[data-jump-byod-packages]')) {
    state.pkgFilters.isByod = 'yes';
    state.pkgFilters.hasMapping = '';
    navigateTo('package-search');
    return;
  }
  if (target.closest('[data-jump-missing-mappings]')) {
    state.auditChecklistTab = 'packagesWithoutRouter';
    const el = document.getElementById('missingMappingAuditCard');
    if (el) {
      renderAll();
      setTimeout(() => document.getElementById('missingMappingAuditCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
    } else {
      navigateTo('dashboard');
      setTimeout(() => document.getElementById('missingMappingAuditCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
    return;
  }
  if (target.closest('[data-jump-unconfirmed-wifi]')) {
    state.selectedWifiClass = '__unconfirmed__';
    navigateTo('wifi-class-search');
    return;
  }

  // Copy
  const copyBtn = target.closest('[data-copy]');
  if (copyBtn) {
    await copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLabel || '');
    return;
  }

  // Jump to Router detail
  const jumpRouter = target.closest('[data-jump-router]');
  if (jumpRouter) {
    closeDrawer();
    state.selectedRouterId = jumpRouter.dataset.jumpRouter;
    state.routerAssocStatusFilter = 'all';
    state.routerFilters.q = '';
    state.routerFilters.brand = '';
    state.routerFilters.equipmentCategory = '';
    state.routerFilters.wifiGen = '';
    state.routerFilters.wifiStandard = '';
    state.routerFilters.wifiClass = '';
    state.routerFilters.frequencyBand = '';
    state.routerFilters.meshSupport = '';
    state.routerFilters.meshStream = '';
    state.routerFilters.voipSupport = '';
    state.routerFilters.eaiSupport = '';
    state.routerFilters.fttrSupport = '';
    state.routerFilters.specStatus = '';
    navigateTo('router-search');
    return;
  }

  // Select Router in rail
  const selRouter = target.closest('[data-select-router]');
  if (selRouter) {
    state.selectedRouterId = selRouter.dataset.selectRouter;
    state.routerAssocStatusFilter = 'all';
    renderAll();
    return;
  }

  // Jump / select Wi-Fi Class
  const jumpWifi = target.closest('[data-jump-wifi]');
  if (jumpWifi) {
    state.selectedWifiClass = jumpWifi.dataset.jumpWifi;
    navigateTo('wifi-class-search');
    return;
  }
  const selWifi = target.closest('[data-select-wifi]');
  if (selWifi) {
    state.selectedWifiClass = selWifi.dataset.selectWifi;
    renderAll();
    return;
  }

  // Quick universal search chip
  const quickU = target.closest('[data-quick-universal]');
  if (quickU) {
    state.universalQuery = quickU.dataset.quickUniversal;
    globalSearchInput.value = state.universalQuery;
    renderAll();
    return;
  }
  if (target.closest('#btnClearUniversal')) {
    state.universalQuery = '';
    globalSearchInput.value = '';
    renderAll();
    return;
  }

  // Clear filters
  if (target.closest('#btnClearPkgFilters')) {
    state.pkgFilters = {
      q: '', group: '', downloadSpeed: '', uploadSpeed: '', priceRange: '',
      contractMonths: '', hasPlaybox: '', hasSim: '', hasEntertainment: '',
      isByod: '', hasMapping: '', mappingStatus: '', sort: 'name_asc'
    };
    renderAll();
    return;
  }
  if (target.closest('#btnClearRouterFilters')) {
    state.routerFilters = {
      q: '', brand: '', equipmentCategory: '', wifiGen: '', wifiStandard: '', wifiClass: '',
      frequencyBand: '', meshSupport: '', meshStream: '', voipSupport: '', eaiSupport: '',
      fttrSupport: '', specStatus: '', sort: 'brand_asc'
    };
    renderAll();
    return;
  }

  // Duplicate toggle
  if (target.closest('#btnToggleDupOnly')) {
    state.masterPkgShowDupOnly = !state.masterPkgShowDupOnly;
    renderAll();
    return;
  }

  // Open Detail Drawer
  const openDrawerBtn = target.closest('[data-open-drawer]');
  if (openDrawerBtn) {
    state.drawer = { type: openDrawerBtn.dataset.openDrawer, id: openDrawerBtn.dataset.id };
    renderDrawer();
    refreshIcons();
    return;
  }

  // Open CRUD Modals
  const pkgModalBtn = target.closest('[data-open-pkg-modal]');
  if (pkgModalBtn) { openPackageModal(pkgModalBtn.dataset.openPkgModal); return; }

  const rtrModalBtn = target.closest('[data-open-router-modal]');
  if (rtrModalBtn) { openRouterModal(rtrModalBtn.dataset.openRouterModal); return; }

  const mapModalBtn = target.closest('[data-open-mapping-modal]');
  if (mapModalBtn) {
    openMappingModal(
      mapModalBtn.dataset.openMappingModal,
      mapModalBtn.dataset.presetPkg || '',
      mapModalBtn.dataset.presetRouter || ''
    );
    return;
  }

  const wifiModalBtn = target.closest('[data-open-wifi-modal]');
  if (wifiModalBtn) { openWifiModal(wifiModalBtn.dataset.openWifiModal); return; }

  // Quick Verify Mapping
  const verifyBtn = target.closest('[data-quick-verify-map]');
  if (verifyBtn) {
    const idx = buildIndexes();
    const m = idx.mappings.find((x) => x.mapping_id === verifyBtn.dataset.quickVerifyMap);
    if (m) {
      await saveMappingRecord({ ...m, mapping_status: 'Confirmed', source: m.source || 'Admin Verified' });
      showToast('อัปเดตสถานะเป็น Confirmed เรียบร้อย');
      renderAll();
    }
    return;
  }

  // Confirm Delete
  const delBtn = target.closest('[data-confirm-delete]');
  if (delBtn) {
    openConfirmDelete(delBtn.dataset.confirmDelete, delBtn.dataset.id, delBtn.dataset.label || delBtn.dataset.id);
    return;
  }

  // Restore Baseline
  const restoreBtn = target.closest('[data-restore-record]');
  if (restoreBtn) {
    await restoreBaselineRecord(restoreBtn.dataset.restoreRecord, restoreBtn.dataset.id);
    showToast('คืนค่าตั้งต้น Baseline เรียบร้อย');
    renderAll();
    return;
  }

  // Export actions
  if (target.closest('#btnExportJson')) {
    exportFullJson();
    showToast('ส่งออกไฟล์ JSON Backup เรียบร้อย');
    return;
  }
  if (target.closest('#btnExportAuditJson')) {
    exportFullAuditJson();
    showToast('ส่งออกรายงาน Full Audit JSON เรียบร้อย');
    return;
  }
  if (target.closest('#btnExportExcel')) {
    try {
      exportAllExcel();
      showToast('ส่งออกไฟล์ Excel (.xlsx 8 ชีต) เรียบร้อย');
    } catch (err) {
      showToast(err.message || 'ไม่สามารถส่งออก Excel ได้');
    }
    return;
  }
  const csvBtn = target.closest('[data-export-csv]');
  if (csvBtn) {
    exportTableCsv(csvBtn.dataset.exportCsv);
    showToast(`ส่งออก CSV (${csvBtn.dataset.exportCsv}) เรียบร้อย`);
    return;
  }

  // Manual Backup & Restore Backup
  if (target.closest('#btnManualBackup')) {
    createAutoBackup('Manual Backup by Admin');
    showToast('สร้างจุดสำรองข้อมูลเรียบร้อย');
    renderAll();
    return;
  }
  const resBakBtn = target.closest('[data-restore-backup]');
  if (resBakBtn) {
    const res = await restoreFromBackup(resBakBtn.dataset.restoreBackup);
    if (res.ok) {
      showToast('กู้คืนข้อมูลจากชุดสำรองเรียบร้อย');
      renderAll();
    }
    return;
  }

  // Import Preview Confirm / Cancel
  if (target.closest('#btnCancelImport')) {
    state.pendingImport = null;
    renderAll();
    return;
  }
  if (target.closest('#btnConfirmImport')) {
    const dupMode = document.querySelector('input[name="importDupMode"]:checked')?.value || 'skip';
    const btn = target.closest('#btnConfirmImport');
    btn.disabled = true;
    try {
      const res = await applyImportPreview(state.pendingImport, dupMode);
      state.pendingImport = null;
      showToast(`นำเข้าสำเร็จ ${res.applied} แถว (ข้ามซ้ำ ${res.skipped} แถว · สร้าง Auto-Backup แล้ว)`);
      renderAll();
    } catch {
      showToast('เกิดข้อผิดพลาดระหว่างนำเข้าข้อมูล');
      btn.disabled = false;
    }
    return;
  }

  // Close modal
  const closeModalBtn = target.closest('[data-close-modal]');
  if (closeModalBtn) {
    closeModal(closeModalBtn.dataset.closeModal);
    return;
  }
  if (target.classList.contains('modal-backdrop')) {
    target.classList.remove('open');
  }
});

// Input & Select filters
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.id === 'universalSearchInput') {
    state.universalQuery = el.value;
    globalSearchInput.value = el.value;
    renderAll();
    return;
  }
  if (el.dataset.pkgFilter) {
    state.pkgFilters[el.dataset.pkgFilter] = el.value;
    renderAll();
    return;
  }
  if (el.dataset.routerFilter) {
    state.routerFilters[el.dataset.routerFilter] = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterPkgSearch') {
    state.masterPkgQuery = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterRouterSearch') {
    state.masterRouterQuery = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterMappingSearch') {
    state.masterMappingQuery = el.value;
    renderAll();
    return;
  }
  if (el.id === 'missingMappingSearch') {
    state.missingMappingQuery = el.value;
    renderAll();
  }
});

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.pkgFilter && el.tagName === 'SELECT') {
    state.pkgFilters[el.dataset.pkgFilter] = el.value;
    renderAll();
    return;
  }
  if (el.dataset.pkgFilterBool) {
    state.pkgFilters[el.dataset.pkgFilterBool] = el.checked ? 'yes' : '';
    renderAll();
    return;
  }
  if (el.dataset.routerFilter && el.tagName === 'SELECT') {
    state.routerFilters[el.dataset.routerFilter] = el.value;
    renderAll();
    return;
  }
  if (el.id === 'routerAssocStatusSelect') {
    state.routerAssocStatusFilter = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterRouterBrand') {
    state.masterRouterBrand = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterMappingStatus') {
    state.masterMappingStatus = el.value;
    state.masterMappingUnverifiedOnly = el.value === 'Unverified';
    renderAll();
    return;
  }
  if (el.id === 'masterMappingType') {
    state.masterMappingType = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterMappingScope') {
    state.masterMappingScope = el.value;
    renderAll();
    return;
  }
  if (el.id === 'masterMappingSourceFilter') {
    state.masterMappingSourceFilter = el.value;
    renderAll();
    return;
  }
  if (el.id === 'chkUnverifiedOnly') {
    state.masterMappingUnverifiedOnly = el.checked;
    state.masterMappingStatus = el.checked ? 'Unverified' : '';
    renderAll();
    return;
  }
  if (el.id === 'missingMappingGroup') {
    state.missingMappingGroup = el.value;
    renderAll();
    return;
  }
  if (el.id === 'chkSettingCollapse') {
    updatePrefs({ sidebarCollapsed: el.checked });
    applySidebarState();
    return;
  }
  if (el.id === 'chkSettingShowUnverified') {
    updatePrefs({ showUnverifiedDefault: el.checked });
    renderAll();
    return;
  }
  if (el.id === 'importFileInput' && el.files && el.files[0]) {
    const file = el.files[0];
    const targetTable = document.getElementById('importTargetTable')?.value || 'auto';
    try {
      state.pendingImport = await parseImportFile(file, targetTable);
      showToast(`อ่านไฟล์ ${file.name} สำเร็จ — ตรวจสอบ Preview ด้านล่าง`);
      renderAll();
    } catch (err) {
      showToast(err.message || 'ไม่สามารถอ่านไฟล์ได้');
    }
  }
});

// Drag and drop on Import Dropzone
document.addEventListener('dragover', (ev) => {
  const dz = ev.target.closest('#importDropzone');
  if (dz) { ev.preventDefault(); dz.classList.add('dragover'); }
});
document.addEventListener('dragleave', (ev) => {
  const dz = ev.target.closest('#importDropzone');
  if (dz) dz.classList.remove('dragover');
});
document.addEventListener('drop', async (ev) => {
  const dz = ev.target.closest('#importDropzone');
  if (!dz) return;
  ev.preventDefault();
  dz.classList.remove('dragover');
  const file = ev.dataTransfer?.files?.[0];
  if (!file) return;
  const targetTable = document.getElementById('importTargetTable')?.value || 'auto';
  try {
    state.pendingImport = await parseImportFile(file, targetTable);
    showToast(`อ่านไฟล์ ${file.name} สำเร็จ — ตรวจสอบ Preview ด้านล่าง`);
    renderAll();
  } catch (err) {
    showToast(err.message || 'ไม่สามารถอ่านไฟล์ได้');
  }
});

// Keyboard shortcuts ('/' focuses Global Search, Escape closes drawer/modals)
document.addEventListener('keydown', (ev) => {
  if (ev.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    ev.preventDefault();
    globalSearchInput.focus();
    globalSearchInput.select();
  } else if (ev.key === 'Escape') {
    closeDrawer();
    document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
    if (state.mobileMenuOpen) {
      state.mobileMenuOpen = false;
      applySidebarState();
    }
  }
});

// =========================================================================
// BOOTSTRAP
// =========================================================================

applySidebarState();
refreshIcons();

subscribe(() => {
  renderAll();
});

initFirebaseAndAuth({
  onGateChange: setAccessGate,
  onToast: showToast
});
