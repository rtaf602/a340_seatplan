/**
 * Seat Plan 340 (For Admin) — Apps Script
 *
 * ทำ 2 อย่าง:
 *  1) เป็น API ให้หน้าเว็บ (GitHub Pages) อ่าน/บันทึกสภาพที่นั่งลงแท็บ "ผังที่นั่ง"
 *     สภาพ Galley และห้องน้ำลงแท็บ "Galley และห้องน้ำ"
 *     และบันทึกประวัติลงแท็บ "ประวัติการแก้ไข" ทุกครั้งที่กด SAVE บนเว็บ
 *  2) บันทึกประวัติอัตโนมัติเมื่อมีคนแก้ไขช่องในชีทโดยตรง (onEdit)
 *
 * ใครเข้าได้และทำอะไรได้ ตัดสินโดยระบบ Login กลางของ ฝูง.602 (repo eadmin) ทุกคำขอ ดูหัวข้อ "Login กลาง" ด้านล่าง
 * ไม่มีรหัสเปิดใช้งาน (WRITE_PIN) และรหัส Admin (ADMIN_PIN) แล้ว
 *
 * แท็บ "Galley และห้องน้ำ" ถูกสร้างเองครั้งแรกที่หน้าเว็บโหลดข้อมูล พร้อมค่าเริ่มต้น
 * (บันทึกประวัติในชื่อ EQ_SEED_BY) ถ้ามีแท็บนี้อยู่แล้วจะไม่เขียนทับ
 *
 * วิธีติดตั้ง: ดู README.md ใน repo
 */

// ---------- ตั้งค่า ----------
const MAP_SHEET = 'ผังที่นั่ง';
const LOG_SHEET = 'ประวัติการแก้ไข';
const EXPORT_SHEET = 'ประวัติการส่งออก';   // EXPORT TO PDF / EXCEL จากหน้าเว็บ (สร้างเองครั้งแรกที่มีการส่งออก)
const EXPORT_HEAD = ['เวลา', 'ชื่อ-สกุล', 'Username', 'Role', 'ชนิดไฟล์', 'ชื่อไฟล์'];
const FIRST_MAP_ROW = 17;      // แถวแรกของผังที่นั่ง
const INSPECTOR_CELL = 'D3';   // ช่องชื่อผู้ตรวจในชีท

// ---------- Login กลาง ----------
// LOGIN_URL: ที่อยู่ระบบหลังบ้านของระบบ Login (ค่าเดียวกับ backendUrl ในไฟล์ eadmin/docs/assets/config.js)
//            กรอกในหน้า Apps Script แล้ว Run setup ครั้งเดียว ระบบจำไว้เอง (ช่องนี้ว่างไว้ได้ในโค้ดบน GitHub)
// WEB_CODE:  รหัสเว็บนี้ในรายชื่อเว็บของหน้า Admin (ต้องตรงกับ webCode ในไฟล์ config.js)
const LOGIN = { LOGIN_URL: '', WEB_CODE: 'WEB2', CHECK_SEC: 60 };

const SEAT_TXT = ['ปกติ', 'ขัดข้อง-ใช้ได้', 'ใช้ไม่ได้'];
const MON_TXT = ['จอปกติ', 'จอเสื่อม', 'จอเสีย'];
const SIDE_TH = { L: 'ซ้าย', C: 'กลาง', R: 'ขวา' };

// ---------- Galley และห้องน้ำ ----------
const EQ_SHEET = 'Galley และห้องน้ำ';
const EQ_TXT = ['ใช้งานได้', 'ใช้งานได้บางส่วน', 'ใช้งานไม่ได้'];
const EQ_SEED_BY = 'ร.อ.ธัญชนิต จินตภากร';
// ค่าเริ่มต้นตอนสร้างแท็บ (รายการอื่น = ใช้งานได้): สภาพตามไฟล์ STATUS SEAT PLAN A340 (17 OCT 2026)
const EQ_SEED = {
  'G2A-ESP-1': [1, 'Filter ตัน หรือ o-ring เสื่อม'],
  'G7-CM-1': [2, 'INOP'],
  'LAV-L53': [1, 'ก็อกน้ำไหลไม่หยุด (The Water Faucet drips)'],
  'LAV-L73': [1, 'อ่างล้างมือตัน']
};
// [ID, ชื่อที่ใช้บนหน้าเว็บและในประวัติ, ตำแหน่ง] ตรงกับรายการบนหน้าเว็บ
const EQ_ITEMS = [
  ["G1L-STORE-1", "FWD GALLEY · G1L · Storage", "FWD GALLEY · G1L"],
  ["G1-STORE-1", "FWD GALLEY · G1 · Storage", "FWD GALLEY · G1"],
  ["G1-CHILLER-1", "FWD GALLEY · G1 · Chiller", "FWD GALLEY · G1"],
  ["G1R-STORE-1", "FWD GALLEY · G1R · Storage", "FWD GALLEY · G1R"],
  ["LAV-L16", "LAV L16", "ห้องน้ำ · FIRST CLASS"],
  ["G1A-BOILER-1", "FWD GALLEY · G1A · Boiler", "FWD GALLEY · G1A"],
  ["G1A-CM-1", "FWD GALLEY · G1A · Coffee Maker 1", "FWD GALLEY · G1A"],
  ["G1A-CM-2", "FWD GALLEY · G1A · Coffee Maker 2", "FWD GALLEY · G1A"],
  ["G1A-ESP-1", "FWD GALLEY · G1A · Espresso Machine", "FWD GALLEY · G1A"],
  ["G1A-OVEN-1", "FWD GALLEY · G1A · Oven 1", "FWD GALLEY · G1A"],
  ["G1A-OVEN-2", "FWD GALLEY · G1A · Oven 2", "FWD GALLEY · G1A"],
  ["G2L-CHILLER-1", "MID GALLEY · G2L · Chiller", "MID GALLEY · G2L"],
  ["G2L-STORE-1", "MID GALLEY · G2L · Storage", "MID GALLEY · G2L"],
  ["G2-CHILLER-1", "MID GALLEY · G2 · Chiller", "MID GALLEY · G2"],
  ["G2-OVEN-1", "MID GALLEY · G2 · Oven 1", "MID GALLEY · G2"],
  ["G2-OVEN-2", "MID GALLEY · G2 · Oven 2", "MID GALLEY · G2"],
  ["G2-STORE-1", "MID GALLEY · G2 · Storage", "MID GALLEY · G2"],
  ["G2R-CHILLER-1", "MID GALLEY · G2R · Chiller", "MID GALLEY · G2R"],
  ["G2R-STORE-1", "MID GALLEY · G2R · Storage", "MID GALLEY · G2R"],
  ["G2AL-STORE-1", "MID GALLEY · G2AL · Storage", "MID GALLEY · G2AL"],
  ["LAV-L35", "LAV L35", "ห้องน้ำ · BUSINESS CLASS"],
  ["G2A-CHILLER-1", "MID GALLEY · G2A · Chiller", "MID GALLEY · G2A"],
  ["G2A-BOILER-1", "MID GALLEY · G2A · Boiler", "MID GALLEY · G2A"],
  ["G2A-ESP-1", "MID GALLEY · G2A · Espresso Machine", "MID GALLEY · G2A"],
  ["G2A-CM-1", "MID GALLEY · G2A · Coffee Maker 1", "MID GALLEY · G2A"],
  ["G2A-CM-2", "MID GALLEY · G2A · Coffee Maker 2", "MID GALLEY · G2A"],
  ["G2A-OVEN-1", "MID GALLEY · G2A · Oven 1", "MID GALLEY · G2A"],
  ["G2A-OVEN-2", "MID GALLEY · G2A · Oven 2", "MID GALLEY · G2A"],
  ["G2A-MW-1", "MID GALLEY · G2A · Microwave", "MID GALLEY · G2A"],
  ["G2A-HOTCUP-1", "MID GALLEY · G2A · Hot Cup 1", "MID GALLEY · G2A"],
  ["G2A-HOTCUP-2", "MID GALLEY · G2A · Hot Cup 2", "MID GALLEY · G2A"],
  ["G2A-HOTCUP-3", "MID GALLEY · G2A · Hot Cup 3", "MID GALLEY · G2A"],
  ["G2AR-STORE-1", "MID GALLEY · G2AR · Storage", "MID GALLEY · G2AR"],
  ["LAV-L36", "LAV L36", "ห้องน้ำ · BUSINESS CLASS"],
  ["LAV-L53", "LAV L53", "ห้องน้ำ · PREMIUM ECONOMY"],
  ["LAV-L61", "LAV L61", "ห้องน้ำ · PREMIUM ECONOMY"],
  ["LAV-L62", "LAV L62", "ห้องน้ำ · PREMIUM ECONOMY"],
  ["LAV-L54", "LAV L54", "ห้องน้ำ · PREMIUM ECONOMY"],
  ["LAV-L73", "LAV L73", "ห้องน้ำ · ECONOMY"],
  ["G5-STORE-1", "AFT GALLEY · G5 · Storage", "AFT GALLEY · G5"],
  ["LAV-L74", "LAV L74", "ห้องน้ำ · ECONOMY"],
  ["G6-CHILLER-1", "AFT GALLEY · G6 · Chiller", "AFT GALLEY · G6"],
  ["G6-STORE-1", "AFT GALLEY · G6 · Storage", "AFT GALLEY · G6"],
  ["G7-BOILER-1", "AFT GALLEY · G7 · Boiler", "AFT GALLEY · G7"],
  ["G7-CM-1", "AFT GALLEY · G7 · Coffee Maker 1", "AFT GALLEY · G7"],
  ["G7-CM-2", "AFT GALLEY · G7 · Coffee Maker 2", "AFT GALLEY · G7"],
  ["G7-CM-3", "AFT GALLEY · G7 · Coffee Maker 3", "AFT GALLEY · G7"],
  ["G7-OVEN-1", "AFT GALLEY · G7 · Oven 1", "AFT GALLEY · G7"],
  ["G7-OVEN-2", "AFT GALLEY · G7 · Oven 2", "AFT GALLEY · G7"],
  ["G7-OVEN-3", "AFT GALLEY · G7 · Oven 3", "AFT GALLEY · G7"],
  ["G7-OVEN-4", "AFT GALLEY · G7 · Oven 4", "AFT GALLEY · G7"],
  ["G7-OVEN-5", "AFT GALLEY · G7 · Oven 5", "AFT GALLEY · G7"],
  ["G7-OVEN-6", "AFT GALLEY · G7 · Oven 6", "AFT GALLEY · G7"],
  ["G7-HOTCUP-1", "AFT GALLEY · G7 · Hot Cup 1", "AFT GALLEY · G7"],
  ["G7-HOTCUP-2", "AFT GALLEY · G7 · Hot Cup 2", "AFT GALLEY · G7"],
  ["G7-HOTCUP-3", "AFT GALLEY · G7 · Hot Cup 3", "AFT GALLEY · G7"]
];

// ---------- Web API ----------
// Every request needs a login (Login กลาง): nothing is read or written without one
function doGet(e) {
  return json_({ ok: true, app: 'a340_seatplan' });
}

// Editor and Admin only: these write the sheet, or give a file out (EXPORT TO EXCEL reads the whole history)
// ตรวจประจำสัปดาห์: weekConfirm เขียนข้อมูล, weekAdmin / weekSet อ่านและแก้อีเมลผู้รับและฝ่าย (Admin เท่านั้น ตรวจอีกชั้นในฟังก์ชัน)
const EDIT = { save: 1, reset: 1, history: 1, exported: 1, weekConfirm: 1, weekAdmin: 1, weekSet: 1 };
// these ask the login system afresh, not from the copy kept for LOGIN.CHECK_SEC
const FRESH = { save: 1, reset: 1, history: 1, exported: 1, weekConfirm: 1, weekAdmin: 1, weekSet: 1 };
const EXPORTS = ['EXPORT TO PDF ALL PAGES', 'EXPORT PDF SUMMARY 4 PAGES', 'EXPORT TO EXCEL'];

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  try {
    const act = String(body.action || '');
    if (['load', 'history', 'save', 'reset', 'exported', 'weekHist', 'weekConfirm', 'weekAdmin', 'weekSet'].indexOf(act) < 0) return json_({ ok: false, error: 'unknown_action' });
    const who = auth_(body.pass, !!FRESH[act]);
    if (EDIT[act] && !who.edit) return json_({ ok: false, error: 'forbidden', message: 'บัญชีนี้มีสิทธิ์ดูอย่างเดียว (Viewer)' });
    if (act === 'load') return json_(Object.assign(loadData_(who), { me: { name: who.name, role: who.role } }));
    if (act === 'history') return json_(historyData_());
    if (act === 'save') return json_(saveData_(body, who));
    if (act === 'reset') return json_(resetData_(body, who));
    if (act === 'exported') return json_(exported_(body, who));
    if (act === 'weekHist') return json_(weekHist_());
    if (act === 'weekConfirm') return json_(weekConfirm_(body, who));
    if (act === 'weekAdmin') return json_(weekAdmin_(who));
    if (act === 'weekSet') return json_(weekSet_(body, who));
  } catch (err) {
    if (err && err.code) return json_({ ok: false, error: err.code, message: err.message });
    return json_({ ok: false, error: 'server', message: String(err) });
  }
}

/** EXPORT TO PDF / EXCEL on the page: one line in the tab ประวัติการส่งออก, with the account that did it */
function exported_(body, who) {
  const kind = String(body.kind || '');
  if (EXPORTS.indexOf(kind) < 0) return { ok: false, error: 'bad_request' };
  const ss = SpreadsheetApp.getActive();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let sh = ss.getSheetByName(EXPORT_SHEET);
    if (!sh) {
      const log = ss.getSheetByName(LOG_SHEET);
      sh = ss.insertSheet(EXPORT_SHEET, log ? log.getIndex() : ss.getNumSheets());
      sh.getRange(1, 1, 1, EXPORT_HEAD.length).setValues([EXPORT_HEAD]).setFontWeight('bold').setBackground('#1f3a5f').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      sh.setColumnWidths(1, 1, 150); sh.setColumnWidths(2, 1, 200); sh.setColumnWidths(5, 1, 220); sh.setColumnWidths(6, 1, 380);
    }
    const r = sh.getLastRow() + 1;
    // text cells: a name or a file name is never read as a number or a formula
    sh.getRange(r, 2, 1, 5).setNumberFormat('@');
    sh.getRange(r, 1, 1, 6).setValues([[new Date(), who.name, who.username || '', who.role, kind, String(body.filename || '').slice(0, 120)]]);
    sh.getRange(r, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ---------- Login กลาง (ระบบ Login ฝูง.602) ----------
   The page gets a pass for this web from the login system (App.enterWeb) and sends it with every request; this script
   sends it on to the login system (op web.check) with the code of this web, and gets back the person and the Role in
   this web: Admin / Editor write, Viewer looks only, Admin also clears all data. No access, the web closed, the hour
   over, the password changed, the account taken by another device: refused, every time. The pass is good for that
   question about this web only. An answer is kept for LOGIN.CHECK_SEC for reading only; every write asks afresh.
   Only a mark of the pass is kept here, never the pass itself. */
function err_(code, message) { const e = new Error(message); e.code = code; return e; }
function sha256_(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}
function loginUrl_() { return String(PropertiesService.getScriptProperties().getProperty('LOGIN_URL') || LOGIN.LOGIN_URL || '').trim(); }
// the address of a deployed Apps Script web app, nothing else: the pass is only ever sent there
function loginUrlOk_(url) { return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url); }
function auth_(pass, fresh) {
  pass = String(pass || '');
  if (!pass || pass.length > 800) throw err_('auth', 'ให้เข้าสู่ระบบ');
  let w = '';
  try { w = String(JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(pass.split('.')[0])).getDataAsString()).w || ''); } catch (x) { w = ''; }
  if (w && w !== LOGIN.WEB_CODE) throw err_('wrong_web', 'รหัสเว็บในไฟล์ config.js (' + w + ') ไม่ตรงกับ LOGIN.WEB_CODE ใน Apps Script (' + LOGIN.WEB_CODE + ') ให้แก้ให้ตรงกัน');
  const key = sha256_('a340|' + pass).slice(0, 32), cache = CacheService.getScriptCache();
  if (!fresh) { const hit = cache.get('who:' + key); if (hit) return JSON.parse(hit); }
  const url = loginUrl_();
  if (!loginUrlOk_(url)) throw err_('config', 'ยังไม่ได้ตั้งที่อยู่ระบบ Login (LOGIN.LOGIN_URL แล้ว Run setup)');
  let j = null;
  try {
    const res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ v: 1, op: 'web.check', pass: pass, web: LOGIN.WEB_CODE }), muteHttpExceptions: true, followRedirects: true });
    j = JSON.parse(res.getContentText());
  } catch (x) { j = null; }
  if (!j || (!j.ok && !j.error)) throw err_('busy', 'ตรวจสิทธิ์กับระบบ Login ไม่ได้ ลองอีกครั้ง');
  if (!j.ok) {
    cache.remove('who:' + key);
    const c = String(j.error.code || '');
    if (c === 'auth' || c === 'expired' || c === 'taken') throw err_('auth', String(j.error.message || 'ให้เข้าสู่ระบบใหม่'));
    if (c === 'no_web' || c === 'web_closed') throw err_(c, String(j.error.message || 'บัญชีนี้ไม่มีสิทธิ์ใช้งานเว็บนี้ ให้ติดต่อ Admin'));
    throw err_('busy', String(j.error.message || 'ระบบ Login ขัดข้อง ลองอีกครั้ง'));
  }
  const u = j.user || {}, role = String(j.role || '');
  // the recorder: column "ชื่อ-สกุล" of the account's row in LOGIN DATABASE (Username as fallback)
  const who = { key: key, name: String(u.name || u.username || '').trim().slice(0, 60), username: String(u.username || ''), role: role, edit: role === 'Admin' || role === 'Editor', admin: role === 'Admin' };
  const left = Math.floor((Number(j.expiresAt) - Date.now()) / 1000);
  if (left > 1) cache.put('who:' + key, JSON.stringify(who), Math.min(LOGIN.CHECK_SEC, left));
  return who;
}

/** รันครั้งเดียวหลังวางโค้ด: จำที่อยู่ระบบ Login และตรวจว่าติดต่อได้ (Google จะขอสิทธิ์เชื่อมต่อบริการภายนอก) */
function setup() {
  const p = PropertiesService.getScriptProperties();
  const url = String(LOGIN.LOGIN_URL || '').trim();
  if (url) {
    if (!loginUrlOk_(url)) throw new Error('LOGIN.LOGIN_URL ต้องเป็นที่อยู่ Web app ของระบบ Login (ขึ้นต้น https://script.google.com/macros/s/ ลงท้าย /exec)');
    p.setProperty('LOGIN_URL', url);
  }
  if (!loginUrl_()) throw new Error('ยังไม่ได้กรอก LOGIN.LOGIN_URL (ที่อยู่ระบบหลังบ้านของระบบ Login) กรอกแล้ว Run setup อีกครั้ง');
  let ok = false;
  try { ok = JSON.parse(UrlFetchApp.fetch(loginUrl_(), { muteHttpExceptions: true, followRedirects: true }).getContentText()).service === 'eadmin602'; } catch (x) { ok = false; }
  if (!ok) throw new Error('ติดต่อระบบ Login ที่ ' + loginUrl_() + ' ไม่ได้ ตรวจ LOGIN.LOGIN_URL แล้ว Run setup อีกครั้ง');
  Logger.log('ระบบ Login ตอบแล้ว · รหัสเว็บนี้ ' + LOGIN.WEB_CODE + ' (ต้องตรงกับรายชื่อเว็บในหน้า Admin)');
  Logger.log('ตั้งค่าเสร็จแล้ว');
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** อ่านผังจากชีท แล้วคืนรายการที่นั่ง/Monitor พร้อมตำแหน่งช่อง */
function buildMap_(sh) {
  const last = sh.getLastRow();
  const v = sh.getRange(1, 1, last, 20).getDisplayValues();
  const cell = function (r, c) { return (r >= 1 && r <= last) ? String(v[r - 1][c - 1]).trim() : ''; };
  const items = {};
  for (let r = FIRST_MAP_ROW; r <= last; r++) {
    if (cell(r, 2) === 'Monitor') {
      for (let c = 3; c <= 20; c++) {
        if (MON_TXT.indexOf(cell(r, c)) < 0) continue;
        const side = c <= 6 ? 'L' : (c <= 15 ? 'C' : 'R');
        const rowNo = cell(r + 3, 2);
        const id = 'MON-' + rowNo + '-' + side;
        items[id] = { id: id, label: 'Monitor เพดาน หน้าแถว ' + rowNo + ' (' + SIDE_TH[side] + ')', mon: [r, c], note: [r + 1, c] };
      }
      continue;
    }
    for (let c = 3; c <= 20; c++) {
      const t = cell(r, c);
      if (!/^([A-K]|CC)$/.test(t)) continue;
      const st = cell(r + 1, c);
      if (st !== '' && SEAT_TXT.indexOf(st) < 0) continue;
      const id = t === 'CC' ? 'CC' : cell(r, 2) + t;
      const it = { id: id, label: t === 'CC' ? 'Commander Center' : id, seat: [r + 1, c], note: [r + 2, c] };
      if (MON_TXT.indexOf(cell(r - 1, c)) >= 0) it.mon = [r - 1, c];
      items[id] = it;
    }
  }
  return { items: items, cell: cell };
}

function loadData_(who) {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(MAP_SHEET);
  const m = buildMap_(sh);
  const byLabel = {};
  Object.keys(m.items).forEach(function (id) { byLabel[m.items[id].label] = id; });

  // ผู้แก้ไข/เวลาล่าสุดของแต่ละที่นั่ง จากแท็บประวัติ
  const lastBy = {}, lastByLabel = {};
  const log = ss.getSheetByName(LOG_SHEET);
  const n = log.getLastRow();
  let logRows = [];
  if (n > 1) {
    const rows = logRows = log.getRange(2, 1, n - 1, 5).getValues();
    rows.forEach(function (row) {
      const at = row[0] instanceof Date ? row[0].toISOString() : '';
      const who = (row[2] && row[2] !== '-') ? String(row[2]) : String(row[1] || '');
      lastByLabel[String(row[3])] = { by: who, at: at };
      const id = byLabel[String(row[3])];
      if (id) lastBy[id] = { by: who, at: at };
    });
  }

  const seats = {};
  Object.keys(m.items).forEach(function (id) {
    const it = m.items[id];
    const s = it.seat ? Math.max(0, SEAT_TXT.indexOf(m.cell(it.seat[0], it.seat[1]))) : 0;
    const mo = it.mon ? Math.max(0, MON_TXT.indexOf(m.cell(it.mon[0], it.mon[1]))) : 0;
    const note = m.cell(it.note[0], it.note[1]);
    const lb = lastBy[id] || {};
    seats[id] = { s: s, m: mo, note: note, by: lb.by || '', at: lb.at || '' };
  });
  const eq = eqMap_(ss);
  Object.keys(eq.items).forEach(function (id) {
    const it = eq.items[id], lb = lastByLabel[it.label] || {};
    seats[id] = { s: it.s, m: 0, note: it.note, by: lb.by || '', at: lb.at || '' };
  });
  const ls = PropertiesService.getScriptProperties().getProperty('lastSave');
  let week = null;
  try { week = weekInfo_(ss, who, logRows, m); } catch (x) { week = { error: String(x) }; }   // the seat plan loads even if this part fails
  return { ok: true, seats: seats, lastSave: ls ? JSON.parse(ls) : null, pinRequired: false, resetEnabled: !!(who && who.admin), equip: true, week: week };
}

/** ทุกบรรทัดในแท็บประวัติ (สำหรับ EXPORT TO EXCEL) วันเวลาส่งเป็น ISO */
function historyData_() {
  const log = SpreadsheetApp.getActive().getSheetByName(LOG_SHEET);
  const n = log.getLastRow();
  if (n < 2) return { ok: true, rows: [] };
  const rows = log.getRange(2, 1, n - 1, 7).getValues().map(function (r) {
    return r.map(function (v, j) { return (j === 0 && v instanceof Date) ? v.toISOString() : (v === null ? '' : String(v)); });
  });
  return { ok: true, rows: rows };
}

/**
 * SAVE จากหน้าเว็บ
 * แต่ละรายการ: { id, s, m, note, fields: ['s','m','note'] ที่แก้จริง, base: {s, m, note} ค่าตอนเริ่มแก้ }
 * - เขียนเฉพาะช่องใน fields ช่องที่ไม่ได้แก้จะไม่ถูกแตะ (กันทับค่าที่คนอื่นเพิ่งบันทึก)
 * - ถ้าค่าในชีทตอนนี้ไม่ตรงกับ base และไม่ตรงกับค่าใหม่ = มีคนแก้ช่องเดียวกันไปก่อน
 *   จะไม่บันทึกช่องนั้น แต่ส่งกลับใน conflicts ให้หน้าเว็บถามผู้ใช้
 * - รายการที่ไม่มี fields (หน้าเว็บรุ่นเก่า) จะเขียนทั้ง 3 ช่องแบบเดิม
 */
function saveData_(body, who) {
  const by = who.name;                      // the account confirmed by the login system, never a name the page sends
  if (!by) return { ok: false, error: 'no_name' };
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, 500) : [];

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(MAP_SHEET);
    const m = buildMap_(sh);
    const eq = eqMap_(ss, true);
    const now = new Date();
    const logRows = [];
    const conflicts = [];
    const current = {};
    let saved = 0;
    let logCache = null;

    // ผู้แก้ล่าสุดของช่องนี้ จากแท็บประวัติ (อ่านเฉพาะเมื่อมีการชน)
    const lastEdit = function (label, fieldTh) {
      if (!logCache) {
        const log = ss.getSheetByName(LOG_SHEET);
        const n = log.getLastRow();
        logCache = n > 1 ? log.getRange(2, 1, n - 1, 5).getValues() : [];
      }
      for (let i = logCache.length - 1; i >= 0; i--) {
        const r = logCache[i];
        if (String(r[3]) === label && String(r[4]) === fieldTh) {
          return { by: (r[2] && r[2] !== '-') ? String(r[2]) : String(r[1] || ''), at: r[0] instanceof Date ? r[0].toISOString() : '' };
        }
      }
      return { by: '', at: '' };
    };

    changes.forEach(function (ch) {
      const id = String(ch.id);
      const fields = Array.isArray(ch.fields) ? ch.fields : ['s', 'm', 'note'];
      const base = ch.base && typeof ch.base === 'object' ? ch.base : null;
      let label, cur, spec;
      if (m.items[id]) {
        const it = m.items[id];
        label = it.label;
        const at_ = function (p) { return { get: function () { return m.cell(p[0], p[1]); }, set: function (v) { sh.getRange(p[0], p[1]).setValue(v); } }; };
        cur = {
          s: it.seat ? Math.max(0, SEAT_TXT.indexOf(m.cell(it.seat[0], it.seat[1]))) : 0,
          m: it.mon ? Math.max(0, MON_TXT.indexOf(m.cell(it.mon[0], it.mon[1]))) : 0,
          note: m.cell(it.note[0], it.note[1])
        };
        spec = {
          s: it.seat ? { cell: at_(it.seat), th: 'สภาพที่นั่ง', val: clamp_(ch.s), txt: function (x) { return SEAT_TXT[x]; } } : null,
          m: it.mon ? { cell: at_(it.mon), th: 'สภาพ Monitor', val: clamp_(ch.m), txt: function (x) { return MON_TXT[x]; } } : null,
          note: { cell: at_(it.note), th: 'หมายเหตุ', val: String(ch.note || '').trim().slice(0, 500), txt: function (x) { return x; } }
        };
      } else if (eq.items[id]) {
        const it = eq.items[id];
        label = it.label;
        const at_ = function (col) { return { get: function () { return String(eq.sheet.getRange(it.row, col).getDisplayValue()).trim(); }, set: function (v) { eq.sheet.getRange(it.row, col).setValue(v); } }; };
        cur = { s: it.s, m: 0, note: it.note };
        spec = {
          s: { cell: at_(4), th: 'สภาพ', val: clamp_(ch.s), txt: function (x) { return EQ_TXT[x]; } },
          m: null,
          note: { cell: at_(5), th: 'หมายเหตุ', val: String(ch.note || '').trim().slice(0, 500), txt: function (x) { return x; } }
        };
      } else {
        return;
      }
      let touched = false;
      ['s', 'm', 'note'].forEach(function (f) {
        const sp = spec[f];
        if (!sp || fields.indexOf(f) < 0) return;
        if (cur[f] === sp.val) return;
        if (base && f in base) {
          const b = f === 'note' ? String(base[f] || '').trim() : clamp_(base[f]);
          if (cur[f] !== b) {
            const le = lastEdit(label, sp.th);
            conflicts.push({ id: id, label: label, field: f, cur: cur[f], mine: sp.val, by: le.by, at: le.at });
            return;
          }
        }
        const oldV = sp.cell.get();
        const newV = sp.txt(sp.val);
        sp.cell.set(newV);
        logRows.push([now, 'หน้าเว็บ', by, label, sp.th, oldV, newV]);
        cur[f] = sp.val;
        touched = true;
      });
      current[id] = cur;
      if (touched) saved++;
    });
    appendLog_(ss, logRows);
    const props = PropertiesService.getScriptProperties();
    let lastSave;
    if (saved) {
      lastSave = { by: by, at: now.toISOString(), n: saved };
      props.setProperty('lastSave', JSON.stringify(lastSave));
    } else {
      const ls = props.getProperty('lastSave');
      lastSave = ls ? JSON.parse(ls) : null;
    }
    return { ok: true, saved: saved, at: now.toISOString(), lastSave: lastSave, conflicts: conflicts, current: current, equip: true };
  } finally {
    lock.releaseLock();
  }
}

function resetData_(body, who) {
  if (!who.admin) return { ok: false, error: 'forbidden', message: 'ล้างข้อมูลทั้งหมดได้เฉพาะ Admin ของเว็บนี้' };
  const by = who.name || '-';
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(MAP_SHEET);
    const m = buildMap_(sh);
    Object.keys(m.items).forEach(function (id) {
      const it = m.items[id];
      if (it.seat) sh.getRange(it.seat[0], it.seat[1]).setValue(SEAT_TXT[0]);
      if (it.mon) sh.getRange(it.mon[0], it.mon[1]).setValue(MON_TXT[0]);
      sh.getRange(it.note[0], it.note[1]).setValue('');
    });
    const eq = eqMap_(ss, true);
    Object.keys(eq.items).forEach(function (id) {
      const it = eq.items[id];
      eq.sheet.getRange(it.row, 4, 1, 2).setValues([[EQ_TXT[0], '']]);
    });
    const now = new Date();
    appendLog_(ss, [[now, 'หน้าเว็บ', by, 'ทั้งลำ', 'ล้างข้อมูลเริ่มรอบตรวจใหม่', '', 'ปกติทั้งหมด']]);
    const lastSave = { by: by, at: now.toISOString(), n: 0 };
    PropertiesService.getScriptProperties().setProperty('lastSave', JSON.stringify(lastSave));
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function clamp_(x) { x = Number(x) | 0; return x < 0 ? 0 : (x > 2 ? 2 : x); }

function appendLog_(ss, rows) {
  if (!rows.length) return;
  const log = ss.getSheetByName(LOG_SHEET);
  const start = log.getLastRow() + 1;
  log.getRange(start, 1, rows.length, 7).setValues(rows);
  log.getRange(start, 1, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
}

// ---------- ประวัติเมื่อแก้ไขในชีทโดยตรง ----------
function onEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  if (sh.getName() === EQ_SHEET) { onEditEq_(e); return; }
  if (sh.getName() !== MAP_SHEET) return;

  const r0 = e.range.getRow(), c0 = e.range.getColumn();
  const nr = e.range.getNumRows(), nc = e.range.getNumColumns();
  if (r0 + nr - 1 < FIRST_MAP_ROW && !(r0 <= 3 && r0 + nr - 1 >= 3)) return;

  const colB = sh.getRange(1, 2, sh.getMaxRows(), 1).getDisplayValues().map(function (x) { return x[0]; });
  const values = e.range.getDisplayValues();
  const single = nr === 1 && nc === 1;
  const inspector = sh.getRange(INSPECTOR_CELL).getDisplayValue();
  let email = '';
  try { email = (e.user && e.user.getEmail()) || Session.getActiveUser().getEmail(); } catch (err) {}
  const now = new Date();

  const rows = [];
  for (let i = 0; i < nr; i++) {
    for (let j = 0; j < nc; j++) {
      const info = identify_(sh, colB, r0 + i, c0 + j);
      if (!info) continue;
      const oldV = single ? (e.oldValue === undefined ? '' : e.oldValue) : '(แก้หลายช่องพร้อมกัน)';
      const newV = single ? (e.value === undefined ? values[0][0] : e.value) : values[i][j];
      rows.push([now, email || '-', inspector || '-', info.id, info.field, oldV, newV]);
    }
  }
  appendLog_(e.source, rows);
}

/** หาว่าช่องที่แก้คือที่นั่ง/Monitor ไหน และเป็นช่องอะไร */
function identify_(sh, colB, r, c) {
  const a1 = sh.getRange(r, c).getA1Notation();
  if (r === 3) return { id: 'ส่วนหัว', field: c <= 10 ? 'ผู้ตรวจ' : 'วันที่ตรวจ' };
  if (r < FIRST_MAP_ROW) return null;
  if (c < 3 || c > 20) return { id: a1, field: 'อื่น ๆ' };

  const b = colB[r - 1] || '', bAbove = colB[r - 2] || '';
  if (b === 'Monitor' || (b === 'NOTE' && bAbove === 'Monitor')) {
    const monRow = b === 'Monitor' ? r : r - 1;
    const rowNo = colB[monRow + 2];
    const side = c <= 6 ? 'ซ้าย' : (c <= 15 ? 'กลาง' : 'ขวา');
    return { id: 'Monitor เพดาน หน้าแถว ' + rowNo + ' (' + side + ')', field: b === 'Monitor' ? 'สภาพ Monitor' : 'หมายเหตุ' };
  }
  let L;
  if (b === 'NOTE') {
    L = letterAt_(sh, r - 2, c);
    if (L) return { id: seatLabel_(colB, r - 2, L), field: 'หมายเหตุ' };
  }
  L = letterAt_(sh, r - 1, c);
  if (L) return { id: seatLabel_(colB, r - 1, L), field: 'สภาพที่นั่ง' };
  L = letterAt_(sh, r + 1, c);
  if (L) return { id: seatLabel_(colB, r + 1, L), field: 'สภาพ Monitor' };
  return { id: a1, field: 'อื่น ๆ' };
}

function letterAt_(sh, r, c) {
  if (r < 1) return '';
  const v = String(sh.getRange(r, c).getDisplayValue()).trim();
  return /^([A-K]|CC)$/.test(v) ? v : '';
}

function seatLabel_(colB, letterRow, letter) {
  return letter === 'CC' ? 'Commander Center' : String(colB[letterRow - 1]) + letter;
}

// ---------- Galley และห้องน้ำ ----------
/** อ่านแท็บ Galley และห้องน้ำ (สร้างพร้อมค่าเริ่มต้นถ้ายังไม่มี) */
function eqMap_(ss, locked) {
  const sheet = ensureEqSheet_(ss, locked);
  const n = sheet.getLastRow();
  const items = {};
  if (n > 1) {
    sheet.getRange(2, 1, n - 1, 5).getDisplayValues().forEach(function (r, i) {
      const id = String(r[0]).trim();
      if (!id) return;
      items[id] = { row: i + 2, label: String(r[1]).trim(), s: Math.max(0, EQ_TXT.indexOf(String(r[3]).trim())), note: String(r[4]).trim() };
    });
  }
  return { sheet: sheet, items: items };
}

function ensureEqSheet_(ss, locked) {
  let sheet = ss.getSheetByName(EQ_SHEET);
  if (sheet) return sheet;
  // save/reset ถือ lock อยู่แล้ว (locked = true) ไม่ต้องขอซ้ำ
  const lock = locked ? null : LockService.getScriptLock();
  if (lock) lock.waitLock(20000);
  try {
    sheet = ss.getSheetByName(EQ_SHEET);   // อาจมีคนสร้างไปแล้วระหว่างรอ
    if (sheet) return sheet;
    const log = ss.getSheetByName(LOG_SHEET);
    sheet = ss.insertSheet(EQ_SHEET, log ? log.getIndex() - 1 : ss.getNumSheets());
    const rows = EQ_ITEMS.map(function (x) {
      const sd = EQ_SEED[x[0]] || [0, ''];
      return [x[0], x[1], x[2], EQ_TXT[sd[0]], sd[1]];
    });
    sheet.getRange(1, 1, 1, 5).setValues([['ID', 'รายการ', 'ตำแหน่ง', 'สภาพ', 'หมายเหตุ']])
      .setFontWeight('bold').setBackground('#1f3a5f').setFontColor('#ffffff').setHorizontalAlignment('center');
    sheet.getRange(2, 1, rows.length, 5).setValues(rows).setVerticalAlignment('middle');
    sheet.getRange(2, 4, rows.length, 1).setHorizontalAlignment('center')
      .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(EQ_TXT, true).setAllowInvalid(false).build());
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, 1, 130); sheet.setColumnWidths(2, 1, 300); sheet.setColumnWidths(3, 1, 190);
    sheet.setColumnWidths(4, 1, 140); sheet.setColumnWidths(5, 1, 360);
    sheet.getRange(2, 1, rows.length, 1).setFontColor('#6b7a88');
    const rng = sheet.getRange(2, 4, rows.length, 1);
    sheet.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(EQ_TXT[0]).setBackground('#d5efdd').setRanges([rng]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(EQ_TXT[1]).setBackground('#fdf0c4').setRanges([rng]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(EQ_TXT[2]).setBackground('#fbdad7').setRanges([rng]).build()
    ]);
    // ประวัติค่าเริ่มต้น: ทุกรายการหนึ่งบรรทัด และหมายเหตุอีกบรรทัดถ้ามี
    const now = new Date();
    const logRows = [];
    rows.forEach(function (r) {
      logRows.push([now, 'ค่าเริ่มต้น', EQ_SEED_BY, r[1], 'สภาพ', '', r[3]]);
      if (r[4]) logRows.push([now, 'ค่าเริ่มต้น', EQ_SEED_BY, r[1], 'หมายเหตุ', '', r[4]]);
    });
    appendLog_(ss, logRows);
    SpreadsheetApp.flush();
    return sheet;
  } finally {
    if (lock) lock.releaseLock();
  }
}

/** แก้แท็บ Galley และห้องน้ำในชีทโดยตรง: บันทึกประวัติเฉพาะคอลัมน์สภาพ/หมายเหตุ */
function onEditEq_(e) {
  const sh = e.range.getSheet();
  const r0 = e.range.getRow(), c0 = e.range.getColumn();
  const nr = e.range.getNumRows(), nc = e.range.getNumColumns();
  const values = e.range.getDisplayValues();
  const single = nr === 1 && nc === 1;
  const map = e.source.getSheetByName(MAP_SHEET);
  const inspector = map ? map.getRange(INSPECTOR_CELL).getDisplayValue() : '';
  let email = '';
  try { email = (e.user && e.user.getEmail()) || Session.getActiveUser().getEmail(); } catch (err) {}
  const now = new Date();
  const rows = [];
  for (let i = 0; i < nr; i++) {
    const r = r0 + i;
    if (r < 2) continue;
    const label = String(sh.getRange(r, 2).getDisplayValue()).trim();
    if (!label) continue;
    for (let j = 0; j < nc; j++) {
      const c = c0 + j;
      if (c !== 4 && c !== 5) continue;
      const oldV = single ? (e.oldValue === undefined ? '' : e.oldValue) : '(แก้หลายช่องพร้อมกัน)';
      const newV = single ? (e.value === undefined ? values[0][0] : e.value) : values[i][j];
      rows.push([now, email || '-', inspector || '-', label, c === 4 ? 'สภาพ' : 'หมายเหตุ', oldV, newV]);
    }
  }
  appendLog_(e.source, rows);
}

// ---------- ตรวจประจำสัปดาห์ (ทุกวันศุกร์) ----------
/* ฝ่ายการช่าง และ ฝ่ายสื่อสาร กดยืนยันว่าตรวจแล้วสัปดาห์ละครั้ง
   - สัปดาห์ของ "ศุกร์ X": กดได้ตั้งแต่ พฤหัส 00:00 (ล่วงหน้า 1 วัน) ถึง ศุกร์ 12:00 = ตามเวลา
     หลัง 12:00 ถึง พุธ 23:59 = เลยกำหนด (ยังกดได้) · พฤหัสถัดไป 00:00 ยังไม่มีใครกด = ไม่ได้ตรวจ (ระบบลงให้เอง)
   - เวลาที่ลงเป็นเวลาของ Google (เวลาประเทศไทย) ไม่ใช่เวลาในโทรศัพท์
   - ชื่อผู้ยืนยันมาจากระบบ Login (ชื่อ-สกุล) ฝ่ายของแต่ละคน Admin กำหนดในหน้าเว็บ (แท็บ ฝ่ายผู้ตรวจ)
   - ผลการตรวจ: ระบบนับเองว่าสัปดาห์นั้นส่วนที่ฝ่ายรับผิดชอบถูกแก้ไขกี่รายการ (จากแท็บ ประวัติการแก้ไข)
   - อีเมล: ศุกร์ 08:00 เตือน (ถ้ายังมีฝ่ายไม่ยืนยัน), ศุกร์ 12:05 สรุปผล, ยืนยันหลัง 12:00 แจ้งสั้น ๆ
     ส่งโดยตัวตั้งเวลา weeklyTick (ทุก 5 นาที) ซึ่งทำงานด้วยบัญชีที่ Run setupWeekly = บัญชีผู้ส่ง WK.SENDER
     รายชื่ออีเมลผู้รับอยู่ในแท็บ อีเมลแจ้งเตือน (ไม่ใส่ในโค้ด เพราะ repo เป็นสาธารณะ) Admin แก้ได้จากหน้าเว็บ */
const WK = {
  SHEET: 'ตรวจประจำสัปดาห์',
  HEAD: ['สัปดาห์ (ศุกร์)', 'ฝ่าย', 'สถานะ', 'เวลา', 'ชื่อ-สกุล', 'Username', 'ผลการตรวจ', 'จำนวนรายการที่แก้ไขในสัปดาห์', 'หมายเหตุ', 'อีเมลแจ้ง'],
  MAIL_SHEET: 'อีเมลแจ้งเตือน',
  MAIL_HEAD: ['กลุ่ม', 'ส่งแบบ', 'อีเมล', 'เพิ่มโดย', 'เวลา'],
  MEMBER_SHEET: 'ฝ่ายผู้ตรวจ',
  MEMBER_HEAD: ['Username', 'ชื่อ-สกุล', 'ฝ่าย', 'Role ในเว็บนี้', 'เข้าใช้ล่าสุด'],
  SENDER: 'ohomee.ai.projectwork@gmail.com',
  FROM_NAME: 'STATUS SEAT PLAN A340',
  SUBJECT_TAIL: '(สถานภาพเก้าอี้/จอมอนิเตอร์/GALLEY)',
  PAGE_URL: 'https://rtaf602.github.io/a340_seatplan/',
  DUE_HM: 1200,       // ศุกร์ 12:00 น. กำหนดยืนยัน
  REMIND_HM: 800,     // ศุกร์ 08:00 น. อีเมลเตือน
  SUMMARY_HM: 1205,   // ศุกร์ 12:05 น. อีเมลสรุปผล
  LAV_DEPT: 'TECH',   // ห้องน้ำ (LAV) นับเป็นงานของฝ่ายการช่าง
  GROUPS: ['Admin', 'ผบช.ฝูง', 'ผบช.ฝ่ายการช่าง', 'ผบช.ฝ่ายสื่อสาร', 'ฝกช.เครื่อง340', 'ฝสอ.เครื่อง340']
};
const DEPTS = {
  TECH: { th: 'ฝ่ายการช่าง', area: 'เก้าอี้ / Galley / ห้องน้ำ' },
  COMM: { th: 'ฝ่ายสื่อสาร', area: 'จอ Monitor' }
};
const DEPT_KEYS = ['TECH', 'COMM'];
const WK_ST = { ON: 'ตามเวลา', LATE: 'เลยกำหนด', MISS: 'ไม่ได้ตรวจ', SKIP: 'งดตรวจ', UNSKIP: 'ยกเลิกงดตรวจ' };
const WK_BOTH = 'ทั้งสองฝ่าย';
const MAIL_MODES = ['ถึง', 'สำเนา'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TH_DAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
const DAY_MS = 86400000, BKK_MS = 7 * 3600000;   // ประเทศไทยไม่มีเวลาออมแสง

// ----- เวลา: สัปดาห์เรียกด้วยวันศุกร์ 'yyyy-MM-dd' -----
function wkMid_(key) { return Date.parse(key + 'T00:00:00Z'); }
function wkKeyOfMid_(mid) { return new Date(mid).toISOString().slice(0, 10); }
function wkAdd_(key, days) { return wkKeyOfMid_(wkMid_(key) + days * DAY_MS); }
/** เวลาจริงของ (ศุกร์ key + dayOff วัน, ชั่วโมง:นาที ตามเวลาไทย) */
function wkAt_(key, dayOff, hm) { hm = hm || 0; return wkMid_(key) + dayOff * DAY_MS + (Math.floor(hm / 100) * 60 + hm % 100) * 60000 - BKK_MS; }
/** สัปดาห์ที่เปิดให้กดอยู่ ณ เวลา t: พฤหัส → ศุกร์พรุ่งนี้, ศุกร์ → วันนี้, เสาร์-พุธ → ศุกร์ที่ผ่านมา */
function wkOf_(t) {
  const L = new Date(t + BKK_MS), w = L.getUTCDay();
  const mid = Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate());
  let off = (5 - w + 7) % 7; if (off > 1) off -= 7;
  return wkKeyOfMid_(mid + off * DAY_MS);
}
function wkDue_(key) { return wkAt_(key, 0, WK.DUE_HM); }       // ศุกร์ 12:00
function wkOpen_(key) { return wkAt_(key, -1, 0); }             // พฤหัส 00:00
function wkClose_(key) { return wkAt_(key, 6, 0); }             // พฤหัสถัดไป 00:00
function wkFrom_(key) { return wkAt_(key, -7, WK.DUE_HM); }     // นับการแก้ไขของสัปดาห์: ตั้งแต่กำหนดของสัปดาห์ก่อน
function wkLabel_(key) { const d = new Date(wkMid_(key)); return 'ศุกร์ ' + d.getUTCDate() + ' ' + TH_MON[d.getUTCMonth()] + ' ' + ('0' + ((d.getUTCFullYear() + 543) % 100)).slice(-2); }
function wkTime_(t) {
  const d = new Date(t + BKK_MS), p = function (n) { return ('0' + n).slice(-2); };
  return TH_DAY[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + TH_MON[d.getUTCMonth()] + ' ' + p((d.getUTCFullYear() + 543) % 100) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' น.';
}
function wkMs_(v) { return v instanceof Date ? v.getTime() : (v ? Date.parse(v) || 0 : 0); }
function deptKey_(th) { for (let i = 0; i < DEPT_KEYS.length; i++) if (DEPTS[DEPT_KEYS[i]].th === th) return DEPT_KEYS[i]; return ''; }

// ----- แท็บ -----
function wkTab_(ss, name, head, widths, textCols) {
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name, ss.getNumSheets());
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#1f3a5f').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  widths.forEach(function (w, i) { sh.setColumnWidths(i + 1, 1, w); });
  // text columns: a name, an email or a note is never read as a number, a date or a formula
  textCols.forEach(function (c) { sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat('@'); });
  // แก้จากหน้าเว็บ ถ้าแก้ในชีทตรง ๆ Google จะเตือนก่อน
  try { sh.protect().setDescription('แก้จากหน้าเว็บ STATUS SEAT PLAN A340').setWarningOnly(true); } catch (x) { /* not the owner */ }
  return sh;
}
function wkSheet_(ss) { return wkTab_(ss, WK.SHEET, WK.HEAD, [120, 110, 100, 150, 200, 120, 260, 120, 260, 150], [1, 2, 3, 5, 6, 7, 9, 10]); }
function wkMailSheet_(ss) { return wkTab_(ss, WK.MAIL_SHEET, WK.MAIL_HEAD, [170, 80, 280, 200, 150], [1, 2, 3, 4]); }
function wkMemberSheet_(ss) { return wkTab_(ss, WK.MEMBER_SHEET, WK.MEMBER_HEAD, [150, 220, 130, 110, 150], [1, 2, 3, 4]); }
function wkAppend_(sh, rows) {
  if (!rows.length) return;
  const r = sh.getLastRow() + 1;
  sh.getRange(r, 1, rows.length, rows[0].length).setValues(rows);
}

function wkRows_(ss) {
  const sh = wkSheet_(ss), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, WK.HEAD.length).getValues().map(function (r, i) {
    return { row: i + 2, week: String(r[0]).trim(), dept: String(r[1]).trim(), st: String(r[2]).trim(), at: wkMs_(r[3]), name: String(r[4] || ''), user: String(r[5] || ''), result: String(r[6] || ''), n: r[7] === '' ? '' : Number(r[7]), note: String(r[8] || ''), mail: String(r[9] || '') };
  }).filter(function (r) { return /^\d{4}-\d\d-\d\d$/.test(r.week); });
}
/** สถานะของสัปดาห์ key: งดตรวจหรือไม่ และการยืนยัน (ครั้งแรก) ของแต่ละฝ่าย */
function wkState_(rows, key) {
  let skip = null;
  const d = {};
  rows.forEach(function (r) {
    if (r.week !== key) return;
    if (r.dept === WK_BOTH) { if (r.st === WK_ST.SKIP) skip = r; else if (r.st === WK_ST.UNSKIP) skip = null; return; }
    const k = deptKey_(r.dept);
    if (!k) return;
    const isOk = r.st === WK_ST.ON || r.st === WK_ST.LATE;
    if (isOk && !(d[k] && d[k].st !== WK_ST.MISS)) d[k] = r;
    else if (r.st === WK_ST.MISS && !d[k]) d[k] = r;
  });
  return { skip: skip, d: d };
}
function wkPub_(r) { return r ? { st: r.st, name: r.name, at: r.at ? new Date(r.at).toISOString() : '', result: r.result, n: r.n, note: r.note } : null; }

// ----- ฝ่ายของแต่ละบัญชี -----
function wkMembers_(ss) {
  const sh = wkMemberSheet_(ss), n = sh.getLastRow(), out = {};
  if (n < 2) return out;
  sh.getRange(2, 1, n - 1, 5).getValues().forEach(function (r, i) {
    const u = String(r[0]).trim().toLowerCase();
    if (u) out[u] = { row: i + 2, username: String(r[0]).trim(), name: String(r[1] || ''), dept: deptKey_(String(r[2]).trim()), role: String(r[3] || ''), seen: wkMs_(r[4]) };
  });
  return out;
}
function wkDeptOf_(ss, who) {
  const u = String((who && who.username) || '').trim().toLowerCase();
  if (!u) return '';
  const c = CacheService.getScriptCache(), hit = c.get('wk:mem');
  let map = hit ? JSON.parse(hit) : null;
  if (!map) {
    map = {};
    const m = wkMembers_(ss);
    Object.keys(m).forEach(function (k) { if (m[k].dept) map[k] = m[k].dept; });
    c.put('wk:mem', JSON.stringify(map), 300);
  }
  return map[u] || '';
}
/** จำชื่อคนที่เข้าเว็บนี้ ให้ Admin เลือกฝ่ายได้ (เขียนชีทไม่เกิน 6 ชั่วโมงครั้งต่อคน) */
function wkSeen_(ss, who) {
  const u = String((who && who.username) || '').trim();
  if (!u) return;
  const c = CacheService.getScriptCache(), ck = 'wk:seen:' + sha256_(u.toLowerCase() + '|' + who.role + '|' + who.name).slice(0, 24);
  if (c.get(ck)) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const sh = wkMemberSheet_(ss), m = wkMembers_(ss)[u.toLowerCase()];
    if (m) { sh.getRange(m.row, 2).setValue(who.name); sh.getRange(m.row, 4, 1, 2).setValues([[who.role, new Date()]]); }
    else { wkAppend_(sh, [[u, who.name, '', who.role, new Date()]]); c.remove('wk:mem'); }
    sh.getRange(2, 5, Math.max(1, sh.getLastRow() - 1), 1).setNumberFormat('dd/MM/yyyy HH:mm');
  } finally { lock.releaseLock(); }
  c.put(ck, '1', 6 * 3600);
}

// ----- นับการแก้ไขตามฝ่าย (จากแท็บ ประวัติการแก้ไข) -----
/** ฝ่ายที่รับผิดชอบบรรทัดประวัติหนึ่งบรรทัด: ที่นั่ง/Galley/ห้องน้ำ = ฝ่ายการช่าง, Monitor = ฝ่ายสื่อสาร
    หมายเหตุของที่นั่งที่มีจอในตัว (First / Business / Commander Center) ใช้ช่องเดียวกัน จึงนับให้ทั้งสองฝ่าย */
function wkDeptsOf_(label, field, monSeats) {
  label = String(label); field = String(field);
  const ceil = /^Monitor เพดาน/.test(label), lav = /^LAV /.test(label);
  if (field === 'สภาพ Monitor') return ['COMM'];
  if (field === 'สภาพที่นั่ง') return ['TECH'];
  if (field === 'สภาพ') return [lav ? WK.LAV_DEPT : 'TECH'];
  if (field === 'หมายเหตุ') {
    if (ceil) return ['COMM'];
    if (lav) return [WK.LAV_DEPT];
    return monSeats[label] ? ['TECH', 'COMM'] : ['TECH'];
  }
  return [];
}
function wkMonSeats_(m) {
  const o = {};
  Object.keys(m.items).forEach(function (id) { const it = m.items[id]; if (it.mon && it.seat) o[it.label] = 1; });
  return o;
}
/** last: เวลาแก้ไขล่าสุดของแต่ละฝ่าย; n: จำนวนรายการ (ไม่นับซ้ำ) ที่แก้ตั้งแต่ from ถึง to */
function wkLogStats_(logRows, monSeats, from, to) {
  const last = { TECH: 0, COMM: 0 }, seen = { TECH: {}, COMM: {} }, n = { TECH: 0, COMM: 0 };
  logRows.forEach(function (r) {
    if (String(r[1]) === 'ค่าเริ่มต้น') return;
    const t = wkMs_(r[0]);
    if (!t) return;
    wkDeptsOf_(r[3], r[4], monSeats).forEach(function (d) {
      if (t > last[d]) last[d] = t;
      if (t >= from && t <= to && !seen[d][r[3]]) { seen[d][r[3]] = 1; n[d]++; }
    });
  });
  return { last: last, n: n };
}
function wkReadLog_(ss) {
  const log = ss.getSheetByName(LOG_SHEET), n = log.getLastRow();
  return n > 1 ? log.getRange(2, 1, n - 1, 5).getValues() : [];
}

// ----- ส่งให้หน้าเว็บ -----
function wkStart_(now) {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('wk:start');
  if (!s) { s = wkOf_(now); p.setProperty('wk:start', s); }
  return s;
}
/** กล่อง "ตรวจประจำสัปดาห์" บนหน้าเว็บ (มากับ load ทุก 30 วินาที) */
function weekInfo_(ss, who, logRows, m) {
  const now = Date.now(), key = wkOf_(now);
  wkStart_(now);
  wkSeen_(ss, who);
  const st = wkState_(wkRows_(ss), key);
  const stats = wkLogStats_(logRows, wkMonSeats_(m), wkFrom_(key), now);
  const depts = {};
  DEPT_KEYS.forEach(function (d) {
    depts[d] = { th: DEPTS[d].th, area: DEPTS[d].area, done: wkPub_(st.d[d]), n: stats.n[d], last: stats.last[d] ? new Date(stats.last[d]).toISOString() : '' };
  });
  return {
    key: key, label: wkLabel_(key), now: new Date(now).toISOString(), open: new Date(wkOpen_(key)).toISOString(),
    due: new Date(wkDue_(key)).toISOString(), close: new Date(wkClose_(key)).toISOString(),
    skip: st.skip ? { by: st.skip.name, note: st.skip.note } : null, depts: depts,
    mine: wkDeptOf_(ss, who), admin: !!(who && who.admin), lavDept: WK.LAV_DEPT
  };
}

/** ประวัติย้อนหลัง (ทุก Role ดูได้): สัปดาห์ละแถว ใหม่สุดก่อน สัปดาห์ที่ปิดแล้วไม่มีใครกด = ไม่ได้ตรวจ */
function weekHist_() {
  const ss = SpreadsheetApp.getActive(), now = Date.now(), cur = wkOf_(now), rows = wkRows_(ss);
  let first = wkStart_(now);
  rows.forEach(function (r) { if (r.week < first && r.dept !== WK_BOTH) first = r.week; });
  const weeks = [];
  for (let k = cur; k >= first && weeks.length < 104; k = wkAdd_(k, -7)) {
    const st = wkState_(rows, k), d = {};
    DEPT_KEYS.forEach(function (x) {
      let v = wkPub_(st.d[x]);
      if (!v && !st.skip) v = { st: now >= wkClose_(k) ? WK_ST.MISS : (now > wkDue_(k) ? 'ยังไม่ยืนยัน (เลยกำหนด)' : 'ยังไม่ยืนยัน'), name: '', at: '', result: '', n: '', note: '' };
      d[x] = v;
    });
    weeks.push({ key: k, label: wkLabel_(k), skip: st.skip ? { by: st.skip.name, note: st.skip.note } : null, d: d });
  }
  return { ok: true, weeks: weeks };
}

/** กดยืนยันการตรวจ: เฉพาะคนที่ Admin กำหนดให้อยู่ฝ่ายนั้น (และเป็น Editor / Admin ตาม EDIT) ฝ่ายละครั้งต่อสัปดาห์ */
function weekConfirm_(body, who) {
  const dept = String(body.dept || '');
  if (!DEPTS[dept]) return { ok: false, error: 'bad_request' };
  if (!who.name) return { ok: false, error: 'no_name' };
  const ss = SpreadsheetApp.getActive();
  if (wkDeptOf_(ss, who) !== dept) return { ok: false, error: 'not_member', message: 'บัญชีนี้ยังไม่ได้อยู่ใน ' + DEPTS[dept].th + ' ให้ Admin กำหนดฝ่ายในหน้าตั้งค่าก่อน' };
  const note = String(body.note || '').trim().slice(0, 300);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const now = Date.now(), key = wkOf_(now), st = wkState_(wkRows_(ss), key);
    if (st.skip) return { ok: false, error: 'week_skip', message: 'สัปดาห์นี้ (' + wkLabel_(key) + ') งดตรวจ' };
    const done = st.d[dept];
    if (done && done.st !== WK_ST.MISS) return { ok: false, error: 'done', message: DEPTS[dept].th + ' ยืนยันสัปดาห์นี้แล้ว โดย ' + done.name + ' ' + wkTime_(done.at) };
    const m = buildMap_(ss.getSheetByName(MAP_SHEET));
    const n = wkLogStats_(wkReadLog_(ss), wkMonSeats_(m), wkFrom_(key), now).n[dept];
    const late = now > wkDue_(key);
    const result = n ? 'ตรวจแล้ว มีการแก้ไข ' + n + ' รายการ' : 'ตรวจแล้ว ไม่มีการเปลี่ยนแปลง';
    const sh = wkSheet_(ss), r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, WK.HEAD.length).setValues([[key, DEPTS[dept].th, late ? WK_ST.LATE : WK_ST.ON, new Date(now), who.name, who.username || '', result, n, note, late ? 'รอส่ง' : '-']]);
    sh.getRange(r, 4).setNumberFormat('dd/MM/yyyy HH:mm:ss');
    if (late) PropertiesService.getScriptProperties().setProperty('wk:late', '1');   // weeklyTick ส่งอีเมลแจ้งภายใน 5 นาที
    return { ok: true, status: late ? WK_ST.LATE : WK_ST.ON, result: result, at: new Date(now).toISOString() };
  } finally { lock.releaseLock(); }
}

// ----- Admin: อีเมลผู้รับ ฝ่ายของผู้ตรวจ งดตรวจ -----
function wkEmails_(ss) {
  const sh = wkMailSheet_(ss), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 3).getValues().map(function (r, i) {
    return { row: i + 2, group: String(r[0]).trim(), mode: String(r[1]).trim() === 'ถึง' ? 'ถึง' : 'สำเนา', email: String(r[2]).trim().toLowerCase() };
  }).filter(function (x) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email); });
}
function weekAdmin_(who) {
  if (!who.admin) return { ok: false, error: 'forbidden', message: 'ตั้งค่าได้เฉพาะ Admin ของเว็บนี้' };
  const ss = SpreadsheetApp.getActive(), now = Date.now(), cur = wkOf_(now), rows = wkRows_(ss);
  const mem = wkMembers_(ss), members = Object.keys(mem).map(function (k) {
    const x = mem[k];
    return { username: x.username, name: x.name, dept: x.dept, role: x.role, seen: x.seen ? new Date(x.seen).toISOString() : '' };
  });
  const skips = [];
  for (let i = 0; i < 12; i++) { const k = wkAdd_(cur, 7 * i), s = wkState_(rows, k).skip; if (s) skips.push({ key: k, label: wkLabel_(k), by: s.name, note: s.note }); }
  return { ok: true, emails: wkEmails_(ss).map(function (x) { return { group: x.group, mode: x.mode, email: x.email }; }), members: members, skips: skips, groups: WK.GROUPS, sender: WK.SENDER, current: cur };
}
function weekSet_(body, who) {
  if (!who.admin) return { ok: false, error: 'forbidden', message: 'ตั้งค่าได้เฉพาะ Admin ของเว็บนี้' };
  const ss = SpreadsheetApp.getActive(), op = String(body.op || ''), now = Date.now();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (op === 'addEmail') {
      const group = String(body.group || '').trim().replace(/^[=+\-@]+/, '').slice(0, 40), mode = MAIL_MODES.indexOf(String(body.mode)) >= 0 ? String(body.mode) : 'สำเนา';
      if (!group) return { ok: false, error: 'bad_request', message: 'ใส่ชื่อกลุ่ม' };
      const list = String(body.emails || '').toLowerCase().split(/[\s,;]+/).filter(String);
      const bad = list.filter(function (e) { return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 120; });
      if (!list.length || bad.length) return { ok: false, error: 'bad_email', message: bad.length ? 'อีเมลไม่ถูกต้อง: ' + bad.join(', ') : 'ใส่อีเมลอย่างน้อย 1 รายการ' };
      const have = {}; wkEmails_(ss).forEach(function (x) { have[x.email] = x.group; });
      const add = [], dup = [];
      list.forEach(function (e) { if (have[e]) dup.push(e + ' (อยู่ในกลุ่ม ' + have[e] + ')'); else { have[e] = group; add.push([group, mode, e, who.name, new Date(now)]); } });
      const sh = wkMailSheet_(ss);
      wkAppend_(sh, add);
      if (add.length) sh.getRange(sh.getLastRow() - add.length + 1, 5, add.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
      return Object.assign(weekAdmin_(who), { added: add.length, dup: dup });
    }
    if (op === 'delEmail') {
      const email = String(body.email || '').trim().toLowerCase(), sh = wkMailSheet_(ss);
      const rs = wkEmails_(ss).filter(function (x) { return x.email === email; }).map(function (x) { return x.row; }).sort(function (a, b) { return b - a; });
      rs.forEach(function (r) { sh.deleteRow(r); });
      return weekAdmin_(who);
    }
    if (op === 'setMode') {
      const email = String(body.email || '').trim().toLowerCase(), mode = MAIL_MODES.indexOf(String(body.mode)) >= 0 ? String(body.mode) : 'สำเนา', sh = wkMailSheet_(ss);
      wkEmails_(ss).forEach(function (x) { if (x.email === email) sh.getRange(x.row, 2).setValue(mode); });
      return weekAdmin_(who);
    }
    if (op === 'setGroup') {
      const email = String(body.email || '').trim().toLowerCase(), group = String(body.group || '').trim().replace(/^[=+\-@]+/, '').slice(0, 40), sh = wkMailSheet_(ss);
      if (!group) return { ok: false, error: 'bad_request', message: 'ใส่ชื่อกลุ่ม' };
      wkEmails_(ss).forEach(function (x) { if (x.email === email) sh.getRange(x.row, 1).setValue(group); });
      return weekAdmin_(who);
    }
    if (op === 'setDept') {
      const u = String(body.username || '').trim().toLowerCase(), dept = String(body.dept || '');
      if (dept && !DEPTS[dept]) return { ok: false, error: 'bad_request' };
      const m = wkMembers_(ss)[u];
      if (!m) return { ok: false, error: 'bad_request', message: 'ไม่พบบัญชีนี้' };
      wkMemberSheet_(ss).getRange(m.row, 3).setValue(dept ? DEPTS[dept].th : '');
      CacheService.getScriptCache().remove('wk:mem');
      return weekAdmin_(who);
    }
    if (op === 'skip' || op === 'unskip') {
      const k = String(body.week || ''), cur = wkOf_(now);
      if (!/^\d{4}-\d\d-\d\d$/.test(k) || new Date(wkMid_(k)).getUTCDay() !== 5 || k < cur) return { ok: false, error: 'bad_request', message: 'เลือกวันศุกร์ของสัปดาห์นี้หรือสัปดาห์ถัดไป' };
      const st = wkState_(wkRows_(ss), k);
      if (op === 'skip' && st.skip) return weekAdmin_(who);
      if (op === 'unskip' && !st.skip) return weekAdmin_(who);
      const sh = wkSheet_(ss), r = sh.getLastRow() + 1;
      sh.getRange(r, 1, 1, WK.HEAD.length).setValues([[k, WK_BOTH, op === 'skip' ? WK_ST.SKIP : WK_ST.UNSKIP, new Date(now), who.name, who.username || '', '', '', String(body.note || '').trim().slice(0, 200), '-']]);
      sh.getRange(r, 4).setNumberFormat('dd/MM/yyyy HH:mm:ss');
      return weekAdmin_(who);
    }
    if (op === 'testMail') {
      PropertiesService.getScriptProperties().setProperty('wk:test', JSON.stringify({ by: who.name, at: now }));
      return Object.assign(weekAdmin_(who), { queued: true });
    }
    return { ok: false, error: 'bad_request' };
  } finally { lock.releaseLock(); }
}

// ----- อีเมล (ส่งจากตัวตั้งเวลา weeklyTick เท่านั้น จึงออกจากบัญชีผู้ส่งเสมอ) -----
function wkEsc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function wkRecipients_(ss) {
  const to = [], cc = [], seen = {};
  wkEmails_(ss).forEach(function (x) { if (seen[x.email]) return; seen[x.email] = 1; (x.mode === 'ถึง' ? to : cc).push(x.email); });
  if (!to.length) return { to: cc, cc: [] };
  return { to: to, cc: cc };
}
function wkSend_(ss, subject, lines) {
  const rc = wkRecipients_(ss);
  if (!rc.to.length) { Logger.log('ยังไม่มีอีเมลผู้รับในแท็บ ' + WK.MAIL_SHEET); return false; }
  const html = '<div style="font-family:Tahoma,sans-serif;font-size:14px;line-height:1.6">' + lines.map(function (l) { return typeof l === 'string' ? '<p style="margin:0 0 8px">' + wkEsc_(l) + '</p>' : l.html; }).join('') +
    '<p style="margin:14px 0 0"><a href="' + WK.PAGE_URL + '">เปิด STATUS SEAT PLAN A340</a></p><p style="color:#777;font-size:12px;margin:10px 0 0">อีเมลนี้ส่งอัตโนมัติจากระบบ STATUS SEAT PLAN A340 ไม่ต้องตอบกลับ</p></div>';
  const text = lines.map(function (l) { return typeof l === 'string' ? l : l.text; }).join('\n') + '\n\nดูรายละเอียด: ' + WK.PAGE_URL + '\n(อีเมลนี้ส่งอัตโนมัติจากระบบ STATUS SEAT PLAN A340)';
  const o = { to: rc.to.join(','), subject: subject, body: text, htmlBody: html, name: WK.FROM_NAME };
  if (rc.cc.length) o.cc = rc.cc.join(',');
  MailApp.sendEmail(o);
  return true;
}
function wkCount_(st) { return DEPT_KEYS.filter(function (d) { const r = st.d[d]; return r && (r.st === WK_ST.ON || r.st === WK_ST.LATE); }).length; }
function wkSubject_(head, key, st) { return '[A340] ' + head + ' ' + wkLabel_(key) + ' – ยืนยัน ' + wkCount_(st) + '/' + DEPT_KEYS.length + ' ฝ่าย ' + WK.SUBJECT_TAIL; }
/** รายการที่แก้ไขของแต่ละฝ่ายในช่วง from..to (จากแท็บ ประวัติการแก้ไข)
    รายการเดียวกันแก้หลายครั้งรวมเป็นหนึ่งบรรทัด: ค่าแรกสุด → ค่าล่าสุด และคนที่แก้ครั้งล่าสุด */
function wkChanges_(ss, from, to) {
  const mon = wkMonSeats_(buildMap_(ss.getSheetByName(MAP_SHEET))), out = { TECH: [], COMM: [] }, idx = { TECH: {}, COMM: {} };
  const log = ss.getSheetByName(LOG_SHEET), n = log.getLastRow();
  (n > 1 ? log.getRange(2, 1, n - 1, 7).getValues() : []).forEach(function (r) {   // with the old and new values (columns F, G)
    if (String(r[1]) === 'ค่าเริ่มต้น') return;
    const t = wkMs_(r[0]);
    if (!t || t < from || t > to) return;
    const label = String(r[3]), field = String(r[4]);
    wkDeptsOf_(label, field, mon).forEach(function (d) {
      let it = idx[d][label];
      if (!it) { it = idx[d][label] = { label: label, f: {}, order: [], by: '', at: 0 }; out[d].push(it); }
      if (!it.f[field]) { it.f[field] = { from: String(r[5]), to: String(r[6]) }; it.order.push(field); } else it.f[field].to = String(r[6]);
      it.by = (r[2] && r[2] !== '-') ? String(r[2]) : String(r[1] || '');
      it.at = t;
    });
  });
  return out;
}
const WK_MAX_LINES = 30;
const TH_DAY_S = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
function wkShortTime_(t) { const d = new Date(t + BKK_MS), p = function (n) { return ('0' + n).slice(-2); }; return TH_DAY_S[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + TH_MON[d.getUTCMonth()] + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()); }
function wkItemName_(label) { return /^(\d+[A-K])$/.test(label) ? 'ที่นั่ง ' + label : label; }
/** บรรทัดรายละเอียดการแก้ไขใต้ชื่อฝ่าย */
function wkChangeTexts_(list) {
  if (!list || !list.length) return ['ไม่มีการแก้ไขในสัปดาห์นี้'];
  const lines = list.slice(0, WK_MAX_LINES).map(function (it) {
    const parts = it.order.filter(function (f) { return it.f[f].from !== it.f[f].to; }).map(function (f) {
      const x = it.f[f];
      return f === 'หมายเหตุ' ? 'หมายเหตุ "' + (x.from || '-') + '" → "' + (x.to || '-') + '"' : f + ' ' + (x.from || '-') + ' → ' + (x.to || '-');
    });
    return wkItemName_(it.label) + ': ' + (parts.length ? parts.join(' · ') : 'แก้แล้วกลับเป็นค่าเดิม') + ' (' + it.by + ', ' + wkShortTime_(it.at) + ')';
  });
  if (list.length > WK_MAX_LINES) lines.push('และอีก ' + (list.length - WK_MAX_LINES) + ' รายการ ดูในเว็บ');
  return lines;
}
/** หนึ่งบรรทัดต่อฝ่าย ทั้งแบบอีเมล HTML และข้อความล้วน */
function wkDeptLine_(d, r, key, now) {
  const head = DEPTS[d].th + ' (' + DEPTS[d].area + '): ';
  let mark, color, txt;
  if (r && (r.st === WK_ST.ON || r.st === WK_ST.LATE)) {
    mark = r.st === WK_ST.ON ? '✅' : '⚠️'; color = r.st === WK_ST.ON ? '#1e7a3e' : '#9a6a00';
    txt = r.st + ' – ' + r.name + ' ' + wkTime_(r.at) + ' – ' + r.result + (r.note ? ' – หมายเหตุ: ' + r.note : '');
  } else {
    mark = '❌'; color = '#b3261e';
    txt = 'ยังไม่ยืนยัน' + (now > wkDue_(key) ? ' (เลยกำหนด 12:00 น.)' : ' (กำหนดภายใน 12:00 น.)');
  }
  return { text: mark + ' ' + head + txt, html: '<p style="margin:0 0 8px">' + mark + ' <b>' + wkEsc_(head) + '</b><span style="color:' + color + '">' + wkEsc_(txt) + '</span></p>' };
}
/** ฝ่ายหนึ่ง: บรรทัดสถานะ แล้วตามด้วยรายการที่แก้ไขในสัปดาห์ */
function wkDeptBlock_(d, r, key, now, changes) {
  const l = wkDeptLine_(d, r, key, now), ch = wkChangeTexts_(changes && changes[d]);
  return {
    text: l.text + '\n' + ch.map(function (x) { return '   • ' + x; }).join('\n'),
    html: l.html.replace(/<\/p>$/, '') + '</p><ul style="margin:-4px 0 12px 18px;padding:0;color:#333;font-size:13px">' + ch.map(function (x) { return '<li>' + wkEsc_(x) + '</li>'; }).join('') + '</ul>'
  };
}
function wkMailBody_(intro, key, st, now, changes) {
  return [intro, 'รายการที่แก้ไขในสัปดาห์ (ตั้งแต่ ' + wkTime_(wkFrom_(key)) + '):'].concat(DEPT_KEYS.map(function (d) { return wkDeptBlock_(d, st.d[d], key, now, changes); }));
}

/** ตัวตั้งเวลาทุก 5 นาที (สร้างโดย setupWeekly) */
function weeklyTick() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    const now = Date.now(), p = PropertiesService.getScriptProperties();
    const L = new Date(now + BKK_MS), w = L.getUTCDay(), hm = L.getUTCHours() * 100 + L.getUTCMinutes(), key = wkOf_(now);
    let ss = null; const S = function () { return ss || (ss = SpreadsheetApp.getActive()); };
    wkCloseWeeks_(S, p, now);
    const sent = JSON.parse(p.getProperty('wk:sent') || '{}');
    const friday = w === 5;
    if (friday && hm >= WK.REMIND_HM && hm < WK.DUE_HM && sent.remind !== key) {
      const st = wkState_(wkRows_(S()), key);
      if (!st.skip && wkCount_(st) < DEPT_KEYS.length) {
        wkSend_(S(), wkSubject_('แจ้งเตือนการตรวจประจำสัปดาห์ ภายใน 12:00 น.', key, st),
          wkMailBody_('แจ้งเตือน: ตรวจสภาพเก้าอี้ จอมอนิเตอร์ Galley และห้องน้ำ ประจำสัปดาห์ ' + wkLabel_(key) + ' และกดยืนยันบนหน้าเว็บภายใน 12:00 น.', key, st, now, wkChanges_(S(), wkFrom_(key), now)));
      }
      sent.remind = key; p.setProperty('wk:sent', JSON.stringify(sent));
    }
    if (friday && hm >= WK.SUMMARY_HM && sent.summary !== key) {
      const st = wkState_(wkRows_(S()), key);
      if (!st.skip) {
        wkSend_(S(), wkSubject_('สรุปผลการตรวจประจำสัปดาห์', key, st),
          wkMailBody_('สรุปผลการตรวจประจำสัปดาห์ ' + wkLabel_(key) + ' (กำหนดยืนยันภายใน 12:00 น.)', key, st, now, wkChanges_(S(), wkFrom_(key), now)));
      }
      sent.summary = key; p.setProperty('wk:sent', JSON.stringify(sent));
    }
    if (p.getProperty('wk:late')) {
      const sh = wkSheet_(S()), rows = wkRows_(S());
      rows.filter(function (r) { return r.mail === 'รอส่ง'; }).forEach(function (r) {
        const st = wkState_(rows, r.week), d = deptKey_(r.dept);
        const ok = wkSend_(S(), wkSubject_('ยืนยันการตรวจหลังกำหนด ' + r.dept, r.week, st),
          [r.dept + ' ยืนยันการตรวจประจำสัปดาห์ ' + wkLabel_(r.week) + ' แล้ว แต่เลยกำหนด 12:00 น.', 'รายการที่แก้ไขในสัปดาห์ (ตั้งแต่ ' + wkTime_(wkFrom_(r.week)) + '):', wkDeptBlock_(d, r, r.week, now, wkChanges_(S(), wkFrom_(r.week), r.at))]);
        sh.getRange(r.row, 10).setValue(ok ? 'ส่งแล้ว ' + wkTime_(Date.now()) : 'ไม่ได้ส่ง (ยังไม่มีอีเมลผู้รับ)');
      });
      p.deleteProperty('wk:late');
    }
    const test = p.getProperty('wk:test');
    if (test) {
      p.deleteProperty('wk:test');
      const t = JSON.parse(test), st = wkState_(wkRows_(S()), key);
      wkSend_(S(), '[A340] ทดสอบอีเมลแจ้งเตือน ' + WK.SUBJECT_TAIL,
        ['อีเมลทดสอบ ส่งตามคำขอของ ' + t.by + ' (' + wkTime_(t.at) + ')', 'ถ้าได้รับอีเมลนี้ แปลว่าอีเมลแจ้งเตือนการตรวจประจำสัปดาห์จะส่งถึงท่าน', 'สถานะสัปดาห์นี้ (' + wkLabel_(key) + '):'].concat(DEPT_KEYS.map(function (d) { return wkDeptLine_(d, st.d[d], key, now); })));
    }
  } finally { lock.releaseLock(); }
}
/** ลง "ไม่ได้ตรวจ" ให้ฝ่ายที่ไม่ได้กดในสัปดาห์ที่ปิดแล้ว (ปิด = พฤหัสถัดไป 00:00) */
function wkCloseWeeks_(S, p, now) {
  const start = p.getProperty('wk:start');
  if (!start) return;
  const closed = p.getProperty('wk:closed');
  let k = closed ? wkAdd_(closed, 7) : start;
  if (wkClose_(k) > now) return;
  const ss = S(), rows = wkRows_(ss), add = [];
  while (wkClose_(k) <= now && add.length < 400) {
    const st = wkState_(rows, k);
    if (!st.skip) DEPT_KEYS.forEach(function (d) { if (!st.d[d]) add.push([k, DEPTS[d].th, WK_ST.MISS, new Date(wkClose_(k)), 'ระบบ', '', 'ไม่มีการยืนยันภายใน พุธ 23:59 น.', '', '', '-']); });
    p.setProperty('wk:closed', k);
    k = wkAdd_(k, 7);
  }
  if (add.length) {
    const sh = wkSheet_(ss), r = sh.getLastRow() + 1;
    wkAppend_(sh, add);
    sh.getRange(r, 4, add.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
}

/** รันครั้งเดียวในหน้า Apps Script ด้วยบัญชีผู้ส่ง (WK.SENDER): สร้างแท็บ และตัวตั้งเวลาส่งอีเมลทุก 5 นาที */
function setupWeekly() {
  let me = '';
  try { me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (x) { me = ''; }
  if (me && me !== WK.SENDER) throw new Error('ต้อง Run ด้วยบัญชี ' + WK.SENDER + ' (ตอนนี้เป็น ' + me + ') เพราะอีเมลจะส่งออกจากบัญชีที่ Run ฟังก์ชันนี้');
  const ss = SpreadsheetApp.getActive();
  wkSheet_(ss); wkMailSheet_(ss); wkMemberSheet_(ss);
  wkStart_(Date.now());
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'weeklyTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('weeklyTick').timeBased().everyMinutes(5).create();
  Logger.log('ตั้งตัวตั้งเวลา weeklyTick ทุก 5 นาทีแล้ว · ผู้ส่ง ' + (me || '(อ่านไม่ได้)') + ' · ส่งได้อีกวันนี้ ' + MailApp.getRemainingDailyQuota() + ' ผู้รับ');
  Logger.log('อีเมลผู้รับตอนนี้ ' + wkEmails_(ss).length + ' รายการ (แท็บ ' + WK.MAIL_SHEET + ') · เพิ่มได้จากหน้าเว็บ ปุ่ม ตั้งค่าการตรวจประจำสัปดาห์ (Admin)');
}
