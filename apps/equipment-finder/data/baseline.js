// =========================================================================
// Normalized 4-Table Baseline Database — Router & Package Intelligence System
// 1. BASELINE_WIFI_STANDARDS (WiFi Standard Master)
// 2. BASELINE_ROUTERS (Router Master — PART 12 + 100% Legacy Preserved)
// 3. BASELINE_PACKAGES (Package Master — ALL 85 PART 11 Verbatim + Legacy Preserved)
// 4. BASELINE_MAPPINGS (Package Router Mapping — Evidence-Based Only, Zero Guessing)
// =========================================================================

import { normalizeSearchText } from '../core/search.js';

export const PACKAGE_GROUPS = [
  'Home FibreLAN / FTTR',
  'SUPER FAST / WiFi 7 / Gamer / POWER4 / 2Gbps / Serenade',
  'BROADBAND / Entertainment',
  'Condo / 3BB FTTx / GIGATV',
  'SmartBackup / Insurance / SME / Corporate'
];

export const MODEL_NOT_SPECIFIED_ID = 'model_not_specified';

export const MAPPING_TYPES = [
  'Bundled Router',
  'Compatible Router',
  'BYOD',
  'Optional Router',
  'FTTR Main Router',
  'FTTR Sub Router'
];

export const MAPPING_STATUSES = [
  'Confirmed',
  'Family Level',
  'Unverified',
  'Conflict',
  'Not Applicable',
  'BYOD'
];

export const MAPPING_SCOPES = [
  'Exact Model',
  'Exact Class',
  'Hardware Revision',
  'Model Family',
  'Package Group',
  'Provider Lot'
];

export const SPEC_STATUSES = [
  'Verified',
  'Family Verified',
  'Pending Verification',
  'Incomplete',
  'Not Applicable'
];

export const EQUIPMENT_CATEGORIES = [
  'Wi-Fi Router',
  'MESH Router',
  'ONU',
  'SFU',
  'FTTR Main',
  'FTTR Sub'
];

export const MESH_STREAMS = ['', '2x2', '4x4'];

export const MAPPING_PRIORITIES = [
  'EXCLUSIVE',
  'EXACT',
  'SPECIAL',
  'FAMILY',
  'GENERAL'
];

export const GENERAL_COMPATIBILITY_OPTIONS = ['', 'LTE_1000', 'GT_1000', 'CONDO_LOW_SPEED', 'NONE'];

export const CONDO_LOW_SPEED_ROUTER_IDS = [
  'sr1041y',        // FiberHome SR1041Y (AX1800 · Wi-Fi 6 — existing)
  'fh_hg180',       // FiberHome HG180 (Unknown / Awaiting Verification — new, separate from HG180Ev2)
  'fh_hg180ev2',    // FiberHome HG180Ev2 (AC1200 · Wi-Fi 5 — existing, separate from HG180)
  'zte_zxhn_h267a'  // ZTE ZXHN H267A (Unknown / Awaiting Verification — new)
];

export const GENERAL_LTE_1000_COMPATIBLE_ROUTER_IDS = [
  'f6107a',        // ZTE F6107A (AX3000 · Wi-Fi 6)
  'hg8245w5',      // Huawei HG8245W5 (AC2100 · Wi-Fi 5)
  't3_t632am',     // T3 T632AM (AX3000 · Wi-Fi 6)
  't3_t632am_3bb', // T3 T632AM-3BB (AX3000 · Wi-Fi 6)
  't3_t632an'      // T3 T632AN (AX3000 · Wi-Fi 6)
];

export const EXCLUSIVE_HG8145X6N_ROUTER_ID = 'hg8145x6n';

export const EXCLUSIVE_HG8145X6N_PACKAGE_IDS = [
  'pkg_g2_12', // 1. POWER4 Advance 1000/1000 Mbps 1299THB 24Months
  'pkg_g2_13', // 2. POWER4 Advance 1000/1000 Mbps 1299THB 24Months (Purge)
  'pkg_g2_14', // 3. POWER4 Advance 1000/1000 Mbps 1399THB 24 Months
  'pkg_g3_03', // 4. AIS Fibre Package 1000/1000 Mbps 999 THB 24Months
  'pkg_g5_11', // 5. Corp FBB_SME AI Powered BROADBAND Wholesale_Wifi Log 1000/1000Mbps FixedLine 300Mins 899B_1Router
  'pkg_g5_10', // 6. Corp FBB_SME Save Offer BROADBAND Wholesale 1000/1000Mbps FixedLine 300Mins 629B_2AI Router
  'pkg_g3_04', // 7. AIS Fibre Package for Staff 1000/1000 Mbps 499 THB 24Months
  'pkg_g2_11', // 8. Smart-AI Gamer Package 1000/1000 Mbps 999THB 24 Months with AIS PLAYBOX
  'pkg_g2_10', // 9. Smart-AI Gamer Package 1000/1000 Mbps 899THB 24 Months with AIS PLAYBOX
  'pkg_g2_09', // 10. Smart-AI Gamer Package 1000/1000 Mbps 799THB 24 Months
  'pkg_g5_08', // 11. SME All in One 1000/1000 Mbps 1499THB 12 Months
  'pkg_g5_09', // 12. SME All in One 1000/1000 Mbps 1499THB 12 Months_2
  'pkg_g3_05'  // 13. Fibre MESH Package for Partner Empl 1000/500 Mbps 399 THB 24 Months
];

export const EXCLUSIVE_HG8145X6N_PACKAGE_SET = new Set(EXCLUSIVE_HG8145X6N_PACKAGE_IDS);

export const WIFI_CLASS_GROUPS = [
  {
    id: 'wifi5_ac',
    label: 'Wi-Fi 5 — AC',
    generation: 'Wi-Fi 5',
    standard: '802.11ac',
    classes: ['AC1200', 'AC1300', 'AC1750', 'AC1900', 'AC2100', 'AC2600', 'AC3000', 'AC3200']
  },
  {
    id: 'wifi6_ax',
    label: 'Wi-Fi 6 / 6E — AX',
    generation: 'Wi-Fi 6 / 6E',
    standard: '802.11ax',
    classes: ['AX1500', 'AX1800', 'AX2400', 'AX2700', 'AX3000', 'AX3600', 'AX4200', 'AX5400', 'AX6000', 'AX6600', 'AX7800', 'AX11000']
  },
  {
    id: 'wifi7_be',
    label: 'Wi-Fi 7 — BE',
    generation: 'Wi-Fi 7',
    standard: '802.11be',
    classes: ['BE3600', 'BE5000', 'BE6500', 'BE7200', 'BE9300', 'BE11000', 'BE15000', 'BE22000', 'BE25000', 'BE33000']
  }
];

// =========================================================================
// 1. WIFI STANDARD MASTER (Extensible)
// =========================================================================
export const BASELINE_WIFI_STANDARDS = [
  {
    wifi_id: 'wifi_ac1200',
    wifi_generation: 'Wi-Fi 5',
    wifi_standard: '802.11ac',
    wifi_class: 'AC1200',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 5 Dual Band (2.4 GHz 300 Mbps + 5 GHz 867 Mbps) สำหรับแพ็กเกจมาตรฐานและความเร็วเริ่มต้น'
  },
  {
    wifi_id: 'wifi_ac2100',
    wifi_generation: 'Wi-Fi 5',
    wifi_standard: '802.11ac',
    wifi_class: 'AC2100',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 5 Dual Band ระดับสูง (มีข้อสังเกตความเร็วตามเอกสารอ้างอิงเฉพาะรุ่น เช่น HG8245W5)'
  },
  {
    wifi_id: 'wifi_ax1800',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 6 MESH 2x2 สำหรับแพ็กเกจความเร็วต่ำกว่า 500 Mbps'
  },
  {
    wifi_id: 'wifi_ax2700',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX2700',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 6 Dual Band รุ่นเฉพาะ (เช่น FiberHome HG6245N)'
  },
  {
    wifi_id: 'wifi_ax3000',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 6 MESH 2x2 160MHz มาตรฐานหลักสำหรับแพ็กเกจ 500–1000 Mbps และ FTTR'
  },
  {
    wifi_id: 'wifi_ax5400',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX5400',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 6 MESH 4x4 ประสิทธิภาพสูง รองรับแพ็กเกจ 1Gbps–2Gbps (บางรุ่นมีพอร์ต LAN 2.5Gbps)'
  },
  {
    wifi_id: 'wifi_be3600',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE3600',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    description: 'Wi-Fi 7 Dual Band สำหรับแพ็กเกจ 2Gbps Quantum7 / SUPER FAST WiFi 7'
  },
  {
    wifi_id: 'wifi_be22000',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE22000',
    frequency_band: 'Tri-Band 2.4 GHz / 5 GHz / 6 GHz',
    description: 'Wi-Fi 7 Tri-Band ระดับเรือธง พร้อมพอร์ต 10G (เช่น TP-Link Deco BE85)'
  }
];

// =========================================================================
// 2. ROUTER MASTER (ALL PART 10 + PART 12 + LEGACY ROUTERS — ZERO DUPLICATES)
// =========================================================================
const RAW_BASELINE_ROUTERS = [
  // ---------- Huawei (PART 12) ----------
  {
    router_id: 'v163',
    brand: 'Huawei',
    model_original: 'OptiXstar V163',
    model_aliases: 'V163, Huawei V163, OptiXstar V163, Home FibreLAN, FTTR',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Main ONT',
    mesh_support: 'Yes',
    fttr_support: 'Yes',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS Equipment Sheet',
    specification_notes: 'Dual Band · ตัวหลัก (Main) สำหรับ Home FibreLAN PLUS (2–5 ห้อง) ใช้คู่กับ K153 (ตัวลูก 1–4 ตัว ตามจำนวนห้อง) · รองรับ VOIP',
    device_category: 'Router'
  },
  {
    router_id: 'optixstar_f30',
    brand: 'Huawei',
    model_original: 'OptiXstar F30',
    model_aliases: 'F30, Huawei F30, OptiXstar F30, FTTR F30',
    hardware_revision: 'หลายรุ่นย่อย (ต้องตรวจสอบล็อต)',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: '',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'ยังไม่ยืนยัน (รุ่นย่อยมีความเร็วต่างกัน)',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Main + Sub',
    mesh_support: 'Yes',
    fttr_support: 'Yes',
    specification_status: 'Pending Verification',
    specification_source: 'PART 12 Master',
    specification_notes: 'ข้อควรระวัง: ยืนยัน Wi-Fi 6 Dual Band (FTTR Main + Sub) แต่ยังไม่กำหนด AX3000 เป็นค่ากลาง เพราะมีข้อมูลรุ่นย่อยและความเร็วที่แตกต่างกัน',
    device_category: 'Router'
  },
  {
    router_id: 'hg8145b7n',
    brand: 'Huawei',
    model_original: 'OptiXstar HG8145B7N',
    model_aliases: 'HG8145B7N, Huawei HG8145B7N, OptiXstar HG8145B7N, WiFi7, BE3600, Quantum7',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE3600',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'BE3600',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 7 Router (VOIP)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS WiFi 7 Sheet',
    specification_notes: 'Wi-Fi 7 BE3600 รองรับ VOIP ใช้กับแพ็กเกจ 2Gbps Quantum7 (WiFi 7) และงาน ChangePackDevice - เปลี่ยนอุปกรณ์ Special_WiFi7',
    device_category: 'Router'
  },
  {
    router_id: 'hg8045b7n_52',
    brand: 'Huawei',
    model_original: 'HG8045B7N-52',
    model_aliases: 'HG8045B7N-52, Huawei HG8045B7N-52, HG8045B7N, WiFi7, BE3600, Quantum7',
    hardware_revision: '52',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE3600',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'BE3600',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 7 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS WiFi 7 Sheet',
    specification_notes: 'Wi-Fi 7 BE3600 สำหรับแพ็กเกจ 2Gbps Quantum7 (WiFi 7)',
    device_category: 'Router'
  },
  {
    router_id: 'hg8145x6',
    brand: 'Huawei',
    model_original: 'HG8145X6',
    model_aliases: 'HG8145X6, Huawei HG8145X6, AX3000, VOIP',
    hardware_revision: 'Black / White',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2 (VOIP)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS AX3000 Sheet',
    specification_notes: 'Dual Band · MESH 2x2 (AX3000) + VOIP · ON SP AIS รองรับทั้งสีดำ (Black) และสีขาว (White) ใช้เป็นรุ่นหลักกลุ่ม >500 Mbps และทดแทนกลุ่ม AX1800 ได้',
    device_category: 'Router'
  },
  {
    router_id: 'hg8145x6_3bb',
    brand: 'Huawei',
    model_original: 'HG8145X6-3BB',
    model_aliases: 'HG8145X6-3BB, Huawei HG8145X6-3BB, HG8145X6 3BB, AX3000',
    hardware_revision: '3BB Lot',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Dual Band Wi-Fi 6 (3BB)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'Dual Band Wi-Fi 6 AX3000 รุ่นสำหรับโครงข่าย 3BB',
    device_category: 'Router'
  },
  {
    router_id: 'hg8045x6_12',
    brand: 'Huawei',
    model_original: 'HG8045X6-12',
    model_aliases: 'HG8045X6-12, Huawei HG8045X6-12, AX3000',
    hardware_revision: '12',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS AX3000 Sheet',
    specification_notes: 'ON SP AIS: กลุ่ม Spec AX3000 รุ่นเทียบเท่า',
    device_category: 'Router'
  },
  {
    router_id: 'hg8045x6_12_3bb',
    brand: 'Huawei',
    model_original: 'HG8045X6-12-3BB',
    model_aliases: 'HG8045X6-12-3BB, Huawei HG8045X6-12-3BB, HG8045X6-12 3BB, AX3000',
    hardware_revision: '12-3BB',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 6 (3BB)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'Huawei HG8045X6-12 รุ่นสำหรับโครงข่าย 3BB',
    device_category: 'Router'
  },
  {
    router_id: 'hg8145x6_10',
    brand: 'Huawei',
    model_original: 'HG8045X6-10',
    model_aliases: 'HG8045X6-10, HG8045x6-10, Huawei HG8045X6-10, AX3000, MESH 2x2',
    hardware_revision: '10',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS AX3000 Sheet',
    specification_notes: 'ON SP AIS: รุ่นทดแทนมาตรฐาน HG8045X6-10 (แยกจาก HG8145X6-10 อย่างชัดเจน)',
    device_category: 'Router'
  },
  {
    router_id: 'hg8145x6_10_model',
    brand: 'Huawei',
    model_original: 'HG8145X6-10',
    model_aliases: 'HG8145X6-10, Huawei HG8145X6-10, AX3000, MESH 2x2',
    hardware_revision: '10',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 10 Router Master + AIS AX3000 Sheet',
    specification_notes: 'MESH 2x2 Wi-Fi 6 AX3000 · แยกชื่อรุ่นต้นฉบับ HG8145X6-10 ออกจาก HG8045X6-10 และ HG8145X6 อย่างชัดเจน',
    device_category: 'Router'
  },
  {
    router_id: 'hg8245w5',
    brand: 'Huawei',
    model_original: 'HG8245W5',
    model_aliases: 'HG8245W5, Huawei HG8245W5, AC2100',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 5',
    wifi_standard: '802.11ac',
    wifi_class: 'AC2100',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AC2100* (มีข้อสังเกตเรื่องความเร็ว)',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 5 Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'PART 12 Master (AIS Reference)',
    specification_notes: 'ข้อควรระวัง (AC2100*): มีข้อมูล AC2100 จากการระบุของ AIS แต่ตัวเลขความเร็วที่เผยแพร่บางแหล่งไม่สอดคล้องกัน ควรตรวจสอบสเปกตรงรุ่นเพิ่มเติม',
    general_compatibility: 'LTE_1000',
    device_category: 'Router'
  },

  // ---------- ZTE (PART 12) ----------
  {
    router_id: 'zte_f6117a',
    brand: 'ZTE',
    model_original: 'F6117A',
    model_aliases: 'F6117A, ZTE F6117A, ZTE-F6117A, AX3000',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 6 Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'ZTE F6117A (Wi-Fi 6 / AX3000)',
    device_category: 'Router'
  },
  {
    router_id: 'f6107a',
    brand: 'ZTE',
    model_original: 'F6107A',
    model_aliases: 'F6107A, ZTE F6107A, ZTE-F6107A, AX3000, MESH 2x2',
    hardware_revision: 'ขาว / ดำ (เช็ก Sticker เขียว)',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000 (MESH 2x2 · ตรวจสอบล็อตจริง)',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'PART 10 Router Master + PART 12 Master + AIS Sheet',
    specification_notes: 'PART 10 และตาราง AIS ระบุกลุ่ม AX3000 (MESH 2x2) แยกจาก F6107 (AX1800) และ F6107A-3BB อย่างชัดเจน · หมายเหตุ: เอกสาร PART 12 เดิมเคยระบุ AC1200 และระบุ ON SP AIS สีขาว/ดำไม่มี Sticker เขียว แนะนำตรวจสอบสเปกล็อตจริง',
    general_compatibility: 'LTE_1000',
    device_category: 'Router'
  },
  {
    router_id: 'f6107a_3bb',
    brand: 'ZTE',
    model_original: 'F6107A-3BB',
    model_aliases: 'F6107A-3BB, ZTE F6107A-3BB, F6107A 3BB, AC1200',
    hardware_revision: '3BB Lot',
    wifi_generation: 'Wi-Fi 5',
    wifi_standard: '802.11ac',
    wifi_class: 'AC1200',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AC1200',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 5 (3BB)',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'ZTE F6107A รุ่นสำหรับโครงข่าย 3BB (Wi-Fi 5 / AC1200)',
    device_category: 'Router'
  },
  {
    router_id: 'zte_zxhn_h267a',
    brand: 'ZTE',
    model_original: 'ZXHN H267A',
    model_aliases: 'ZXHN H267A, ZTE ZXHN H267A, H267A, ZTE H267A, Condo, Low-Speed',
    hardware_revision: '',
    wifi_generation: '',
    wifi_standard: '',
    wifi_class: '',
    frequency_band: '',
    wifi_speed: 'Unknown / Awaiting Verification',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'Condo / Low-Speed Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'UPDATE — Condo & Low-Speed Router Mapping',
    specification_notes: 'Router กลุ่ม Condo / Low-Speed (<100 Mbps) · รอตรวจสอบ Wi-Fi Class และสเปกเพิ่มเติม (Unknown / Not Verified — ห้ามเดา)',
    general_compatibility: 'CONDO_LOW_SPEED',
    device_category: 'Router'
  },

  // ---------- T3 (PART 12) ----------
  {
    router_id: 't3_t632am',
    brand: 'T3',
    model_original: 'T632AM',
    model_aliases: 'T632AM, T3 T632AM, T3-T632AM, AX3000',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000 (ควรยืนยันสเปกตรงรุ่น)',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'PART 12 Master + Legacy AIS AX3000 Sheet',
    specification_notes: 'ข้อควรระวัง: ควรยืนยันสเปกตรงรุ่น T3 T632AM เพิ่มเติม · ON SP AIS ใช้งานในกลุ่มทดแทนมาตรฐาน AX3000 / AX1800',
    general_compatibility: 'LTE_1000',
    device_category: 'Router'
  },
  {
    router_id: 't3_t632am_3bb',
    brand: 'T3',
    model_original: 'T632AM-3BB',
    model_aliases: 'T632AM-3BB, T3 T632AM-3BB, T3-T632AM-3BB, AX3000',
    hardware_revision: '3BB Lot',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000 (ควรยืนยันสเปกตรงรุ่น)',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 6 (3BB)',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'PART 12 Master',
    specification_notes: 'ข้อควรระวัง: ควรแยกสถานะความเชื่อมั่นและยืนยันสเปกตรงรุ่น T632AM-3BB',
    general_compatibility: 'LTE_1000',
    device_category: 'Router'
  },
  {
    router_id: 't3_t632an',
    brand: 'T3',
    model_original: 'T632AN',
    model_aliases: 'T632AN, T3 T632AN, T3-T632AN, AX3000',
    hardware_revision: 'แตกต่างตามล็อต / Hardware Revision',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000* (ขึ้นกับล็อต/HW Rev)',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 6 Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'PART 12 Master',
    specification_notes: 'ข้อควรระวัง (AX3000*): เป็น Wi-Fi 6 / AX3000 ตามข้อมูลที่รวบรวม แต่มีความแตกต่างตามล็อตและ Hardware Revision ควรตรวจสอบฉลากอุปกรณ์ก่อนติดตั้ง',
    general_compatibility: 'LTE_1000',
    device_category: 'Router'
  },

  // ---------- FiberHome (PART 12) ----------
  {
    router_id: 'sr1041y',
    brand: 'FiberHome',
    model_original: 'SR1041Y',
    model_aliases: 'SR1041Y, FiberHome SR1041Y, FH SR1041Y, ONU + FH SR1041Y, AX1800',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX1800',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'Wi-Fi 6 Router (ติดตั้งคู่ ONU)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS AX1800 Sheet',
    specification_notes: 'MESH 2x2 Wi-Fi 6 AX1800 ติดตั้งแบบ ONU + FH SR1041Y สำหรับแพ็กเกจ <500 Mbps · รองรับกลุ่ม Condo / Low-Speed (<100 Mbps)',
    general_compatibility: 'CONDO_LOW_SPEED',
    device_category: 'Router'
  },
  {
    router_id: 'fh_hg6245n',
    brand: 'FiberHome',
    model_original: 'HG6245N',
    model_aliases: 'HG6245N, FiberHome HG6245N, AX2700',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX2700',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX2700',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 6 Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'FiberHome HG6245N (Wi-Fi 6 / AX2700)',
    device_category: 'Router'
  },
  {
    router_id: 'hg6145f3',
    brand: 'FiberHome',
    model_original: 'HG6145F3',
    model_aliases: 'HG6145F3, FiberHome HG6145F3, Fiberhome HG6145F3, AX3000, VOIP',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2 (VOIP)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master + Legacy AIS AX3000 Sheet',
    specification_notes: 'MESH 2x2 Wi-Fi 6 AX3000 + VOIP (ON SP AIS กลุ่ม Spec AX3000 รุ่นเทียบเท่า)',
    device_category: 'Router'
  },
  {
    router_id: 'fh_sr120a',
    brand: 'FiberHome',
    model_original: 'SR120-A',
    model_aliases: 'SR120-A, SR120A, FiberHome SR120-A, AC1200',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 5',
    wifi_standard: '802.11ac',
    wifi_class: 'AC1200',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AC1200',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'Wi-Fi 5 Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'FiberHome SR120-A (Wi-Fi 5 / AC1200)',
    device_category: 'Router'
  },
  {
    router_id: 'fh_hg180',
    brand: 'FiberHome',
    model_original: 'HG180',
    model_aliases: 'HG180, FiberHome HG180, FH HG180, Condo, Low-Speed',
    hardware_revision: '',
    wifi_generation: '',
    wifi_standard: '',
    wifi_class: '',
    frequency_band: '',
    wifi_speed: 'Unknown / Awaiting Verification',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'Condo / Low-Speed Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'UPDATE — Condo & Low-Speed Router Mapping',
    specification_notes: 'Router กลุ่ม Condo / Low-Speed (<100 Mbps) — แยกจากรุ่น HG180Ev2 อย่างชัดเจน · รอตรวจสอบ Wi-Fi Class และสเปกเพิ่มเติม (Unknown / Not Verified — ห้ามเดา)',
    general_compatibility: 'CONDO_LOW_SPEED',
    device_category: 'Router'
  },
  {
    router_id: 'fh_hg180ev2',
    brand: 'FiberHome',
    model_original: 'HG180Ev2',
    model_aliases: 'HG180Ev2, HG180E v2, FiberHome HG180Ev2, AC1200, Condo, Low-Speed',
    hardware_revision: 'v2',
    wifi_generation: 'Wi-Fi 5',
    wifi_standard: '802.11ac',
    wifi_class: 'AC1200',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AC1200',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 5 Router',
    mesh_support: 'Unverified',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'Wi-Fi 5 (802.11ac) · Dual Band 2.4 GHz / 5 GHz · AC1200 · รองรับกลุ่ม Condo / Low-Speed (<100 Mbps) (แยกจากรุ่น HG180 อย่างชัดเจน)',
    general_compatibility: 'CONDO_LOW_SPEED',
    device_category: 'Router'
  },

  // ---------- TP-Link (PART 12) ----------
  {
    router_id: 'tplink_deco_be85',
    brand: 'TP-Link',
    model_original: 'Deco BE85',
    model_aliases: 'Deco BE85, TP-Link Deco BE85, BE85, BE22000, Wi-Fi 7, 10G',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE22000',
    frequency_band: 'Tri-Band 2.4 GHz / 5 GHz / 6 GHz',
    wifi_speed: 'BE22000',
    ethernet_ports: '10G Ports',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'Tri-Band Mesh Wi-Fi 7 System',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 12 Master',
    specification_notes: 'Tri-Band Wi-Fi 7 BE22000 พร้อมพอร์ต 10G Ports',
    device_category: 'Router'
  },

  // ---------- Legacy Preserved Routers & FTTR/ONU Devices (100% Preserved from Previous Program) ----------
  {
    router_id: 'hg6142ht',
    brand: 'FiberHome',
    model_original: 'HG6142HT',
    model_aliases: 'HG6142HT, Fiberhome HG6142HT, WiFi7, BE3600, Quantum7',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE3600',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'BE3600',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 7 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS WiFi 7 Sheet',
    specification_notes: 'Wi-Fi 7 BE3600 สำหรับแพ็กเกจ 2Gbps Quantum7 (WiFi 7)',
    device_category: 'Router'
  },
  {
    router_id: 'hg8045b7n_50',
    brand: 'Huawei',
    model_original: 'HG8045B7N-50',
    model_aliases: 'HG8045B7N-50, HG8045B7N, WiFi7, BE3600, Quantum7',
    hardware_revision: '50',
    wifi_generation: 'Wi-Fi 7',
    wifi_standard: '802.11be',
    wifi_class: 'BE3600',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'BE3600',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / Wi-Fi 7 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS WiFi 7 Sheet',
    specification_notes: 'Wi-Fi 7 BE3600 สำหรับแพ็กเกจ 2Gbps Quantum7 (WiFi 7)',
    device_category: 'Router'
  },
  {
    router_id: 'sfu_hpa11',
    brand: 'Humax',
    model_original: 'SFU HPA11',
    model_aliases: 'SFU HPA11, HPA11, SFU, ONU 2.5G, ONU 2.5 Gbps, Smart Optical Converter',
    hardware_revision: '',
    wifi_generation: 'Not Applicable',
    wifi_standard: 'GPON / Optical Converter',
    wifi_class: '',
    frequency_band: 'N/A (Optical Converter)',
    wifi_speed: 'N/A',
    ethernet_ports: '2.5 Gbps LAN',
    usb_ports: 'ไม่มี',
    router_type: 'ONU 2.5 Gbps (SFU / Bridge)',
    mesh_support: 'No',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 10 Router Master + Legacy AIS Equipment Sheet',
    specification_notes: 'ONU 2.5 Gbps (SFU / Smart Optical Converter) สำหรับ BYOD High Speed และใช้งานร่วมกับเราเตอร์ภายนอกในแพ็กเกจ Serenade 2000/500 · อุปกรณ์แปลงสัญญาณแสง ไม่ใช่ Wi-Fi Router และไม่นับรวมในกลุ่ม Wi-Fi Class',
    device_category: 'SFU'
  },
  {
    router_id: 'linksys_e5750',
    brand: 'Linksys',
    model_original: 'Linksys E5750',
    model_aliases: 'Linksys E5750, E5750, AX5400, 4x4',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX5400',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX5400',
    ethernet_ports: 'LAN 2.5Gbps',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'MESH 4x4 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX5400 Sheet',
    specification_notes: 'MESH 4x4 Wi-Fi 6 AX5400 รองรับแพ็กเกจ 2Gbps Fibre Package 2000/1000 Mbps',
    device_category: 'Router'
  },
  {
    router_id: 't3_t640a',
    brand: 'T3',
    model_original: 'T3 T640A',
    model_aliases: 'T3 T640A, T3-T640A, T640A, T640, AX5400, 4x4',
    hardware_revision: 'ตรวจสอบ Sticker เขียว (OLT FH 3BB)',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX5400',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX5400',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'MESH 4x4 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX5400 Sheet',
    specification_notes: 'MESH 4x4 Wi-Fi 6 AX5400 · ข้อควรระวัง ON SP 3BB: T640 กับ T640AS ที่มี Sticker เขียวจะใช้กับ OLT FH ส่วนรุ่นที่ใช้กับ OLT AIS สามารถใช้กับ OLT HW 3BB ได้',
    device_category: 'Router'
  },
  {
    router_id: 't3_t640as',
    brand: 'T3',
    model_original: 'T3 T640AS',
    model_aliases: 'T3 T640AS, T3-T640AS, T640AS, AX5400, 2.5G, 2Gbps',
    hardware_revision: 'ตรวจสอบ Sticker เขียว (OLT FH 3BB)',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX5400',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX5400',
    ethernet_ports: 'LAN Port 2.5Gbps',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'HGU AX5400 4x4',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX5400 Sheet',
    specification_notes: 'Wi-Fi 6 4x4 HGU AX5400 พร้อม LAN Port 2.5Gbps · ข้อควรระวัง ON SP 3BB: T640 กับ T640AS ที่มี Sticker เขียวจะใช้กับ OLT FH ส่วนรุ่นที่ใช้กับ OLT AIS ใช้กับ OLT HW 3BB ได้',
    device_category: 'Router'
  },
  {
    router_id: 'humax_hps11_2g',
    brand: 'Humax',
    model_original: 'Humax HPS11-2G',
    model_aliases: 'Humax HPS11-2G, HPS11-2G, HPS11 2G, AX5400, 2.5G',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX5400',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX5400',
    ethernet_ports: 'LAN Port 2.5Gbps',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'MESH 4x4 Router (2.5G)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX5400 Sheet',
    specification_notes: 'MESH 4x4 Wi-Fi 6 AX5400 พอร์ต LAN 2.5Gbps — ใช้ได้ทั้งเป็นรุ่นหลัก 2Gbps และรุ่นทดแทนหลักของ AX5400 (ทดแทน T3 T640A / Humax HPS11 / T3-T640AS)',
    device_category: 'Router'
  },
  {
    router_id: 'humax_hps11',
    brand: 'Humax',
    model_original: 'Humax HPS11',
    model_aliases: 'Humax HPS11, HPS11, AX5400, 4x4',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX5400',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX5400',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'MESH 4x4 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX5400 Sheet',
    specification_notes: 'MESH 4x4 Wi-Fi 6 AX5400 สำหรับ Super MESH High Speed (1500/500) และ Serenade High Speed (1500/500) · กรณีของหมดใช้ Humax HPS11-2G ทดแทนได้',
    device_category: 'Router'
  },
  {
    router_id: 'hg8145x6n',
    brand: 'Huawei',
    model_original: 'HG8145X6N',
    model_aliases: 'HG8145X6N, Huawei HG8145X6N, eAI, AI Router, AX3000',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2 eAI (VOIP)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS eAI 13-Package Sheet',
    specification_notes: 'MESH 2x2 Wi-Fi 6 eAI (AX3000) รองรับ VOIP เฉพาะแพ็กเกจ eAI เท่านั้น (ไม่มีอุปกรณ์รุ่นอื่นใช้ทดแทนตามตาราง)',
    device_category: 'Router'
  },
  {
    router_id: 't620a',
    brand: 'T3',
    model_original: 'T3-T620A',
    model_aliases: 'T620A, T3-T620A, T3 T620A, AX1800',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX1800',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'MESH 2x2 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX1800 Sheet',
    specification_notes: 'MESH 2x2 Wi-Fi 6 AX1800 สำหรับแพ็กเกจความเร็วน้อยกว่า 500 Mbps',
    device_category: 'Router'
  },
  {
    router_id: 'f6107',
    brand: 'ZTE',
    model_original: 'ZTE-F6107',
    model_aliases: 'F6107, ZTE-F6107, ZTE F6107, AX1800',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX1800',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX1800 Sheet',
    specification_notes: 'ระวังสับสนกับ F6107A · รุ่นนี้คือ ZTE-F6107 (AX1800) สำหรับแพ็กเกจ <500 Mbps',
    device_category: 'Router'
  },
  {
    router_id: 'h1107a',
    brand: 'ZTE',
    model_original: 'ONU + ZTE H1107A',
    model_aliases: 'H1107A, ZTE H1107A, ONU+ZTE H1107A, AX1800',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX1800',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'Wi-Fi 6 Router (ติดตั้งคู่ ONU)',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS AX1800 Sheet',
    specification_notes: 'ติดตั้งแบบ ONU + ZTE H1107A สำหรับแพ็กเกจ <500 Mbps',
    device_category: 'Router'
  },
  {
    router_id: 'a622',
    brand: 'AIS / OEM',
    model_original: 'A622',
    model_aliases: 'A622, AX1800',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX1800',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'MESH 2x2 Router',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Pending Verification',
    specification_source: 'Legacy AIS Catalog',
    specification_notes: 'MESH 2x2 Wi-Fi 6 AX1800 ในแคตตาล็อกอุปกรณ์เดิม',
    device_category: 'Router'
  },
  {
    router_id: 'hg6145f',
    brand: 'FiberHome',
    model_original: 'HG6145F',
    model_aliases: 'HG6145F, Fiberhome HG6145F, FiberHome HG6145F, AX1800, MESH 2x2',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX1800',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX1800',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONT / MESH 2x2',
    mesh_support: 'Yes',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'PART 10 Router Master + Legacy AIS Catalog',
    specification_notes: 'MESH 2x2 Wi-Fi 6 AX1800 · แยกจากรุ่น HG6145F3 อย่างชัดเจน (ห้ามรวมรุ่น)',
    device_category: 'Router'
  },
  {
    router_id: 'onr_hg8245h',
    brand: 'Huawei',
    model_original: 'ONR HG8245H',
    model_aliases: 'HG8245H, ONR HG8245H, Huawei HG8245H, ONR',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 4 / ONR',
    wifi_standard: '802.11n / ONR',
    wifi_class: '',
    frequency_band: '2.4 GHz (ONR)',
    wifi_speed: 'ยังไม่มีข้อมูลยืนยัน',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'ONR (Optical Network Router)',
    mesh_support: 'No',
    fttr_support: 'No',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS ONR Sheet',
    specification_notes: 'ONR สำหรับ Power4 Online Special และเป็น Optical Router พื้นฐานในงาน BYOD เดิม (ไม่มีอุปกรณ์ทดแทนอื่นตามตารางมาตรฐาน)',
    device_category: 'Router'
  },
  {
    router_id: 'k153',
    brand: 'Huawei',
    model_original: 'K153',
    model_aliases: 'K153, Huawei K153, OptiXstar K153, Home FibreLAN, FTTR Sub',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Sub AP',
    mesh_support: 'Yes',
    fttr_support: 'Yes',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS FTTR Sheet',
    specification_notes: 'ตัวลูก (Sub) สำหรับ Home FibreLAN PLUS (2–5 ห้อง) ใช้คู่กับ OptiXstar V163 (2 ห้อง=1 ตัว, 3 ห้อง=2 ตัว, 4 ห้อง=3 ตัว, 5 ห้อง=4 ตัว)',
    device_category: 'Router'
  },
  {
    router_id: 'g6605',
    brand: 'ZTE',
    model_original: 'G6605',
    model_aliases: 'G6605, ZTE G6605, Home FibreLAN, FTTR Main',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Main ONT',
    mesh_support: 'Yes',
    fttr_support: 'Yes',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS FTTR Sheet',
    specification_notes: 'ตัวหลัก (Main) สำหรับ Home FibreLAN PLUS (2–5 ห้อง) ใช้คู่กับ G1611 (ตัวลูก 1–4 ตัว ตามจำนวนห้อง)',
    device_category: 'Router'
  },
  {
    router_id: 'g1611',
    brand: 'ZTE',
    model_original: 'G1611',
    model_aliases: 'G1611, ZTE G1611, Home FibreLAN, FTTR Sub',
    hardware_revision: '',
    wifi_generation: 'Wi-Fi 6',
    wifi_standard: '802.11ax',
    wifi_class: 'AX3000',
    frequency_band: 'Dual Band 2.4 GHz / 5 GHz',
    wifi_speed: 'AX3000',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Sub AP',
    mesh_support: 'Yes',
    fttr_support: 'Yes',
    specification_status: 'Verified',
    specification_source: 'Legacy AIS FTTR Sheet',
    specification_notes: 'ตัวลูก (Sub) สำหรับ Home FibreLAN PLUS (2–5 ห้อง) ใช้คู่กับ G6605 (2 ห้อง=1 ตัว, 3 ห้อง=2 ตัว, 4 ห้อง=3 ตัว, 5 ห้อง=4 ตัว)',
    device_category: 'Router'
  },
  {
    router_id: 'g1611_3bb',
    brand: 'ZTE',
    model_original: 'G1611-3BB',
    model_aliases: 'G1611-3BB, ZTE G1611-3BB, G1611 3BB, 3BB Home FibreLan, FTTR Sub',
    hardware_revision: '3BB Lot',
    wifi_generation: '',
    wifi_standard: '',
    wifi_class: '',
    frequency_band: '',
    wifi_speed: 'Unknown / Awaiting Verification',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Sub AP (3BB)',
    mesh_support: 'Unverified',
    fttr_support: 'Yes',
    specification_status: 'Pending Verification',
    specification_source: 'PART 10 Router Master (Special Package 3BB)',
    specification_notes: 'ตัวลูก (Sub FTTR) สำหรับ 3BB Home FibreLan PLUS II ใช้คู่กับ G6605 · เก็บแยกจาก G1611 เป็นคนละ Original Model Name และรอตรวจสอบ Wi-Fi Class (Unknown / Awaiting Verification)',
    device_category: 'FTTR Sub'
  },
  {
    router_id: 'v261a_20',
    brand: 'FTTR',
    model_original: 'V261A-20',
    model_aliases: 'V261A-20, V261A, Special Package, FTTR, FTTR Main, Home FibreLan Max 2Gbps',
    hardware_revision: '20',
    wifi_generation: '',
    wifi_standard: '',
    wifi_class: '',
    frequency_band: '',
    wifi_speed: 'Unknown / Awaiting Verification',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Main (Special Package)',
    mesh_support: 'Unverified',
    fttr_support: 'Yes',
    specification_status: 'Pending Verification',
    specification_source: 'PART 10 Router Master + Legacy AIS Catalog Jun 2026',
    specification_notes: 'ตัวหลัก (FTTR Main) ในกลุ่ม Special Package (Home FibreLan Max 2Gbps) ใช้คู่กับ K251S-11 · รอตรวจสอบ Wi-Fi Class (Unknown / Awaiting Verification — ห้ามอนุมานจากรุ่นอื่น)',
    device_category: 'FTTR Main'
  },
  {
    router_id: 'k251s_11',
    brand: 'FTTR',
    model_original: 'K251S-11',
    model_aliases: 'K251S-11, K251S, Special Package, FTTR, FTTR Sub, Home FibreLan Max 2Gbps',
    hardware_revision: '11',
    wifi_generation: '',
    wifi_standard: '',
    wifi_class: '',
    frequency_band: '',
    wifi_speed: 'Unknown / Awaiting Verification',
    ethernet_ports: 'ยังไม่มีข้อมูลยืนยัน',
    usb_ports: 'ยังไม่มีข้อมูลยืนยัน',
    router_type: 'FTTR Sub (Special Package)',
    mesh_support: 'Unverified',
    fttr_support: 'Yes',
    specification_status: 'Pending Verification',
    specification_source: 'PART 10 Router Master + Legacy AIS Catalog Jun 2026',
    specification_notes: 'ตัวลูก (FTTR Sub) ในกลุ่ม Special Package (Home FibreLan Max 2Gbps) ใช้คู่กับ V261A-20 · รอตรวจสอบ Wi-Fi Class (Unknown / Awaiting Verification — ห้ามอนุมานจากรุ่นอื่น)',
    device_category: 'FTTR Sub'
  }
];

// PART 10 Structured Equipment Specification Map (Evidence-Only, Zero Guessing)
const ROUTER_PART10_SPECS = {
  v163:             { normalized_model_name: 'Huawei OptiXstar V163',    equipment_category: 'FTTR Main',    mesh_stream: '2x2', voip_support: 'Yes',        eai_support: 'No',         onu_sfu_type: 'FTTR Main ONT',                     wan_port_speed: '',             lan_port_speed: '' },
  optixstar_f30:    { normalized_model_name: 'Huawei OptiXstar F30',     equipment_category: 'FTTR Main',    mesh_stream: '',    voip_support: 'Unverified', eai_support: 'Unverified', onu_sfu_type: 'FTTR Main + Sub',                   wan_port_speed: '',             lan_port_speed: '' },
  hg8145b7n:        { normalized_model_name: 'Huawei HG8145B7N',         equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Yes',        eai_support: 'No',         onu_sfu_type: 'GPON ONT / Wi-Fi 7',                wan_port_speed: '',             lan_port_speed: '' },
  hg8045b7n_52:     { normalized_model_name: 'Huawei HG8045B7N-52',      equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'GPON ONT / Wi-Fi 7',                wan_port_speed: '',             lan_port_speed: '' },
  hg8145x6:         { normalized_model_name: 'Huawei HG8145X6',          equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Yes',        eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  hg8145x6_3bb:     { normalized_model_name: 'Huawei HG8145X6-3BB',      equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT (3BB)',                    wan_port_speed: '',             lan_port_speed: '' },
  hg8045x6_12:      { normalized_model_name: 'Huawei HG8045X6-12',       equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  hg8045x6_12_3bb:  { normalized_model_name: 'Huawei HG8045X6-12-3BB',   equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT (3BB)',                    wan_port_speed: '',             lan_port_speed: '' },
  hg8145x6_10:      { normalized_model_name: 'Huawei HG8045X6-10',       equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  hg8145x6_10_model:{ normalized_model_name: 'Huawei HG8145X6-10',       equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  hg8245w5:         { normalized_model_name: 'Huawei HG8245W5',          equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  zte_f6117a:       { normalized_model_name: 'ZTE F6117A',               equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  f6107a:           { normalized_model_name: 'ZTE F6107A',               equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  f6107a_3bb:       { normalized_model_name: 'ZTE F6107A-3BB',           equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT (3BB)',                    wan_port_speed: '',             lan_port_speed: '' },
  zte_zxhn_h267a:   { normalized_model_name: 'ZTE ZXHN H267A',           equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'Unverified', onu_sfu_type: '',                                  wan_port_speed: '',             lan_port_speed: '' },
  t3_t632am:        { normalized_model_name: 'T3 T632AM',                equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  t3_t632am_3bb:    { normalized_model_name: 'T3 T632AM-3BB',            equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT (3BB)',                    wan_port_speed: '',             lan_port_speed: '' },
  t3_t632an:        { normalized_model_name: 'T3 T632AN',                equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  sr1041y:          { normalized_model_name: 'FiberHome SR1041Y',        equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'Router (ติดตั้งคู่ ONU)',            wan_port_speed: '',             lan_port_speed: '' },
  fh_hg6245n:       { normalized_model_name: 'FiberHome HG6245N',        equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  hg6145f3:         { normalized_model_name: 'FiberHome HG6145F3',       equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Yes',        eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  fh_sr120a:        { normalized_model_name: 'FiberHome SR120-A',        equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: '',                                  wan_port_speed: '',             lan_port_speed: '' },
  fh_hg180:         { normalized_model_name: 'FiberHome HG180',          equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'Unverified', onu_sfu_type: '',                                  wan_port_speed: '',             lan_port_speed: '' },
  fh_hg180ev2:      { normalized_model_name: 'FiberHome HG180Ev2',       equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  tplink_deco_be85: { normalized_model_name: 'TP-Link Deco BE85',        equipment_category: 'MESH Router',  mesh_stream: '',    voip_support: 'No',         eai_support: 'No',         onu_sfu_type: '',                                  wan_port_speed: '10 Gbps',      lan_port_speed: '10 Gbps' },
  hg6142ht:         { normalized_model_name: 'FiberHome HG6142HT',       equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT / Wi-Fi 7',                wan_port_speed: '',             lan_port_speed: '' },
  hg8045b7n_50:     { normalized_model_name: 'Huawei HG8045B7N-50',      equipment_category: 'Wi-Fi Router', mesh_stream: '',    voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'GPON ONT / Wi-Fi 7',                wan_port_speed: '',             lan_port_speed: '' },
  sfu_hpa11:        { normalized_model_name: 'Humax SFU HPA11',          equipment_category: 'SFU',          mesh_stream: '',    voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'ONU 2.5 Gbps (SFU / Bridge)',       wan_port_speed: 'GPON Optical', lan_port_speed: '2.5 Gbps' },
  linksys_e5750:    { normalized_model_name: 'Linksys E5750',            equipment_category: 'MESH Router',  mesh_stream: '4x4', voip_support: 'No',         eai_support: 'No',         onu_sfu_type: '',                                  wan_port_speed: '',             lan_port_speed: '2.5 Gbps' },
  t3_t640a:         { normalized_model_name: 'T3 T640A',                 equipment_category: 'MESH Router',  mesh_stream: '4x4', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  t3_t640as:        { normalized_model_name: 'T3 T640AS',                equipment_category: 'MESH Router',  mesh_stream: '4x4', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'HGU / GPON ONT',                    wan_port_speed: '',             lan_port_speed: '2.5 Gbps' },
  humax_hps11_2g:   { normalized_model_name: 'Humax HPS11-2G',           equipment_category: 'MESH Router',  mesh_stream: '4x4', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '2.5 Gbps' },
  humax_hps11:      { normalized_model_name: 'Humax HPS11',              equipment_category: 'MESH Router',  mesh_stream: '4x4', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  hg8145x6n:        { normalized_model_name: 'Huawei HG8145X6N',         equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Yes',        eai_support: 'Yes',        onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  t620a:            { normalized_model_name: 'T3 T620A',                 equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  f6107:            { normalized_model_name: 'ZTE F6107',                equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  h1107a:           { normalized_model_name: 'ZTE H1107A',               equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'Router (ติดตั้งคู่ ONU)',            wan_port_speed: '',             lan_port_speed: '' },
  a622:             { normalized_model_name: 'A622',                     equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: '',                                  wan_port_speed: '',             lan_port_speed: '' },
  hg6145f:          { normalized_model_name: 'FiberHome HG6145F',        equipment_category: 'MESH Router',  mesh_stream: '2x2', voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'GPON ONT',                          wan_port_speed: '',             lan_port_speed: '' },
  onr_hg8245h:      { normalized_model_name: 'Huawei HG8245H',           equipment_category: 'ONU',          mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'ONR (Optical Network Router)',      wan_port_speed: '',             lan_port_speed: '' },
  k153:             { normalized_model_name: 'Huawei K153',              equipment_category: 'FTTR Sub',     mesh_stream: '2x2', voip_support: 'No',         eai_support: 'No',         onu_sfu_type: 'FTTR Sub AP',                       wan_port_speed: '',             lan_port_speed: '' },
  g6605:            { normalized_model_name: 'ZTE G6605',                equipment_category: 'FTTR Main',    mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'FTTR Main ONT',                     wan_port_speed: '',             lan_port_speed: '' },
  g1611:            { normalized_model_name: 'ZTE G1611',                equipment_category: 'FTTR Sub',     mesh_stream: '',    voip_support: 'Unverified', eai_support: 'No',         onu_sfu_type: 'FTTR Sub AP',                       wan_port_speed: '',             lan_port_speed: '' },
  g1611_3bb:        { normalized_model_name: 'ZTE G1611-3BB',            equipment_category: 'FTTR Sub',     mesh_stream: '',    voip_support: 'Unverified', eai_support: 'Unverified', onu_sfu_type: 'FTTR Sub AP (3BB)',                 wan_port_speed: '',             lan_port_speed: '' },
  v261a_20:         { normalized_model_name: 'V261A-20',                 equipment_category: 'FTTR Main',    mesh_stream: '',    voip_support: 'Unverified', eai_support: 'Unverified', onu_sfu_type: 'FTTR Main (Special Package)',       wan_port_speed: '',             lan_port_speed: '' },
  k251s_11:         { normalized_model_name: 'K251S-11',                 equipment_category: 'FTTR Sub',     mesh_stream: '',    voip_support: 'Unverified', eai_support: 'Unverified', onu_sfu_type: 'FTTR Sub (Special Package)',        wan_port_speed: '',             lan_port_speed: '' }
};

export const BASELINE_ROUTERS = RAW_BASELINE_ROUTERS.map((r) => {
  const spec = ROUTER_PART10_SPECS[r.router_id] || {};
  return {
    normalized_model_name: spec.normalized_model_name || `${r.brand} ${r.model_original}`.trim(),
    equipment_category: spec.equipment_category || 'Wi-Fi Router',
    mesh_stream: spec.mesh_stream || '',
    voip_support: spec.voip_support || 'Unverified',
    eai_support: spec.eai_support || 'Unverified',
    onu_sfu_type: spec.onu_sfu_type || '',
    wan_port_speed: spec.wan_port_speed || '',
    lan_port_speed: spec.lan_port_speed || '',
    general_compatibility: r.general_compatibility || '',
    ...r
  };
});

// Preserved Legacy Service OnTop Devices (kept accessible in catalog, separated from Router stats)
export const LEGACY_SERVICE_DEVICES = [
  { id: 'playbox_b866v2_h', model: 'PLAYBOX B866V2-H', brand: 'AIS PLAYBOX', detail: 'AIS PLAYBOX (Service OnTop)' },
  { id: 'playbox_dv8947', model: 'PLAYBOX DV8947', brand: 'AIS PLAYBOX', detail: 'AIS PLAYBOX (Service OnTop)' },
  { id: 'soundbar_s300a', model: 'SMART SOUNDBAR S300A', brand: 'AIS', detail: 'Smart Soundbar (Service OnTop)' },
  { id: 'ipcam_t3_203', model: 'IP Camera T3-Smart-203', brand: 'T3', detail: 'IP Camera (Service OnTop)' },
  { id: 'ipcam_ic020', model: 'IP Camera INFRASET IC020', brand: 'INFRASET', detail: 'IP Camera (Service OnTop)' }
];

// =========================================================================
// 3. PACKAGE MASTER — ALL 85 VERBATIM PART 11 PACKAGES + LEGACY PACKAGES
// =========================================================================

function parsePackageMetadata(originalName, group, overrides = {}) {
  const name = String(originalName);

  // Extract download / upload speeds (e.g., 1000/1000, 1000M/1000M, 2000/1000, 1Gbps/500, 50/20, 51/51)
  let dl = overrides.download_speed ?? 0;
  let ul = overrides.upload_speed ?? 0;
  if (!dl && !ul) {
    const mG = name.match(/(\d+)\s*Gbps\s*\/\s*(\d+)/i);
    const mM = name.match(/(\d+)\s*M?\s*\/\s*(\d+)\s*M?(?:\s*Mbps)?/i);
    if (mG) {
      dl = parseInt(mG[1], 10) * 1000;
      ul = parseInt(mG[2], 10);
    } else if (mM) {
      dl = parseInt(mM[1], 10);
      ul = parseInt(mM[2], 10);
    } else if (/2\s*Gbps/i.test(name)) {
      dl = 2000;
      ul = 1000;
    } else if (/1\s*Gbps/i.test(name)) {
      dl = 1000;
      ul = 1000;
    }
  }

  // Extract monthly price (THB / Baht / บาท / 629B / 899B)
  let price = overrides.monthly_price ?? 0;
  if (!price) {
    const mp = name.match(/(\d{3,4})\s*(?:THB|Baht|บาท|B(?=_|\b))/i);
    if (mp) price = parseInt(mp[1], 10);
  }

  // Extract contract months (24 Months, 12Months, 24Month, 12M, 24M)
  let contract = overrides.contract_months ?? 0;
  if (!contract) {
    const mc = name.match(/(?:for\s+)?(\d{1,2})\s*(?:Months?|Month\b)/i) || name.match(/\b(12|24)M\b/);
    if (mc) contract = parseInt(mc[1], 10);
  }

  const isByod = overrides.is_byod ?? /\bBYOD\b/i.test(name);
  const hasPlaybox = /PLAYBOX|Playbox/i.test(name);
  const simMatch = name.match(/(?:AIS\s*)?(?:SIM|ซิมเน็ต|เน็ตมือถือ)[^+)]*/i);
  const isPurge = /\(Purge\)/i.test(name);

  let bundled = overrides.bundled_devices ?? '';
  if (!bundled) {
    if (isByod) {
      bundled = 'ใช้ Router ส่วนตัว (ไม่มี Router แถมจากแพ็กเกจ)';
    } else if (/SmartBackup/i.test(name)) {
      bundled = 'SmartBackup Dongle (USB 2.0)';
    } else if (/IP Camera/i.test(name)) {
      bundled = 'IP Camera + Cloud Lover Set';
    } else if (/(\d)\s*(?:AI\s*)?Router/i.test(name)) {
      const mr = name.match(/(\d)\s*(?:AI\s*)?Router/i);
      bundled = mr ? `${mr[0]} ตามรายละเอียดแพ็กเกจ` : '';
    } else if (/(\d)\s*Room/i.test(name)) {
      const mrm = name.match(/(\d)\s*Room/i);
      bundled = mrm ? `ชุด FTTR Home FibreLAN (${mrm[1]} ห้อง)` : '';
    }
  }

  let playbox = overrides.ais_playbox ?? (hasPlaybox ? 'AIS PLAYBOX' : '');
  let sim = overrides.mobile_sim_details ?? (simMatch ? simMatch[0].trim() : '');
  let ent = overrides.entertainment_details ?? '';
  if (!ent) {
    const entParts = [];
    if (/PLAY\s*LITE/i.test(name)) entParts.push('PLAY LITE');
    if (/PLAY\s*S\b/i.test(name)) entParts.push('PLAY S');
    if (/PLAY\s*M\b/i.test(name)) entParts.push('PLAY M');
    if (/PLAY\s*STANDARD/i.test(name)) entParts.push('PLAY STANDARD');
    if (/HBO Max/i.test(name)) entParts.push('HBO Max');
    if (/Netflix/i.test(name)) entParts.push('Netflix');
    if (/iQIYI|VIU|WeTV/i.test(name)) {
      const m = name.match(/\(([^)]*(?:iQIYI|VIU|WeTV)[^)]*)\)/i);
      entParts.push(m ? m[1] : 'VIU / Asian Content');
    }
    if (/GIGATV|GIGATainment/i.test(name)) entParts.push('3BB GIGATV / GIGATainment');
    if (/Spotify/i.test(name)) entParts.push('Spotify');
    ent = entParts.join(' · ');
  }

  let promo = overrides.promotion_details ?? '';
  if (!promo) {
    const promoParts = [];
    if (/Month 13-24Monthly fee 599THB/i.test(name)) promoParts.push('เดือนที่ 1-12 ราคา 399 THB, เดือนที่ 13-24 ราคา 599 THB (จากปกติ 999 THB)');
    if (/Retention/i.test(name)) promoParts.push('แพ็กเกจ Retention');
    if (/Discount500Baht/i.test(name)) promoParts.push('ส่วนลด 500 บาท');
    if (/Up Speed 700/i.test(name)) promoParts.push('Retention-Up Speed 700');
    if (/FixedLine\s*\d+/i.test(name)) {
      const fl = name.match(/FixedLine\s*[0-9A-Za-z]+/i);
      if (fl) promoParts.push(fl[0]);
    }
    if (/1 Fixed IP/i.test(name)) promoParts.push('1 Fixed IP');
    if (/Private IP/i.test(name)) promoParts.push('Private IP (EDS-DDC)');
    if (/ประกันบ้าน/i.test(name)) promoParts.push('รวมประกันภัยบ้าน');
    if (/FlowAccount/i.test(name)) promoParts.push('FlowAccount / MyOrder / SlipOK / Spotify · โทร 150 นาที');
    if (isPurge) promoParts.push('รายการสถานะ Purge (แยกจากรายการปกติ)');
    promo = promoParts.join(' · ');
  }

  return {
    package_id: overrides.package_id,
    package_name_original: name,
    package_name_search: normalizeSearchText(`${name} ${group} ${overrides.extra_search || ''}`),
    package_group: group,
    download_speed: dl,
    upload_speed: ul,
    monthly_price: price,
    contract_months: contract,
    promotion_details: promo,
    bundled_devices: bundled,
    ais_playbox: playbox,
    mobile_sim_details: sim,
    entertainment_details: ent,
    package_status: overrides.package_status || (isPurge ? 'Purge' : 'Active'),
    is_byod: Boolean(isByod),
    source: overrides.source || 'PART 11 Package Master',
    notes: overrides.notes || '',
    is_legacy_preserved: Boolean(overrides.is_legacy_preserved)
  };
}

const G1 = PACKAGE_GROUPS[0]; // Home FibreLAN / FTTR
const G2 = PACKAGE_GROUPS[1]; // SUPER FAST / WiFi 7 / Gamer / POWER4 / 2Gbps / Serenade
const G3 = PACKAGE_GROUPS[2]; // BROADBAND / Entertainment
const G4 = PACKAGE_GROUPS[3]; // Condo / 3BB FTTx / GIGATV
const G5 = PACKAGE_GROUPS[4]; // SmartBackup / Insurance / SME / Corporate

const PART11_PACKAGES = [
  // ===== Group 1: Home FibreLAN / FTTR (20 items verbatim) =====
  parsePackageMetadata('Home FibreLan PLUS III 2 room 1000/1000 Mbps 899 THB 24 Months', G1, { package_id: 'pkg_g1_01' }),
  parsePackageMetadata('Home FibreLan PLUS III 3 room 1000/1000 Mbps 1199 THB 24 Months', G1, { package_id: 'pkg_g1_02' }),
  parsePackageMetadata('Home FibreLan PLUS III 4 room 1000/1000 Mbps 1499 THB 24 Months', G1, { package_id: 'pkg_g1_03' }),
  parsePackageMetadata('Home FibreLan PLUS III 5 room 1000/1000 Mbps 1799 THB 24 Months', G1, { package_id: 'pkg_g1_04' }),
  parsePackageMetadata('Home FibreLan PLUS II 2 room 1000/1000 Mbps 899 THB 24 Months', G1, { package_id: 'pkg_g1_05' }),
  parsePackageMetadata('Home FibreLan PLUS II 3 room 1000/1000 Mbps 1199 THB 24 Months', G1, { package_id: 'pkg_g1_06' }),
  parsePackageMetadata('Home FibreLan PLUS 2 room 1000/1000 Mbps 899 THB 24 Months', G1, { package_id: 'pkg_g1_07', notes: 'ต้องใช้อุปกรณ์ FTTR คู่ยี่ห้อเดียวกัน (OptiXstar V163 + K153 หรือ G6605 + G1611)' }),
  parsePackageMetadata('Home FibreLan PLUS 3 room 1000/1000 Mbps 1199 THB 24 Months', G1, { package_id: 'pkg_g1_08', notes: 'ต้องใช้อุปกรณ์ FTTR คู่ยี่ห้อเดียวกัน (OptiXstar V163 + K153 2 ตัว หรือ G6605 + G1611 2 ตัว)' }),
  parsePackageMetadata('Home FibreLan Max 2Gbps 2 room 2000/1000 Mbps 1199 THB 24 Months', G1, { package_id: 'pkg_g1_09' }),
  parsePackageMetadata('Home FibreLan Max 2Gbps 5 room 2000/1000 Mbps 2099 THB 24 Months', G1, { package_id: 'pkg_g1_10' }),
  parsePackageMetadata('Home FibreLan 1Gbps 4 Room Special Package 1000/1000 Mbps 1499 THB 24 months', G1, { package_id: 'pkg_g1_11' }),
  parsePackageMetadata('Home FibreLan 1Gbps 5 Room Special Package 1000/1000 Mbps 1799 THB 24 months', G1, { package_id: 'pkg_g1_12' }),
  parsePackageMetadata('Serenade Home FibreLan 2 room 1000/1000 Mbps 899 THB 24 Months', G1, { package_id: 'pkg_g1_13' }),
  parsePackageMetadata('3BB Home FibreLan 1000M/1000M (2Room) 24M (899Baht) 24Month (CUR)', G1, { package_id: 'pkg_g1_14', download_speed: 1000, upload_speed: 1000, monthly_price: 899, contract_months: 24 }),
  parsePackageMetadata('3BB Home FibreLan PLUS III 2 room 1000/1000 Mbps 899 THB 24 Months (CUR)', G1, { package_id: 'pkg_g1_15' }),
  parsePackageMetadata('3BB Home FibreLan PLUS II 4 Room 1000/1000 Mbps 1499 THB 24 Months with AIS PLAYBOX+SIM 20GB (CUR)', G1, { package_id: 'pkg_g1_16', ais_playbox: 'AIS PLAYBOX', mobile_sim_details: 'SIM 20GB' }),
  parsePackageMetadata('3BB Home FibreLan PLUS 4Room 1000M/1000M 24M (PlayTV Play M) + AIS SIM 20GB (1499Baht) 24Month (CUR)', G1, { package_id: 'pkg_g1_17', download_speed: 1000, upload_speed: 1000, monthly_price: 1499, contract_months: 24, mobile_sim_details: 'AIS SIM 20GB', entertainment_details: 'PlayTV Play M' }),
  parsePackageMetadata('3BB Home FibreLan PLUS 2 Room 1000M/1000M 24M (PlayTV Play M) + AIS SIM 20GB (899Baht) 24Month (CUR)', G1, {
    package_id: 'pkg_g1_3bb_fibrelan_plus_2room_899',
    download_speed: 1000,
    upload_speed: 1000,
    monthly_price: 899,
    contract_months: 24,
    bundled_devices: 'ชุด FTTR Home FibreLAN (2 ห้อง) — Huawei OptiXstar V163 (Main) + Huawei K153 (Sub)',
    mobile_sim_details: 'AIS SIM 20GB',
    entertainment_details: 'PlayTV Play M',
    promotion_details: 'ประเภท: Home FibreLan · Package Family: 3BB Home FibreLan PLUS · Benefit: PlayTV Play M · SIM Benefit: AIS SIM 20GB · Mapping Category: Home FibreLan Special Mapping',
    package_status: 'Active',
    source: 'HOTFIX — 3BB Home FibreLan PLUS 2 Room (CUR)',
    notes: 'ประเภท: Home FibreLan · Package Family: 3BB Home FibreLan PLUS · Mapping Category: Home FibreLan Special Mapping (Huawei V163 + K153 · ห้ามใช้ General Speed Mapping แทน)',
    extra_search: '3BB Home FibreLan PLUS 2 Room 2Room 1000M/1000M 1000/1000 Mbps 24M 24 Months PlayTV Play M AIS SIM 20GB 899Baht 899 THB 899 บาท Home FibreLan Special Mapping Huawei V163 K153'
  }),
  parsePackageMetadata('Home FibreLAN BROADBAND', G1, { package_id: 'pkg_g1_18' }),
  parsePackageMetadata('Home FibreLAN Plus (เริ่มต้น 899 บาท/เดือน)', G1, { package_id: 'pkg_g1_19', monthly_price: 899 }),
  parsePackageMetadata('Home FibreLAN Max 2Gbps', G1, { package_id: 'pkg_g1_20', download_speed: 2000, upload_speed: 1000 }),

  // ===== Group 2: SUPER FAST / WiFi 7 / Gamer / POWER4 / 2Gbps / Serenade (22 items verbatim) =====
  parsePackageMetadata('SUPER FAST PLUS7 Package 1000/1000 Mbps 799THB 24 Months', G2, { package_id: 'pkg_g2_01' }),
  parsePackageMetadata('SUPER FAST PLUS7 Package 1000/1000 Mbps 899THB 24 Months with AIS PLAYBOX', G2, { package_id: 'pkg_g2_02' }),
  parsePackageMetadata('SUPER FAST PLUS7 Package 1000/1000 Mbps 999THB 24 Months with AIS PLAYBOX', G2, { package_id: 'pkg_g2_03' }),
  parsePackageMetadata('Super FAST Plus 7 (Pack 3) 1000/1000 Mbps 799 THB 24 Months (WiFi 7)', G2, { package_id: 'pkg_g2_04' }),
  parsePackageMetadata('SuperMESH WiFi 2Gbps 2000/1000 Mbps 1099 THB 24 Months (WiFi 7)', G2, { package_id: 'pkg_g2_05' }),
  parsePackageMetadata('Super FAST Package 1000/1000 Mbps 799THB 24 Months', G2, { package_id: 'pkg_g2_06', notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว · ระวัง T640 Sticker เขียว (OLT FH 3BB)' }),
  parsePackageMetadata('Super FAST Package 1000/1000 Mbps 899THB 24 Months with AIS PLAYBOX', G2, { package_id: 'pkg_g2_07', notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว · ระวัง T640 Sticker เขียว (OLT FH 3BB)' }),
  parsePackageMetadata('3BB Super FAST Package 1000/1000 Mbps 799 THB 24 Months (CUR)', G2, { package_id: 'pkg_g2_08' }),
  parsePackageMetadata('Smart-AI Gamer Package 1000/1000 Mbps 799THB 24 Months', G2, { package_id: 'pkg_g2_09', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('Smart-AI Gamer Package 1000/1000 Mbps 899THB 24 Months with AIS PLAYBOX', G2, { package_id: 'pkg_g2_10', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('Smart-AI Gamer Package 1000/1000 Mbps 999THB 24 Months with AIS PLAYBOX', G2, { package_id: 'pkg_g2_11', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('POWER4 Advance 1000/1000 Mbps 1299THB 24Months', G2, { package_id: 'pkg_g2_12', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('POWER4 Advance 1000/1000 Mbps 1299THB 24Months (Purge)', G2, { package_id: 'pkg_g2_13', package_status: 'Purge', notes: 'รายการ Purge แยกเฉพาะ · Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('POWER4 Advance 1000/1000 Mbps 1399THB 24 Months', G2, { package_id: 'pkg_g2_14', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('POWER4 Welcome 1000/1000 Mbps 899 THB 24 Months', G2, { package_id: 'pkg_g2_15', notes: 'อ้างอิงแผ่น Router Spec AX5400 (รุ่น T3 T640A 1 ตัว / ทดแทน Humax HPS11-2G 1 ตัว) · ระวัง Sticker เขียวสำหรับ OLT FH 3BB' }),
  parsePackageMetadata('Power4 MAXX IV Package 200/200 Mbps 799 THB', G2, {
    package_id: 'pkg_g2_p4_maxx_iv_200_799',
    download_speed: 200,
    upload_speed: 200,
    monthly_price: 799,
    contract_months: 0,
    package_status: 'Pending Verification',
    source: 'PART 8 Audit — ต้องตรวจสอบแหล่งข้อมูลก่อนยืนยัน',
    notes: 'ต้องตรวจสอบแหล่งข้อมูลก่อนยืนยัน · ยังไม่มีเอกสารยืนยันรุ่น Router และระยะเวลาสัญญา',
    extra_search: 'Power4 MAXX IV POWER4 MAXX 4 200/200 200 Mbps 799 THB'
  }),
  parsePackageMetadata('2Gbps Fibre Package 2000/1000Mbps 1399THB 24Months', G2, { package_id: 'pkg_g2_16', notes: 'ON SP 3BB: T640 กับ T640AS ที่มี Sticker เขียวใช้กับ OLT FH ส่วนรุ่น OLT AIS ใช้กับ OLT HW 3BB ได้' }),
  parsePackageMetadata('2Gbps Fibre II Package 2000/1000 Mbps 1399 THB 24Months', G2, { package_id: 'pkg_g2_17' }),
  parsePackageMetadata('High Speed 2Gbps (3BB Fibre3)', G2, { package_id: 'pkg_g2_18', download_speed: 2000, upload_speed: 1000 }),
  parsePackageMetadata('Super Mesh WiFi II Package 1500/500Mbps 1299 THB 24 Months with AIS Playbox', G2, { package_id: 'pkg_g2_19' }),
  parsePackageMetadata('Serenade Package 1000/1000 Mbps 899THB 24 Months with AIS Playbox', G2, { package_id: 'pkg_g2_20' }),
  parsePackageMetadata('Serenade II Package 1000/1000 Mbps 899 THB 24 Months with AIS Playbox', G2, { package_id: 'pkg_g2_21' }),
  parsePackageMetadata('Serenade II Package 1500/500 Mbps 1099 THB 24 Months with AIS Playbox', G2, { package_id: 'pkg_g2_22' }),

  // ===== Group 3: BROADBAND / Entertainment (14 items verbatim) =====
  parsePackageMetadata('BROADBAND24 Package 500/500 Mbps 500 THB 24 Months', G3, { package_id: 'pkg_g3_01' }),
  parsePackageMetadata('CVM-HomeBROADBAND Package 1000/200Mbps 399THB 12Months, Month 13-24Monthly fee 599THB (from999THB)', G3, { package_id: 'pkg_g3_02', download_speed: 1000, upload_speed: 200, monthly_price: 399, contract_months: 12 }),
  parsePackageMetadata('CVM BROADBAND Package 1000/500 Mbps 399 THB 24 Months', G3, {
    package_id: 'pkg_g3_cvm_1000_500_399',
    download_speed: 1000,
    upload_speed: 500,
    monthly_price: 399,
    contract_months: 24,
    package_status: 'Pending Verification',
    source: 'ต้องตรวจสอบแหล่งข้อมูลก่อนยืนยัน',
    notes: 'ต้องตรวจสอบแหล่งข้อมูลก่อนยืนยัน · แพ็กเกจความเร็ว 1000/500 Mbps ราคา 399 THB สัญญา 24 เดือน',
    extra_search: 'CVM BROADBAND CVM-BROADBAND CVM 1000/500 1000 Mbps 500 Mbps 399 THB 24 Months'
  }),
  parsePackageMetadata('AIS Fibre Package 1000/1000 Mbps 999 THB 24Months', G3, { package_id: 'pkg_g3_03', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('AIS Fibre Package for Staff 1000/1000 Mbps 499 THB 24Months', G3, { package_id: 'pkg_g3_04', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('Fibre MESH Package for Partner Empl 1000/500 Mbps 399 THB 24 Months', G3, { package_id: 'pkg_g3_05', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('BYOD BROADBAND Package 1000/500 Mbps 599 THB for 12 months', G3, { package_id: 'pkg_g3_06', is_byod: true, bundled_devices: 'ใช้ Router ส่วนตัว · ไม่มี Router แถมจากแพ็กเกจ', notes: 'Mapping Status = BYOD (ลูกค้าใช้ Router ส่วนตัว ไม่มี Wi-Fi Router แถมจากแพ็กเกจ)' }),
  parsePackageMetadata('BYOD BROADBAND Package 2000/1000Mbps 1299THB 24Months', G3, { package_id: 'pkg_g3_07', is_byod: true, bundled_devices: 'ใช้ Router ส่วนตัว · ไม่มี Router แถมจากแพ็กเกจ (ติดตั้งเฉพาะ Optical Converter ตามเงื่อนไขสาย)', notes: 'Mapping Status = BYOD (ลูกค้าใช้ Router ส่วนตัว ไม่มี Wi-Fi Router แถมจากแพ็กเกจ)' }),
  parsePackageMetadata('Home Package Test Speed 1000/200', G3, { package_id: 'pkg_g3_08', download_speed: 1000, upload_speed: 200 }),
  parsePackageMetadata('Net Lite Entertainment Package 500/500 Mbps 699 THB 24 Months', G3, { package_id: 'pkg_g3_09' }),
  parsePackageMetadata('Net & Entertainment Gang 500/500 Mbps (พร้อม AIS PLAYBOX + PLAY S + เน็ตมือถือ 10GB)', G3, { package_id: 'pkg_g3_10', ais_playbox: 'AIS PLAYBOX', mobile_sim_details: 'เน็ตมือถือ 10GB', entertainment_details: 'PLAY S' }),
  parsePackageMetadata('Net HBO 500/500 Mbps 599 THB 24 Months (AIS PLAYBOX + PLAY LITE + HBO Max)', G3, { package_id: 'pkg_g3_11', ais_playbox: 'AIS PLAYBOX', entertainment_details: 'PLAY LITE + HBO Max' }),
  parsePackageMetadata('Netflix Lover 500/500 Mbps (Netflix + AIS PLAYBOX)', G3, { package_id: 'pkg_g3_12', ais_playbox: 'AIS PLAYBOX', entertainment_details: 'Netflix' }),
  parsePackageMetadata('BROADBAND PLAY ASIAN 500/500 Mbps (iQIYI, VIU, WeTV)', G3, { package_id: 'pkg_g3_13', entertainment_details: 'iQIYI, VIU, WeTV' }),
  parsePackageMetadata('BROADBAND PLAY (AIS / 3BB Fibre3)', G3, { package_id: 'pkg_g3_14' }),

  // ===== Group 4: Condo / 3BB FTTx / GIGATV (10 items verbatim) =====
  parsePackageMetadata('Broadband Condo 50/20 Mbps 269 THB 12 Months', G4, { package_id: 'pkg_g4_01' }),
  parsePackageMetadata('Broadband Condo Plus / PLAY S 50/20 Mbps 369 THB 12 Months', G4, { package_id: 'pkg_g4_02', entertainment_details: 'PLAY S' }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGA Fiber 12M) (Retention-Up Speed 700) 12Month (CUR)', G4, { package_id: 'pkg_g4_03', download_speed: 1000, upload_speed: 1000, contract_months: 12 }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGA Fiber) (Retention) (Discount500Baht) 12Month (CUR)', G4, { package_id: 'pkg_g4_04', download_speed: 1000, upload_speed: 1000, contract_months: 12 }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGA Super Mesh 24M) (999Baht) 24Month (CUR)', G4, { package_id: 'pkg_g4_05', download_speed: 1000, upload_speed: 1000, monthly_price: 999, contract_months: 24 }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGATainment) (1239Baht) 24Month (CUR)', G4, { package_id: 'pkg_g4_06', download_speed: 1000, upload_speed: 1000, monthly_price: 1239, contract_months: 24 }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGATV 12M) (Retention-Up Speed 700) 12Month (CUR)', G4, { package_id: 'pkg_g4_07', download_speed: 1000, upload_speed: 1000, contract_months: 12 }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGATV 12M) Recontract TV (1450Baht) 12Month (CUR)', G4, { package_id: 'pkg_g4_08', download_speed: 1000, upload_speed: 1000, monthly_price: 1450, contract_months: 12 }),
  parsePackageMetadata('3BB FTTx 1000M/1000M (GIGATV) (1200Baht) 24Month (CUR)', G4, { package_id: 'pkg_g4_09', download_speed: 1000, upload_speed: 1000, monthly_price: 1200, contract_months: 24 }),
  parsePackageMetadata('3BB GIGATV Family 1000M/1000M + VIU + AIS SIM 20GB (Continue Special Promotion700) 12Month (CUR)', G4, { package_id: 'pkg_g4_10', download_speed: 1000, upload_speed: 1000, contract_months: 12, mobile_sim_details: 'AIS SIM 20GB', entertainment_details: '3BB GIGATV Family + VIU' }),

  // ===== Group 5: SmartBackup / Insurance / SME / Corporate (19 items verbatim) =====
  parsePackageMetadata('Net SmartBackup Broadband 500/500 Mbps (พร้อมเน็ตมือถือ 20GB)', G5, {
    package_id: 'pkg_g5_01',
    bundled_devices: 'SmartBackup Dongle (USB 2.0)',
    mobile_sim_details: 'SIM อินเทอร์เน็ตสำรอง 20GB',
    notes: 'SmartBackup: อุปกรณ์ SmartBackup Dongle (USB 2.0) + SIM อินเทอร์เน็ตสำรอง 20GB'
  }),
  parsePackageMetadata('Net SmartBackup 700/700 Mbps (SmartBackup Dongle + ซิมเน็ต 20GB + AIS PLAYBOX + PLAY LITE)', G5, {
    package_id: 'pkg_g5_02',
    bundled_devices: 'SmartBackup Dongle (USB 2.0)',
    ais_playbox: 'AIS PLAYBOX',
    mobile_sim_details: 'SIM อินเทอร์เน็ตสำรอง 20GB',
    entertainment_details: 'PLAY LITE',
    notes: 'SmartBackup: SmartBackup Dongle (USB 2.0) + SIM อินเทอร์เน็ตสำรอง 20GB · บริการเสริม: AIS PLAYBOX + PLAY LITE'
  }),
  parsePackageMetadata('Net SmartBackup Plus 1000/500 Mbps (เน็ตมือถือ 20GB + AIS PLAYBOX + PLAY LITE)', G5, {
    package_id: 'pkg_g5_03',
    bundled_devices: 'SmartBackup Dongle (USB 2.0)',
    ais_playbox: 'AIS PLAYBOX',
    mobile_sim_details: 'SIM อินเทอร์เน็ตสำรอง 20GB',
    entertainment_details: 'PLAY LITE',
    notes: 'SmartBackup: SmartBackup Dongle (USB 2.0) + SIM อินเทอร์เน็ตสำรอง 20GB · บริการเสริม: AIS PLAYBOX + PLAY LITE'
  }),
  parsePackageMetadata('High Speed Net Insure 1000/500 Mbps (ประกันบ้านคุ้มครองสูงสุด 500,000 บาท)', G5, {
    package_id: 'pkg_g5_04',
    promotion_details: 'ประกันบ้านคุ้มครองสูงสุด 500,000 บาท'
  }),
  parsePackageMetadata('Safe Enjoy Net Insure 1000/500 Mbps (ประกันบ้าน + AIS PLAYBOX + PLAY STANDARD)', G5, {
    package_id: 'pkg_g5_05',
    ais_playbox: 'AIS PLAYBOX',
    entertainment_details: 'PLAY STANDARD',
    promotion_details: 'ประกันบ้าน'
  }),
  parsePackageMetadata('Home Insurance Package (AIS / 3BB Fibre3)', G5, { package_id: 'pkg_g5_06', promotion_details: 'แพ็กเกจประกันบ้าน (AIS / 3BB Fibre3)' }),
  parsePackageMetadata('Cloud Lover Set + IP Camera', G5, { package_id: 'pkg_g5_07', bundled_devices: 'IP Camera (Service OnTop) + Cloud Storage' }),
  parsePackageMetadata('SME All in One 1000/1000 Mbps 1499THB 12 Months', G5, { package_id: 'pkg_g5_08', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('SME All in One 1000/1000 Mbps 1499THB 12 Months_2', G5, { package_id: 'pkg_g5_09', notes: 'Exclusive Router Mapping: เฉพาะ Huawei HG8145X6N เท่านั้น (รหัส _2 แยกจากรายการปกติ) · จำนวน Router: Unknown / Not Specified (รอยืนยัน)' }),
  parsePackageMetadata('Corp FBB_SME Save Offer BROADBAND Wholesale 1000/1000Mbps FixedLine 300Mins 629B_2AI Router', G5, { package_id: 'pkg_g5_10', monthly_price: 629, bundled_devices: '2 AI Router (Huawei HG8145X6N 2 ตัว)', notes: 'Exclusive Router Mapping: ระบุท้ายชื่อแพ็กเกจ 2AI Router — ใช้เฉพาะ Huawei HG8145X6N จำนวน 2 ตัว' }),
  parsePackageMetadata('Corp FBB_SME AI Powered BROADBAND Wholesale_Wifi Log 1000/1000Mbps FixedLine 300Mins 899B_1Router', G5, { package_id: 'pkg_g5_11', monthly_price: 899, bundled_devices: '1 AI Router (Huawei HG8145X6N 1 ตัว)', notes: 'Exclusive Router Mapping: ระบุท้ายชื่อแพ็กเกจ 1Router — ใช้เฉพาะ Huawei HG8145X6N จำนวน 1 ตัว' }),
  parsePackageMetadata('Corp FBB_SME Office FibreLan1Gbps 2 RoomBROADBAND 1000/1000Mbps FixedLine 300THB 899B_2Router', G5, { package_id: 'pkg_g5_12', monthly_price: 899, bundled_devices: 'FTTR Office FibreLan 2 ห้อง (2 Router)' }),
  parsePackageMetadata('Corp FBB_SME Office FibreLan1Gbps 2Room_WiFi7 BROADBAND 1000/1000Mbps FixedLine 300THB 899B_2Router', G5, { package_id: 'pkg_g5_13', monthly_price: 899, bundled_devices: 'FTTR Office FibreLan 2 ห้อง WiFi 7 (2 Router)' }),
  parsePackageMetadata('Corp FBB_SME Office FibreLan1Gbps 3Room_WiFi7 BROADBAND 1000/1000Mbps FixedLine 500THB 1199B_3Router', G5, { package_id: 'pkg_g5_14', monthly_price: 1199, bundled_devices: 'FTTR Office FibreLan 3 ห้อง WiFi 7 (3 Router)' }),
  parsePackageMetadata('Corp FBB_SME Office FibreLan1Gbps 4 RoomBROADBAND 1000/1000Mbps FixedLine 800THB 1499B_4Router', G5, { package_id: 'pkg_g5_15', monthly_price: 1499, bundled_devices: 'FTTR Office FibreLan 4 ห้อง (4 Router)' }),
  parsePackageMetadata('Corp FBB_SME Office FibreLan1Gbps 5Room_WiFi7 BROADBAND1000/1000Mbps FixedLine1000THB 1799B_5Router', G5, { package_id: 'pkg_g5_16', monthly_price: 1799, bundled_devices: 'FTTR Office FibreLan 5 ห้อง WiFi 7 (5 Router)' }),
  parsePackageMetadata('3BB FTTx SME Premium II 1000M/1000M 24M + 1 Fixed IP (CUR)', G5, { package_id: 'pkg_g5_17', download_speed: 1000, upload_speed: 1000, contract_months: 24 }),
  parsePackageMetadata('FBB Backhaul for EDS-DDC (Private IP) 51/51 Mbps', G5, { package_id: 'pkg_g5_18', download_speed: 51, upload_speed: 51 }),
  parsePackageMetadata('BROADBANDPRO เน็ตบ้านแรงเพื่อธุรกิจ 500/500 Mbps 998 THB 24 Months (เน็ตมือถือ 40GB + โทร 150 นาที + FlowAccount/MyOrder/SlipOK/Spotify)', G5, {
    package_id: 'pkg_g5_19',
    mobile_sim_details: 'เน็ตมือถือ 40GB + โทร 150 นาที',
    entertainment_details: 'Spotify',
    promotion_details: 'FlowAccount / MyOrder / SlipOK / Spotify'
  })
];

// ===== Preserved Legacy Packages from Previous App (zero loss on migration) =====
const LEGACY_PRESERVED_PACKAGES = [
  parsePackageMetadata('BROADBAND PLUS 2Gbps Fibre Package (2000/1000)', G2, { package_id: 'pkg_broadband_2gbps', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'ON SP 3BB: T640 กับ T640AS ที่มี Sticker เขียวใช้กับ OLT FH ส่วนรุ่น OLT AIS ใช้กับ OLT HW 3BB ได้' }),
  parsePackageMetadata('Super Mesh WiFi Package 1500/500Mbps 1099THB 24 Months', G2, { package_id: 'pkg_leg_supermesh_1099', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว' }),
  parsePackageMetadata('Super Mesh WiFi Package 1500/500Mbps 1299THB 24 Months with AIS Playbox', G2, { package_id: 'pkg_leg_supermesh_1299', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว' }),
  parsePackageMetadata('SuperMESH WiFi 1Gbps/500 Mbps 799 THB 24 Months (FTTH/FTTR)', G2, { package_id: 'pkg_leg_supermesh_799', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('Super Mesh Gaming Package 1000/1000 Mbps 899 THB 24 Months (FTTH/FTTR)', G2, { package_id: 'pkg_leg_supermesh_gaming_899', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('SuperMESH MESH Plus', G2, { package_id: 'pkg_supermesh_plus_3', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 3 ตัว (AX3000)' }),
  parsePackageMetadata('SuperMESH, Super MESH Plus II', G2, { package_id: 'pkg_supermesh_2', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 2 ตัว (AX3000)' }),
  parsePackageMetadata('MESH WiFi mini', G2, { package_id: 'pkg_mesh_wifi_mini', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 2 ตัว (AX3000)' }),
  parsePackageMetadata('Serenade Package 2000/500 Mbps 1699THB 24Months', G2, { package_id: 'pkg_serenade_2000_500', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'SFU HPA11 (ONU 2.5Gbps) 1 ตัว + 4x4 AX5400 2 ตัว · หากมี Fixed Line ต้องระบุ "ลูกค้ามีเบอร์ Fixed Line"' }),
  parsePackageMetadata('Serenade Package 1500/500 Mbps 1099THB 24Months', G2, { package_id: 'pkg_leg_serenade_1500', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว' }),
  parsePackageMetadata('Serenade Package 1500/500 Mbps 1099THB 24 Months with AIS Playbox', G2, { package_id: 'pkg_leg_serenade_1500_pb', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว' }),
  parsePackageMetadata('Serenade MESH Plus2', G2, { package_id: 'pkg_serenade_mesh_plus2', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 3 ตัว' }),
  parsePackageMetadata('Serenade MESH Plus', G2, { package_id: 'pkg_serenade_mesh_plus', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 2 ตัว' }),
  parsePackageMetadata('Super FAST Package 1000/1000 Mbps 999THB 24 Months with AIS PLAYBOX', G2, { package_id: 'pkg_leg_superfast_999', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'อัปเดตอุปกรณ์ทดแทน: Humax HPS11-2G 2 ตัว' }),
  parsePackageMetadata('Power4 Special 2Gbps Quantum7 Package 2000/1000 Mbps 1399 THB 24 Months', G2, { package_id: 'pkg_leg_quantum7_p4', source: 'Legacy AIS WiFi 7 Sheet', is_legacy_preserved: true, notes: 'กรณีขอเปลี่ยนอุปกรณ์ WiFi 7 ใช้ Symptom: FTTH/FTTR - (Request) ChangePackDevice - เปลี่ยนอุปกรณ์ Special_WiFi7' }),
  parsePackageMetadata('2Gbps Quantum7 Package 2000/1000 Mbps 1399 THB 24 Months', G2, { package_id: 'pkg_2gbps_quantum7', source: 'Legacy AIS WiFi 7 Sheet', is_legacy_preserved: true, notes: 'กรณีขอเปลี่ยนอุปกรณ์ WiFi 7 ใช้ Symptom: FTTH/FTTR - (Request) ChangePackDevice - เปลี่ยนอุปกรณ์ Special_WiFi7' }),
  parsePackageMetadata('Power4 Special MESH Plus2', G2, { package_id: 'pkg_power4_mesh_plus2', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 3 ตัว' }),
  parsePackageMetadata('Power4 Special MESH Plus', G2, { package_id: 'pkg_power4_mesh_plus', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'จำนวนอุปกรณ์ตามตารางเดิม 2 ตัว' }),
  parsePackageMetadata('Power4 Online Special', G2, { package_id: 'pkg_power4_online_special', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('Power4 (2x2)', G2, { package_id: 'pkg_power4_2x2', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('Power4 Giga Special, Power4 Stater, Power4 (4x4), Power4 Special II, Power4 Limited Edition', G2, { package_id: 'pkg_power4_over500_1unit', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('AIS All in One', G2, { package_id: 'pkg_ais_all_in_one', source: 'Legacy AIS eAI 13-Package Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('Broadband (4x4), Broadband 24', G3, { package_id: 'pkg_broadband_4x4_24', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('Broadband (2x2), Broadband Advance, Broadband 24 II, BROADBAND Plus', G3, { package_id: 'pkg_broadband_under500', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('Netflix Lover Basic, Netflix Lover Standard, Netflix Lover Premium', G3, { package_id: 'pkg_netflix_lover', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('BYOD BROADBAND High Speed (2000/1000)', G3, { package_id: 'pkg_byod_high_speed', is_byod: true, bundled_devices: 'ใช้ Router ส่วนตัว · ไม่มี Router แถมจากแพ็กเกจ (ติดตั้งเฉพาะ SFU Optical Converter 2.5G)', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'Mapping Status = BYOD (ลูกค้าใช้ Router ส่วนตัว)' }),
  parsePackageMetadata('BYOD BROADBAND', G3, { package_id: 'pkg_byod_std', is_byod: true, bundled_devices: 'ใช้ Router ส่วนตัว · ไม่มี Router แถมจากแพ็กเกจ', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true, notes: 'Mapping Status = BYOD (ลูกค้าใช้ Router ส่วนตัว)' }),
  parsePackageMetadata('Home FibreLan PLUS 4 room', G1, { package_id: 'pkg_fibrelan_4room', source: 'Legacy AIS FTTR Sheet', is_legacy_preserved: true, notes: 'V163 1 ตัว + K153 3 ตัว หรือ G6605 1 ตัว + G1611 3 ตัว' }),
  parsePackageMetadata('Home FibreLan PLUS 5 room', G1, { package_id: 'pkg_fibrelan_5room', source: 'Legacy AIS FTTR Sheet', is_legacy_preserved: true, notes: 'V163 1 ตัว + K153 4 ตัว หรือ G6605 1 ตัว + G1611 4 ตัว' }),
  parsePackageMetadata('SME FIBRE3 PREMIER', G5, { package_id: 'pkg_sme_fibre3_premier', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('SME Broadband', G5, { package_id: 'pkg_sme_broadband_over500', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true }),
  parsePackageMetadata('SME Broadband Package (50/20), Corp FBB BROADBAND, PowerSMEs', G5, { package_id: 'pkg_sme_under500', source: 'Legacy AIS Equipment Sheet', is_legacy_preserved: true })
];

export const BASELINE_PACKAGES = [...PART11_PACKAGES, ...LEGACY_PRESERVED_PACKAGES];

// =========================================================================
// 4. PACKAGE ROUTER MAPPING (Evidence-Based Only — ZERO Guessing!)
//    Types:    Bundled Router | Compatible Router | BYOD | Optional Router | FTTR Main Router | FTTR Sub Router
//    Statuses: Confirmed | Family Level | Unverified | Conflict | Not Applicable | BYOD
//    Scopes:   Exact Model | Exact Class | Hardware Revision | Model Family | Package Group | Provider Lot
// =========================================================================

const FTTR_MAIN_IDS = new Set(['v163', 'g6605', 'v261a_20']);
const FTTR_SUB_IDS = new Set(['k153', 'g1611', 'g1611_3bb', 'k251s_11']);

function inferDefaultMappingType(router_id, mapping_status, role) {
  if (mapping_status === 'BYOD') return 'BYOD';
  if (FTTR_MAIN_IDS.has(router_id)) return 'FTTR Main Router';
  if (FTTR_SUB_IDS.has(router_id)) return 'FTTR Sub Router';
  if (role === 'Replacement') return 'Compatible Router';
  if (role === 'Reference') return 'Compatible Router';
  return 'Bundled Router';
}

function inferDefaultMappingPriority(router_id, mapping_status, mapping_scope, meta = {}) {
  if (meta.is_exclusive || meta.mapping_priority === 'EXCLUSIVE') return 'EXCLUSIVE';
  if (meta.mapping_priority) return meta.mapping_priority;
  if (FTTR_MAIN_IDS.has(router_id) || FTTR_SUB_IDS.has(router_id)) {
    return mapping_status === 'Confirmed' && mapping_scope === 'Exact Model' ? 'SPECIAL' : 'FAMILY';
  }
  if (mapping_status === 'Confirmed' && (mapping_scope === 'Exact Model' || mapping_scope === 'Exact Class')) {
    return 'EXACT';
  }
  if (mapping_status === 'Family Level' || mapping_scope === 'Package Group' || mapping_scope === 'Model Family') {
    return 'FAMILY';
  }
  return 'GENERAL';
}

let _mSeq = 1;
function makeMapping(package_id, router_id, mapping_status, mapping_scope, role, unit_count, source, mapping_notes = '', meta = {}) {
  const mapping_type = meta.mapping_type || inferDefaultMappingType(router_id, mapping_status, role);
  const mapping_priority = inferDefaultMappingPriority(router_id, mapping_status, mapping_scope, meta);
  const is_exclusive = Boolean(meta.is_exclusive || mapping_priority === 'EXCLUSIVE');
  return {
    mapping_id: meta.mapping_id || `map_base_${String(_mSeq++).padStart(4, '0')}`,
    package_id,
    router_id,
    mapping_type,
    mapping_status,
    mapping_scope,
    mapping_priority,
    is_exclusive,
    role,
    unit_count,
    source,
    source_url: meta.source_url || '',
    evidence_description: meta.evidence_description || mapping_notes || source || '',
    effective_date: meta.effective_date || '',
    expiry_date: meta.expiry_date || '',
    service_area: meta.service_area || '',
    hardware_revision: meta.hardware_revision || '',
    last_verified_date: meta.last_verified_date !== undefined
      ? meta.last_verified_date
      : (mapping_status === 'Confirmed' ? '2026-12-18' : ''),
    wifi_generation_override: meta.wifi_generation_override || '',
    wifi_class_override: meta.wifi_class_override || '',
    mapping_notes
  };
}

function mapMany(packageIds, routerIds, status, scope, role, unitCount, source, notes = '', meta = {}) {
  const out = [];
  for (const pid of packageIds) {
    for (const rid of routerIds) {
      out.push(makeMapping(pid, rid, status, scope, role, unitCount, source, notes, meta));
    }
  }
  return out;
}

export const BASELINE_MAPPINGS = [
  // --- Confirmed Exact Class (Model Not Specified): Official AIS Fibre3 / 3BB Wi-Fi 7 BE3600 Packages ---
  // Official pages confirm Mesh Wi-Fi 7 (BE3600) x 2 while explicitly stating hardware vendor varies by service area.
  ...mapMany(
    ['pkg_g2_01', 'pkg_g2_02', 'pkg_g2_03', 'pkg_g2_04'],
    [MODEL_NOT_SPECIFIED_ID],
    'Confirmed', 'Exact Class', 'Primary', 2,
    'AIS Fibre3 / 3BB Official Package Page (SUPER FAST PLUS7)',
    'ยืนยันสิทธิ์ยืมเราเตอร์ Mesh Wi-Fi 7 (BE3600) 2 ตัว (รุ่นฮาร์ดแวร์ขึ้นอยู่กับพื้นที่ให้บริการ)',
    {
      mapping_type: 'Bundled Router',
      source_url: 'https://www.ais.th/consumers/fibre/package',
      evidence_description: 'หน้าแพ็กเกจทางการ AIS Fibre3 / 3BB ระบุสิทธิ์ยืมเราเตอร์ Mesh Wi-Fi 7 (BE3600) จำนวน 2 ตัว โดยไม่ระบุยี่ห้อฮาร์ดแวร์ตายตัว',
      service_area: 'ทั่วประเทศ (รุ่นฮาร์ดแวร์ขึ้นอยู่กับพื้นที่ให้บริการ)',
      wifi_generation_override: 'Wi-Fi 7',
      wifi_class_override: 'BE3600',
      last_verified_date: '2026-12-18'
    }
  ),
  makeMapping(
    'pkg_g2_05', MODEL_NOT_SPECIFIED_ID,
    'Confirmed', 'Exact Class', 'Primary', 2,
    'AIS Fibre3 / 3BB Official Package Page (SuperMESH WiFi 2Gbps)',
    'ยืนยันสิทธิ์ยืมเราเตอร์ Mesh Wi-Fi 7 (BE3600) 2 ตัว (หลัก 1 + ลูกขยาย Mesh 1) รุ่นฮาร์ดแวร์ขึ้นอยู่กับพื้นที่ให้บริการ',
    {
      mapping_type: 'Bundled Router',
      source_url: 'https://www.ais.th/consumers/fibre/package',
      evidence_description: 'หน้าแพ็กเกจทางการ AIS Fibre3 / 3BB ระบุ SuperMESH WiFi 2Gbps มาพร้อม Mesh Wi-Fi 7 (BE3600) จำนวน 2 ตัว',
      service_area: 'ทั่วประเทศ (รุ่นฮาร์ดแวร์ขึ้นอยู่กับพื้นที่ให้บริการ)',
      wifi_generation_override: 'Wi-Fi 7',
      wifi_class_override: 'BE3600',
      last_verified_date: '2026-12-18'
    }
  ),

  // --- EXCLUSIVE / HIGHEST PRIORITY: Huawei HG8145X6N (AX3000 · MESH 2x2 · eAI + VOIP) — 13 Packages ---
  // 11 packages with Router Quantity = Unknown / Not Specified (unit_count = 0, never assumed)
  ...mapMany(
    [
      'pkg_g2_09', 'pkg_g2_10', 'pkg_g2_11', // Smart-AI Gamer 799 / 899 / 999
      'pkg_g2_12', 'pkg_g2_13', 'pkg_g2_14', // POWER4 Advance 1299 / 1299 (Purge) / 1399
      'pkg_g3_03', 'pkg_g3_04', 'pkg_g3_05', // AIS Fibre 999 / Staff 499 / Partner Empl 399
      'pkg_g5_08', 'pkg_g5_09'               // SME All in One 1499 / 1499_2
    ],
    ['hg8145x6n'],
    'Confirmed', 'Exact Model', 'Primary', 0,
    'HOTFIX Exclusive Router Mapping — Huawei HG8145X6N (AX3000)',
    'Exclusive Router Mapping (HIGHEST PRIORITY): เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) เท่านั้น ห้ามใช้ AX3000 รุ่นอื่นแทน · จำนวน Router: Unknown / Not Specified (รอยืนยัน)',
    {
      mapping_type: 'Bundled Router',
      mapping_priority: 'EXCLUSIVE',
      is_exclusive: true,
      evidence_description: 'กฎ Exclusive Router Mapping กำหนดเฉพาะ Huawei HG8145X6N (Wi-Fi 6 802.11ax AX3000 · MESH 2x2 · eAI + VOIP) ห้ามแทนที่ด้วย HG8145X6 / HG8145X6-10 หรือ AX3000 รุ่นอื่น · จำนวนอุปกรณ์เก็บเป็น Unknown / Not Specified จนกว่าจะมีหลักฐานยืนยัน',
      hardware_revision: 'HG8145X6N (eAI + VOIP)',
      service_area: 'พื้นที่ให้บริการ AIS Fibre3',
      last_verified_date: '2026-12-18'
    }
  ),
  // Package #6: Save Offer BROADBAND Wholesale ... 2AI Router (Confirmed Quantity = 2)
  makeMapping('pkg_g5_10', 'hg8145x6n', 'Confirmed', 'Exact Model', 'Primary', 2,
    'HOTFIX Exclusive Router Mapping — Huawei HG8145X6N (AX3000)',
    'Exclusive Router Mapping (HIGHEST PRIORITY): เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) จำนวน 2 ตัว (ยืนยันจากชื่อแพ็กเกจ 2AI Router) ห้ามใช้ AX3000 รุ่นอื่นแทน',
    {
      mapping_type: 'Bundled Router',
      mapping_priority: 'EXCLUSIVE',
      is_exclusive: true,
      evidence_description: 'กฎ Exclusive Router Mapping + ชื่อแพ็กเกจระบุท้ายโปร 2AI Router — ยืนยันใช้เฉพาะ Huawei HG8145X6N จำนวน 2 ตัว',
      hardware_revision: 'HG8145X6N (eAI + VOIP)',
      service_area: 'พื้นที่ให้บริการ AIS Fibre3',
      last_verified_date: '2026-12-18'
    }
  ),
  // Preserved legacy package mapping (never deleted)
  makeMapping('pkg_ais_all_in_one', 'hg8145x6n', 'Confirmed', 'Exact Model', 'Primary', 2,
    'Legacy AIS eAI Reference Sheet (Preserved)',
    'ข้อมูลสงวนไว้จากระบบเดิม: Huawei HG8145X6N (eAI)',
    {
      mapping_type: 'Bundled Router',
      mapping_priority: 'EXACT',
      is_exclusive: false,
      evidence_description: 'แพ็กเกจสงวนไว้จากฐานข้อมูลเดิม AIS All in One — เชื่อมโยง Huawei HG8145X6N',
      hardware_revision: 'HG8145X6N (eAI)',
      service_area: 'พื้นที่ให้บริการ AIS Fibre3'
    }
  ),
  // Package #5: AI Powered BROADBAND Wholesale ... 1Router (Confirmed Quantity = 1)
  makeMapping('pkg_g5_11', 'hg8145x6n', 'Confirmed', 'Exact Model', 'Primary', 1,
    'HOTFIX Exclusive Router Mapping — Huawei HG8145X6N (AX3000)',
    'Exclusive Router Mapping (HIGHEST PRIORITY): เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) จำนวน 1 ตัว (ยืนยันจากชื่อแพ็กเกจ 1Router) ห้ามใช้ AX3000 รุ่นอื่นแทน',
    {
      mapping_type: 'Bundled Router',
      mapping_priority: 'EXCLUSIVE',
      is_exclusive: true,
      evidence_description: 'กฎ Exclusive Router Mapping + ชื่อแพ็กเกจระบุท้ายโปร 1Router — ยืนยันใช้เฉพาะ Huawei HG8145X6N จำนวน 1 ตัว',
      hardware_revision: 'HG8145X6N (eAI + VOIP)',
      service_area: 'พื้นที่ให้บริการ AIS Fibre3',
      last_verified_date: '2026-12-18'
    }
  ),

  // --- Confirmed Exact Model: POWER4 Welcome (AX5400) ---
  makeMapping('pkg_g2_15', 't3_t640a', 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS AX5400 Reference Sheet', 'รุ่นหลัก T3 T640A 1 ตัว', {
    mapping_type: 'Bundled Router',
    evidence_description: 'แผ่นอ้างอิง Router Spec AX5400 ระบุรุ่นหลัก T3 T640A 1 ตัว (ระวัง Sticker เขียวสำหรับ OLT FH 3BB)',
    hardware_revision: 'T640A (ตรวจ Sticker OLT)'
  }),
  makeMapping('pkg_g2_15', 'humax_hps11_2g', 'Confirmed', 'Exact Model', 'Replacement', 1, 'AIS AX5400 Reference Sheet', 'รุ่นทดแทน Humax HPS11-2G 1 ตัว', {
    mapping_type: 'Compatible Router',
    evidence_description: 'แผ่นอ้างอิง Router Spec AX5400 ระบุรุ่นทดแทน Humax HPS11-2G จำนวน 1 ตัว'
  }),

  // --- Confirmed Exact Model: Super FAST (1000/1000) ---
  ...mapMany(['pkg_g2_06', 'pkg_g2_07', 'pkg_leg_superfast_999'], ['t3_t640a'], 'Confirmed', 'Exact Model', 'Primary', 2, 'AIS AX5400 Reference Sheet', 'รุ่นหลัก T3 T640A 2 ตัว', {
    mapping_type: 'Bundled Router',
    hardware_revision: 'T640A (ตรวจ Sticker เขียว OLT FH 3BB)'
  }),
  ...mapMany(['pkg_g2_06', 'pkg_g2_07', 'pkg_leg_superfast_999'], ['humax_hps11_2g'], 'Confirmed', 'Exact Model', 'Replacement', 2, 'AIS AX5400 Reference Sheet', 'รุ่นทดแทน Humax HPS11-2G 2 ตัว', {
    mapping_type: 'Compatible Router'
  }),

  // --- Confirmed Exact Model: 2Gbps Fibre Package (2000/1000) & BROADBAND PLUS 2Gbps ---
  ...mapMany(['pkg_g2_16', 'pkg_broadband_2gbps'], ['t3_t640as', 'humax_hps11_2g'], 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS 2Gbps Reference Sheet', 'HGU AX5400 LAN Port 2.5Gbps 1 ตัว', {
    mapping_type: 'Bundled Router',
    hardware_revision: '2.5G LAN Port (ตรวจ Sticker OLT)'
  }),
  makeMapping('pkg_g2_16', 'linksys_e5750', 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS 2Gbps Reference Sheet', 'Linksys E5750 AX5400 1 ตัว', {
    mapping_type: 'Bundled Router'
  }),

  // --- Confirmed Exact Model: 2Gbps Quantum7 (WiFi 7 BE3600) ---
  ...mapMany(
    ['pkg_2gbps_quantum7', 'pkg_leg_quantum7_p4'],
    ['hg8145b7n', 'hg6142ht', 'hg8045b7n_50', 'hg8045b7n_52'],
    'Confirmed', 'Exact Model', 'Primary', 1,
    'AIS WiFi 7 Quantum7 Reference Sheet',
    'Router Wi-Fi 7 BE3600 1 ตัว',
    {
      mapping_type: 'Bundled Router',
      source_url: 'https://www.ais.th/consumers/fibre/package',
      evidence_description: 'เอกสารอ้างอิง AIS Wi-Fi 7 Quantum7 Sheet ระบุรุ่นที่รองรับ (HG8145B7N / HG6142HT / HG8045B7N-50 / HG8045B7N-52) จำนวน 1 ตัว'
    }
  ),

  // --- Confirmed Exact Model: Super MESH High Speed & Serenade High Speed / 2000/500 ---
  ...mapMany(['pkg_leg_supermesh_1099', 'pkg_leg_supermesh_1299', 'pkg_leg_serenade_1500', 'pkg_leg_serenade_1500_pb'], ['t3_t640a', 'humax_hps11'], 'Confirmed', 'Exact Model', 'Primary', 2, 'AIS AX5400 Reference Sheet', 'MESH 4x4 AX5400 2 ตัว', { mapping_type: 'Bundled Router' }),
  ...mapMany(['pkg_leg_supermesh_1099', 'pkg_leg_supermesh_1299', 'pkg_leg_serenade_1500', 'pkg_leg_serenade_1500_pb'], ['humax_hps11_2g'], 'Confirmed', 'Exact Model', 'Replacement', 2, 'AIS AX5400 Reference Sheet', 'รุ่นทดแทน Humax HPS11-2G 2 ตัว', { mapping_type: 'Compatible Router' }),
  ...mapMany(['pkg_leg_supermesh_799', 'pkg_leg_supermesh_gaming_899'], ['t3_t640a'], 'Confirmed', 'Exact Model', 'Primary', 2, 'AIS AX5400 Reference Sheet', '', { mapping_type: 'Bundled Router' }),
  ...mapMany(['pkg_leg_supermesh_799', 'pkg_leg_supermesh_gaming_899'], ['humax_hps11_2g'], 'Confirmed', 'Exact Model', 'Replacement', 2, 'AIS AX5400 Reference Sheet', '', { mapping_type: 'Compatible Router' }),
  makeMapping('pkg_serenade_2000_500', 'sfu_hpa11', 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Serenade 2000/500 Sheet', 'SFU HPA11 (ONU 2.5Gbps) 1 ตัว', { mapping_type: 'Bundled Router' }),
  ...mapMany(['pkg_serenade_2000_500'], ['t3_t640a', 'humax_hps11'], 'Confirmed', 'Exact Model', 'Primary', 2, 'AIS Serenade 2000/500 Sheet', 'MESH 4x4 AX5400 2 ตัว (คู่กับ SFU HPA11)', { mapping_type: 'Bundled Router' }),
  makeMapping('pkg_serenade_2000_500', 'humax_hps11_2g', 'Confirmed', 'Exact Model', 'Replacement', 2, 'AIS Serenade 2000/500 Sheet', 'Humax HPS11-2G 2 ตัว (คู่กับ Smart Optical Converter)', { mapping_type: 'Compatible Router' }),
  makeMapping('pkg_sme_fibre3_premier', 't3_t640a', 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS SME Reference Sheet', '', { mapping_type: 'Bundled Router' }),
  makeMapping('pkg_sme_fibre3_premier', 'humax_hps11_2g', 'Confirmed', 'Exact Model', 'Replacement', 1, 'AIS SME Reference Sheet', '', { mapping_type: 'Compatible Router' }),

  // --- Confirmed Exact Model: Home FibreLAN PLUS (FTTR V163+K153 / G6605+G1611) ---
  ...mapMany(['pkg_g1_07'], ['v163', 'g6605'], 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Home FibreLAN PLUS Sheet', '2 ห้อง: Main FTTR 1 ตัว (V163 หรือ G6605)', { mapping_type: 'FTTR Main Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_g1_07'], ['k153', 'g1611'], 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Home FibreLAN PLUS Sheet', '2 ห้อง: Sub FTTR 1 ตัว (K153 หรือ G1611)', { mapping_type: 'FTTR Sub Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_g1_08'], ['v163', 'g6605'], 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Home FibreLAN PLUS Sheet', '3 ห้อง: Main FTTR 1 ตัว (V163 หรือ G6605)', { mapping_type: 'FTTR Main Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_g1_08'], ['k153', 'g1611'], 'Confirmed', 'Exact Model', 'Primary', 2, 'AIS Home FibreLAN PLUS Sheet', '3 ห้อง: Sub FTTR 2 ตัว (K153 หรือ G1611)', { mapping_type: 'FTTR Sub Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_fibrelan_4room'], ['v163', 'g6605'], 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Home FibreLAN PLUS Sheet', '4 ห้อง: Main FTTR 1 ตัว (V163 หรือ G6605)', { mapping_type: 'FTTR Main Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_fibrelan_4room'], ['k153', 'g1611'], 'Confirmed', 'Exact Model', 'Primary', 3, 'AIS Home FibreLAN PLUS Sheet', '4 ห้อง: Sub FTTR 3 ตัว (K153 หรือ G1611)', { mapping_type: 'FTTR Sub Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_fibrelan_5room'], ['v163', 'g6605'], 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Home FibreLAN PLUS Sheet', '5 ห้อง: Main FTTR 1 ตัว (V163 หรือ G6605)', { mapping_type: 'FTTR Main Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),
  ...mapMany(['pkg_fibrelan_5room'], ['k153', 'g1611'], 'Confirmed', 'Exact Model', 'Primary', 4, 'AIS Home FibreLAN PLUS Sheet', '5 ห้อง: Sub FTTR 4 ตัว (K153 หรือ G1611)', { mapping_type: 'FTTR Sub Router', source_url: 'https://www.ais.th/consumers/fibre/package' }),

  // --- Family Level: Home FibreLAN PLUS II / III (FTTR Family) ---
  ...mapMany(['pkg_g1_01', 'pkg_g1_05'], ['v163', 'g6605'], 'Family Level', 'Package Group', 'Primary', 1, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 2 ห้อง — FTTR Main (รอยืนยันรุ่นย่อยต่อโปร)', { mapping_type: 'FTTR Main Router' }),
  ...mapMany(['pkg_g1_01', 'pkg_g1_05'], ['k153', 'g1611'], 'Family Level', 'Package Group', 'Primary', 1, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 2 ห้อง — FTTR Sub (รอยืนยันรุ่นย่อยต่อโปร)', { mapping_type: 'FTTR Sub Router' }),
  ...mapMany(['pkg_g1_02', 'pkg_g1_06'], ['v163', 'g6605'], 'Family Level', 'Package Group', 'Primary', 1, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 3 ห้อง — FTTR Main', { mapping_type: 'FTTR Main Router' }),
  ...mapMany(['pkg_g1_02', 'pkg_g1_06'], ['k153', 'g1611'], 'Family Level', 'Package Group', 'Primary', 2, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 3 ห้อง — FTTR Sub', { mapping_type: 'FTTR Sub Router' }),
  ...mapMany(['pkg_g1_03'], ['v163', 'g6605'], 'Family Level', 'Package Group', 'Primary', 1, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 4 ห้อง — FTTR Main', { mapping_type: 'FTTR Main Router' }),
  ...mapMany(['pkg_g1_03'], ['k153', 'g1611'], 'Family Level', 'Package Group', 'Primary', 3, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 4 ห้อง — FTTR Sub', { mapping_type: 'FTTR Sub Router' }),
  ...mapMany(['pkg_g1_04'], ['v163', 'g6605'], 'Family Level', 'Package Group', 'Primary', 1, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 5 ห้อง — FTTR Main', { mapping_type: 'FTTR Main Router' }),
  ...mapMany(['pkg_g1_04'], ['k153', 'g1611'], 'Family Level', 'Package Group', 'Primary', 4, 'AIS Home FibreLAN FTTR Family', 'ระดับกลุ่มแพ็กเกจ Home FibreLAN 5 ห้อง — FTTR Sub', { mapping_type: 'FTTR Sub Router' }),

  // --- Confirmed Exact Model: Power4 Online Special (ONR HG8245H) ---
  makeMapping('pkg_power4_online_special', 'onr_hg8245h', 'Confirmed', 'Exact Model', 'Primary', 1, 'AIS Power4 Sheet', 'ONR HG8245H 1 ตัว', { mapping_type: 'Bundled Router' }),

  // --- Family Level: AX3000 Standard Group (>500 Mbps) ---
  ...mapMany(
    ['pkg_g3_01', 'pkg_broadband_4x4_24', 'pkg_power4_over500_1unit', 'pkg_netflix_lover', 'pkg_g3_12', 'pkg_sme_broadband_over500'],
    ['hg8145x6', 'hg8045x6_12', 'hg6145f3'],
    'Family Level', 'Package Group', 'Primary', 1,
    'AIS AX3000 Reference Sheet',
    'กลุ่มแพ็กเกจ >500 Mbps (AX3000) 1 ตัว',
    { mapping_type: 'Bundled Router' }
  ),
  ...mapMany(
    ['pkg_g3_01', 'pkg_broadband_4x4_24', 'pkg_power4_over500_1unit', 'pkg_netflix_lover', 'pkg_g3_12', 'pkg_sme_broadband_over500'],
    ['hg8145x6_10', 't3_t632am'],
    'Family Level', 'Package Group', 'Replacement', 1,
    'AIS AX3000 Reference Sheet',
    'รุ่นทดแทนมาตรฐานกลุ่ม AX3000',
    { mapping_type: 'Compatible Router' }
  ),
  ...mapMany(
    ['pkg_power4_mesh_plus', 'pkg_supermesh_2', 'pkg_mesh_wifi_mini', 'pkg_serenade_mesh_plus'],
    ['hg8145x6', 'hg8045x6_12', 'hg6145f3'],
    'Family Level', 'Package Group', 'Primary', 2,
    'AIS AX3000 Reference Sheet',
    'กลุ่ม MESH 2x2 (AX3000) 2 ตัว',
    { mapping_type: 'Bundled Router' }
  ),
  ...mapMany(
    ['pkg_power4_mesh_plus', 'pkg_supermesh_2', 'pkg_mesh_wifi_mini', 'pkg_serenade_mesh_plus'],
    ['hg8145x6_10', 't3_t632am'],
    'Family Level', 'Package Group', 'Replacement', 2,
    'AIS AX3000 Reference Sheet',
    'รุ่นทดแทนมาตรฐาน 2 ตัว',
    { mapping_type: 'Compatible Router' }
  ),
  ...mapMany(
    ['pkg_power4_mesh_plus2', 'pkg_supermesh_plus_3', 'pkg_serenade_mesh_plus2'],
    ['hg8145x6', 'hg8045x6_12', 'hg6145f3'],
    'Family Level', 'Package Group', 'Primary', 3,
    'AIS AX3000 Reference Sheet',
    'กลุ่ม MESH 2x2 (AX3000) 3 ตัว',
    { mapping_type: 'Bundled Router' }
  ),
  ...mapMany(
    ['pkg_power4_mesh_plus2', 'pkg_supermesh_plus_3', 'pkg_serenade_mesh_plus2'],
    ['hg8145x6_10', 't3_t632am'],
    'Family Level', 'Package Group', 'Replacement', 3,
    'AIS AX3000 Reference Sheet',
    'รุ่นทดแทนมาตรฐาน 3 ตัว',
    { mapping_type: 'Compatible Router' }
  ),

  // --- Family Level: AX1800 Standard Group (<500 Mbps) ---
  ...mapMany(
    ['pkg_broadband_under500', 'pkg_power4_2x2', 'pkg_sme_under500'],
    ['t620a', 'f6107', 'sr1041y', 'h1107a'],
    'Family Level', 'Package Group', 'Primary', 1,
    'AIS AX1800 Reference Sheet',
    'กลุ่มความเร็ว <500 Mbps (AX1800) 1 ตัว',
    { mapping_type: 'Bundled Router' }
  ),
  ...mapMany(
    ['pkg_broadband_under500', 'pkg_power4_2x2', 'pkg_sme_under500'],
    ['hg8145x6', 'hg8145x6_10', 't3_t632am'],
    'Family Level', 'Package Group', 'Replacement', 1,
    'AIS AX1800 Reference Sheet',
    'รุ่นทดแทนกรณี AX1800 หมด',
    { mapping_type: 'Compatible Router' }
  ),

  // --- Unverified / Pending Verification Hardware Model References (Explicitly Flagged — Never Shown as Confirmed) ---
  makeMapping('pkg_g2_01', 'hg8145b7n', 'Unverified', 'Model Family', 'Reference', 2, 'Pending Provider Confirmation', 'อ้างอิงตระกูล Wi-Fi 7 — ยังไม่ยืนยันว่ารุ่นฮาร์ดแวร์นี้ถูกกำหนดตายตัวในทุกพื้นที่', { mapping_type: 'Compatible Router', last_verified_date: '' }),
  makeMapping('pkg_g2_04', 'hg8145b7n', 'Unverified', 'Model Family', 'Reference', 2, 'Pending Provider Confirmation', 'อ้างอิงตระกูล Wi-Fi 7 — ยังไม่ยืนยันว่ารุ่นฮาร์ดแวร์นี้ถูกกำหนดตายตัวในทุกพื้นที่', { mapping_type: 'Compatible Router', last_verified_date: '' }),
  makeMapping('pkg_g2_05', 'hg8145b7n', 'Unverified', 'Model Family', 'Reference', 2, 'Pending Provider Confirmation', 'อ้างอิงตระกูล Wi-Fi 7 2Gbps — ยังไม่ยืนยันรุ่นฮาร์ดแวร์ตายตัว', { mapping_type: 'Compatible Router', last_verified_date: '' }),
  makeMapping('pkg_g1_14', 'hg8145x6_3bb', 'Unverified', 'Provider Lot', 'Reference', 1, 'Pending 3BB Confirmation', 'แพ็กเกจ 3BB — รอยืนยันรุ่น Router ล็อต 3BB ที่ตรงโปร', { mapping_type: 'Compatible Router', last_verified_date: '' }),

  // --- PART 10 Additive Special Package Multi-Router Mappings (Zero Alteration to Existing Mappings) ---
  // Home FibreLan Max 2Gbps: V261A-20 (FTTR Main) + K251S-11 (FTTR Sub)
  makeMapping('pkg_g1_09', 'v261a_20', 'Family Level', 'Model Family', 'Primary', 1, 'PART 10 Special Package Reference', 'Home FibreLan Max 2Gbps (2 ห้อง): FTTR Main V261A-20 1 ตัว คู่กับ K251S-11 (รอยืนยัน Wi-Fi Class)', { mapping_type: 'FTTR Main Router', hardware_revision: '20', last_verified_date: '' }),
  makeMapping('pkg_g1_09', 'k251s_11', 'Family Level', 'Model Family', 'Primary', 1, 'PART 10 Special Package Reference', 'Home FibreLan Max 2Gbps (2 ห้อง): FTTR Sub K251S-11 1 ตัว คู่กับ V261A-20 (รอยืนยัน Wi-Fi Class)', { mapping_type: 'FTTR Sub Router', hardware_revision: '11', last_verified_date: '' }),
  makeMapping('pkg_g1_10', 'v261a_20', 'Family Level', 'Model Family', 'Primary', 1, 'PART 10 Special Package Reference', 'Home FibreLan Max 2Gbps (5 ห้อง): FTTR Main V261A-20 1 ตัว คู่กับ K251S-11 4 ตัว (รอยืนยัน Wi-Fi Class)', { mapping_type: 'FTTR Main Router', hardware_revision: '20', last_verified_date: '' }),
  makeMapping('pkg_g1_10', 'k251s_11', 'Family Level', 'Model Family', 'Primary', 4, 'PART 10 Special Package Reference', 'Home FibreLan Max 2Gbps (5 ห้อง): FTTR Sub K251S-11 4 ตัว คู่กับ V261A-20 (รอยืนยัน Wi-Fi Class)', { mapping_type: 'FTTR Sub Router', hardware_revision: '11', last_verified_date: '' }),
  makeMapping('pkg_g1_20', 'v261a_20', 'Family Level', 'Model Family', 'Primary', 1, 'PART 10 Special Package Reference', 'Home FibreLAN Max 2Gbps: FTTR Main V261A-20 1 ตัว คู่กับ K251S-11 (รอยืนยัน Wi-Fi Class)', { mapping_type: 'FTTR Main Router', hardware_revision: '20', last_verified_date: '' }),
  makeMapping('pkg_g1_20', 'k251s_11', 'Family Level', 'Model Family', 'Primary', 1, 'PART 10 Special Package Reference', 'Home FibreLAN Max 2Gbps: FTTR Sub K251S-11 (จำนวนตามห้อง) คู่กับ V261A-20 (รอยืนยัน Wi-Fi Class)', { mapping_type: 'FTTR Sub Router', hardware_revision: '11', last_verified_date: '' }),

  // 3BB Home FibreLan PLUS II: G6605 (FTTR Main) + G1611-3BB (FTTR Sub, separate from G1611)
  makeMapping('pkg_g1_16', 'g6605', 'Confirmed', 'Exact Model', 'Primary', 1, 'PART 10 Special Package Reference (3BB Home FibreLan PLUS II)', '3BB Home FibreLan PLUS II (4 ห้อง): FTTR Main G6605 1 ตัว คู่กับ G1611-3BB', { mapping_type: 'FTTR Main Router', service_area: 'โครงข่าย 3BB' }),
  makeMapping('pkg_g1_16', 'g1611_3bb', 'Confirmed', 'Exact Model', 'Primary', 3, 'PART 10 Special Package Reference (3BB Home FibreLan PLUS II)', '3BB Home FibreLan PLUS II (4 ห้อง): FTTR Sub G1611-3BB 3 ตัว คู่กับ G6605 (แยกรุ่นจาก G1611)', { mapping_type: 'FTTR Sub Router', hardware_revision: '3BB Lot', service_area: 'โครงข่าย 3BB' }),

  // HOTFIX: 3BB Home FibreLan PLUS 2 Room 1000M/1000M (PlayTV Play M) + AIS SIM 20GB (899Baht) 24Month (CUR)
  // Home FibreLan 1000/1000 Mbps Special Mapping: Huawei V163 (FTTR Main) + K153 (FTTR Sub)
  makeMapping(
    'pkg_g1_3bb_fibrelan_plus_2room_899',
    'v163',
    'Confirmed',
    'Exact Model',
    'Primary',
    1,
    'Home FibreLan 1000/1000 Mbps Special Mapping',
    '3BB Home FibreLan PLUS 2 Room (1000/1000 Mbps): FTTR Main Huawei OptiXstar V163 1 ตัว คู่กับ Huawei K153 (Home FibreLan Special Mapping — ไม่ใช้ General Speed Mapping แทน)',
    {
      mapping_id: 'map_hotfix_3bb_fl_plus_2room_v163',
      mapping_type: 'FTTR Main Router',
      mapping_priority: 'SPECIAL',
      service_area: 'โครงข่าย 3BB / Home FibreLan',
      last_verified_date: '2026-12-19'
    }
  ),
  makeMapping(
    'pkg_g1_3bb_fibrelan_plus_2room_899',
    'k153',
    'Confirmed',
    'Exact Model',
    'Primary',
    1,
    'Home FibreLan 1000/1000 Mbps Special Mapping',
    '3BB Home FibreLan PLUS 2 Room (1000/1000 Mbps): FTTR Sub Huawei K153 1 ตัว คู่กับ Huawei OptiXstar V163 (Home FibreLan Special Mapping — ไม่ใช้ General Speed Mapping แทน)',
    {
      mapping_id: 'map_hotfix_3bb_fl_plus_2room_k153',
      mapping_type: 'FTTR Sub Router',
      mapping_priority: 'SPECIAL',
      service_area: 'โครงข่าย 3BB / Home FibreLan',
      last_verified_date: '2026-12-19'
    }
  )
];

export const BASELINE_HOTFIX_HISTORY = [
  {
    history_id: 'mh_hotfix_exclusive_hg8145x6n_20261218',
    timestamp: '2026-12-18T21:20:00.000Z',
    action: 'hotfix_exclusive',
    mapping_id: 'EXCLUSIVE_HG8145X6N_13PKG',
    package_id: 'pkg_g2_12',
    router_id: 'hg8145x6n',
    mapping_type: 'Bundled Router',
    mapping_status: 'Confirmed',
    mapping_scope: 'Exact Model',
    mapping_priority: 'EXCLUSIVE',
    wifi_class_override: '',
    actor: 'System Hotfix Audit',
    detail: 'HOTFIX Exclusive Router Mapping: กำหนดสิทธิ์ EXCLUSIVE / HIGHEST PRIORITY เฉพาะ Huawei HG8145X6N (Wi-Fi 6 AX3000 · MESH 2x2 · eAI + VOIP) ให้ครบ 13 แพ็กเกจ · ยืนยันจำนวน 2 รายการ (1Router=1 ตัว, 2AI Router=2 ตัว) และปรับอีก 11 รายการเป็น Unknown / Not Specified (ห้ามสมมติจำนวนและห้ามใช้ AX3000 รุ่นอื่นแทน)'
  }
];

export const MIGRATION_SUMMARY = {
  legacyRouterCount: 28,
  legacyPackageGroupCount: 27,
  part11VerbatimPackageCount: PART11_PACKAGES.length,
  legacyPreservedPackageCount: LEGACY_PRESERVED_PACKAGES.length,
  totalBaselinePackages: BASELINE_PACKAGES.length,
  totalBaselineRouters: BASELINE_ROUTERS.length,
  totalServiceOnTopDevices: LEGACY_SERVICE_DEVICES.length,
  totalBaselineMappings: BASELINE_MAPPINGS.length,
  totalBaselineWifiStandards: BASELINE_WIFI_STANDARDS.length,
  part10RouterUpdate: {
    newlyAddedModels: ['HG8145X6-10', 'G1611-3BB'],
    matchedExistingReusedCount: 28,
    specialPackageMappingsAdded: 8
  },
  exclusiveHg8145x6nHotfix: {
    routerId: 'hg8145x6n',
    totalExclusivePackages: EXCLUSIVE_HG8145X6N_PACKAGE_IDS.length,
    confirmedQuantityCount: 2,
    unknownQuantityCount: 11
  }
};
