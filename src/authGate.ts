import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

const ADMIN_EMAIL = 'nuk.cs57@gmail.com';

export interface AuthUserInfo {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  isAdmin: boolean;
}

declare global {
  interface Window {
    __authUser?: AuthUserInfo | null;
    __onAuthReady?: (user: AuthUserInfo) => void;
    __renderAuthUserSlot?: () => void;
    __logAuthActivity?: (action: string, note?: string, force?: boolean) => Promise<void>;
    __openUserLogsModal?: () => void;
    logUserActivityToGoogleSheet?: (
      action: string,
      detailNote?: string,
      opts?: { force?: boolean; immediate?: boolean; beacon?: boolean }
    ) => void;
    getLoggerIds?: () => { sessionId: string; deviceId: string };
    getClientEnvironment?: () => { os: string; browser: string };
  }
}

let currentAuthUser: AuthUserInfo | null = null;
let loggedInUidThisTab: string | null = null;
let lastFirestoreLogAt = 0;

function sanitizeStr(val: unknown, maxLen: number): string {
  return String(val == null ? '' : val)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function safeAvatarUrl(url: string | null | undefined): string {
  const s = sanitizeStr(url, 500);
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function makeSafeLogId(): string {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `log_${Date.now()}_${rnd}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function getClientMeta(): { deviceId: string; os: string; browser: string; pageUrl: string } {
  let deviceId = '';
  let os = 'Unknown';
  let browser = 'Unknown';
  try {
    if (typeof window.getLoggerIds === 'function') {
      deviceId = window.getLoggerIds().deviceId || '';
    }
    if (typeof window.getClientEnvironment === 'function') {
      const env = window.getClientEnvironment();
      os = env.os || os;
      browser = env.browser || browser;
    }
  } catch {
    // fallback below
  }
  if (!deviceId) {
    try {
      deviceId = localStorage.getItem('applet_device_id') || 'dev_web';
    } catch {
      deviceId = 'dev_web';
    }
  }
  return {
    deviceId: sanitizeStr(deviceId, 80),
    os: sanitizeStr(os, 60),
    browser: sanitizeStr(browser, 60),
    pageUrl: sanitizeStr(window.location.href, 400),
  };
}

function setGateState(mode: 'loading' | 'login' | 'unlocked', errorMsg = ''): void {
  const overlay = document.getElementById('authGateOverlay');
  const loadingBox = document.getElementById('authGateLoading');
  const formBox = document.getElementById('authGateForm');
  const errEl = document.getElementById('authGateError');
  const btn = document.getElementById('authGoogleBtn') as HTMLButtonElement | null;

  if (mode === 'unlocked') {
    document.body.classList.remove('auth-locked');
    if (overlay) overlay.style.display = 'none';
    return;
  }

  document.body.classList.add('auth-locked');
  if (overlay) overlay.style.display = 'flex';
  if (loadingBox) loadingBox.style.display = mode === 'loading' ? 'flex' : 'none';
  if (formBox) formBox.style.display = mode === 'login' ? 'block' : 'none';
  if (btn) btn.disabled = false;
  if (errEl) {
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.style.display = 'block';
    } else {
      errEl.textContent = '';
      errEl.style.display = 'none';
    }
  }
}

async function syncUserProfile(user: User, info: AuthUserInfo): Promise<void> {
  const path = `users/${info.uid}`;
  const ref = doc(db, 'users', info.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: info.uid,
        displayName: sanitizeStr(info.displayName, 120) || 'Google User',
        email: sanitizeStr(info.email, 200),
        photoURL: info.photoURL,
        role: 'user',
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: sanitizeStr(info.displayName, 120) || 'Google User',
        photoURL: info.photoURL,
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (user.emailVerified) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Logged via handleFirestoreError; do not block UI access
      }
    }
  }
}

export async function recordActivityLog(
  action: string,
  note = '',
  force = false
): Promise<void> {
  const u = currentAuthUser;
  const fbUser = auth.currentUser;
  if (!u || !fbUser || !fbUser.emailVerified) return;

  const now = Date.now();
  if (!force && now - lastFirestoreLogAt < 1500) return;
  lastFirestoreLogAt = now;

  const logId = makeSafeLogId();
  const path = `activityLogs/${logId}`;
  const meta = getClientMeta();
  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      uid: u.uid,
      displayName: sanitizeStr(u.displayName, 120) || 'Google User',
      email: sanitizeStr(u.email, 200),
      action: sanitizeStr(action, 160) || 'ใช้งานระบบ',
      note: sanitizeStr(note, 400),
      deviceId: meta.deviceId,
      os: meta.os,
      browser: meta.browser,
      pageUrl: meta.pageUrl,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, path);
    } catch {
      // Logged via handleFirestoreError
    }
  }
}

function formatThaiTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return '-';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(ts.toDate());
  } catch {
    return ts.toDate().toISOString();
  }
}

async function openUserLogsModal(): Promise<void> {
  const u = currentAuthUser;
  if (!u) return;

  let backdrop = document.getElementById('authLogsModal');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'authLogsModal';
    backdrop.className = 'auth-logs-backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop?.remove();
    });
    document.body.appendChild(backdrop);
  }
  backdrop.replaceChildren();

  const card = document.createElement('div');
  card.className = 'auth-logs-card';

  const header = document.createElement('div');
  header.className = 'auth-logs-head';
  const titleWrap = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = u.isAdmin
    ? 'ประวัติการเข้าใช้งานระบบ (LOG ผู้ใช้งานทั้งหมด)'
    : 'ประวัติการเข้าใช้งานของคุณ (User LOG)';
  const sub = document.createElement('div');
  sub.className = 'auth-logs-sub';
  sub.textContent = `บัญชีปัจจุบัน: ${u.displayName} (${u.email})`;
  titleWrap.append(title, sub);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn tiny';
  closeBtn.textContent = 'ปิด';
  closeBtn.addEventListener('click', () => backdrop?.remove());
  header.append(titleWrap, closeBtn);

  const body = document.createElement('div');
  body.className = 'auth-logs-body';
  const loadingMsg = document.createElement('div');
  loadingMsg.className = 'auth-logs-empty';
  loadingMsg.textContent = 'กำลังโหลดประวัติการใช้งาน...';
  body.appendChild(loadingMsg);

  card.append(header, body);
  backdrop.appendChild(card);

  const path = 'activityLogs';
  try {
    const q = u.isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
      : query(collection(db, path), where('uid', '==', u.uid), limit(100));
    const snap = await getDocs(q);
    interface LogRow {
      displayName: string;
      email: string;
      action: string;
      note: string;
      os: string;
      browser: string;
      createdAt?: Timestamp;
    }
    const items: LogRow[] = snap.docs.map((d) => d.data() as LogRow);
    items.sort((a, b) => {
      const ta = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
      const tb = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
      return tb - ta;
    });

    body.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'auth-logs-empty';
      empty.textContent = 'ยังไม่มีประวัติการใช้งานที่บันทึกไว้';
      body.appendChild(empty);
      return;
    }

    const table = document.createElement('table');
    table.className = 'data auth-logs-table';
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    ['วันและเวลา', 'ชื่อผู้ใช้งาน (Gmail)', 'กิจกรรม', 'รายละเอียด', 'อุปกรณ์'].forEach((label) => {
      const th = document.createElement('th');
      th.textContent = label;
      htr.appendChild(th);
    });
    thead.appendChild(htr);

    const tbody = document.createElement('tbody');
    items.forEach((row) => {
      const tr = document.createElement('tr');

      const tdTime = document.createElement('td');
      tdTime.style.whiteSpace = 'nowrap';
      tdTime.textContent = formatThaiTimestamp(row.createdAt);

      const tdUser = document.createElement('td');
      const uName = document.createElement('div');
      uName.style.fontWeight = '600';
      uName.textContent = row.displayName || '-';
      const uEmail = document.createElement('div');
      uEmail.style.fontSize = '11px';
      uEmail.style.color = '#64748b';
      uEmail.textContent = row.email || '';
      tdUser.append(uName, uEmail);

      const tdAct = document.createElement('td');
      tdAct.textContent = row.action || '-';

      const tdNote = document.createElement('td');
      tdNote.textContent = row.note || '-';

      const tdDev = document.createElement('td');
      tdDev.style.whiteSpace = 'nowrap';
      tdDev.textContent = [row.os, row.browser].filter(Boolean).join(' · ') || '-';

      tr.append(tdTime, tdUser, tdAct, tdNote, tdDev);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    body.appendChild(table);
  } catch (error) {
    body.replaceChildren();
    const errBox = document.createElement('div');
    errBox.className = 'auth-logs-empty';
    errBox.style.color = '#b91c1c';
    errBox.textContent = 'ไม่สามารถโหลดประวัติการใช้งานได้ในขณะนี้';
    body.appendChild(errBox);
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      // Logged via handleFirestoreError
    }
  }
}

function renderAuthUserSlot(): void {
  const slot = document.getElementById('authUserSlot');
  if (!slot) return;
  slot.replaceChildren();

  const u = currentAuthUser;
  if (!u) return;

  const pill = document.createElement('div');
  pill.className = 'auth-user-pill';
  pill.title = `${u.displayName} (${u.email})`;

  if (u.photoURL) {
    const img = document.createElement('img');
    img.className = 'auth-avatar';
    img.src = u.photoURL;
    img.alt = u.displayName;
    img.referrerPolicy = 'no-referrer';
    pill.appendChild(img);
  } else {
    const init = document.createElement('span');
    init.className = 'auth-avatar-fallback';
    init.textContent = (u.displayName || u.email || 'U').slice(0, 1).toUpperCase();
    pill.appendChild(init);
  }

  const textWrap = document.createElement('div');
  textWrap.className = 'auth-user-meta';
  const nameEl = document.createElement('span');
  nameEl.className = 'auth-user-name';
  nameEl.textContent = u.displayName || u.email;
  const mailEl = document.createElement('span');
  mailEl.className = 'auth-user-mail';
  mailEl.textContent = u.email;
  textWrap.append(nameEl, mailEl);
  pill.appendChild(textWrap);

  const outBtn = document.createElement('button');
  outBtn.type = 'button';
  outBtn.className = 'auth-mini-btn auth-logout-btn';
  outBtn.textContent = 'ออก';
  outBtn.title = 'ออกจากระบบ';
  outBtn.addEventListener('click', () => {
    void handleLogout();
  });

  slot.append(pill, outBtn);
}

async function handleGoogleLogin(): Promise<void> {
  const btn = document.getElementById('authGoogleBtn') as HTMLButtonElement | null;
  const errEl = document.getElementById('authGateError');
  if (btn) btn.disabled = true;
  if (errEl) {
    errEl.textContent = '';
    errEl.style.display = 'none';
  }
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err: unknown) {
    const code = (err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '') || '';
    let msg = 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      msg = 'คุณได้ปิดหน้าต่างเข้าสู่ระบบ กรุณากดปุ่มเข้าสู่ระบบด้วย Google อีกครั้ง';
    } else if (code === 'auth/popup-blocked') {
      msg = 'เบราว์เซอร์บล็อกหน้าต่างป็อปอัป กรุณาอนุญาตป็อปอัปสำหรับเว็บนี้แล้วลองใหม่';
    } else if (code === 'auth/unauthorized-domain') {
      msg = `โดเมนนี้ (${window.location.hostname}) ยังไม่ได้เพิ่มใน Authorized domains ของ Firebase Authentication`;
    } else if (code === 'auth/network-request-failed') {
      msg = 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่';
    }
    setGateState('login', msg);
  }
}

async function handleLogout(): Promise<void> {
  const u = currentAuthUser;
  if (u) {
    try {
      if (typeof window.logUserActivityToGoogleSheet === 'function') {
        window.logUserActivityToGoogleSheet(
          'ออกจากระบบ (Logout)',
          `ผู้ใช้ออกจากระบบ: ${u.displayName} (${u.email})`,
          { force: true, immediate: true }
        );
      }
      await recordActivityLog('ออกจากระบบ (Logout)', `ผู้ใช้ออกจากระบบ: ${u.displayName} (${u.email})`, true);
    } catch {
      // proceed with sign-out even if log fails
    }
  }
  loggedInUidThisTab = null;
  currentAuthUser = null;
  window.__authUser = null;
  const modal = document.getElementById('authLogsModal');
  if (modal) modal.remove();
  await signOut(auth);
}

function wireLoginButton(): void {
  const btn = document.getElementById('authGoogleBtn');
  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      void handleGoogleLogin();
    });
  }
}

window.__renderAuthUserSlot = renderAuthUserSlot;
window.__logAuthActivity = recordActivityLog;
window.__openUserLogsModal = () => {
  void openUserLogsModal();
};

setGateState('loading');
wireLoginButton();

onAuthStateChanged(auth, (user) => {
  wireLoginButton();
  if (!user) {
    currentAuthUser = null;
    window.__authUser = null;
    renderAuthUserSlot();
    setGateState('login');
    return;
  }

  const email = sanitizeStr(user.email, 200);
  const displayName = sanitizeStr(user.displayName || email.split('@')[0] || 'ผู้ใช้งาน', 120);
  const info: AuthUserInfo = {
    uid: user.uid,
    displayName,
    email,
    photoURL: safeAvatarUrl(user.photoURL),
    isAdmin: Boolean(user.emailVerified && email.toLowerCase() === ADMIN_EMAIL),
  };

  currentAuthUser = info;
  window.__authUser = info;
  setGateState('unlocked');
  renderAuthUserSlot();

  void syncUserProfile(user, info);

  if (loggedInUidThisTab !== info.uid) {
    loggedInUidThisTab = info.uid;
    void recordActivityLog(
      'เข้าสู่ระบบด้วย Google (Login)',
      `ผู้ใช้เข้าสู่ระบบ: ${info.displayName} (${info.email})`,
      true
    );
    if (typeof window.__onAuthReady === 'function') {
      window.__onAuthReady(info);
    }
  }
});
