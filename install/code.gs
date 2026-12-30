/**
 * 特殊器材借用系統
 * 使用方式：貼到試算表的「擴充功能 → Apps Script」，存檔後重新整理試算表，
 * 從選單「器材借用系統 → 1. 初始化」開始。
 */

const TZ = 'Asia/Taipei';
const SH = { SET: '設定', ITEM: '器材', UNIT: '器材單位', APP: '待處理申請', LOAN: '借用單', USER: '帳號', PERM: '權限', TERM: '學期', CLOSE: '不開放借用日', TIP: '教學', DEPT: '申請單位', PHOTO: '器材照片', NEWS: '公告', RULE: '辦法章程', FORM: '申請單版本', PIC: '頭像', LOG: '操作紀錄' };
const HEAD = {};
HEAD[SH.SET] = ['項目', '值', '說明'];
HEAD[SH.ITEM] = ['代號', '類別', '名稱', '標籤', '附帶配件', '常一起借', '說明', '顯示', '排序', '照片', '每單限借'];
HEAD[SH.UNIT] = ['編號', '器材代號', '財產編號', '狀態', '存放位置', '最後盤點', '盤點結果', '備註', '型號', '廠牌'];
HEAD[SH.APP] = ['單號', '送出時間', '申請人', '單位', '電話', '使用地點', '借用日', '歸還日', '器材', '器材摘要', '備註'];
HEAD[SH.LOAN] = ['單號', '狀態', '建立方式', '申請人', '單位', '電話', '使用地點', '借用日', '歸還日', '申請日', '器材', '器材摘要',
  '分機', '抵押證件', '借出明細', '借出時間', '借出同仁', '歸還明細', '歸還日期', '歸還人', '歸還人電話', '收件同仁', '證件歸還',
  '備註', '來源申請', '建立時間', '建立者', '更新時間', '加借配件'];
HEAD[SH.USER] = ['帳號', '姓名', '角色', '狀態', '雜湊', '鹽', '需改密碼', '錯誤次數', '鎖定至', '最後登入', '建立時間'];
HEAD[SH.PERM] = ['功能代碼', '功能', '管理員', '工讀生'];
HEAD[SH.TERM] = ['學年度', '學期', '開始', '結束'];
HEAD[SH.CLOSE] = ['開始', '結束', '說明', '日期'];
HEAD[SH.TIP] = ['編號', '器材代號', '類型', '標題', '連結', '狀態', '排序', '建立時間'];
HEAD[SH.DEPT] = ['名稱', '分類', '別名', '顯示', '大類'];   // 分類＝所屬的一級單位（和名稱一樣代表它本身就是一級單位）
HEAD[SH.PHOTO] = ['代號', '編號', '排序', '照片', '建立時間'];   // 第 2 張以後的照片（第 1 張是「器材」分頁的照片欄）
HEAD[SH.NEWS] = ['編號', '標題', '內容', '開始', '結束', '跳出', '置頂', '狀態', '建立時間'];
HEAD[SH.RULE] = ['編號', '標題', '修訂日期', '內容', '來源', '狀態', '建立時間', '建立者'];   // 每次更換留一版，狀態「使用中」的只有一版
HEAD[SH.FORM] = ['編號', '名稱', '更新日期', '內容', '來源', '狀態', '建立時間', '建立者'];   // 紙本申請單，換版方式和辦法章程一樣
HEAD[SH.PIC] = ['帳號', '圖片', '設定', '更新時間'];
HEAD[SH.LOG] = ['時間', '帳號', '動作', '單號', '內容'];

const CATS = ['錄音設備', '攝影設備', '繪圖設備', '視訊設備', '電腦設備', '擴音設備'];
const ROLES = ['最高管理員', '管理員', '工讀生'];
const UNIT_STATES = ['可借', '內部用', '維修中', '遺失/損壞'];   // 「借出中」由借用單自動判斷，不用手動設定
// 「內部用」：申請頁看不到（也不算進總數），只有後台代填、取件時可以用
function lendable_(st, staff) { st = unitState_(st); return st === '可借' || (staff && st === '內部用'); }
function unitState_(s) { return s === '停用' ? '遺失/損壞' : s === '不可借' ? '內部用' : (s || '可借'); }   // 舊版的「停用」＝遺失/損壞、「不可借」＝內部用
const ACTIVE = ['預訂', '借出中', '部分歸還'];
// 功能代碼、名稱、管理員預設、工讀生預設
const PERMS = [
  ['home', '今日總覽、行事曆、器材反查', '是', '是'],
  ['pending', '待處理申請：查看、轉成借出或預訂', '是', '是'],
  ['pending_del', '待處理申請：刪除', '是', '否'],
  ['booking', '代訂借用單（建立預訂）', '是', '是'],
  ['pickup', '取件借出、歸還點收', '是', '是'],
  ['abnormal', '標記器材異常', '是', '是'],
  ['edit', '取消預訂、修改已建立的借用單', '是', '否'],
  ['resolve', '異常結案', '是', '否'],
  ['loans', '借用總清單：查看', '是', '是'],
  ['phone', '借用總清單：看到借用人電話', '是', '否'],
  ['export', '匯出借用紀錄（含個資）', '是', '否'],
  ['items', '器材管理', '是', '否'],
  ['terms', '學期設定、不開放借用日', '是', '否'],
  ['settings', '公告、辦法章程、紙本申請單、申請單位、AI 選器材、安全與隱私', '否', '否'],
  ['stats', '統計報表', '是', '否'],
  ['tips', '器材教學', '是', '否'],
  ['inventory', '盤點', '是', '是'],
  ['look', '外觀設定、中心資訊、頁尾', '否', '否']
];
const SET_DEFS = [
  ['網頁網址', '', '部署後，把網頁應用程式網址（/exec 結尾）貼在這裡'],
  ['中心名稱', '數位學習中心', '顯示在申請頁頁尾'],
  ['分機', '', '顯示在申請頁頁尾'],
  ['辦公室位置', '', '顯示在申請頁頁尾'],
  ['服務時間', '', '顯示在申請頁頁尾'],
  ['申請單更新日期', '114.09.10', '申請單右上角的「本表更新日期」'],
  ['注意事項1', '器材僅限教師與系所借用，如需由學生代為借出、使用，請教師與系所同意後簽章，並監督學生使用。', '申請單下方的注意事項'],
  ['注意事項2', '借用人應妥善保管借用之器材，若有損壞或遺失，需負賠償責任。', ''],
  ['注意事項3', '請於預計歸還日期前歸還器材，若需延期，請提前告知承辦人。', ''],
  ['週末不開放借還', '是', '是：週六、週日不能當借用日或歸還日（在學期設定頁修改）'],
  ['更多注意事項', '', '只顯示在申請頁（不印在申請單）；一行一條，可以留空'],
  ['紙本單繳交期限', '24', '1～720 小時：線上送出後幾小時內要把簽好的紙本申請單交到中心；週末與不開放借還的日子不算。逾期沒交的申請會自動取消，送出到交紙本之間會先保留器材'],
  ['常用加借配件', '電池、記憶卡、充電器、HDMI 線、USB 線、延長線、轉接頭', '借出時可以一鍵加入的配件，用頓號「、」分隔；沒列到的，借出時也能自己輸入'],
  ['AI 選器材', '上架', '上架：申請頁顯示「問 AI 怎麼選器材」；下架：申請頁相關的地方都隱藏，網址會留著'],
  ['AI 筆記本網址', '', '貼上 Gemini Notebook 的分享連結，申請頁就會出現「問 AI 怎麼選器材」；留空就不顯示'],
  ['錯誤上限', '5', '3～20：密碼連續輸錯幾次就暫停登入'],
  ['鎖定分鐘', '15', '1～120：暫停登入幾分鐘'],
  ['閒置登出分鐘', '60', '10～240：後台閒置多久自動登出'],
  ['電話清理提醒', '12', '0～60 個月：每隔這麼久在今日總覽提醒一次，列出結案超過這段時間、還留著電話的借用單，要不要清除由最高管理員決定；填 0 就不提醒'],
  ['操作紀錄保留筆數', '1000', '200～10000：試算表「操作紀錄」分頁只保留最近幾筆，更早的每天凌晨自動刪除'],
  ['系統名稱', '特殊器材借用系統', '外觀設定：顯示在頁首、瀏覽器分頁和登入頁'],
  ['主題色', '#B71939', '外觀設定：主要按鈕、借用清單數字、目前所在的分類'],
  ['凸顯色', '#00517D', '外觀設定：可借數量、連結、後台側邊選單'],
  ['深色模式', '自動', '外觀設定：自動／永遠淺色／永遠深色'],
  ['淺色Logo', '', '外觀設定：請在後台上傳，空白代表使用預設 Logo'],
  ['深色Logo', '', '外觀設定：請在後台上傳，空白代表深色模式沿用淺色版'],
  ['頁尾', '', '外觀設定：申請頁頁尾的欄位、連結和文字，請在後台修改；空白代表使用預設']
];
const SET_RANGE = { '紙本單繳交期限': [1, 720], '錯誤上限': [3, 20], '鎖定分鐘': [1, 120], '閒置登出分鐘': [10, 240], '電話清理提醒': [0, 60], '操作紀錄保留筆數': [200, 10000] };
const LOOK_DEF = { name: '特殊器材借用系統', brand: '#B71939', accent: '#00517D', mode: '自動' };
const LOOK_MODES = ['自動', '永遠淺色', '永遠深色'];
const TIP_TYPES = ['影片', '文件', '網站'];
const INV_RESULTS = ['在架', '借出中', '找不到', '損壞'];
const AI_URL_RE = /^https:\/\/(notebook\.google\.com|notebooklm\.google\.com|notebooklm\.google|gemini\.google\.com)\/[^\s"'<>]*$/;
const SET_PUBLIC = ['AI 筆記本網址', '紙本單繳交期限', '更多注意事項', '週末不開放借還', '系統名稱', '中心名稱', '分機', '辦公室位置', '服務時間', '申請單更新日期', '注意事項1', '注意事項2', '注意事項3'];

/* ===================== 試算表選單 ===================== */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('器材借用系統')
    .addItem('1. 初始化', 'setup')
    .addItem('2. 新增帳號', 'addAccountMenu')
    .addItem('3. 修改帳號密碼', 'setPasswordMenu')
    .addItem('4. 整理版面', 'tidySheets')
    .addToUi();
}

function setup() {
  const ui = SpreadsheetApp.getUi(); // 從網頁呼叫時會在這裡中止，保護設定
  const props = props_();
  if (props.getProperty('SSID')) {
    const ans = ui.alert('已經初始化過', '再執行一次只會補上缺少的項目，不會刪除現有資料。要繼續嗎？', ui.ButtonSet.YES_NO);
    if (ans !== ui.Button.YES) return;
  }
  const book = SpreadsheetApp.getActive();
  props.setProperty('SSID', book.getId());
  MEMO_ = {};
  try { if (/^未命名|^Untitled/.test(book.getName())) book.rename('特殊器材借用系統'); } catch (e) {}

  // 舊的申請單位清單先換成新階層，再補欄位
  const ds = book.getSheetByName(SH.DEPT);
  if (ds && ds.getLastRow() > 1 && ds.getRange(1, 1, 1, ds.getLastColumn()).getValues()[0].map(String).indexOf('大類') < 0) { MEMO_ = {}; deptWrite_(deptRows_()); }

  Object.keys(HEAD).forEach(function (name) {
    const sh = book.getSheetByName(name) || book.insertSheet(name);
    if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, HEAD[name].length).setValues([HEAD[name]]);
    else {
      // 舊版試算表少了新欄位時，補在最後
      const have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
      HEAD[name].forEach(function (h) { if (have.indexOf(h) < 0) { have.push(h); sh.getRange(1, have.length).setValue(h); } });
    }
    sh.getRange(1, 1, sh.getMaxRows(), HEAD[name].length).setNumberFormat('@');
  });

  // 設定
  const s = book.getSheetByName(SH.SET);
  const have = s.getDataRange().getValues().map(function (r) { return r[0]; });
  SET_DEFS.forEach(function (d) { if (have.indexOf(d[0]) < 0) s.appendRow(d); });

  // 舊版器材狀態「停用」改成「遺失/損壞」
  MEMO_ = {}; bumpAll_();
  const ut0 = tbl_(SH.UNIT), old = ut0.rows.filter(function (r) { return r['狀態'] === '停用' || r['狀態'] === '不可借'; });
  old.forEach(function (r) { r['狀態'] = unitState_(r['狀態']); });
  putMany_(ut0, old);

  // 權限
  const p = book.getSheetByName(SH.PERM);
  const havePerm = p.getDataRange().getValues().map(function (r) { return r[0]; });
  PERMS.forEach(function (d) { if (havePerm.indexOf(d[0]) < 0) p.appendRow(d); });

  // 學期（預設三個學期，可在後台修改）
  const t = book.getSheetByName(SH.TERM);
  if (t.getLastRow() === 1) {
    t.getRange(2, 1, 3, 4).setValues([
      ['115', '2', '2027-02-01', '2027-07-31'],
      ['115', '1', '2026-08-01', '2027-01-31'],
      ['114', '2', '2026-02-01', '2026-07-31']]);
  }

  // 申請單位（只在分頁是空的時候帶入預設清單）
  if (book.getSheetByName(SH.DEPT).getLastRow() <= 1) deptWrite_(deptDefaults_());

  // 器材初始資料（貼了「器材資料」檔案才會匯入，而且只在器材分頁是空的時候）
  let seeded = '';
  const it = book.getSheetByName(SH.ITEM);
  if (it.getLastRow() === 1 && typeof SEED_ITEMS !== 'undefined') {
    const rows = SEED_ITEMS.map(function (x, i) {
      return [x.code, x.cat, x.name, x.tag || '', x.acc || '', x.rel || '', '', '是', String(i + 1),
        (typeof SEED_PHOTOS !== 'undefined' && SEED_PHOTOS[x.code]) || '', x.limit ? String(x.limit) : ''];
    });
    it.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    const un = book.getSheetByName(SH.UNIT);
    const urows = [];
    SEED_ITEMS.forEach(function (x) {
      for (let k = 1; k <= x.qty; k++) urows.push([x.code + '-' + ('0' + k).slice(-2), x.code, '', '可借', '', '', '', '']);
    });
    room_(un, urows.length + 1);
    un.getRange(2, 1, urows.length, 8).setValues(urows);
    seeded = '已匯入 ' + rows.length + ' 項器材、' + urows.length + ' 台。\n';
  }

  // 每天清除過期的待處理申請
  if (!ScriptApp.getProjectTriggers().some(function (g) { return g.getHandlerFunction() === 'dailyClean'; })) {
    ScriptApp.newTrigger('dailyClean').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();
  }

  // 直接在試算表刪列、插入列、排序時，讓網頁換成最新資料
  if (!ScriptApp.getProjectTriggers().some(function (g) { return g.getHandlerFunction() === 'onSheetChange'; })) {
    ScriptApp.newTrigger('onSheetChange').forSpreadsheet(book).onChange().create();
  }

  tidy_();
  bumpAll_();
  MEMO_ = {};

  // 第一個最高管理員
  if (tbl_(SH.USER).rows.length === 0) {
    ui.alert('建立最高管理員', seeded + '接下來設定你自己的後台帳號（最高管理員）。', ui.ButtonSet.OK);
    const acc = accountFlow_(ui, '最高管理員');
    if (!acc) { ui.alert('還沒建立帳號', '之後可以從選單「器材借用系統 → 2. 新增帳號」建立。', ui.ButtonSet.OK); return; }
    ui.alert('初始化完成',
      '你的後台帳號：' + acc + '\n\n' +
      '下一步：\n1. 按右上角「部署 → 新增部署作業」，類型選「網頁應用程式」，執行身分選「我」，存取權選「所有人」。\n' +
      '2. 把得到的網址貼到「設定」分頁的「網頁網址」。\n' +
      '3. 申請頁就是那個網址；後台是網址後面加上 ?view=admin', ui.ButtonSet.OK);
  } else {
    ui.alert('完成', seeded + '已補上缺少的分頁、欄位與設定。', ui.ButtonSet.OK);
  }
}

/* ===================== 帳號（只能從試算表選單建立） ===================== */

function addAccountMenu() {
  const ui = SpreadsheetApp.getUi(); // 只有試算表擁有者能從選單執行
  const role = askRole_(ui);
  if (!role) return;
  const acc = accountFlow_(ui, role);
  if (acc) ui.alert('已建立帳號', '帳號：' + acc + '\n身份：' + role + '\n\n請把帳號和密碼交給對方，用後台網址登入。', ui.ButtonSet.OK);
}

function setPasswordMenu() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('修改帳號密碼', '請輸入要修改密碼的帳號：', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const acc = String(r.getResponseText() || '').trim().toLowerCase();
  const t = tbl_(SH.USER);
  const u = t.rows.filter(function (x) { return x['帳號'] === acc; })[0];
  if (!u) { ui.alert('找不到帳號「' + acc + '」。'); return; }
  const pw = askPw_(ui, '修改 ' + acc + ' 的密碼');
  if (pw == null) return;
  setPw_(u, pw); u['需改密碼'] = '否'; u['錯誤次數'] = '0'; u['鎖定至'] = '';
  put_(t, u);
  ui.alert('已修改', '帳號「' + acc + '」的密碼已更新，暫停登入的狀態也一併解除。', ui.ButtonSet.OK);
}

// 依序設定帳號名、密碼、顯示名稱；取消時回傳空字串
function accountFlow_(ui, role) {
  const title = '新增帳號（' + role + '）';
  let hint = '設定帳號名（登入用）：\n英文、數字或底線，3～20 個字，例如 chen';
  let acc = '';
  while (!acc) {
    const r = ui.prompt(title, hint, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return '';
    const raw = String(r.getResponseText() || '').trim();
    acc = cleanAcc_(raw);
    if (!acc) { hint = '「' + raw.slice(0, 20) + '」不能當帳號名。\n請只用英文、數字或底線，3～20 個字，例如 chen'; continue; }
    if (testHas_(acc) || tbl_(SH.USER).rows.some(function (u) { return u['帳號'] === acc; })) { hint = '帳號名「' + acc + '」已經有人用了，請換一個：'; acc = ''; }
  }
  const pw = askPw_(ui, title);
  if (pw == null) return '';
  let name = '';
  while (!name) {
    const r = ui.prompt(title, '設定顯示名稱：\n借出、收件時會自動記錄這個名字，例如 王小美', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return '';
    name = clip_(r.getResponseText(), 20);
  }
  addUser_(acc, name, role, pw);
  log_('試算表擁有者', '新增帳號', acc, role);
  return acc;
}

function askRole_(ui) {
  let hint = '選擇身份，輸入數字：\n1　最高管理員\n2　管理員\n3　工讀生\n（各身份能做的事，在後台「帳號與權限」調整）';
  for (;;) {
    const r = ui.prompt('新增帳號', hint, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return '';
    const v = String(r.getResponseText() || '').trim();
    const role = { '1': ROLES[0], '2': ROLES[1], '3': ROLES[2] }[v] || (ROLES.indexOf(v) >= 0 ? v : '');
    if (role) return role;
    hint = '請輸入 1、2 或 3：\n1　最高管理員\n2　管理員\n3　工讀生';
  }
}

function askPw_(ui, title) {
  let hint = '設定密碼：4～12 個字，英文、數字、符號都可以';
  for (;;) {
    const r = ui.prompt(title, hint, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return null;
    const pw = String(r.getResponseText() || '');
    const bad = pwProblem_(pw);
    if (!bad) return pw;
    hint = bad + '\n請重新設定密碼：4～12 個字，英文、數字、符號都可以';
  }
}

function pwProblem_(pw) {
  if (pw.length < 4) return '密碼至少要 4 個字。';
  if (pw.length > 12) return '密碼最多 12 個字。';
  if (/[\u0000-\u001f\u007f]/.test(pw)) return '密碼裡有無法使用的字元。';
  return '';
}

function tidySheets() {
  const ui = SpreadsheetApp.getUi();
  tidy_(); bumpAll_();
  ui.alert('整理完成', '已統一各分頁的格式。', ui.ButtonSet.OK);
}

function tidy_() {
  const book = SpreadsheetApp.getActive();
  Object.keys(HEAD).forEach(function (name) {
    const sh = book.getSheetByName(name); if (!sh) return;
    const n = HEAD[name].length;
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, n).setBackground('#00517D').setFontColor('#ffffff').setFontWeight('bold');
    sh.getRange(1, 1, sh.getMaxRows(), n).setNumberFormat('@').setVerticalAlignment('middle');
    try { sh.setColumnWidths(1, n, 120); } catch (e) {}
  });
  const it = book.getSheetByName(SH.ITEM);
  if (it) { it.setColumnWidth(3, 220); it.setColumnWidth(10, 80); it.getRange('J:J').setWrap(false).setFontColor('#999999'); }
  const s = book.getSheetByName(SH.SET);
  if (s) { s.setColumnWidth(1, 160); s.setColumnWidth(2, 360); s.setColumnWidth(3, 420); }
  const u = book.getSheetByName(SH.USER);
  if (u) { u.getRange('E:F').setFontColor('#999999'); }
  const p = book.getSheetByName(SH.PERM);
  if (p) { p.setColumnWidth(2, 300); }
}

/* ===================== 網頁 ===================== */

function doGet(e) {
  const view = (e && e.parameter && e.parameter.view) || '';
  const tpl = HtmlService.createTemplateFromFile(view === 'admin' ? 'admin' : 'public');
  const look = getLook_();
  const js = function (o) { return JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); };
  // 外觀設定、器材清單直接寫進頁面，打開就能顯示，不用多等一次讀取
  tpl.look = js(look);
  if (view !== 'admin') { let cat = null; try { cat = pubCatalog(); } catch (err) {} tpl.cat = js(cat); }
  return tpl.evaluate()
    .setTitle(view === 'admin' ? look.name + '・後台' : look.name)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(name) { if (name !== 'common') throw new Error('不允許。'); return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/* ===================== 申請頁（不需登入） ===================== */

// 申請頁：只列出現在有「可借」台數的器材；因為內部用、維修、損壞等原因變成 0 台的，直接下架看不到
function pubCatalog() {
  const all = catalogAll_();
  const vis = {};
  all.items = all.items.filter(function (x) { if (x.total > 0 && !x.off) { vis[x.code] = true; return true; } return false; });
  all.items.forEach(function (x) { delete x.staff; delete x.off; x.rel = (x.rel || []).filter(function (c) { return vis[c]; }); });
  all.tips = all.tips.filter(function (t) { return vis[t.c]; });
  all.news = all.news.filter(function (x) { return (!x.start || x.start <= all.today) && (!x.end || x.end >= all.today); })
    .map(function (x) { return { id: x.id, title: x.title, body: x.body, date: x.start || x.at.slice(0, 10), end: x.end, pop: x.pop, pin: x.pin }; });
  return all;
}
// 後台：全部器材（包含下架的），總數連「內部用」也算
function admCatalog(token) {
  auth_(token);
  const all = catalogAll_();
  all.items.forEach(function (x) { x.total = x.staff; delete x.staff; });
  return all;
}
function catalogAll_() {
  const key = 'cat8' + ver_('v_set') + ver_('v_photo');
  const hit = bigGet_(key);
  if (hit) { hit.today = today_(); return hit; }   // 快取可能跨過午夜，日期一律用現在的
  const items = tbl_(SH.ITEM, true).rows.filter(function (x) { return x['代號']; })
    .sort(function (a, b) { return (Number(a['排序']) || 999) - (Number(b['排序']) || 999); })
    .map(itemOut_);
  const units = tbl_(SH.UNIT).rows, total = usableCount_(units), staffN = usableCount_(units, true);
  const pn = {}; tbl_(SH.PHOTO, true).rows.forEach(function (r) { pn[r['代號']] = (pn[r['代號']] || 0) + 1; });
  items.forEach(function (x) { x.total = total[x.code] || 0; x.staff = staffN[x.code] || 0; x.pn = pn[x.code] || 0; });
  const s = getSettings_();
  const set = {};
  SET_PUBLIC.forEach(function (k) { set[k] = s[k] || ''; });
  set.form = formNow_();   // 紙本申請單目前使用的版本
  if (s['AI 選器材'] === '下架') set['AI 筆記本網址'] = '';   // 下架：連結不送到申請頁
  const tips = tipList_().filter(function (x) { return x.show; }).map(function (x) { return { id: x.id, c: x.c, type: x.type, title: x.title, url: x.url, yt: x.yt }; });
  const out = { items: items, cats: CATS, set: set, closed: closedList_(), terms: termList_(), today: today_(), tips: tips, pv: ver_('v_photo'), news: newsList_().filter(function (x) { return x.show; }), rule: ruleNow_(),
    depts: deptRows_().filter(function (x) { return x.show; }).map(function (x) { return [x.name, x.cat, x.alias]; }) };
  bigPut_(key, out, 1800);
  return out;
}

function pubPhotos(codes) {
  const want = (Array.isArray(codes) ? codes : []).map(String).filter(function (k) { return /^[A-Z0-9]{1,10}$/i.test(k); }).slice(0, 60);
  if (!want.length) return {};
  const c = cache_();
  const pv = 'ph' + ver_('v_photo') + '_';
  const out = {}, miss = [];
  const hit = c.getAll(want.map(function (k) { return pv + k; }));
  want.forEach(function (k) { const v = hit[pv + k]; if (v != null) out[k] = v; else miss.push(k); });
  if (miss.length) {
    const sh = book_().getSheetByName(SH.ITEM);
    const lr = sh.getLastRow(), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const ci = head.indexOf('代號'), pi = head.indexOf('照片');
    if (lr > 1 && ci >= 0 && pi >= 0) {
      const codesCol = sh.getRange(2, ci + 1, lr - 1, 1).getValues(), photoCol = sh.getRange(2, pi + 1, lr - 1, 1).getValues();
      // 反正整欄都讀了，全部放進快取，下一批照片就不用再讀試算表
      let put = {}, n = 0;
      const flush = function () { if (n) { try { c.putAll(put, 21600); } catch (e) {} put = {}; n = 0; } };
      codesCol.forEach(function (r, i) {
        const k = String(r[0]); if (!k) return;
        const v = String(photoCol[i][0] || '');
        if (miss.indexOf(k) >= 0) out[k] = v;
        put[pv + k] = v || ' '; if (++n >= 8) flush();
      });
      flush();
    }
    miss.forEach(function (k) { if (!(k in out)) out[k] = ''; });
  }
  want.forEach(function (k) { if (out[k] === ' ') out[k] = ''; });
  return out;
}

function pubAvail(start, end) {
  start = d_(start); end = d_(end);
  if (!start || !end || end < start) return {};
  const r = availability_(start, end);
  const out = {};
  Object.keys(r).forEach(function (k) { out[k] = r[k].avail; });
  return out;
}

// 哪幾天借得到：天數相同、清單裡每一項台數都夠的日期（從想借的日子往後找，也看前兩週）；只回傳日期
function pubFree(items, start, end) {
  start = d_(start); end = d_(end);
  const need = (Array.isArray(items) ? items : []).slice(0, 40).map(function (x) { return { c: String((x || {}).c || ''), q: Math.floor(Number((x || {}).q)) || 1 }; }).filter(function (x) { return x.c && x.q > 0; });
  if (!start || !end || end < start || addDays_(start, 366) < end || !need.length) return [];
  let len = 0; while (addDays_(start, len) < end) len++;
  const today = today_(), a = addDays_(start, -14) < today ? today : addDays_(start, -14), last = addDays_(a, 365);
  const u = usage_(a, last, ''), why = blockedWhy_(closedSet_(), getSettings_()['週末不開放借還'] !== '否');
  if (need.some(function (x) { return x.q > (u.total[x.c] || 0); })) return [];
  const free = {}, isFree = function (d) {
    if (!(d in free)) free[d] = need.every(function (x) { return x.q <= u.total[x.c] - ((u.occ[x.c] || {})[d] || 0); });
    return free[d];
  };
  const fit = function (s) {
    if (why(s)) return null;
    let e = addDays_(s, len);
    for (let i = 0; i < 40 && why(e); i++) e = addDays_(e, 1);   // 歸還日不開放就順延
    if (e > last || why(e)) return null;
    for (let d = s; d <= e; d = addDays_(d, 1)) if (!isFree(d)) return null;
    return { start: s, end: e };
  };
  const pre = [], post = [];
  for (let s = addDays_(start, -1), i = 0; s >= a && i < 14 && pre.length < 2; s = addDays_(s, -1), i++) { const x = fit(s); if (x) pre.unshift(x); }
  for (let s = start < today ? today : start, i = 0; i < 120 && post.length < 5; s = addDays_(s, 1), i++) { const x = fit(s); if (x) post.push(x); }
  return pre.concat(post);
}

function pubSubmit(f) {
  f = f || {};
  if (f.website) return { ok: true, id: 'A-0000' }; // 機器人填的隱藏欄位
  const form = checkForm_(f);
  // 防止大量送出：同一支電話一小時 5 次、全站一小時 120 次（只算送出成功的）
  const c = cache_();
  const kp = 'rp_' + form.phone.replace(/\D/g, ''), kg = 'rg_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHH');
  return withLock_(function () {
    const np = Number(c.get(kp) || 0), ng = Number(c.get(kg) || 0);
    if (np >= 5 || ng >= 120) throw new Error('送出次數太多，請稍後再試，或直接到中心辦理。');
    // 同一個人已經送過一樣的申請（器材、數量、日期都相同）：先問要重印還是再送一張；內容不同就是另一張申請，直接送出
    // f.ask：新版頁面才會問，避免舊頁面看不懂
    const mine = f.ask && !f.again ? myApps_(form.name, form.phone) : [];
    const sig = function (items) { return items.map(function (x) { return x.c + '×' + x.q; }).sort().join(); };
    const askDup = function (m, why) { findGate_(form.phone); return { dup: { id: m['單號'], at: m['送出時間'], summary: m['器材摘要'], start: d_(m['借用日']), end: d_(m['歸還日']), why: why } }; };
    const same = mine.filter(function (m) { return d_(m['借用日']) === form.start && d_(m['歸還日']) === form.end && sig(parseJ_(m['器材'], [])) === sig(form.items); }).pop();
    if (same) return askDup(same, 'same');
    // 這段期間台數不夠（含別人還在紙本期限內保留的）就不能送出
    const av = availability_(form.start, form.end);
    const short = form.items.filter(function (x) { return x.q > (av[x.c] ? av[x.c].avail : 0); });
    // 台數不夠，但其中有器材是自己前一張申請保留的：也先問，不然只會看到「沒有可借的台數」
    const own = short.length && mine.filter(function (m) { return d_(m['借用日']) <= form.end && d_(m['歸還日']) >= form.start && parseJ_(m['器材'], []).some(function (y) { return short.some(function (x) { return x.c === y.c; }); }); }).pop();
    if (own) return askDup(own, 'held');
    form.items.forEach(function (x) {
      const a = av[x.c] ? av[x.c].avail : 0;
      if (x.q > a) throw new Error(x.n + ' 在這段期間' + (a ? '只剩 ' + a + ' 台可借' : '已經沒有可借的台數') + '，請減少數量或換日期。');
    });
    c.put(kp, String(np + 1), 3600); c.put(kg, String(ng + 1), 3600);
    const id = nextId_('A');
    const t = tbl_(SH.APP);
    add_(t, { '單號': id, '送出時間': now_(), '申請人': form.name, '單位': form.dept, '電話': form.phone, '使用地點': form.place,
      '借用日': form.start, '歸還日': form.end, '器材': JSON.stringify(form.items), '器材摘要': summary_(form.items), '備註': form.note });
    // 抽單碼：送出後 6 小時內，申請人可以在列印畫面抽回這張申請
    const key = Utilities.getUuid().replace(/-/g, '');
    c.put('wd_' + id, key, 21600);
    return { ok: true, id: id, key: key, applyDate: today_(), term: termOf_(form.start), due: dueFn_()(now_()) };
  });
}

// 還沒處理、也沒過期的申請裡，姓名和電話都一樣的
function myApps_(name, phone) {
  const nk = function (v) { return String(v || '').normalize('NFKC').replace(/\s/g, '').toLowerCase(); }, pk = function (v) { return String(v || '').normalize('NFKC').replace(/^\s*\+?886/, '0').replace(/\D/g, ''); };
  const n = nk(name), p = pk(phone), due = dueFn_(), now = now_();
  if (!n || !p) return [];
  return tbl_(SH.APP).rows.filter(function (r) { const d = due(r['送出時間']); return nk(r['申請人']) === n && pk(r['電話']) === p && !(d && d < now); });
}
// 查詢次數限制：同一支電話一小時 10 次、全站一小時 200 次
function findGate_(phone) {
  const c = cache_(), kp = 'ff_' + String(phone || '').replace(/\D/g, '').slice(0, 20), kg = 'fg_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHH');
  const np = Number(c.get(kp) || 0), ng = Number(c.get(kg) || 0);
  if (np >= 10 || ng >= 200) throw new Error('查詢次數太多，請一小時後再試，或直接聯絡中心。');
  c.put(kp, String(np + 1), 3600); c.put(kg, String(ng + 1), 3600);
}
// 申請人用姓名和電話找回申請單重印（只能印，不能改；找不到時不說明是哪一項不符）
function pubFind(name, phone) {
  name = clip_(name, 30); phone = clip_(phone, 30);
  if (!name || !phone) throw new Error('請填寫姓名和電話。');
  findGate_(phone);
  const due = dueFn_(), list = myApps_(name, phone);
  if (!list.length) throw new Error('找不到符合的申請。請確認姓名和電話跟送出時填的一樣；如果已經超過繳交期限，或中心已經處理，請直接聯絡中心。');
  return { list: list.slice(-20).reverse().map(function (r) {
    const o = appOut_(r);
    return { id: o.id, at: o.at, due: due(o.at), applyDate: o.at.slice(0, 10), term: termOf_(o.start), name: o.name, dept: o.dept, phone: o.phone, place: o.place, start: o.start, end: o.end, summary: o.summary,
      items: o.items.map(function (x) { return { n: x.n, q: x.q }; }) };
  }) };
}

// 申請人抽回剛送出的申請（要有送出時拿到的抽單碼；已被中心處理的就不能抽）
function pubWithdraw(id, key) {
  id = String(id || ''); key = String(key || '');
  if (!/^A-\d+$/.test(id) || !/^[0-9a-f]{32}$/.test(key)) throw new Error('無法抽單。');
  const c = cache_();
  if (c.get('wd_' + id) !== key) throw new Error('已超過可以抽單的時間，請直接聯絡中心。');
  return withLock_(function () {
    const t = tbl_(SH.APP);
    const r = t.rows.filter(function (x) { return x['單號'] === id; })[0];
    if (!r) throw new Error('這張申請已經被中心處理，無法抽單，請直接聯絡中心。');
    delRows_(t, [r]);
    c.remove('wd_' + id);
    log_('申請人', '抽回申請', id, '');
    return { ok: true };
  });
}

/* ===================== 登入 ===================== */

// 先找正式帳號，沒有才找測試帳號
function login(acc, pw) {
  const a = cleanAcc_(acc), has = function () { return tbl_(SH.USER).rows.some(function (x) { return x['帳號'] === a; }); };
  if (a && testProp_('TESTSSID') && !has()) {
    let hit = false; try { hit = inEnv_('T', has); } catch (e) {}
    if (hit) return inEnv_('T', function () { return login_(a, pw); });
  }
  return login_(acc, pw);
}
function login_(acc, pw) {
  acc = cleanAcc_(acc); pw = String(pw || '').slice(0, 100);
  if (!acc || !pw) throw new Error('請輸入帳號和密碼。');
  const s = getSettings_();
  const maxErr = num_(s['錯誤上限'], 5), lockMin = num_(s['鎖定分鐘'], 15);
  const WRONG = '帳號或密碼不正確。連續輸錯 ' + maxErr + ' 次會暫停登入。';   // 帳號存不存在都回同一句，避免被用來猜帳號
  const find = function () { return tbl_(SH.USER).rows.filter(function (x) { return x['帳號'] === acc; })[0]; };
  // 密碼運算比較花時間，放在鎖定之外，避免有人一直試密碼時卡住其他人
  const u0 = find(), salt = u0 ? u0['鹽'] : 'none', h = hash_(pw, salt);
  if (!u0) throw new Error(WRONG);
  const u = withLock_(function () {
    const t = tbl_(SH.USER), u = find();
    if (!u || u['鹽'] !== salt) throw new Error(WRONG);
    if (u['鎖定至'] && new Date(u['鎖定至']).getTime() > Date.now()) throw new Error('錯誤次數太多，帳號暫停登入到 ' + String(u['鎖定至']).slice(11, 16) + '。');
    if (h !== u['雜湊']) {
      const n = num_(u['錯誤次數'], 0) + 1;
      u['錯誤次數'] = String(n);
      let mins = 0;
      if (n >= maxErr) {
        // 6 小時內又被鎖定：時間加倍，最多 120 分鐘
        const c = cache_(), k = 'lk_' + acc, times = Number(c.get(k) || 0);
        mins = Math.max(lockMin, Math.min(120, lockMin * Math.pow(2, Math.min(times, 7))));
        c.put(k, String(times + 1), 21600);
        u['鎖定至'] = Utilities.formatDate(new Date(Date.now() + mins * 60000), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX"); u['錯誤次數'] = '0';
        log_('系統', '登入鎖定', '', acc + ' 連續輸錯 ' + maxErr + ' 次，暫停 ' + mins + ' 分鐘');
      }
      put_(t, u);
      return { err: mins ? '錯誤次數太多，帳號暫停登入 ' + mins + ' 分鐘。' : WRONG };
    }
    if (u['狀態'] === '停用') return { err: '這個帳號已停用，請洽最高管理員。' };
    u['錯誤次數'] = '0'; u['鎖定至'] = ''; u['最後登入'] = now_();
    put_(t, u);
    log_(u['姓名'], '登入', '', '');
    return u;
  });
  if (u.err) throw new Error(u.err);
  const token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  tokenPut_(token, { u: acc, s: stamp_(u) });
  return { token: token, me: meOut_(u) };
}
// 登入憑證：記住帳號與密碼版本；改過密碼後，舊的登入全部失效
function stamp_(u) { return String(u['鹽'] || '').slice(0, 10); }
function tokenPut_(token, o) {
  const idle = num_(getSettings_()['閒置登出分鐘'], 60);
  o.t = Date.now(); o.e = ENV_;
  CacheService.getScriptCache().put('tk_' + token, JSON.stringify(o), Math.min(idle * 60, 21600));
}
// 開啟後台：帳號、器材資料、今日總覽一次拿齊，少等兩趟
function admBoot(token) {
  const me = auth_(token, '', true), out = { me: meOut_(me.u) };
  if (out.me.mustChange) return out;
  if (ENV_) out.look = getLook_();
  out.cat = admCatalog(token);
  out.ai = !!props_().getProperty('AISID');
  if (me.can.home) { out.home = admHome(token); if (me.can.loans) out.loans = admLoans(token); }
  return out;
}

function logout(token) { try { CacheService.getScriptCache().remove('tk_' + String(token).slice(0, 60)); } catch (e) {} return true; }

function whoami(token) { return meOut_(auth_(token, '', true).u); }

function changePw(token, oldPw, newPw) {
  const me = auth_(token, '', true);
  newPw = String(newPw || '');
  const bad = pwProblem_(newPw);
  if (bad) throw new Error(bad);
  return withLock_(function () {
    const t = tbl_(SH.USER);
    const u = t.rows.filter(function (x) { return x['帳號'] === me.u['帳號']; })[0];
    if (hash_(String(oldPw || ''), u['鹽']) !== u['雜湊']) throw new Error('目前的密碼不正確。');
    if (u['需改密碼'] === '是' && String(oldPw) === newPw) throw new Error('新密碼不能和臨時密碼一樣。');
    setPw_(u, newPw); u['需改密碼'] = '否';
    put_(t, u);
    tokenPut_(token, { u: u['帳號'], s: stamp_(u) });   // 自己不用重新登入，其他裝置的登入失效
    log_(u['姓名'], '修改密碼', '', '');
    return meOut_(u);
  });
}

/* ===================== 後台：總覽、行事曆 ===================== */

function admHome(token) {
  const me = auth_(token, 'home');
  const today = today_();
  const loans = tbl_(SH.LOAN).rows.filter(function (r) { return openLoan_(r); }).map(loanOut_);
  const due = dueFn_(), now = now_();
  const apps = me.can.pending ? tbl_(SH.APP).rows.filter(function (r) { const d = due(r['送出時間']); return !(d && d < now); }).map(appOut_) : [];
  const out = {
    today: today,
    pending: apps.sort(byStart_),
    pickup: loans.filter(function (l) { return l.status === '預訂' && l.start <= today; }).sort(byStart_),
    due: loans.filter(function (l) { return (l.status === '借出中' || l.status === '部分歸還') && !l.only && l.end === today; }),
    overdue: loans.filter(function (l) { return (l.status === '借出中' || l.status === '部分歸還') && !l.only && l.end < today; }),
    abnormal: loans.filter(function (l) { return l.status === '歸還異常'; }),
    outCount: 0
  };
  loans.forEach(function (l) { if (l.status === '借出中' || l.status === '部分歸還') out.outCount += l.outUnits.length; });
  // 定期提醒：結案很久、還留著借用人電話的單
  if (phoneAdmin_(me) && num_(getSettings_()['電話清理提醒'], 12)) {
    const n = oldPhones_().length;
    if (n && today >= (props_().getProperty('PHNEXT') || '')) out.oldPhones = { n: n, months: oldPhoneMonths_() };
  }
  return maskPhones_(out, me, ['pickup', 'due', 'overdue', 'abnormal']);
}

function admCalendar(token, start, end) {
  const me = auth_(token, 'home');
  start = d_(start); end = d_(end);
  const today = today_();
  const loans = tbl_(SH.LOAN).rows.map(loanOut_).filter(function (l) {
    if (l.status === '已取消') return false;
    const e = (l.status === '借出中' || l.status === '部分歸還') && !l.only && l.end < today ? today : l.end;
    return l.start <= end && e >= start;
  });
  return maskPhones_({ loans: loans, today: today }, me, ['loans']);
}

// 上架／下架：下架只讓器材不能被借（申請頁、代填都不行），各台的狀態都不動；重新上架就恢復
function admItemShelf(token, code, on) {
  const me = auth_(token, 'items');
  return withLock_(function () {
    const t = tbl_(SH.ITEM, true);
    const r = t.rows.filter(function (x) { return x['代號'] === String(code); })[0];
    if (!r) throw new Error('找不到這項器材。');
    const prev = r['顯示'] !== '否';
    r['顯示'] = on ? '是' : '否';
    put_(t, r);
    log_(me.name, on ? '上架器材' : '下架器材', r['代號'], r['名稱']);
    return { ok: true, prev: prev };
  });
}

function admAvailMap(token, start, end) {
  const me = auth_(token);
  if (!me.can.booking && !me.can.edit) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  start = d_(start); end = d_(end);
  if (!start || !end || end < start) return {};
  const r = availability_(start, end, '', true), out = {};
  Object.keys(r).forEach(function (k) { out[k] = r[k].avail; });
  return out;
}

function admAvail(token, start, end) {
  const me = auth_(token, 'home');
  start = d_(start); end = d_(end);
  if (!start || !end || end < start) throw new Error('請選擇正確的日期區間。');
  const r = availability_(start, end, '', true);
  const items = tbl_(SH.ITEM, true).rows.filter(function (x) { return x['代號']; }).map(function (x) {
    const a = r[x['代號']] || { avail: 0, total: 0, by: [] };
    return { code: x['代號'], cat: x['類別'], name: x['名稱'], avail: a.avail, total: a.total, by: a.by };
  });
  const want = {}, who = {}, cnt = function (L, f) { const n = {}; L.forEach(function (y) { n[y.c] = (n[y.c] || 0) + f(y); }); return n; };
  items.forEach(function (x) { x.by.forEach(function (id) { want[id] = true; }); });
  tbl_(SH.LOAN).rows.forEach(function (r) {
    if (!want[r['單號']]) return;
    const o = loanOut_(r);
    who[o.id] = { id: o.id, name: o.name, start: o.start, end: o.end, status: o.status, n: o.status === '預訂' ? cnt(o.items, function (y) { return num_(y.q, 1); }) : cnt(o.outs.filter(function (y) { return o.outUnits.indexOf(y.u) >= 0; }), function () { return 1; }) };
  });
  tbl_(SH.APP).rows.forEach(function (r) {
    if (!want[r['單號']]) return;
    const o = appOut_(r);
    who[o.id] = { id: o.id, app: true, name: me.can.pending ? o.name : '', start: o.start, end: o.end, status: '待處理', n: cnt(o.items, function (y) { return num_(y.q, 1); }) };
  });
  return { items: items, who: who };
}

/* ===================== 後台：待處理申請 ===================== */

function admPending(token) {
  auth_(token, 'pending');
  cleanOldApps_();
  const due = dueFn_();
  return { apps: tbl_(SH.APP).rows.map(function (r) { const o = appOut_(r); o.due = due(r['送出時間']); o.term = termOf_(o.start); return o; }).sort(byStart_), hours: num_(getSettings_()['紙本單繳交期限'], 24), now: now_(), today: today_() };
}

function admPendingDelete(token, ids) {
  const me = auth_(token, 'pending_del');
  ids = (ids || []).map(String);
  return withLock_(function () {
    const t = tbl_(SH.APP);
    const rows = t.rows.filter(function (x) { return ids.indexOf(x['單號']) >= 0; });
    const undo = undoSave_(me, 'pending_del', { apps: rows.map(snap_) });
    delRows_(t, rows);
    log_(me.name, '刪除待處理申請', rows.map(function (x) { return x['單號']; }).join('、'), '');
    return { deleted: rows.length, undo: undo };
  });
}

// mode：'loan' 轉成借出（之後到取件頁）、'book' 轉成預訂
function admPendingConvert(token, id, force) {
  const me = auth_(token, 'pending');
  return withLock_(function () {
    const t = tbl_(SH.APP);
    const a = t.rows.filter(function (x) { return x['單號'] === String(id); })[0];
    if (!a) throw new Error('找不到這筆申請，可能已經被處理或刪除。');
    const form = { name: a['申請人'], dept: a['單位'], phone: a['電話'], place: a['使用地點'], start: d_(a['借用日']), end: d_(a['歸還日']), items: parseJ_(a['器材'], []), note: a['備註'] || '' };
    offCheck_(form.items);   // 下架的器材不能再轉成預訂
    if (!force) { const short = shortage_(form, a['單號']); if (short.length) return { need: true, shortage: short }; }
    const loanId = createLoan_(form, '線上申請', me, a['單號'], a['送出時間'].slice(0, 10));
    const made = tbl_(SH.LOAN).rows.filter(function (x) { return x['單號'] === loanId; })[0];
    const undo = undoSave_(me, 'pending', { made: rowSnap_(SH.LOAN, made), apps: [snap_(a)] });
    delRows_(t, [a]);
    log_(me.name, '申請轉成預訂', loanId, '來源 ' + a['單號']);
    return { ok: true, id: loanId, undo: undo };
  });
}

/* ===================== 復原（提示列上的「復原」按鈕） =====================
   做動作前先把原本的資料記在快取（15 分鐘、只有同一位同仁能用）；
   復原前會確認資料在這段時間沒有被別人改過，有改過就不復原，避免蓋掉別人的資料。 */
const UNDO_SEC = 900;
function snap_(o) { const c = {}; Object.keys(o).forEach(function (k) { if (k !== '_r') c[k] = o[k]; }); return c; }
function same_(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function undoSave_(me, perm, data) {
  const key = 'undo_' + Utilities.getUuid().replace(/-/g, '');
  bigPut_(key, { by: me.u['帳號'], perm: perm, data: data }, UNDO_SEC);
  return key;
}
function admUndo(token, key) {
  const me = auth_(token);
  key = String(key || '');
  if (!/^undo_[0-9a-f]{32}$/.test(key)) throw new Error('這個動作不能復原。');
  return withLock_(function () {
    const c = cache_();
    const u = bigGet_(key);
    if (!u || u.by !== me.u['帳號']) throw new Error('已超過可以復原的時間（15 分鐘），請直接修改資料。');
    if (u.perm && !me.can[u.perm]) throw new Error('你的帳號沒有這項功能的權限。');
    const d = u.data || {};
    if (d.gone && me.u['角色'] !== '最高管理員') throw new Error('只有最高管理員可以復原刪除的借用紀錄。');
    if (d.depts) {
      if (!same_(deptRows_(), d.depts.after)) throw new Error('單位清單之後又被修改過，無法復原，請直接修改資料。');
      deptWrite_(d.depts.before);
      c.remove(key);
      log_(me.name, '復原', '', '申請單位清單');
      return { ok: true };
    }
    if (d.row) {   // 一列資料：新增、修改、刪除都用同一種方式復原
      const x = d.row, t = tblMk_(x.name), r = t.rows.filter(function (y) { return y['編號'] === x.id; })[0];
      if (x.after ? !r || !same_(rowSnap_(x.name, r), x.after) : !!r) throw new Error(x.id + ' 之後又被修改過，無法復原，請直接修改資料。');
      if (!x.before) delRows_(t, [r]); else if (!x.after) add_(t, x.before); else { Object.keys(x.before).forEach(function (k) { r[k] = x.before[k]; }); put_(t, r); }
      c.remove(key); clearCache_();
      log_(me.name, '復原', x.id, x.name);
      return { ok: true };
    }
    if (d.rule) {
      const t = tblMk_(d.rule.sh || SH.RULE);
      ruleUse_(t, d.rule.use);
      const nw = t.rows.filter(function (y) { return d.rule.drop && y['編號'] === d.rule.drop; });
      delRows_(t, nw);
      c.remove(key);
      log_(me.name, '復原', d.rule.use, d.rule.sh ? '紙本申請單' : '辦法章程');
      return { ok: true };
    }
    if (d.items) {   // 刪除的整項器材（一項或多項）
      const ti = tbl_(SH.ITEM), tu = tbl_(SH.UNIT), codes = {}, have = {};
      ti.rows.forEach(function (y) { codes[y['代號']] = true; }); tu.rows.forEach(function (y) { have[y['編號']] = true; });
      d.items.forEach(function (x) {
        if (codes[x.row['代號']]) throw new Error('代號 ' + x.row['代號'] + ' 已經有別的器材在使用，無法復原。');
        if (x.units.some(function (y) { return have[y['編號']]; })) throw new Error('編號已經被別台器材使用，無法復原。');
      });
      const tp = tbl_(SH.PHOTO), tt = tbl_(SH.TIP);
      d.items.forEach(function (x) { add_(ti, x.row); [[tu, x.units], [tp, x.photos], [tt, x.tips]].forEach(function (g) { g[1].forEach(function (y) { add_(g[0], y); }); }); });
      c.remove(key); changed_(SH.PHOTO); bump_('v_photo'); clearCache_();
      log_(me.name, '復原', d.items.map(function (x) { return x.row['代號']; }).join('、'), '刪除的器材');
      return { ok: true };
    }
    if (d.unitsGone) {   // 刪除的多台器材
      const tu = tbl_(SH.UNIT), codes = {}, have = {};
      tbl_(SH.ITEM, true).rows.forEach(function (y) { codes[y['代號']] = true; }); tu.rows.forEach(function (y) { have[y['編號']] = true; });
      d.unitsGone.forEach(function (y) {
        if (have[y['編號']]) throw new Error('編號 ' + y['編號'] + ' 已經被別台器材使用，無法復原。');
        if (!codes[y['器材代號']]) throw new Error('這項器材已經刪除，無法復原。');
      });
      d.unitsGone.forEach(function (y) { add_(tu, y); });
      c.remove(key); clearCache_();
      log_(me.name, '復原', d.unitsGone.map(function (y) { return y['編號']; }).join('、'), SH.UNIT);
      return { ok: true };
    }
    if (d.phones) {
      const t = tbl_(SH.LOAN), at = {}, back = [];
      t.rows.forEach(function (r) { at[r['單號']] = r; });
      d.phones.rows.forEach(function (x) {
        const r = at[x[0]]; if (!r) return;
        if (r['電話'] === PHONE_GONE) r['電話'] = x[1];
        if (r['歸還人電話'] === PHONE_GONE) r['歸還人電話'] = x[2];
        back.push(r);
      });
      putMany_(t, back);
      props_().setProperty('PHNEXT', d.phones.next);
      c.remove(key);
      log_(me.name, '復原', '', '舊借用單電話 ' + back.length + ' 張');
      return { ok: true };
    }
    const lt = d.loans || d.gone || d.made ? tbl_(SH.LOAN) : null, ut = d.units ? tbl_(SH.UNIT) : null, at = d.apps ? tbl_(SH.APP) : null;
    const findBy = function (t, k, v) { return t.rows.filter(function (x) { return x[k] === v; })[0]; };
    // 先全部檢查，再一起寫回
    const made = d.made ? findBy(lt, '單號', d.made['單號']) : null;
    if (d.made && (!made || !same_(rowSnap_(SH.LOAN, made), d.made))) throw new Error('借用單 ' + d.made['單號'] + ' 之後已經取件或修改過，無法復原，請直接修改資料。');
    (d.loans || []).forEach(function (p) {
      const r = findBy(lt, '單號', p.before['單號']);
      if (!r || !same_(snap_(r), p.after)) throw new Error('借用單 ' + p.before['單號'] + ' 之後又被修改過，無法復原，請直接修改資料。');
    });
    (d.units || []).forEach(function (p) {
      const r = findBy(ut, '編號', p.before['編號']);
      if (!r || !same_(snap_(r), p.after)) throw new Error('器材 ' + p.before['編號'] + ' 之後又被修改過，無法復原，請直接修改資料。');
    });
    (d.apps || []).forEach(function (a) {
      if (findBy(at, '單號', a['單號'])) throw new Error('申請 ' + a['單號'] + ' 已經存在，不需要復原。');
    });
    (d.gone || []).forEach(function (a) {
      if (findBy(lt, '單號', a['單號'])) throw new Error('借用單 ' + a['單號'] + ' 已經存在，不需要復原。');
    });
    // 刪掉的單要放回來，單上的器材必須還在，不然會指到不存在的器材
    if ((d.gone || []).length || (d.apps || []).length) {
      const have = {}, hu = {};
      tbl_(SH.ITEM, true).rows.forEach(function (y) { have[y['代號']] = true; }); tbl_(SH.UNIT).rows.forEach(function (y) { hu[y['編號']] = true; });
      (d.gone || []).concat(d.apps || []).forEach(function (a) {
        const miss = [];
        parseJ_(a['器材'], []).forEach(function (x) { if (!have[x.c]) miss.push(x.n || x.c); else (x.u || []).forEach(function (u) { if (!hu[u]) miss.push(u); }); });
        parseJ_(a['借出明細'], []).forEach(function (x) { if (!hu[x.u] && miss.indexOf(x.u) < 0) miss.push(x.u); });
        if (miss.length) throw new Error('無法復原 ' + a['單號'] + '：' + miss.join('、') + ' 已經從器材管理刪除。請先復原刪除的器材，再復原這張單。');
      });
    }
    // 這段時間器材可能又給了別張單：復原後會重複占用就不復原
    (d.loans || []).concat((d.gone || []).map(function (a) { return { before: a, after: null }; })).forEach(function (p) {
      const b = p.before, st = b['狀態'], id = b['單號'];
      let mine = [], taken = {};
      if (st === '借出中' || st === '部分歸還') {
        const ret = {}; parseJ_(b['歸還明細'], []).forEach(function (x) { ret[x.u] = true; });
        mine = parseJ_(b['借出明細'], []).map(function (x) { return x.u; }).filter(function (u) { return !ret[u]; });
        taken = outUnits_(lt.rows, id);
      } else if (st === '預訂' && (!p.after || ACTIVE.indexOf(p.after['狀態']) < 0)) {
        parseJ_(b['器材'], []).forEach(function (x) { mine = mine.concat(x.u || []); });
        if (mine.length) taken = unitBusy_(d_(b['借用日']), d_(b['歸還日']), id);
      }
      const hit = mine.filter(function (u) { return taken[u]; });
      if (hit.length) throw new Error('無法復原 ' + id + '：' + hit.map(function (u) { return u + (st === '預訂' ? ' ' + taken[u] : ' 已經借給 ' + taken[u]); }).join('、') + '。');
    });
    const lrows = (d.loans || []).map(function (p) { const r = findBy(lt, '單號', p.before['單號']); Object.keys(p.before).forEach(function (k) { r[k] = p.before[k]; }); return r; });
    if (lrows.length) putMany_(lt, lrows);
    (d.units || []).forEach(function (p) { const r = findBy(ut, '編號', p.before['編號']); Object.keys(p.before).forEach(function (k) { r[k] = p.before[k]; }); put_(ut, r); });
    if (made) delRows_(lt, [made]);   // 申請放回待處理，轉出來的單拿掉
    (d.apps || []).forEach(function (a) { add_(at, snap_(a)); });
    (d.gone || []).forEach(function (a) { add_(lt, snap_(a)); });
    c.remove(key);
    if (d.units) clearCache_();
    log_(me.name, '復原', (d.loans || []).map(function (p) { return p.before['單號']; }).concat((d.apps || []).concat(d.gone || []).map(function (a) { return a['單號']; })).join('、'), '');
    return { ok: true };
  });
}

/* ===================== 後台：借用單 ===================== */

function admBook(token, f, force) {
  const me = auth_(token, 'booking');
  const form = checkForm_(f, true);
  return withLock_(function () {
    unitsCheck_(form, '');
    if (!force) { const short = shortage_(form); if (short.length) return { need: true, shortage: short }; }
    const id = createLoan_(form, '代填', me, '', today_());
    log_(me.name, '代填預訂', id, summary_(form.items));
    return { ok: true, id: id, applyDate: today_(), term: termOf_(form.start) };
  });
}

function admLoan(token, id) {
  const me = auth_(token);
  if (!me.can.pickup && !me.can.loans && !me.can.home) throw new Error('沒有權限。');
  const l = findLoan_(id);
  const out = loanOut_(l.row);
  out.term = termOf_(out.start);
  if (!me.can.phone && !me.can.pickup) { out.phone = mask_(out.phone); out.returnerTel = mask_(out.returnerTel); }
  // 可選的器材單位
  const units = tbl_(SH.UNIT).rows;
  const outNow = outUnits_(l.t.rows, out.id);
  const codes = {};
  out.items.forEach(function (x) { codes[x.c] = true; });
  out.outs.forEach(function (x) { codes[x.c] = true; });
  const held = out.status === '預訂' && out.start && out.end ? unitBusy_(out.start, out.end, out.id, true) : {};
  out.units = units.filter(function (u) { return codes[u['器材代號']]; }).map(function (u) {
    return { u: u['編號'], c: u['器材代號'], prop: u['財產編號'], model: u['型號'] || '', brand: u['廠牌'] || '', state: u['狀態'], out: !!outNow[u['編號']], held: held[u['編號']] || '' };
  });
  const items = {};
  tbl_(SH.ITEM, true).rows.forEach(function (x) { if (codes[x['代號']]) items[x['代號']] = { name: x['名稱'], acc: splitList_(x['附帶配件']) }; });
  out.itemInfo = items;
  out.exCommon = exCommon_();
  return out;
}

function exClean_(v) { return (Array.isArray(v) ? v : splitList_(v)).map(function (x) { return clip_(x, 30).replace(/[、,，\n]/g, ' ').trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 30); }
function exCommon_() { const v = getSettings_()['常用加借配件']; return exClean_(v == null ? SET_DEFS.filter(function (x) { return x[0] === '常用加借配件'; })[0][1] : v); }
// 加借配件頁：清單、目前各借出幾個、取件時自行輸入過的（只有名稱和數量，沒有借用人資料）
function admExtras(token) {
  auth_(token, 'settings');
  const list = exCommon_(), out = {}, used = {}, own = {};
  tbl_(SH.ITEM, true).rows.forEach(function (x) { splitList_(x['附帶配件']).forEach(function (a) { own[a.replace(/\s*[×xX*]\s*\d+\s*$/, '')] = true; }); });
  tbl_(SH.LOAN).rows.forEach(function (r) {
    if (!r['加借配件'] || r['狀態'] === '已取消') return;
    parseJ_(r['加借配件'], []).forEach(function (x) {
      const left = extraLeft_(x);
      if (left && openLoan_(r)) out[x.n] = (out[x.n] || 0) + left;
      used[x.n] = (used[x.n] || 0) + x.q;
    });
  });
  const typed = Object.keys(used).filter(function (n) { return list.indexOf(n) < 0 && !own[n]; }).map(function (n) { return { n: n, q: used[n] }; }).sort(function (a, b) { return b.q - a.q; }).slice(0, 12);
  return { list: list, out: out, typed: typed };
}

// 加借配件（電池、線材…）：[{n 名稱, q 數量, back:[{q, ok, date, time, by}]}]
function extras_(v) {
  const out = [];
  (Array.isArray(v) ? v : []).forEach(function (x) {
    const n = clip_(x && x.n, 30).replace(/[、,，]/g, ' ').trim(), q = Math.floor(Number(x && x.q));
    if (!n || !(q >= 1)) return;
    const o = out.filter(function (y) { return y.n === n; })[0];
    if (o) o.q = Math.min(99, o.q + q); else if (out.length < 20) out.push({ n: n, q: Math.min(99, q), back: [] });
  });
  return out;
}
function extraLeft_(x) { return Math.max(0, x.q - (x.back || []).reduce(function (s, b) { return s + b.q; }, 0)); }
// 試算表還沒有新欄位時自動補上（不用重新執行初始化）
function ensureCols_(name) {
  const t = tbl_(name), miss = HEAD[name].filter(function (h) { return t.head.indexOf(h) < 0; });
  if (!miss.length) return;
  const sh = t.sh, at = sh.getLastColumn();
  try { if (sh.getMaxColumns() < at + miss.length) sh.insertColumnsAfter(sh.getMaxColumns(), at + miss.length - sh.getMaxColumns()); } catch (e) {}
  sh.getRange(1, at + 1, 1, miss.length).setValues([miss]);
  sh.getRange(2, at + 1, Math.max(1, sh.getMaxRows() - 1), miss.length).setNumberFormat('@');
  delete MEMO_[name]; delete MEMO_[name + '#lite'];
  changed_(name);
}

function admPickup(token, id, d) {
  const me = auth_(token, 'pickup');
  d = d || {};
  const ex = extras_(d.extras);
  return withLock_(function () {
    if (ex.length) ensureCols_(SH.LOAN);
    const l = findLoan_(id);
    const row = l.row;
    if (row['狀態'] !== '預訂') throw new Error('這張單目前是「' + row['狀態'] + '」，不能再取件。');
    const before = snap_(row);
    const picks = (d.units || []).map(function (p) { return { u: clip_(p.u, 20), acc: (p.acc || []).map(function (a) { return clip_(a, 30); }).slice(0, 20) }; })
      .filter(function (p, i, a) { return a.findIndex(function (q) { return q.u === p.u; }) === i; });   // 同一台只算一次
    if (!picks.length) throw new Error('請至少勾選一台要借出的器材。');
    const units = {};
    tbl_(SH.UNIT).rows.forEach(function (u) { units[u['編號']] = u; });
    const busy = outUnits_(l.t.rows, row['單號']);
    const lock = {}; let locked = false;
    parseJ_(row['器材'], []).forEach(function (x) { (x.u || []).forEach(function (v) { lock[v] = true; locked = true; }); });
    const held = unitBusy_(d_(row['借用日']), d_(row['歸還日']), row['單號'], true);
    picks.forEach(function (p) {
      const u = units[p.u];
      if (!u) throw new Error('找不到器材編號 ' + p.u + '。');
      if (locked && !lock[p.u]) throw new Error('這張單指定借 ' + Object.keys(lock).join('、') + '，不能換成 ' + p.u + '。要換請先修改預訂內容。');
      if (!locked && held[p.u]) throw new Error(p.u + ' ' + held[p.u] + '，請換一台。');
      if (!lendable_(u['狀態'], true)) throw new Error(p.u + ' 目前是「' + u['狀態'] + '」，不能借出。');
      if (busy[p.u]) throw new Error(p.u + ' 已經借給 ' + busy[p.u] + '，還沒歸還。');
      p.c = u['器材代號'];
    });
    row['借出明細'] = JSON.stringify(picks);
    if (ex.length) row['加借配件'] = JSON.stringify(ex);
    row['借出時間'] = now_();
    row['借出同仁'] = me.name;
    row['分機'] = clip_(d.ext, 20);
    row['抵押證件'] = clip_(d.deposit, 20);
    row['狀態'] = '借出中';
    row['更新時間'] = now_();
    put_(l.t, row);
    log_(me.name, '取件借出', row['單號'], picks.map(function (p) { return p.u; }).join('、') + (ex.length ? '；加借 ' + ex.map(function (x) { return x.n + '×' + x.q; }).join('、') : ''));
    return { ok: true, undo: undoSave_(me, 'pickup', { loans: [{ before: before, after: snap_(row) }] }) };
  });
}

function admReturn(token, id, d) {
  const me = auth_(token, 'pickup');
  d = d || {};
  return withLock_(function () {
    const l = findLoan_(id);
    const row = l.row;
    if (row['狀態'] !== '借出中' && row['狀態'] !== '部分歸還') throw new Error('這張單目前是「' + row['狀態'] + '」，不能點收。');
    const outs = parseJ_(row['借出明細'], []);
    const rets = parseJ_(row['歸還明細'], []);
    const done = {}; rets.forEach(function (r) { done[r.u] = true; });
    const before = snap_(row), unitBefore = [], unitAfter = [];
    const date = d_(d.date) || today_();
    // 歸還時間：同仁填的時間（HH:mm），沒填就用現在的時間
    if (date > today_()) throw new Error('歸還日期不能是未來的日期。');
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.time || '')) ? String(d.time) : now_().slice(11, 16);
    const list = (d.items || []).filter(function (x) {
      if (!outs.some(function (o) { return o.u === x.u; }) || done[x.u]) return false;
      done[x.u] = true; return true;   // 同一台只點收一次
    });
    // 加借配件：這次歸還幾個、或回報遺失/損壞幾個；沒還的會留在單上
    const extras = parseJ_(row['加借配件'], []), exLog = [];
    (Array.isArray(d.extras) ? d.extras : []).forEach(function (x) {
      const e = extras.filter(function (y) { return y.n === String(x.n); })[0];
      const q = e ? Math.min(extraLeft_(e), Math.floor(Number(x.q)) || 0) : 0;
      if (q < 1) return;
      const ok = x.ok !== false;
      if (!ok && !me.can.abnormal) throw new Error('你沒有「標記器材異常」的權限，請洽管理員。');
      (e.back = e.back || []).push({ q: q, ok: ok, date: date, time: time, at: now_(), by: me.name });
      exLog.push(e.n + '×' + q + (ok ? '' : '（遺失/損壞）'));
    });
    if (!list.length && !exLog.length) throw new Error('請勾選要點收的器材或加借配件。');
    const ut = tbl_(SH.UNIT);
    list.forEach(function (x) {
      const ok = x.ok !== false;
      if (!ok && !me.can.abnormal) throw new Error('你沒有「標記器材異常」的權限，請洽管理員。');
      const note = clip_(x.note, 200);
      if (!ok && !note) throw new Error(x.u + ' 標記異常，請填寫異常說明。');
      rets.push({ u: x.u, ok: ok, note: note, acc: (x.acc || []).map(function (a) { return clip_(a, 30); }), date: date, time: time, at: now_(), by: me.name });
      if (!ok) {
        const u = ut.rows.filter(function (r) { return r['編號'] === x.u; })[0];
        if (u) { unitBefore.push(snap_(u)); u['狀態'] = '維修中'; u['備註'] = clip_((date + ' ' + row['單號'] + '：' + note + '　' + (u['備註'] || '')), 300); put_(ut, u); unitAfter.push(snap_(u)); }
      }
    });
    const all = outs.every(function (o) { return rets.some(function (r) { return r.u === o.u; }); }) && extras.every(function (x) { return !extraLeft_(x); });
    if (exLog.length) row['加借配件'] = JSON.stringify(extras);
    row['歸還明細'] = JSON.stringify(rets);
    row['歸還日期'] = date;
    row['歸還人'] = clip_(d.returner, 30) || row['歸還人'] || '';
    row['歸還人電話'] = clip_(d.tel, 30) || row['歸還人電話'] || '';
    row['收件同仁'] = me.name;
    if (d.depositBack) row['證件歸還'] = '是';
    row['狀態'] = all && !depOwe_(row) ? endState_(rets, extras) : '部分歸還';
    row['更新時間'] = now_();
    put_(l.t, row);
    clearCache_();
    log_(me.name, '歸還點收', row['單號'], list.map(function (x) { return x.u + (x.ok === false ? '（異常）' : ''); }).concat(exLog).join('、'));
    const un = {}, gone = {}; unitAfter.forEach(function (u) { un[u['編號']] = true; gone[u['器材代號']] = 0; });   // 標成異常的已經是維修中，不用再扣
    return { ok: true, status: row['狀態'], hit: unitAfter.length ? impact_(un, gone) : [], undo: undoSave_(me, 'pickup', { loans: [{ before: before, after: snap_(row) }], units: unitBefore.map(function (b, i) { return { before: b, after: unitAfter[i] }; }) }) };
  });
}

// 收了抵押證件、還沒還給借用人
function depOwe_(r) { return !!r['抵押證件'] && r['抵押證件'] !== '無' && r['證件歸還'] !== '是'; }
// 這一台點收時少了隨附配件，還沒補齊也還沒結案
function accOwe_(x) { return !x.set && String(x.note || '').indexOf(OWE) >= 0; }
// 借用單的狀態。以前少配件的單會直接存成「已歸還」，這裡一樣當成「歸還異常」，試算表的紀錄不用改
function loanSt_(r) { return r['狀態'] === '已歸還' && String(r['歸還明細'] || '').indexOf(OWE) >= 0 && parseJ_(r['歸還明細'], []).some(accOwe_) ? '歸還異常' : r['狀態']; }
// 東西都還完後的狀態：有損壞、遺失，或少了配件，就是「歸還異常」
function endState_(rets, extras) { return rets.some(function (r) { return !r.ok || accOwe_(r); }) || extras.some(function (x) { return (x.back || []).some(function (b) { return !b.ok; }); }) ? '歸還異常' : '已歸還'; }

// 後來補還了。what：acc 少的配件；dep 抵押證件（器材都還了、只差證件的單，這時才結案）
function admLoanSettle(token, id, what) {
  const me = auth_(token, 'pickup');
  return withLock_(function () {
    const l = findLoan_(id), row = l.row, o = loanOut_(row), before = snap_(row), acc = what !== 'dep' && o.oweAcc, dep = what !== 'acc' && o.oweDep;
    if (!acc && !dep) throw new Error('這張單沒有還沒還的' + (what === 'dep' ? '證件' : what === 'acc' ? '配件' : '配件或證件') + '，可能已經有人處理了。');
    const owe = o.owe.filter(function (x) { return x === OWE_DEP ? dep : acc; }), rets = parseJ_(row['歸還明細'], []);
    if (acc) {
      rets.forEach(function (x) { if (accOwe_(x)) x.set = today_() + ' ' + me.name; });
      row['歸還明細'] = JSON.stringify(rets);
      if (row['狀態'] === '歸還異常') row['狀態'] = endState_(rets, parseJ_(row['加借配件'], []));   // 沒有其他異常就結案
    }
    if (dep) { row['證件歸還'] = '是'; if (o.only) row['狀態'] = endState_(rets, parseJ_(row['加借配件'], [])); }
    row['更新時間'] = now_();
    put_(l.t, row);
    log_(me.name, '配件或證件補齊', row['單號'], owe.join('；'));
    return { ok: true, status: loanSt_(row), undo: undoSave_(me, 'pickup', { loans: [{ before: before, after: snap_(row) }] }) };
  });
}

function admResolve(token, id) {
  const me = auth_(token, 'resolve');
  return withLock_(function () {
    const l = findLoan_(id);
    if (loanSt_(l.row) !== '歸還異常') throw new Error('只有「歸還異常」的單可以結案。');
    if (depOwe_(l.row)) throw new Error('抵押證件還沒還給借用人，先按「證件已歸還」再結案。');
    // 少的配件不再追（例如已賠償）：記下誰在哪天結案
    const rets = parseJ_(l.row['歸還明細'], []);
    if (rets.some(accOwe_)) { rets.forEach(function (x) { if (accOwe_(x)) { x.set = today_() + ' ' + me.name; x.fin = 1; } }); l.row['歸還明細'] = JSON.stringify(rets); }
    l.row['狀態'] = '已歸還'; l.row['更新時間'] = now_();
    put_(l.t, l.row);
    log_(me.name, '異常結案', l.row['單號'], '');
    return { ok: true };
  });
}

function admCancel(token, ids) {
  const me = auth_(token, 'edit');
  ids = (ids || []).map(String);
  return withLock_(function () {
    const t = tbl_(SH.LOAN);
    const list = t.rows.filter(function (r) { return ids.indexOf(r['單號']) >= 0 && r['狀態'] === '預訂'; });
    const pairs = list.map(function (r) { const b = snap_(r); r['狀態'] = '已取消'; r['更新時間'] = now_(); return { before: b, after: snap_(r) }; });
    putMany_(t, list);
    const n = list.length;
    log_(me.name, '取消預訂', list.map(function (r) { return r['單號']; }).join('、'), '');
    return { cancelled: n, undo: n ? undoSave_(me, 'edit', { loans: pairs }) : '' };
  });
}

// 刪除借用紀錄：只有最高管理員可以刪，任何狀態都能刪（15 分鐘內可以復原）
function admLoanDelete(token, ids) {
  const me = auth_(token);
  if (me.u['角色'] !== '最高管理員') throw new Error('只有最高管理員可以刪除借用紀錄。');
  ids = (ids || []).map(String);
  return withLock_(function () {
    const t = tbl_(SH.LOAN);
    const rows = t.rows.filter(function (r) { return ids.indexOf(r['單號']) >= 0; });
    if (!rows.length) throw new Error('找不到要刪除的借用單。');
    const undo = undoSave_(me, '', { gone: rows.map(snap_) });
    delRows_(t, rows);
    log_(me.name, '刪除借用紀錄', rows.map(function (r) { return r['單號']; }).join('、'), '');
    return { deleted: rows.length, undo: undo };
  });
}

function admLoanUpdate(token, id, f, force) {
  const me = auth_(token, 'edit');
  return withLock_(function () {
    const l = findLoan_(id);
    // 修改預訂時，原本就在單上的下架器材可以保留
    const form = checkForm_(f, true, parseJ_(l.row['器材'], []).map(function (x) { return x.c; }));
    if (l.row['狀態'] !== '預訂') throw new Error('只有「預訂」的單可以修改內容。');
    unitsCheck_(form, l.row['單號']);
    if (!force) { const short = shortage_(form, l.row['單號']); if (short.length) return { need: true, shortage: short }; }
    const r = l.row;
    if (clip_(f.dept, 40) !== r['單位']) r['單位'] = form.dept;   // 單位沒改就保留原本寫的
    r['申請人'] = form.name; r['電話'] = form.phone; r['使用地點'] = form.place;
    r['借用日'] = form.start; r['歸還日'] = form.end; r['器材'] = JSON.stringify(form.items); r['器材摘要'] = summary_(form.items);
    r['備註'] = form.note; r['更新時間'] = now_();
    put_(l.t, r);
    log_(me.name, '修改預訂', r['單號'], summary_(form.items));
    return { ok: true, id: r['單號'] };
  });
}

// 任何狀態的單都能改申請人資料、借用期間、備註（器材明細不動）；回傳復原代碼
function admLoanInfo(token, id, f, force) {
  const me = auth_(token, 'edit');
  f = f || {};
  return withLock_(function () {
    const l = findLoan_(id), r = l.row, st = r['狀態'];
    const x = { name: clip_(f.name, 30), dept: clip_(f.dept, 40), phone: clip_(f.phone, 30), place: clip_(f.place, 40), start: d_(f.start), end: d_(f.end), note: clip_(f.note, 300) };
    // 看不到完整電話的帳號、或電話沒改：保留原本的
    if (x.phone === mask_(r['電話'])) x.phone = r['電話'];
    if (!x.name || !x.dept || !x.phone || !x.place) throw new Error('請填寫申請人、單位、電話與使用地點。');
    if (x.name !== r['申請人'] && nameErr_(x.name)) throw new Error(nameErr_(x.name));
    if (x.phone !== r['電話'] && !phoneOk_(x.phone)) throw new Error('聯絡電話格式不正確：請填手機（09 開頭 10 碼）、含區碼的市話，或勾選「校內分機」填 4 位數。');
    if (!x.start || !x.end) throw new Error('請選擇借用與歸還日期。');
    if (x.end < x.start) throw new Error('歸還日期不能早於借用日期。');
    if (addDays_(x.start, 366) < x.end) throw new Error('借用期間太長，請洽中心。');
    // 還占用器材的單改了期間：看看會不會撞到別人的預訂
    if (!force && ACTIVE.indexOf(st) >= 0 && (x.start !== d_(r['借用日']) || x.end !== d_(r['歸還日']))) {
      const hit = clash_(r, x.start, x.end);
      if (hit.length) return { need: true, shortage: hit };
    }
    const b = snap_(r);
    if (x.dept !== r['單位']) r['單位'] = deptName_(x.dept);
    r['申請人'] = x.name; r['電話'] = x.phone; r['使用地點'] = x.place;
    r['借用日'] = x.start; r['歸還日'] = x.end; r['備註'] = x.note; r['更新時間'] = now_();
    put_(l.t, r);
    log_(me.name, '修改借用單資料', r['單號'], st + '；' + x.start + '～' + x.end);
    return { ok: true, undo: undoSave_(me, 'edit', { loans: [{ before: b, after: snap_(r) }] }) };
  });
}
// 這張單在這段期間會撞到誰：指定的編號被占用，或數量不夠
function clash_(r, start, end) {
  const id = r['單號'], out = [], busy = unitBusy_(start, end, id);
  const st = r['狀態'], items = parseJ_(r['器材'], []);
  let units = [];
  if (st === '借出中' || st === '部分歸還') {
    const ret = {}; parseJ_(r['歸還明細'], []).forEach(function (x) { ret[x.u] = true; });
    units = parseJ_(r['借出明細'], []).map(function (x) { return x.u; }).filter(function (u) { return !ret[u]; });
  } else {
    items.forEach(function (x) { units = units.concat(x.u || []); });
    shortage_({ start: start, end: end, items: items.filter(function (x) { return !(x.u && x.u.length); }) }, id).forEach(function (t) { out.push(t); });
  }
  units.forEach(function (u) { if (busy[u]) out.push(u + '：' + busy[u]); });
  return out;
}
// 已取消的單恢復成「預訂」，之後可以照常修改器材、取件
function admLoanRestore(token, id, force) {
  const me = auth_(token, 'edit');
  return withLock_(function () {
    const l = findLoan_(id), r = l.row;
    if (r['狀態'] !== '已取消') throw new Error('只有「已取消」的單可以恢復。');
    if (!force) { const hit = clash_(r, d_(r['借用日']), d_(r['歸還日'])); if (hit.length) return { need: true, shortage: hit }; }
    const b = snap_(r);
    r['狀態'] = '預訂'; r['更新時間'] = now_();
    put_(l.t, r);
    log_(me.name, '恢復預訂', r['單號'], '');
    return { ok: true, undo: undoSave_(me, 'edit', { loans: [{ before: b, after: snap_(r) }] }) };
  });
}

// 還沒結案：預訂、借出中、部分歸還、歸還異常
function openLoan_(r) { return ACTIVE.indexOf(r['狀態']) >= 0 || loanSt_(r) === '歸還異常'; }
const RECENT_MONTHS = 6;
// 平常只傳近 6 個月和還沒結案的，資料再多也不會變慢；range 給 'all' 才傳全部
function admLoans(token, range) {
  const me = auth_(token, 'loans');
  const all = tbl_(SH.LOAN).rows, cut = addMonths_(today_(), -RECENT_MONTHS);
  const list = range === 'all' ? all : all.filter(function (r) { return openLoan_(r) || d_(r['歸還日']) >= cut || d_(r['借用日']) >= cut || d_(r['歸還日期']) >= cut || String(r['建立時間']).slice(0, 10) >= cut; });
  const rows = list.map(loanOut_).sort(function (a, b) { return a.created < b.created ? 1 : -1; });
  return maskPhones_({ loans: rows, older: all.length - list.length, since: cut, today: today_(), canExport: !!me.can.export }, me, ['loans']);
}

/* 舊借用單的電話：定期提醒，由最高管理員決定要不要清除（只清電話，其他內容和統計不受影響） */
const PHONE_GONE = '已清除';
function phoneAdmin_(me) { return !!(me.can.settings && me.can.phone); }
function oldPhoneMonths_() { return num_(getSettings_()['電話清理提醒'], 12) || 12; }
function oldPhones_() {
  const cut = addMonths_(today_(), -oldPhoneMonths_()), has = function (v) { return v && v !== PHONE_GONE; };
  return tbl_(SH.LOAN).rows.filter(function (r) {
    if (openLoan_(r) || !(has(r['電話']) || has(r['歸還人電話']))) return false;
    const end = r['狀態'] === '已歸還' && d_(r['歸還日期']) || d_(r['歸還日']);
    return end && end < cut;
  });
}
function admPhoneOld(token) {
  const me = auth_(token, 'settings');
  if (!phoneAdmin_(me)) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  return { months: oldPhoneMonths_(), list: oldPhones_().map(function (r) { return [r['單號'], r['申請人'], r['單位'], r['狀態'] === '已歸還' && d_(r['歸還日期']) || d_(r['歸還日'])]; })
    .sort(function (a, b) { return a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : 0; }) };
}
// ids：要清除電話的單號；空的代表先全部保留。兩種都會等下一個週期再提醒
function admPhoneClear(token, ids) {
  const me = auth_(token, 'settings');
  if (!phoneAdmin_(me)) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  const want = {}; (Array.isArray(ids) ? ids : []).forEach(function (x) { want[String(x)] = true; });
  return withLock_(function () {
    const p = props_(), prev = p.getProperty('PHNEXT') || '', next = addMonths_(today_(), oldPhoneMonths_());
    // 只動真的超過期限、已結案的單
    const rows = oldPhones_().filter(function (r) { return want[r['單號']]; });
    const undo = undoSave_(me, 'settings', { phones: { rows: rows.map(function (r) { return [r['單號'], r['電話'], r['歸還人電話']]; }), next: prev } });
    rows.forEach(function (r) { if (r['電話']) r['電話'] = PHONE_GONE; if (r['歸還人電話']) r['歸還人電話'] = PHONE_GONE; });
    putMany_(tbl_(SH.LOAN), rows);
    p.setProperty('PHNEXT', next);
    log_(me.name, rows.length ? '清除舊借用單電話' : '舊借用單電話先保留', '', rows.length ? rows.length + ' 張' : '下次提醒 ' + next);
    return { ok: true, n: rows.length, next: next, undo: undo };
  });
}

/* ===================== 後台：器材管理 ===================== */

function admItems(token) {
  auth_(token, 'items');
  const units = tbl_(SH.UNIT).rows.slice().sort(function (a, b) { return a['編號'] < b['編號'] ? -1 : a['編號'] > b['編號'] ? 1 : 0; });   // 復原的器材會補在分頁最後面，所以要排過
  const busy = outUnits_(tbl_(SH.LOAN).rows, '');
  return {
    items: tbl_(SH.ITEM, true).rows.filter(function (x) { return x['代號']; }).sort(function (a, b) { return (Number(a['排序']) || 999) - (Number(b['排序']) || 999); }).map(function (x) {
      const o = itemOut_(x); o.show = x['顯示'] !== '否'; o.order = x['排序']; o.v = itemSig_(x); return o;
    }),
    units: units.map(function (u) {
      return { u: u['編號'], c: u['器材代號'], prop: u['財產編號'], model: u['型號'] || '', brand: u['廠牌'] || '', state: unitState_(u['狀態']), place: u['存放位置'], check: u['最後盤點'], result: u['盤點結果'], note: u['備註'], out: busy[u['編號']] || '', v: unitSig_(u) };
    }),
    cats: CATS, states: UNIT_STATES
  };
}

function admItemSave(token, x, isNew) {
  const me = auth_(token, 'items');
  x = x || {};
  const code = clip_(x.code, 10).toUpperCase();
  if (!/^[A-Z0-9]{1,10}$/.test(code)) throw new Error('代號只能用英文和數字，例如 B11。');
  const name = clip_(x.name, 60);
  if (!name) throw new Error('請填寫器材名稱。');
  return withLock_(function () {
    const t = tbl_(SH.ITEM, true);
    let r = t.rows.filter(function (y) { return y['代號'] === code; })[0];
    if (isNew && r) throw new Error('代號 ' + code + ' 已經有人用了。');
    if (!isNew && !r) throw new Error('找不到這項器材。');
    if (!isNew) stale_(x.v, itemSig_(r));
    const o = r || { '照片': '' };
    if (!x.relOk) {
      const had = splitList_(r ? r['常一起借'] : '').map(function (c) { return c.toUpperCase(); });
      const add = splitList_(joinList_(x.rel, 10).toUpperCase()).filter(function (c) { return had.indexOf(c) < 0; });
      if (add.indexOf(code) >= 0) throw new Error('「常一起借」不用填自己的代號（' + code + '）。');
      const none = add.filter(function (c) { return !t.rows.some(function (y) { return y['代號'] === c; }); });
      if (none.length) throw new Error('「常一起借」找不到這個代號：' + none.join('、') + '。請確認後再儲存。');
    }
    o['代號'] = code; o['類別'] = CATS.indexOf(x.cat) >= 0 ? x.cat : CATS[0]; o['名稱'] = name;
    o['標籤'] = joinList_(x.tag, 8); o['附帶配件'] = accJoin_(x.acc); o['常一起借'] = joinList_(x.rel, 10).toUpperCase();
    o['說明'] = clip_(x.desc, 500); o['顯示'] = x.show === false ? '否' : '是'; o['排序'] = String(num_(x.order, t.rows.length + 1));
    const lim = String(x.limit == null ? '' : x.limit).trim();
    if (lim && !(Math.floor(Number(lim)) >= 1 && /^\d+$/.test(lim))) throw new Error('每單限借要填 1 以上的整數；不限制就留空。');
    o['每單限借'] = lim ? String(Math.floor(Number(lim))) : '';
    if (r) put_(t, o); else add_(t, o);
    clearCache_();
    log_(me.name, isNew ? '新增器材' : '修改器材', code, name);
    return { ok: true, v: itemSig_(o) };
  });
}

/* ---------- 器材照片（可以多張；第 1 張是封面，存在「器材」分頁，其他存在「器材照片」分頁） ---------- */
function photoOk_(u) {
  u = String(u || '');
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u)) throw new Error('照片格式不正確，請用 PNG 或 JPG。');
  if (u.length > 45000) throw new Error('照片太大，請換一張比較小的照片。');
  return u;
}
function photoList_(code) {
  const it = tbl_(SH.ITEM).rows.filter(function (y) { return y['代號'] === String(code); })[0];
  if (!it) throw new Error('找不到這項器材。');
  const extras = tbl_(SH.PHOTO).rows.filter(function (r) { return r['代號'] === it['代號']; })
    .sort(function (a, b) { return num_(a['排序'], 0) - num_(b['排序'], 0); });
  const list = (it['照片'] ? [{ id: 'c', src: it['照片'] }] : []).concat(extras.map(function (r) { return { id: r['編號'], src: r['照片'] }; }));
  return { it: it, extras: extras, list: list };
}
// 管理頁：這項器材的所有照片
function admPhotos(token, code) {
  auth_(token, 'items');
  return { list: photoList_(code).list };
}
// 設定照片的順序與內容：want = [{id}（原有的）或 {src}（新上傳的）]，第一張是封面
function admPhotoSet(token, code, want) {
  const me = auth_(token, 'items');
  want = (want || []).slice(0, 200);
  return withLock_(function () {
    const P = photoList_(code), by = {};
    P.list.forEach(function (x) { by[x.id] = x.src; });
    const next = want.map(function (w) {
      if (w && w.id && by[w.id] != null) return { id: w.id, src: by[w.id] };
      if (w && w.src) return { id: '', src: photoOk_(w.src) };
      throw new Error('照片資料不正確，請重新整理後再試。');
    });
    // 記下修改前的樣子，給「復原」用
    const undo = 'pu_' + Utilities.getUuid().replace(/-/g, '');
    bigPut_(undo, { by: me.u['帳號'], code: P.it['代號'], srcs: P.list.map(function (x) { return x.src; }) }, UNDO_SEC);
    writePhotos_(P, next);
    log_(me.name, '修改照片', P.it['代號'], next.length + ' 張');
    return { ok: true, undo: undo };
  });
}
function admPhotoUndo(token, key) {
  const me = auth_(token, 'items');
  if (!/^pu_[0-9a-f]{32}$/.test(String(key))) throw new Error('這個動作不能復原。');
  return withLock_(function () {
    const u = bigGet_(String(key));
    if (!u || u.by !== me.u['帳號']) throw new Error('已超過可以復原的時間（15 分鐘）。');
    writePhotos_(photoList_(u.code), u.srcs.map(function (x) { return { id: '', src: x }; }));
    cache_().remove(String(key));
    return { ok: true };
  });
}
function writePhotos_(P, next) {
  const ti = tbl_(SH.ITEM);
  const it = ti.rows.filter(function (y) { return y['代號'] === P.it['代號']; })[0];
  it['照片'] = next.length ? next[0].src : '';
  put_(ti, it);
  const tp = tbl_(SH.PHOTO), rest = next.slice(1);
  const old = tp.rows.filter(function (r) { return r['代號'] === it['代號']; });
  // 原有的列直接改內容，不夠再新增、多的刪掉
  const upd = [];
  rest.forEach(function (x, i) {
    const id = x.id && x.id !== 'c' ? x.id : 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    if (i < old.length) { old[i]['編號'] = id; old[i]['排序'] = String(i + 1); old[i]['照片'] = x.src; upd.push(old[i]); }
    else add_(tp, { '代號': it['代號'], '編號': id, '排序': String(i + 1), '照片': x.src, '建立時間': now_() });
  });
  if (upd.length) putMany_(tp, upd);
  if (old.length > rest.length) delRows_(tp, old.slice(rest.length));
  VER_OF[SH.PHOTO] = 'v_photo'; changed_(SH.PHOTO); clearCache_();
}
// 申請頁：第 2 張以後的照片（器材頁輪播用）
function pubPhotosMore(code) {
  code = String(code || '');
  const cnt = tbl_(SH.PHOTO, true), mine = cnt.rows.filter(function (r) { return r['代號'] === code; });
  if (!mine.length) return [];
  const key = 'pm' + ver_('v_photo') + '_' + code;
  const hit = bigGet_(key);
  if (hit) return hit;
  // 只讀這項器材的那幾列（整張照片表很大）
  const ci = cnt.head.indexOf('代號'), pi = cnt.head.indexOf('照片');
  const out = mine.sort(function (a, b) { return num_(a['排序'], 0) - num_(b['排序'], 0); }).map(function (r) {
    const v = cnt.sh.getRange(r._r, 1, 1, cnt.head.length).getValues()[0];
    return String(v[ci]) === code ? String(v[pi]) : '';
  }).filter(String);
  bigPut_(key, out, 21600);
  return out;
}

function admUnitSave(token, x, isNew) {
  const me = auth_(token, 'items');
  x = x || {};
  const id = clip_(x.u, 20).toUpperCase();
  if (!/^[A-Z0-9-]{1,20}$/.test(id)) throw new Error('編號只能用英文、數字和減號，例如 B6-06。');
  return withLock_(function () {
    const items = tbl_(SH.ITEM, true).rows.map(function (y) { return y['代號']; });
    const t = tbl_(SH.UNIT);
    let r = t.rows.filter(function (y) { return y['編號'] === id; })[0];
    if (isNew && r) throw new Error('編號 ' + id + ' 已經存在。');
    if (!isNew && !r) throw new Error('找不到這台器材。');
    if (!isNew) stale_(x.v, unitSig_(r), id);
    const o = r || {};
    o['編號'] = id;
    if (isNew) { if (items.indexOf(x.c) < 0) throw new Error('找不到器材代號。'); o['器材代號'] = x.c; }
    o['財產編號'] = clip_(x.prop, 40); o['狀態'] = UNIT_STATES.indexOf(unitState_(x.state)) >= 0 ? unitState_(x.state) : '可借';
    o['存放位置'] = clip_(x.place, 40); o['備註'] = clip_(x.note, 300); o['型號'] = clip_(x.model, 60); o['廠牌'] = clip_(x.brand, 40);
    if (r) put_(t, o); else add_(t, o);
    clearCache_();
    log_(me.name, isNew ? '新增器材單位' : '修改器材單位', id, o['狀態']);
    return { ok: true, v: unitSig_(o) };
  });
}

// 盤點頁、器材管理：在表格裡直接改財產編號、存放位置、狀態，一次儲存
// list: [{u, prop?, place?, state?}]；回傳改之前的資料，給「復原」用
function admUnitsSave(token, list) {
  const me = auth_(token);
  if (!me.can.items && !me.can.inventory) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  list = (list || []).slice(0, 2000);
  return withLock_(function () {
    const t = tbl_(SH.UNIT);
    const by = {}; t.rows.forEach(function (r) { by[r['編號']] = r; });
    const done = [], prev = [];
    list.forEach(function (x) {
      const r = by[String(x.u)]; if (!r) return;
      if (x.state != null) x.state = unitState_(x.state);
      if (x.state != null && UNIT_STATES.indexOf(x.state) < 0) throw new Error(r['編號'] + ' 的狀態不正確：' + x.state);
      const col = { prop: '財產編號', model: '型號', brand: '廠牌', place: '存放位置', state: '狀態' };   // 只比對這次改的欄位
      if (x.was) Object.keys(col).forEach(function (k) { if (x.was[k] != null && x[k] != null && String(k === 'state' ? unitState_(r[col[k]]) : r[col[k]] || '') !== String(x.was[k])) throw new Error(r['編號'] + '：' + STALE); });
      prev.push({ u: r['編號'], prop: r['財產編號'] || '', model: r['型號'] || '', brand: r['廠牌'] || '', place: r['存放位置'] || '', state: unitState_(r['狀態']) });
      if (x.prop != null) r['財產編號'] = clip_(x.prop, 40);
      if (x.model != null) r['型號'] = clip_(x.model, 60);
      if (x.brand != null) r['廠牌'] = clip_(x.brand, 40);
      if (x.place != null) r['存放位置'] = clip_(x.place, 40);
      if (x.state != null) r['狀態'] = x.state;
      prev[prev.length - 1].v = unitSig_(r);
      done.push(r);
    });
    putMany_(t, done);
    clearCache_();
    log_(me.name, '修改器材單位', done.map(function (r) { return r['編號']; }).join('、'), '');
    return { saved: done.length, prev: prev };
  });
}

// 這幾台不能借之後，哪些預訂和待處理申請會受影響。un：不能借的編號；gone：每項器材還要再扣掉幾台
function impact_(un, gone) {
  const today = today_(), out = [];
  const see = function (r, app) {
    const a = d_(r['借用日']) < today ? today : d_(r['借用日']), b = d_(r['歸還日']), w = [];
    if (!a || !b || b < today) return;
    parseJ_(r['器材'], []).forEach(function (x) {
      if (gone[x.c] == null) return;
      const mine = (x.u || []).filter(function (u) { return un[u]; });
      if (mine.length) { w.push('指定 ' + mine.join('、')); return; }
      if (x.u && x.u.length) return;
      const av = availability_(a, b, r['單號'], true)[x.c], left = Math.max(0, (av ? av.avail : 0) - gone[x.c]);
      if (num_(x.q, 1) > left) w.push(x.n + ' 要 ' + x.q + ' 台，只剩 ' + left + ' 台');
    });
    if (w.length) out.push({ id: r['單號'], name: r['申請人'], dept: r['單位'], start: d_(r['借用日']), end: b, app: app, why: w.join('；') });
  };
  tbl_(SH.LOAN).rows.forEach(function (r) { if (r['狀態'] === '預訂') see(r, false); });
  liveApps_().forEach(function (r) { see(r, true); });
  return out.sort(byStart_).slice(0, 200);
}
// list：準備改狀態的 [{u, state}]（只查詢，不改資料）
function admUnitsImpact(token, list) {
  const me = auth_(token);
  if (!me.can.items && !me.can.inventory) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  const by = {}, un = {}, gone = {};
  tbl_(SH.UNIT).rows.forEach(function (r) { by[r['編號']] = r; });
  (Array.isArray(list) ? list : []).slice(0, 2000).forEach(function (x) {
    const r = by[String(x && x.u)];
    if (!r || x.state == null || lendable_(x.state, true) || !lendable_(r['狀態'], true) || un[r['編號']]) return;
    un[r['編號']] = true; gone[r['器材代號']] = (gone[r['器材代號']] || 0) + 1;
  });
  return { list: Object.keys(un).length ? impact_(un, gone) : [] };
}

function admUnitsState(token, ids, state) {
  const me = auth_(token, 'items');
  state = unitState_(state);
  if (UNIT_STATES.indexOf(state) < 0) throw new Error('狀態不正確。');
  ids = (ids || []).map(String);
  return withLock_(function () {
    const t = tbl_(SH.UNIT);
    const list = t.rows.filter(function (r) { return ids.indexOf(r['編號']) >= 0; });
    list.forEach(function (r) { r['狀態'] = state; });
    putMany_(t, list);
    const n = list.length;
    clearCache_();
    log_(me.name, '批次改狀態', ids.join('、'), state);
    return { changed: n };
  });
}

/* ===================== 後台：帳號與權限 ===================== */

function admUsers(token) {
  const me = auth_(token, 'users');
  return {
    users: tbl_(SH.USER).rows.map(function (u) { return { acc: u['帳號'], name: u['姓名'], role: u['角色'], state: u['狀態'], last: u['最後登入'], pic: picOf_(u['帳號']) }; }),
    perms: tbl_(SH.PERM).rows.map(function (p) { return { key: p['功能代碼'], label: (PERMS.filter(function (d) { return d[0] === p['功能代碼']; })[0] || [])[1] || p['功能'], admin: p['管理員'] === '是', staff: p['工讀生'] === '是' }; }),
    me: me.u['帳號'], roles: ROLES, pv: permSig_(), test: ENV_ ? null : testInfo_()
  };
}

function admUserUpdate(token, x) {
  const me = auth_(token, 'users');
  x = x || {};
  return withLock_(function () {
    const t = tbl_(SH.USER);
    const u = t.rows.filter(function (y) { return y['帳號'] === String(x.acc); })[0];
    if (!u) throw new Error('找不到這個帳號。');
    let pw = '';
    if (x.action === 'toggle') {
      if (u['帳號'] === me.u['帳號']) throw new Error('不能停用自己的帳號。');
      u['狀態'] = u['狀態'] === '停用' ? '啟用' : '停用';
    } else if (x.action === 'edit') {
      const name = clip_(x.name, 20);
      if (!name) throw new Error('請填寫姓名。');
      if (ROLES.indexOf(x.role) < 0) throw new Error('請選擇角色。');
      if (u['帳號'] === me.u['帳號'] && x.role !== '最高管理員') throw new Error('不能把自己改成其他角色，避免沒有人能管理帳號。');
      u['姓名'] = name; u['角色'] = x.role;
    }
    if (u['角色'] === '最高管理員' && u['狀態'] === '停用') throw new Error('最高管理員不能停用，請先改成其他角色。');
    put_(t, u);
    log_(me.name, '帳號：' + x.action, u['帳號'], '');
    return { ok: true, pw: pw };
  });
}

// 重設密碼：產生一組臨時密碼，只在這次顯示；對方登入後一定要換成自己的，舊的登入全部失效
function admUserReset(token, acc) {
  const me = auth_(token, 'users');
  if (String(acc) === me.u['帳號']) throw new Error('自己的密碼請由另一位最高管理員重設，或從試算表選單「3. 修改帳號密碼」設定。');
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const pw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8).slice(0, 8).map(function (b) { return abc.charAt((b & 255) % abc.length); }).join('');
  return withLock_(function () {
    const t = tbl_(SH.USER), u = t.rows.filter(function (y) { return y['帳號'] === String(acc); })[0];
    if (!u) throw new Error('找不到這個帳號。');
    setPw_(u, pw); u['需改密碼'] = '是'; u['錯誤次數'] = '0'; u['鎖定至'] = '';
    put_(t, u);
    log_(me.name, '重設密碼', u['帳號'], '');
    return { ok: true, pw: pw };
  });
}
function admPermsSave(token, list, base) {
  const me = auth_(token, 'users');
  withLock_(function () {
    stale_(base, permSig_());
    const t = tbl_(SH.PERM);
    const done = [];
    (list || []).forEach(function (p) {
      const r = t.rows.filter(function (y) { return y['功能代碼'] === p.key; })[0];
      if (r) { r['管理員'] = p.admin ? '是' : '否'; r['工讀生'] = p.staff ? '是' : '否'; done.push(r); }
    });
    putMany_(t, done);
    log_(me.name, '修改權限', '', '');
  });
  return { ok: true, v: permSig_() };
}

/* ===================== 避免兩人同時改，後存的蓋掉先存的 =====================
   讀取時附上內容的指紋，儲存時帶回來比對；不一樣代表中間有人改過，就不寫入。 */
const STALE = '這份資料剛剛有人改過。為了不蓋掉對方的內容，這次沒有變更。';
function sig_(v) {
  const s = JSON.stringify(v); let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) ^ c; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36);
}
function stale_(base, now, what) { if (base && String(base) !== now) throw new Error((what ? what + '：' : '') + STALE); }
function rowSig_(r, keys) { return sig_(keys.map(function (k) { return k === '狀態' ? unitState_(r[k]) : String(r[k] == null ? '' : r[k]); })); }
function itemSig_(r) { return rowSig_(r, ['類別', '名稱', '標籤', '附帶配件', '常一起借', '說明', '顯示', '排序', '每單限借']); }
function unitSig_(r) { return rowSig_(r, ['財產編號', '型號', '廠牌', '存放位置', '狀態', '備註']); }
function permSig_() { return sig_(tbl_(SH.PERM).rows.map(function (p) { return [p['功能代碼'], p['管理員'] === '是', p['工讀生'] === '是']; })); }
function termSig_() { return sig_([termList_(), closedList_().map(function (x) { return [x.note, x.dates]; }), getSettings_()['週末不開放借還'] !== '否']); }
function lookSig_() { const s = getSettings_(); return sig_([getLook_(), INFO_KEYS.map(function (k) { return s[k] || ''; })]); }

/* ===================== 後台：學期、不開放借用日、設定 ===================== */

function admTerms(token) {
  auth_(token, 'terms');
  return { terms: termList_(), closed: closedList_(), weekend: getSettings_()['週末不開放借還'] !== '否', v: termSig_() };
}

function admTermsSave(token, terms, closed, weekend, base) {
  const me = auth_(token, 'terms');
  const tl = (terms || []).map(function (x) {
    const y = clip_(x.year, 4), s = clip_(x.sem, 2), a = d_(x.start), b = d_(x.end);
    if (!/^\d{2,4}$/.test(y) || !/^[1-3]$/.test(s) || !a || !b || b < a) throw new Error('學期資料不完整或日期不正確：' + y + '-' + s);
    return [y, s, a, b];
  }).sort(function (p, q) { return p[2] < q[2] ? 1 : -1; });
  for (let i = 1; i < tl.length; i++) if (tl[i][3] >= tl[i - 1][2]) throw new Error('學期日期重疊：' + tl[i][0] + '-' + tl[i][1] + ' 和 ' + tl[i - 1][0] + '-' + tl[i - 1][1]);
  // 每筆不開放借用日 = 說明 + 用小月曆選的一組日期（可以不連續，例如寒假每週五）
  const cl = (closed || []).map(function (x) {
    const ds = (x.dates || []).map(d_).filter(String).sort();
    const uniq = ds.filter(function (d, i) { return i === 0 || d !== ds[i - 1]; });
    if (!uniq.length) return null;
    if (uniq.length > 1000) throw new Error('一筆最多 1000 天，請分成幾筆設定。');
    return [uniq[0], uniq[uniq.length - 1], clip_(x.note, 40), packDates_(uniq)];
  }).filter(Boolean).sort(function (p, q) { return p[0] < q[0] ? -1 : 1; });
  withLock_(function () {
    stale_(base, termSig_());
    replaceAll_(SH.TERM, tl);
    replaceAll_(SH.CLOSE, cl);
    if (weekend != null) setSetting_('週末不開放借還', weekend ? '是' : '否');
    clearCache_();
    log_(me.name, '修改學期設定', '', '');
  });
  return { ok: true, v: termSig_() };
}
// 新增不開放的日子之前：列出那幾天要取件或歸還的單（只查詢，不改資料）
function admClosedImpact(token, dates, weekend) {
  auth_(token, 'terms');
  const on = {}, today = today_(), out = [];
  (Array.isArray(dates) ? dates : []).slice(0, 1000).forEach(function (x) { on[d_(x)] = true; });
  const hit = function (d) { if (!d || d < today) return false; const w = new Date(d + 'T00:00:00Z').getUTCDay(); return !!on[d] || !!weekend && (w === 0 || w === 6); };
  const md = function (d) { return Number(d.slice(5, 7)) + '/' + Number(d.slice(8)); };
  const add = function (r, app, both) {
    const a = d_(r['借用日']), b = d_(r['歸還日']), w = [];
    if (both && hit(a)) w.push(md(a) + ' 取件');
    if (hit(b)) w.push(md(b) + ' 歸還');
    if (w.length) out.push({ id: r['單號'], name: r['申請人'], dept: r['單位'], start: a, end: b, app: app, why: w.join('、') });
  };
  tbl_(SH.LOAN).rows.forEach(function (r) { if (ACTIVE.indexOf(r['狀態']) >= 0) add(r, false, r['狀態'] === '預訂'); });
  liveApps_().forEach(function (r) { add(r, true, true); });
  return { list: out.sort(byStart_) };
}
// 還在紙本期限內的待處理申請
function liveApps_() {
  const due = dueFn_(), now = now_();
  return tbl_(SH.APP).rows.filter(function (r) { const d = due(r['送出時間']); return !(d && d < now); });
}

function admSettings(token) {
  auth_(token, 'settings');
  const s = getSettings_();
  return { list: SET_DEFS.map(function (d) { return { key: d[0], value: s[d[0]] != null ? s[d[0]] : d[1], note: d[2] }; }) };
}

function admSettingsSave(token, map, base) {
  const me = auth_(token, 'settings');
  map = map || {};
  return withLock_(function () {
    const cur = getSettings_();
    SET_DEFS.forEach(function (def) {
      const k = def[0];
      if (!base || !Object.prototype.hasOwnProperty.call(map, k) || !Object.prototype.hasOwnProperty.call(base, k)) return;
      const nm = function (v) { v = k === '常用加借配件' ? exClean_(v).join('、') : String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return SET_RANGE[k] && v !== '' && isFinite(Number(v)) ? String(Math.round(Number(v))) : v; };
      if (nm(cur[k] != null ? cur[k] : def[1]) !== nm(base[k])) throw new Error(STALE);
    });
    const sh = book_().getSheetByName(SH.SET);
    const v = sh.getDataRange().getValues(), at = {};
    for (let i = 1; i < v.length; i++) at[String(v[i][0])] = i + 1;
    // 只接受「設定」頁列出的項目；外觀（顏色、Logo）要從外觀設定頁修改
    const todo = [];
    SET_DEFS.forEach(function (def) {
      const k = def[0];
      if (!Object.prototype.hasOwnProperty.call(map, k) || /^外觀設定/.test(def[2])) return;
      if (INFO_KEYS.indexOf(k) >= 0 && !me.can.look) return;   // 中心資訊和申請頁網址，跟外觀設定用同一項權限
      // 「更多注意事項」一行一條，要保留換行
      let val = k === '更多注意事項' ? String(map[k] == null ? '' : map[k]).split(/\r?\n/).map(function (x) { return clip_(x, 500); }).filter(String).join('\n').slice(0, 3000) : k === '常用加借配件' ? exClean_(map[k]).join('、') : clip_(map[k], 500);
      if (SET_RANGE[k]) {
        const n = Number(val);
        if (!(n >= SET_RANGE[k][0] && n <= SET_RANGE[k][1])) throw new Error(k + ' 要在 ' + SET_RANGE[k][0] + '～' + SET_RANGE[k][1] + ' 之間。');
        val = String(Math.round(n));
      }
      if (k === 'AI 選器材' && ['上架', '下架'].indexOf(val) < 0) throw new Error('請選上架或下架。');
      if (k === '網頁網址' && val && !/^https:\/\/script\.google\.com\//.test(val)) throw new Error('網頁網址要是 https://script.google.com/ 開頭。');
      if (k === 'AI 筆記本網址' && val && !AI_URL_RE.test(val)) throw new Error('請貼上 Gemini Notebook 的分享連結（https://notebook.google.com/ 開頭）。');
      todo.push([def, val]);
    });
    const os = getSettings_();
    if (!os['申請單中心名稱'] && todo.some(function (x) { return x[0][0] === '中心名稱' && x[1] !== os['中心名稱']; })) sh.appendRow(['申請單中心名稱', safe_(formOrg_()), '紙本申請單原本印的名稱']);
    todo.forEach(function (x) {
      const k = x[0][0];
      if (at[k]) sh.getRange(at[k], 2).setValue(safe_(x[1])); else sh.appendRow([k, safe_(x[1]), x[0][2]]);
    });
    clearCache_();
    log_(me.name, '修改設定', '', todo.map(function (x) { return x[0][0]; }).join('、'));
    return { ok: true };
  });
}

/* ===================== AI 選器材：自動更新的「器材現況」試算表 =====================
   另外一份獨立的試算表，只放申請頁本來就看得到的資料（器材說明、每天可借台數），
   沒有借用人、電話、單號、財產編號；給 Gemini Notebook 當資料來源。 */
const AI_DAYS = 30;
// 器材現況的內容（不含更新時間）
function aiRows_() {
  const t = today_(), end = addDays_(t, AI_DAYS - 1), u = usage_(t, end), wk = ['日', '一', '二', '三', '四', '五', '六'];
  const why = blockedWhy_(closedSet_(), getSettings_()['週末不開放借還'] !== '否');
  const items = tbl_(SH.ITEM, true).rows.filter(function (x) { return x['代號'] && x['顯示'] !== '否' && u.total[x['代號']] > 0; })
    .sort(function (a, b) { return (Number(a['排序']) || 999) - (Number(b['排序']) || 999); }).map(itemOut_);
  const name = {}; items.forEach(function (x) { name[x.code] = x.name; });
  const head = ['代號', '器材名稱', '類別', '特色', '用途說明', '附帶配件', '常一起借', '總台數', '每張單最多借幾台'].concat(u.days.map(function (d) {
    return d + '（' + wk[new Date(d + 'T00:00:00Z').getUTCDay()] + '）可借台數' + (why(d) ? '，這天不能借還' : '');
  }));
  const rows = items.map(function (x) {
    return [x.code, x.name, x.cat, x.tag || '', x.desc || '', x.acc.join('、'), x.rel.filter(function (c) { return name[c]; }).map(function (c) { return c + ' ' + name[c]; }).join('、'),
      String(u.total[x.code]), x.limit ? String(x.limit) : '不限'].concat(u.days.map(function (d) { return String(Math.max(0, u.total[x.code] - ((u.occ[x.code] || {})[d] || 0))); }));
  });
  return [head].concat(rows);
}
// 內容有變才寫入；force：不管有沒有變都重寫
function aiWrite_(force) {
  const p = props_(), id = p.getProperty('AISID');
  if (!id) return { on: false };
  const lock = LockService.getUserLock();   // 和借用資料的鎖定分開，不會卡住存檔
  if (!lock.tryLock(15000)) return { on: true, busy: true };
  try {
    const rows = aiRows_();
    const sum = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(rows), Utilities.Charset.UTF_8).map(function (b) { return (b & 255).toString(16); }).join('');
    const same = !force && p.getProperty('AISUM') === sum;
    if (!same) {
      const n = rows[0].length, pad = function (t) { const r = [t]; while (r.length < n) r.push(''); return r; };
      const all = [pad('器材現況（系統自動更新，請不要手動修改）'), pad('更新時間：' + now_()),
        pad('說明：每一列是一項器材，日期欄是那一天還能借的台數，0 代表已借完。借用好幾天時，以期間內最少的那天為準。'),
        pad('提醒：這份資料可能比實際慢幾分鐘，能不能借以申請頁為準；只能推薦這份清單裡的器材。')].concat(rows);
      const sh = SpreadsheetApp.openById(id).getSheets()[0];
      if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
      room_(sh, all.length);
      const last = sh.getLastRow();
      sh.getRange(1, 1, all.length, n).setNumberFormat('@').setValues(all.map(function (r) { return r.map(safe_); }));
      if (last > all.length) sh.getRange(all.length + 1, 1, last - all.length, Math.max(n, sh.getLastColumn())).clearContent();
      p.setProperty('AISUM', sum); p.setProperty('AIAT', now_());
    }
    p.setProperty('AICHK', now_()); p.setProperty('AIERR', '');
    return { on: true, changed: !same };
  } catch (e) {
    p.setProperty('AIERR', clip_(e.message, 200)); p.setProperty('AICHK', now_());
    if (force) throw e;
    return { on: true, err: true };
  } finally { lock.releaseLock(); }
}
// 每 5 分鐘檢查一次（線上申請、紙本逾期、跨日都會影響可借台數）
function aiTick(e) { if (e && e.triggerUid) aiWrite_(false); }
function aiTriggers_() { return ScriptApp.getProjectTriggers().filter(function (g) { return g.getHandlerFunction() === 'aiTick'; }); }
function admAiStatus(token) {
  auth_(token, 'settings');
  const p = props_(), id = p.getProperty('AISID');
  return { on: !!id, url: id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : '', at: p.getProperty('AIAT') || '', chk: p.getProperty('AICHK') || '', err: p.getProperty('AIERR') || '' };
}
// 啟用：建立試算表（已經有就沿用）與每 5 分鐘的自動檢查
function admAiSetup(token) {
  const me = auth_(token, 'settings'); noTest_();
  withLock_(function () {
    const p = props_();
    if (!p.getProperty('AISID')) {
      let id = p.getProperty('AISID_OLD');
      if (id) { try { SpreadsheetApp.openById(id).getSheets(); } catch (e) { id = ''; } }
      p.setProperty('AISID', id || SpreadsheetApp.create('器材現況（給 AI 筆記本用）').getId());
    }
    if (!aiTriggers_().length) ScriptApp.newTrigger('aiTick').timeBased().everyMinutes(5).create();
    log_(me.name, '啟用器材現況自動更新', '', '');
  });
  aiWrite_(true);
  return admAiStatus(token);
}
function admAiStop(token) {
  const me = auth_(token, 'settings'); noTest_();
  withLock_(function () {
    const p = props_(), id = p.getProperty('AISID');
    aiTriggers_().forEach(function (g) { ScriptApp.deleteTrigger(g); });
    if (id) p.setProperty('AISID_OLD', id);   // 試算表留著，下次啟用沿用同一份，筆記本不用重新加
    p.setProperty('AISID', '');
    log_(me.name, '停用器材現況自動更新', '', '');
  });
  return admAiStatus(token);
}
// 同仁存檔後，網頁在背景呼叫；now＝按「立即更新」
function admAiSync(token, now) {
  auth_(token, now ? 'settings' : '');
  const r = aiWrite_(!!now);
  return now ? admAiStatus(token) : r;
}

/* ===================== 外觀設定 ===================== */

function getLook_() {
  const key = 'look' + ver_('v_set'), own = DIRTY_ && DIRTY_[SH.SET];
  const hit = own ? null : bigGet_(key);
  if (hit) return hit;
  const o = {};
  const sh = book_().getSheetByName(SH.SET);
  if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[0]) o[String(r[0])] = unsafe_(r[1] || ''); });
  const look = {
    name: o['系統名稱'] || LOOK_DEF.name,
    brand: /^#[0-9a-f]{6}$/i.test(o['主題色']) ? o['主題色'] : LOOK_DEF.brand,
    accent: /^#[0-9a-f]{6}$/i.test(o['凸顯色']) ? o['凸顯色'] : LOOK_DEF.accent,
    mode: LOOK_MODES.indexOf(o['深色模式']) >= 0 ? o['深色模式'] : LOOK_DEF.mode,
    logo: /^data:image\//.test(o['淺色Logo']) ? o['淺色Logo'] : '',
    logoDark: /^data:image\//.test(o['深色Logo']) ? o['深色Logo'] : '',
    foot: footClean_(parseJ_(o['頁尾'], null))
  };
  if (!own) bigPut_(key, look, 21600);
  return look;
}

// 頁尾：on＝顯示哪幾欄、t＝欄位標題、links＝相關網站、tel＝電話的標示、more＝其他資訊、end＝最下面那一行；沒設定過就是 null（用預設）
const FOOT_COLS = ['cat', 'help', 'site', 'me'];
const INFO_KEYS = ['中心名稱', '分機', '辦公室位置', '服務時間', '網頁網址'];
function footClean_(x, strict) {
  if (!x || typeof x !== 'object') return null;
  const o = { on: {}, t: {}, links: [], tel: clip_(x.tel, 10), more: String(x.more == null ? '' : x.more).split(/\r?\n/).map(function (y) { return clip_(y, 80); }).filter(String).slice(0, 5).join('\n'), end: clip_(x.end, 80) };
  FOOT_COLS.forEach(function (k) { o.on[k] = !(x.on && x.on[k] === false); if (k !== 'me') o.t[k] = clip_(x.t && x.t[k], 12); });
  (Array.isArray(x.links) ? x.links : []).slice(0, 10).forEach(function (y) {
    const n = clip_(y && y[0], 40), u = clip_(y && y[1], 300);
    if (!n && !u) return;
    if (!n || !tipUrlOk_('網站', u)) { if (strict) throw new Error('相關網站「' + (n || u) + '」要有名稱，網址要以 https:// 或 http:// 開頭。'); return; }
    o.links.push([n, u]);
  });
  return o;
}
function admLook(token) {
  auth_(token, 'look');
  const s = getSettings_(), info = {};
  INFO_KEYS.forEach(function (k) { info[k] = s[k] || ''; });
  return { look: getLook_(), def: LOOK_DEF, modes: LOOK_MODES, info: info, v: lookSig_() };
}

function admLookSave(token, x) {
  const me = auth_(token, 'look');
  x = x || {};
  const name = clip_(x.name, 30) || LOOK_DEF.name;
  ['brand', 'accent'].forEach(function (k) { if (!/^#[0-9a-f]{6}$/i.test(String(x[k] || ''))) throw new Error('顏色要是 # 開頭的 6 位色碼，例如 #B71939。'); });
  if (LOOK_MODES.indexOf(x.mode) < 0) throw new Error('請選擇深色模式。');
  ['logo', 'logoDark'].forEach(function (k) {
    const v = String(x[k] == null ? '' : x[k]);
    if (v && v !== 'keep' && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 40000)) throw new Error('Logo 圖片格式不正確或太大，請換一張。');
  });
  const out = withLock_(function () {
    stale_(x.v, lookSig_());
    const sh = book_().getSheetByName(SH.SET);
    const v = sh.getDataRange().getValues();
    const want = { '系統名稱': name, '主題色': x.brand.toUpperCase(), '凸顯色': x.accent.toUpperCase(), '深色模式': x.mode };
    if (x.logo !== 'keep') want['淺色Logo'] = x.logo || '';
    if (x.logoDark !== 'keep') want['深色Logo'] = x.logoDark || '';
    if (x.foot !== undefined) { const ft = footClean_(x.foot, true); want['頁尾'] = ft ? JSON.stringify(ft) : ''; }
    if (x.info && x.info['網頁網址'] && x.info['網頁網址'] !== getSettings_()['網頁網址'] && !/^https:\/\/script\.google\.com\//.test(x.info['網頁網址'])) throw new Error('申請頁網址要是 https://script.google.com/ 開頭。');
    if (x.info) INFO_KEYS.forEach(function (k) { if (x.info[k] != null) want[k] = clip_(x.info[k], 500); });
    const os = getSettings_();   // 第一次改網頁的中心名稱時，把申請單原本印的名稱留下來
    if (want['中心名稱'] != null && want['中心名稱'] !== os['中心名稱'] && !os['申請單中心名稱']) want['申請單中心名稱'] = formOrg_();
    const done = {};
    for (let i = 1; i < v.length; i++) { const k = String(v[i][0]); if (k in want) { sh.getRange(i + 1, 2).setNumberFormat('@').setValue(safe_(want[k])); done[k] = true; } }
    Object.keys(want).forEach(function (k) { if (!done[k]) sh.appendRow([k, safe_(want[k]), '外觀設定']); });
    clearCache_();
    log_(me.name, '修改外觀設定', '', name + ' ' + x.brand + ' ' + x.accent + ' ' + x.mode);
    return { ok: true, look: getLook_() };
  });
  out.v = lookSig_();
  return out;
}

/* ===================== 教學 ===================== */

function ytId_(url) {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
function tipUrlOk_(type, url) {
  url = String(url || '');
  if (type === '網站') return /^https?:\/\/[^\s<>"'`]+\.[^\s<>"'`]+$/i.test(url);   // 任何網站，只限 http、https 開頭
  if (!/^https:\/\//.test(url)) return false;
  if (type === '影片') return !!ytId_(url);
  return /^https:\/\/(drive|docs)\.google\.com\//.test(url);
}
// 標題可以留空：顯示時自動用類型或網站名稱
function tipTitle_(type, url) {
  if (type === '影片') return 'YouTube 影片';
  if (type === '文件') return '說明文件';
  return String(url || '').replace(/^https?:\/\//i, '').split(/[\/?#]/)[0] || '網站連結';
}
function tipUrlErr_(type) {
  return type === '影片' ? '影片只接受 YouTube 連結，例如 https://youtu.be/xxxxxxxxxxx' :
    type === '網站' ? '網站連結請貼完整網址，以 https:// 或 http:// 開頭。' :
    '文件只接受 Google 雲端硬碟或文件的連結（https://drive.google.com/… 或 https://docs.google.com/…）';
}
function tipList_() {
  return tbl_(SH.TIP).rows.map(function (r) {
    return { id: r['編號'], c: r['器材代號'] || '全部', type: r['類型'], title: r['標題'] || tipTitle_(r['類型'], r['連結']), raw: r['標題'] || '', url: r['連結'], show: r['狀態'] !== '隱藏',
      order: num_(r['排序'], 999), yt: r['類型'] === '影片' ? ytId_(r['連結']) : '', at: r['建立時間'] };
  }).filter(function (x) { return x.id && x.url; }).sort(function (a, b) { return a.order - b.order; });
}

/* ===================== 刪除器材 ===================== */
// 有借用紀錄的器材不能刪（統計、舊借用單都還要用到它的名稱），改用下架
function itemUsed_(code, unit) {
  const mine = {}; if (!unit) tbl_(SH.UNIT).rows.forEach(function (r) { if (r['器材代號'] === code) mine[r['編號']] = true; });
  const has = function (list) { return parseJ_(list, []).some(function (x) { return unit ? (x.u || []).indexOf(unit) >= 0 : x.c === code; }); };
  const loans = tbl_(SH.LOAN).rows.filter(function (r) {
    return has(r['器材']) || parseJ_(r['借出明細'], []).some(function (x) { return unit ? x.u === unit : x.c === code || mine[x.u]; });
  }).length;
  const apps = unit ? 0 : tbl_(SH.APP).rows.filter(function (r) { return has(r['器材']); }).length;
  return { loans: loans, apps: apps };
}
function usedMsg_(u) { return [u.loans ? u.loans + ' 張借用單' : '', u.apps ? u.apps + ' 筆待處理申請' : ''].filter(String).join('、'); }
function admItemUsed(token, code) { auth_(token, 'items'); return itemUsed_(String(code), ''); }
function admItemDelete(token, code) {
  const r = admItemsDelete(token, [code], false);
  if (!r.can.length) throw new Error(r.no.length ? '「' + r.no[0].name + '」有 ' + r.no[0].why + '，不能刪除，請改用「下架」。' : '找不到這項器材。');
  return r;
}
// 刪除多項器材。dry＝只檢查哪些可以刪、哪些不行，不會真的刪；有紀錄的一律保留
function admItemsDelete(token, codes, dry) {
  const me = auth_(token, 'items'), want = {};
  if (!Array.isArray(codes) || !codes.length) throw new Error('請先勾選器材。');
  if (codes.length > 100) throw new Error('一次最多刪除 100 項。');
  codes.forEach(function (c) { want[String(c)] = true; });
  const split = function (t) {
    const can = [], no = [], n = {};
    tbl_(SH.UNIT).rows.forEach(function (u) { n[u['器材代號']] = (n[u['器材代號']] || 0) + 1; });
    t.rows.forEach(function (r) {
      const c = r['代號']; if (!c || !want[c]) return;
      const u = itemUsed_(c, '');
      if (u.loans || u.apps) no.push({ code: c, name: r['名稱'], why: usedMsg_(u), show: r['顯示'] !== '否' }); else can.push({ code: c, name: r['名稱'], units: n[c] || 0 });
    });
    return { can: can, no: no };
  };
  if (dry) return split(tbl_(SH.ITEM, true));
  return withLock_(function () {
    const ti = tbl_(SH.ITEM), s = split(ti);
    if (!s.can.length) return s;
    const go = {}; s.can.forEach(function (x) { go[x.code] = true; });
    const tu = tbl_(SH.UNIT), tp = tbl_(SH.PHOTO), tt = tbl_(SH.TIP);
    const rows = ti.rows.filter(function (x) { return go[x['代號']]; });
    const pick = function (t, k) { return t.rows.filter(function (x) { return go[x[k]]; }); };
    const units = pick(tu, '器材代號'), photos = pick(tp, '代號'), tips = pick(tt, '器材代號');
    const of = function (l, k, c) { return l.filter(function (x) { return x[k] === c; }).map(snap_); };
    const undo = undoSave_(me, 'items', { items: rows.map(function (r) { const c = r['代號']; return { row: snap_(r), units: of(units, '器材代號', c), photos: of(photos, '代號', c), tips: of(tips, '器材代號', c) }; }) });
    if (!bigGet_(undo)) throw new Error('一次刪除的器材太多，存不下復原資料。請分批刪除。');   // 存不了復原資料就不刪
    delRows_(tu, units); delRows_(tp, photos); delRows_(tt, tips); delRows_(ti, rows);
    bump_('v_photo'); clearCache_();
    log_(me.name, '刪除器材', s.can.map(function (x) { return x.code; }).join('、'), s.can.map(function (x) { return x.name + '（' + x.units + ' 台）'; }).join('、'));
    s.undo = undo; s.ok = true;
    return s;
  });
}
// 多項一起上架、下架；回傳真的有改到的代號，復原時只改回這些
function admItemsShelf(token, codes, on) {
  const me = auth_(token, 'items'), want = {};
  (Array.isArray(codes) ? codes : []).slice(0, 200).forEach(function (c) { want[String(c)] = true; });
  return withLock_(function () {
    const t = tbl_(SH.ITEM, true), list = t.rows.filter(function (r) { return want[r['代號']] && (r['顯示'] !== '否') !== !!on; });
    list.forEach(function (r) { r['顯示'] = on ? '是' : '否'; put_(t, r); });
    if (list.length) log_(me.name, on ? '上架器材' : '下架器材', list.map(function (r) { return r['代號']; }).join('、'), '');
    return { ok: true, changed: list.map(function (r) { return r['代號']; }) };
  });
}
function admUnitDelete(token, id) {
  const r = admUnitsDelete(token, [id], false);
  if (!r.can.length) throw new Error(r.no.length ? r.no[0].u + ' 有 ' + r.no[0].why + '，不能刪除，請把狀態改成「遺失/損壞」，就不會再借出。' : '找不到這台器材。');
  return r;
}
// 刪掉這幾台之後，已經訂出去的（預訂、借出中、待處理申請）會不會不夠
function unitsShort_(rows) {
  const today = today_(), u = usage_(today, addDays_(today, 365), '', true), gone = {}, name = {};
  rows.forEach(function (r) { if (lendable_(r['狀態'], true)) gone[r['器材代號']] = (gone[r['器材代號']] || 0) + 1; });
  tbl_(SH.ITEM, true).rows.forEach(function (r) { name[r['代號']] = r['名稱']; });
  return Object.keys(gone).map(function (c) {
    let mx = 0; Object.keys(u.occ[c] || {}).forEach(function (d) { mx = Math.max(mx, u.occ[c][d]); });
    const left = (u.total[c] || 0) - gone[c];
    return mx > left ? name[c] + '：已訂出 ' + mx + ' 台，刪除後只剩 ' + left + ' 台可借' : '';
  }).filter(String);
}
function admUnitsDelete(token, ids, dry) {
  const me = auth_(token, 'items'), want = {};
  if (!Array.isArray(ids) || !ids.length) throw new Error('請先勾選器材。');
  if (ids.length > 300) throw new Error('一次最多刪除 300 台。');
  ids.forEach(function (x) { want[String(x)] = true; });
  const run = function () {
    const t = tbl_(SH.UNIT), can = [], no = [], rows = [];
    t.rows.forEach(function (r) {
      if (!r['編號'] || !want[r['編號']]) return;
      const u = itemUsed_(r['器材代號'], r['編號']);
      if (u.loans) no.push({ u: r['編號'], why: usedMsg_(u) }); else { can.push(r['編號']); rows.push(r); }
    });
    const out = { can: can, no: no };
    if (dry && rows.length) out.warn = unitsShort_(rows);
    if (dry || !rows.length) return out;
    out.undo = undoSave_(me, 'items', { unitsGone: rows.map(function (r) { return rowSnap_(SH.UNIT, r); }) });
    delRows_(t, rows);
    clearCache_();
    log_(me.name, '刪除器材單位', can.join('、'), '');
    out.ok = true;
    return out;
  };
  return dry ? run() : withLock_(run);
}

/* ===================== 公告、辦法章程 ===================== */
// 內容可以換行，只拿掉控制字元
function text_(v, n) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/ +\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
}
function rowSnap_(name, o) { const c = {}; HEAD[name].forEach(function (k) { c[k] = o[k] == null ? '' : String(o[k]); }); return c; }
// 舊試算表還沒有這個分頁：讀取時當成空的，第一次儲存時才建立，不用重跑初始化
function tblSoft_(name) {
  try { return tbl_(name); } catch (e) {
    if (!/^找不到「/.test(e.message)) throw e;
    if (!DIRTY_) bigPut_('tb_' + name + '_' + ver_('tv_' + name), { head: HEAD[name], v: [] }, 21600);
    return { rows: [] };
  }
}
function tblMk_(name) {
  const book = book_(), H = HEAD[name];
  if (!book.getSheetByName(name)) {
    const sh = book.insertSheet(name);
    sh.getRange(1, 1, 1, H.length).setValues([H]).setBackground('#00517D').setFontColor('#ffffff').setFontWeight('bold');
    sh.setFrozenRows(1);
    delete MEMO_[name]; changed_(name);
  }
  return tbl_(name);
}
function newsList_() {
  return tblSoft_(SH.NEWS).rows.filter(function (r) { return r['編號'] && r['標題']; }).map(function (r) {
    return { id: r['編號'], title: r['標題'], body: r['內容'], start: d_(r['開始']) || '', end: d_(r['結束']) || '', pop: r['跳出'] !== '否', pin: r['置頂'] === '是', show: r['狀態'] !== '隱藏', at: String(r['建立時間'] || '') };
  }).sort(function (a, b) {
    const x = (a.pin ? '1' : '0') + (a.start || a.at.slice(0, 10)) + a.at, y = (b.pin ? '1' : '0') + (b.start || b.at.slice(0, 10)) + b.at;
    return x < y ? 1 : x > y ? -1 : 0;
  });
}
function admNews(token) { auth_(token, 'settings'); return { list: newsList_(), today: today_() }; }
function admNewsSave(token, x, isNew) {
  const me = auth_(token, 'settings');
  x = x || {};
  const title = clip_(x.title, 80), body = text_(x.body, 3000), start = d_(x.start) || '', end = d_(x.end) || '';
  if (!title) throw new Error('請填寫公告標題。');
  if (start && end && end < start) throw new Error('結束日期不能早於開始日期。');
  return withLock_(function () {
    const t = tblMk_(SH.NEWS);
    const r = isNew ? null : t.rows.filter(function (y) { return y['編號'] === String(x.id); })[0];
    if (!isNew && !r) throw new Error('找不到這則公告，可能已經被刪除。');
    if (isNew && t.rows.length >= 200) throw new Error('公告已經有 200 則，請先刪除舊的公告。');
    const before = r ? rowSnap_(SH.NEWS, r) : null, o = r || { '編號': nextId_('N'), '建立時間': now_() };
    o['標題'] = title; o['內容'] = body; o['開始'] = start; o['結束'] = end;
    o['跳出'] = x.pop ? '是' : '否'; o['置頂'] = x.pin ? '是' : '否'; o['狀態'] = x.show === false ? '隱藏' : '顯示';
    if (r) put_(t, o); else add_(t, o);
    log_(me.name, isNew ? '新增公告' : '修改公告', o['編號'], title);
    return { ok: true, id: o['編號'], undo: undoSave_(me, 'settings', { row: { name: SH.NEWS, id: o['編號'], before: before, after: rowSnap_(SH.NEWS, o) } }) };
  });
}
function admNewsDelete(token, id) {
  const me = auth_(token, 'settings');
  return withLock_(function () {
    const t = tblMk_(SH.NEWS), r = t.rows.filter(function (y) { return y['編號'] === String(id); })[0];
    if (!r) throw new Error('找不到這則公告，可能已經被刪除。');
    const before = rowSnap_(SH.NEWS, r);
    delRows_(t, [r]);
    log_(me.name, '刪除公告', before['編號'], before['標題']);
    return { ok: true, undo: undoSave_(me, 'settings', { row: { name: SH.NEWS, id: before['編號'], before: before, after: null } }) };
  });
}

// 還沒上傳過時顯示的範本，請在後台「辦法章程」換成你們單位的辦法
const RULE_DEF = { title: '器材借用辦法（範本）', date: '115.08.01', src: '內建範本', text: [
  '115.08.01 115 學年度第 1 次會議通過',
  '1. 教師與系所單位因教學或活動需要，可以借用本中心器材。學生代為借用時，須由教師或系所單位簽章同意。',
  '2. 借用前請在線上填寫申請單，列印並完成簽章後，於繳交期限內送到本中心。',
  '3. 借用人應於預計歸還日期前歸還器材。需要延期時，請提前告知承辦人。',
  '4. 借出與歸還時，雙方應當面清點器材與配件。',
  '5. 器材如有損壞或遺失，借用人應負賠償責任。',
  '6. 本辦法經會議通過後實施，修正時亦同。'].join('\n') };
function ruleOut_(r) { return { id: r['編號'], title: r['標題'], date: r['修訂日期'], text: r['內容'], src: r['來源'], on: r['狀態'] === '使用中', at: r['建立時間'], by: r['建立者'] }; }
function ruleNow_() {
  const r = tblSoft_(SH.RULE).rows.filter(function (x) { return x['狀態'] === '使用中' && x['內容']; })[0];
  return r ? { title: r['標題'], date: r['修訂日期'], text: r['內容'] } : { title: RULE_DEF.title, date: RULE_DEF.date, text: RULE_DEF.text };
}
function ruleUse_(t, id) {
  if (!t.rows.some(function (r) { return r['編號'] === id; })) throw new Error('找不到這個版本。');
  t.rows.forEach(function (r) { r['狀態'] = r['編號'] === id ? '使用中' : '舊版'; });
  putMany_(t, t.rows);
}
// 第一次更換前，先把內建的版本存成一列，之後才換得回來
function ruleTbl_() {
  const t = tblMk_(SH.RULE);
  if (!t.rows.length) add_(t, { '編號': 'C-0000', '標題': RULE_DEF.title, '修訂日期': RULE_DEF.date, '內容': RULE_DEF.text, '來源': RULE_DEF.src, '狀態': '使用中', '建立時間': now_(), '建立者': '' });
  return t;
}
function ruleCur_(t) { return (t.rows.filter(function (r) { return r['狀態'] === '使用中'; })[0] || t.rows[t.rows.length - 1])['編號']; }
function admRules(token) {
  auth_(token, 'settings');
  const L = tblSoft_(SH.RULE).rows.filter(function (r) { return r['編號']; }).map(ruleOut_).reverse().slice(0, 30);
  return { list: L.length ? L : [{ id: '', title: RULE_DEF.title, date: RULE_DEF.date, text: RULE_DEF.text, src: RULE_DEF.src, on: true, at: '', by: '' }] };
}
const RULE_MAX = 20000;
function admRuleSave(token, x) {
  const me = auth_(token, 'settings');
  x = x || {};
  const title = clip_(x.title, 80), date = clip_(x.date, 30), raw = text_(x.text, RULE_MAX + 1);
  if (!title) throw new Error('請填寫辦法名稱。');
  if (!raw) throw new Error('辦法內容是空的。');
  if (raw.length > RULE_MAX) throw new Error('內容太長（最多 ' + RULE_MAX + ' 字）。');
  const now = ruleNow_();
  if (now.title === title && now.date === date && now.text === raw) throw new Error('內容和目前的版本一樣，不需要更換。');
  return withLock_(function () {
    const t = ruleTbl_(), prev = ruleCur_(t), id = nextId_('C');
    add_(t, { '編號': id, '標題': title, '修訂日期': date, '內容': raw, '來源': clip_(x.src, 80) || '直接修改', '狀態': '舊版', '建立時間': now_(), '建立者': me.name });
    ruleUse_(t, id);
    log_(me.name, '更換辦法章程', id, title + ' ' + date);
    return { ok: true, id: id, undo: undoSave_(me, 'settings', { rule: { use: prev, drop: id } }) };
  });
}
function admRuleUse(token, id) {
  const me = auth_(token, 'settings');
  return withLock_(function () {
    const t = ruleTbl_(), prev = ruleCur_(t);
    ruleUse_(t, String(id));
    log_(me.name, '改用辦法章程舊版', String(id), '');
    return { ok: true, undo: undoSave_(me, 'settings', { rule: { use: prev } }) };
  });
}

/* ===================== 紙本申請單：每次更換留一版，可以換回舊版 ===================== */
// 還沒換過版本時，用「設定」分頁原本的更新日期和注意事項
// 申請單上的中心名稱和網頁的分開：版本裡沒有寫的（以前存的），用分開前的名稱
function formOrg_() { const s = getSettings_(); return s['申請單中心名稱'] || s['中心名稱'] || ''; }
function formDef_() {
  const s = getSettings_(), L = function (v) { return String(v || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); };
  return { org: formOrg_(), title: '特殊器材借用申請單', date: s['申請單更新日期'] || '', notes: [s['注意事項1'], s['注意事項2'], s['注意事項3']].filter(Boolean), more: L(s['更多注意事項']), rows: 5, labels: {} };
}
function formClean_(x) {
  x = x || {};
  const list = function (v, n) { return (Array.isArray(v) ? v : []).map(function (y) { return clip_(y, 500); }).filter(String).slice(0, n); };
  const labels = {}, src = x.labels && typeof x.labels === 'object' ? x.labels : {};
  Object.keys(src).slice(0, 40).forEach(function (k) { if (/^[a-z][a-zA-Z0-9]{1,11}$/.test(k)) labels[k] = String(src[k] == null ? '' : src[k]).split(/\r?\n/).map(function (y) { return clip_(y, 60); }).filter(String).slice(0, 4).join('\n'); });
  const who = {}, ws = x.who && typeof x.who === 'object' ? x.who : {};   // 哪些格子由申請人（a）或中心（s）填，只存和預設不同的
  ['sign', 'ext', 'dep', 'lend', 'back', 'idback', 'cond', 'ret', 'rettel', 'recv'].forEach(function (k) { if (ws[k] === 'a' || ws[k] === 's') who[k] = ws[k]; });
  return { org: clip_(x.org, 80) || formOrg_(), title: clip_(x.title, 40), date: clip_(x.date, 30), notes: list(x.notes, 12), more: list(x.more, 30), rows: Math.min(12, Math.max(1, Math.round(Number(x.rows)) || 5)), labels: labels, who: who };
}
function formNow_() {
  const r = tblSoft_(SH.FORM).rows.filter(function (x) { return x['狀態'] === '使用中' && x['內容']; })[0];
  return r ? formClean_(parseJ_(r['內容'], {})) : formDef_();
}
// 第一次更換前，先把原本的內容存成一列，之後才換得回來
function formTbl_() {
  const def = formDef_(), t = tblMk_(SH.FORM);
  if (!t.rows.length) add_(t, { '編號': 'F-0000', '名稱': def.title, '更新日期': def.date, '內容': JSON.stringify(def), '來源': '原本的申請單', '狀態': '使用中', '建立時間': now_(), '建立者': '' });
  return t;
}
function admForms(token) {
  auth_(token, 'settings');
  const L = tblSoft_(SH.FORM).rows.filter(function (r) { return r['編號']; }).reverse().slice(0, 30).map(function (r) {
    return { id: r['編號'], src: r['來源'], on: r['狀態'] === '使用中', at: r['建立時間'], by: r['建立者'], f: formClean_(parseJ_(r['內容'], {})) };
  });
  return { list: L.length ? L : [{ id: '', src: '原本的申請單', on: true, at: '', by: '', f: formDef_() }], hours: getSettings_()['紙本單繳交期限'] || '24' };
}
function admFormSave(token, x) {
  const me = auth_(token, 'settings'), f = formClean_(x);
  if (!clip_(x && x.org, 80)) throw new Error('請填寫申請單上的中心名稱。');
  if (!f.title) throw new Error('請填寫申請單名稱。');
  if (same_(f, formClean_(formNow_()))) throw new Error('內容和目前的版本一樣，不需要更換。');
  return withLock_(function () {
    const t = formTbl_(), prev = ruleCur_(t), id = nextId_('F');
    add_(t, { '編號': id, '名稱': f.title, '更新日期': f.date, '內容': JSON.stringify(f), '來源': clip_(x.src, 80) || '直接修改', '狀態': '舊版', '建立時間': now_(), '建立者': me.name });
    ruleUse_(t, id);
    log_(me.name, '更換紙本申請單', id, f.title + ' ' + f.date);
    return { ok: true, id: id, undo: undoSave_(me, 'settings', { rule: { use: prev, drop: id, sh: SH.FORM } }) };
  });
}
function admFormUse(token, id) {
  const me = auth_(token, 'settings');
  return withLock_(function () {
    const t = formTbl_(), prev = ruleCur_(t);
    ruleUse_(t, String(id));
    log_(me.name, '改用紙本申請單舊版', String(id), '');
    return { ok: true, undo: undoSave_(me, 'settings', { rule: { use: prev, sh: SH.FORM } }) };
  });
}

function admTips(token) {
  auth_(token, 'tips');
  return { tips: tipList_(), items: tbl_(SH.ITEM, true).rows.map(function (x) { return { code: x['代號'], name: x['名稱'] }; }), types: TIP_TYPES };
}

function admTipSave(token, x, isNew) {
  const me = auth_(token, 'tips');
  x = x || {};
  const type = TIP_TYPES.indexOf(x.type) >= 0 ? x.type : '';
  const title = clip_(x.title, 80), url = clip_(x.url, 500);
  if (!type) throw new Error('請選擇類型。');
  if (!tipUrlOk_(type, url)) throw new Error(tipUrlErr_(type));
  return withLock_(function () {
    const codes = tbl_(SH.ITEM, true).rows.map(function (y) { return y['代號']; });
    const c = x.c === '全部' || !x.c ? '全部' : String(x.c);
    if (c !== '全部' && codes.indexOf(c) < 0) throw new Error('找不到這項器材。');
    const t = tbl_(SH.TIP);
    let r = isNew ? null : t.rows.filter(function (y) { return y['編號'] === String(x.id); })[0];
    if (!isNew && !r) throw new Error('找不到這筆教學。');
    const o = r || { '編號': nextId_('T'), '狀態': '公開', '排序': String(t.rows.length + 1), '建立時間': now_() };
    o['器材代號'] = c; o['類型'] = type; o['標題'] = title; o['連結'] = url;
    if (x.show != null) o['狀態'] = x.show ? '公開' : '隱藏';
    if (r) put_(t, o); else add_(t, o);
    log_(me.name, isNew ? '新增教學' : '修改教學', o['編號'], title);
    return { ok: true, id: o['編號'] };
  });
}

// 只檢查內容，不儲存（讓畫面先確認格式正確）
function admTipCheck(token, x) {
  auth_(token, 'tips');
  x = x || {};
  if (TIP_TYPES.indexOf(x.type) < 0) throw new Error('請選擇類型。');
  if (!tipUrlOk_(x.type, clip_(x.url, 500))) throw new Error(tipUrlErr_(x.type));
  return { ok: true };
}

function admTipsBatch(token, ids, action) {
  const me = auth_(token, 'tips');
  ids = (ids || []).map(String);
  return withLock_(function () {
    const t = tbl_(SH.TIP);
    const list = t.rows.filter(function (r) { return ids.indexOf(r['編號']) >= 0; });
    if (action === 'delete') delRows_(t, list);
    else if (action === 'show' || action === 'hide') { list.forEach(function (r) { r['狀態'] = action === 'show' ? '公開' : '隱藏'; }); putMany_(t, list); }
    else throw new Error('不支援的動作。');
    log_(me.name, '教學批次：' + action, ids.join('、'), '');
    return { changed: list.length };
  });
}

function admTipMove(token, id, dir) {
  const me = auth_(token, 'tips');
  return withLock_(function () {
    const t = tbl_(SH.TIP);
    const list = t.rows.slice().sort(function (a, b) { return num_(a['排序'], 999) - num_(b['排序'], 999); });
    const i = list.findIndex(function (r) { return r['編號'] === String(id); });
    if (i < 0) return { ok: true };
    const step = dir < 0 ? -1 : 1, c = list[i]['器材代號'];
    let j = i + step;
    while (j >= 0 && j < list.length && list[j]['器材代號'] !== c) j += step;   // 只跟同一項器材的教學互換
    if (j < 0 || j >= list.length) return { ok: true };
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    list.forEach(function (r, k) { r['排序'] = String(k + 1); });
    putMany_(t, list);
    return { ok: true };
  });
}

/* ===================== 盤點 ===================== */

function admInventory(token) {
  auth_(token, 'inventory');
  const items = {};
  tbl_(SH.ITEM, true).rows.forEach(function (x) { items[x['代號']] = { name: x['名稱'], cat: x['類別'] }; });
  const busy = outUnits_(tbl_(SH.LOAN).rows, '');
  return {
    units: tbl_(SH.UNIT).rows.map(function (u) {
      const it = items[u['器材代號']] || { name: u['器材代號'], cat: '' };
      return { u: u['編號'], c: u['器材代號'], name: it.name, cat: it.cat, prop: u['財產編號'], model: u['型號'] || '', brand: u['廠牌'] || '', state: unitState_(u['狀態']), place: u['存放位置'],
        check: u['最後盤點'], result: u['盤點結果'], note: u['備註'] || '', out: busy[u['編號']] || '' };
    }),
    cats: CATS, results: INV_RESULTS, today: today_()
  };
}

// list: [{u, result, place}]；result 留空代表只改存放位置
function admInventorySave(token, list, date) {
  const me = auth_(token, 'inventory');
  date = d_(date) || today_();
  return withLock_(function () {
    const t = tbl_(SH.UNIT);
    const by = {}; t.rows.forEach(function (r) { by[r['編號']] = r; });
    const done = [];
    (list || []).slice(0, 2000).forEach(function (x) {
      const r = by[String(x.u)]; if (!r) return;
      if (x.place != null) r['存放位置'] = clip_(x.place, 40);
      if (x.result) {
        if (INV_RESULTS.indexOf(x.result) < 0) throw new Error('盤點結果不正確：' + x.result);
        r['盤點結果'] = x.result; r['最後盤點'] = date;   // 只記結果；器材狀態一律在器材管理修改
      }
      done.push(r);
    });
    putMany_(t, done);
    const bad = done.filter(function (r) { return r['盤點結果'] === '找不到' || r['盤點結果'] === '損壞'; });
    log_(me.name, '盤點', '', '共 ' + done.length + ' 台' + (bad.length ? '，異常：' + bad.map(function (r) { return r['編號'] + r['盤點結果']; }).join('、') : ''));
    return { saved: done.length };
  });
}

function admUnitsPlace(token, ids, place) {
  const me = auth_(token, 'items');
  ids = (ids || []).map(String);
  place = clip_(place, 40);
  return withLock_(function () {
    const t = tbl_(SH.UNIT);
    const list = t.rows.filter(function (r) { return ids.indexOf(r['編號']) >= 0; });
    list.forEach(function (r) { r['存放位置'] = place; });
    putMany_(t, list);
    log_(me.name, '批次改存放位置', ids.join('、'), place);
    return { changed: list.length };
  });
}

/* ===================== 統計報表 ===================== */

function admStats(token, start, end) {
  auth_(token, 'stats');
  start = d_(start); end = d_(end);
  if (!start || !end || end < start) throw new Error('請選擇正確的期間。');
  const today = today_();
  const items = {};
  tbl_(SH.ITEM, true).rows.forEach(function (x) { items[x['代號']] = { name: x['名稱'], cat: x['類別'] }; });
  const units = tbl_(SH.UNIT).rows;
  const unitCode = {}; units.forEach(function (u) { unitCode[u['編號']] = u['器材代號']; });
  const dm = deptMap_(deptRows_());
  const loans = tbl_(SH.LOAN).rows.map(loanOut_).filter(function (l) { return l.status !== '已取消'; });
  // 單位：清單上的名稱（或別名）算在該單位，其他自行輸入的合併成一類
  loans.forEach(function (l) {
    const x = deptFind_(dm, l.dept);
    l.raw = x ? '' : l.dept; l.dcat = x ? x.cat : DEPT_OTHER; l.dept = x ? x.name : DEPT_OTHER;
  });
  const closed = closedSet_();
  closed.__weekend = getSettings_()['週末不開放借還'] !== '否';
  const cur = statsOf_(loans, start, end, today, items, units, unitCode, closed);
  // 對比：上一期（緊接在前面的一段）、去年同期（一年前的同一段）
  const pack = function (r) {
    const x = statsOf_(loans, r.a, r.b, today, items, units, unitCode, closed);
    const itemN = {}, deptN = {}, catN = {};
    x.usage.forEach(function (u) { if (u.times) itemN[u.c] = u.times; });
    x.deptRank.forEach(function (u) { deptN[u.name] = u.n; });
    x.catRank.forEach(function (u) { catN[u.name] = u.n; });
    return { start: r.a, end: r.b, label: r.label || '', loans: x.loans, pieces: x.pieces, depts: x.depts, avgDays: x.avgDays, abnormal: x.abnormal,
      months: x.months.map(function (m) { return { m: m.m, n: m.n, loans: m.loans }; }), itemN: itemN, deptN: deptN, catN: catN };
  };
  const cmp = statsCmp_(start, end, termList_());
  return { cur: cur, prev: pack(cmp.prev), last: pack(cmp.last), long: end >= addMonths_(start, 1), start: start, end: end, today: today,
    repair: units.filter(function (u) { return u['狀態'] === '維修中'; }).length };
}

// 對比期間。學期：上一期＝上一個學期、去年同期＝去年同一學期；
// 從 1 日開始的區間：往前推整月（例如 11 月對 10 月、12/1～12/22 對 11/1～11/22）；其他：前面同樣天數
function statsCmp_(start, end, terms) {
  const t = terms.filter(function (x) { return x.start === start && x.end === end; })[0], out = {};
  if (t) {
    const before = terms.filter(function (x) { return x.end < start; }).sort(function (a, b) { return a.start < b.start ? 1 : -1; })[0];
    const same = terms.filter(function (x) { return String(x.sem) === String(t.sem) && Number(x.year) === Number(t.year) - 1; })[0];
    if (before) out.prev = { a: before.start, b: before.end, label: before.year + '-' + before.sem };
    if (same) out.last = { a: same.start, b: same.end, label: same.year + '-' + same.sem };
  }
  if (!out.last) out.last = { a: addMonths_(start, -12), b: shiftEnd_(end, -12) };
  if (!out.prev) {
    if (start.slice(8) === '01') {
      const n = (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7)) + 1;
      out.prev = { a: addMonths_(start, -n), b: shiftEnd_(end, -n) };
    } else { const b = addDays_(start, -1); out.prev = { a: addDays_(b, -diff_(start, end)), b: b }; }
  }
  return out;
}
function addMonths_(d, n) {
  const k = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 + n, y = Math.floor(k / 12), m = k - y * 12 + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + Math.min(Number(d.slice(8)), last)).slice(-2);
}
// 月底對月底（11/30 往前一個月是 10/31）
function shiftEnd_(d, n) {
  if (addDays_(d, 1).slice(8) !== '01') return addMonths_(d, n);
  return addDays_(addMonths_(addDays_(d, 1), n), -1);
}

function statsOf_(loans, start, end, today, items, units, unitCode, closed) {
  const inP = loans.filter(function (l) { return l.start >= start && l.start <= end; });
  const picked = inP.filter(function (l) { return l.outs.length; });
  const out = { loans: inP.length, pieces: 0, depts: 0, avgDays: 0, abnormal: 0, picked: picked.length };
  const deptN = {}, catN = {}, rawN = {}, itemN = {}, mon = {}, abnItem = {}, unitDays = {};
  const monOf = function (l) { const m = l.start.slice(0, 7); return mon[m] = mon[m] || { n: 0, loans: 0, items: {}, depts: {} }; };
  inP.forEach(function (l) {
    const m = monOf(l); m.loans++;
    deptN[l.dept] = (deptN[l.dept] || 0) + 1; catN[l.dcat] = (catN[l.dcat] || 0) + 1;
    if (l.raw) rawN[l.raw] = (rawN[l.raw] || 0) + 1;
    else m.depts[l.dept] = (m.depts[l.dept] || 0) + 1;
  });
  let daySum = 0, dayN = 0;
  picked.forEach(function (l) {
    l.extras.forEach(function (x) { x.back.forEach(function (b) { if (!b.ok) out.abnormal += b.q; }); });   // 加借配件遺失/損壞也算異常
    const pick = String(l.outAt || l.start).slice(0, 10) || l.start, m = monOf(l);
    const lastRet = l.rets.reduce(function (m, r) { return r.date > m ? r.date : m; }, '');
    const finished = l.outUnits.length === 0;
    const stop = finished ? (lastRet || l.end) : today;
    daySum += Math.max(1, diff_(pick, stop) + 1); dayN++;
    l.outs.forEach(function (o) {
      const c = o.c || unitCode[o.u];
      out.pieces++;
      itemN[c] = (itemN[c] || 0) + 1;
      m.n++; m.items[c] = (m.items[c] || 0) + 1;
      const r = l.rets.filter(function (x) { return x.u === o.u; })[0];
      if (r && !r.ok) { out.abnormal++; abnItem[c] = (abnItem[c] || 0) + 1; }
      // 借出天數（只算期間內）
      const a = pick > start ? pick : start;
      const bEnd = r ? r.date : (l.status === '已歸還' || l.status === '歸還異常' ? l.end : today);
      const b = bEnd < end ? bEnd : end;
      if (b >= a) unitDays[c] = (unitDays[c] || 0) + diff_(a, b) + 1;
    });
  });
  out.depts = Object.keys(deptN).filter(function (k) { return k !== DEPT_OTHER; }).length + Object.keys(rawN).length;
  out.avgDays = dayN ? Math.round(daySum / dayN * 10) / 10 : 0;
  const nameOf = function (c) { return (items[c] || {}).name || c; };
  const rank = function (map, name) {
    return Object.keys(map).map(function (k) { return { c: k, name: name ? name(k) : k, n: map[k] }; }).sort(function (a, b) { return b.n - a.n || (a.name < b.name ? -1 : 1); });
  };
  // 每月
  const months = [];
  for (let m = start.slice(0, 7), i = 0; m <= end.slice(0, 7) && i < 120; m = nextMonth_(m), i++) {
    const x = mon[m] || { n: 0, loans: 0, items: {}, depts: {} };
    months.push({ m: m, n: x.n, loans: x.loans, items: rank(x.items, nameOf).slice(0, 3), depts: rank(x.depts).slice(0, 3) });
  }
  out.months = months;
  out.itemRank = rank(itemN, nameOf).slice(0, 3);
  out.deptRank = lastOther_(rank(deptN)); out.catRank = lastOther_(rank(catN)); out.rawRank = rank(rawN);
  // 開放借用天數：期間內（到今天為止）扣掉不開放借還的日子（週末依設定、不開放借用日）
  const stopDay = end < today ? end : today;
  let open = 0;
  for (let d = start, i = 0; d <= stopDay && i < 800; d = addDays_(d, 1), i++) {
    const wd = new Date(d + 'T00:00:00Z').getUTCDay();
    if (!(closed.__weekend && (wd === 0 || wd === 6)) && !closed[d]) open++;
  }
  out.openDays = open;
  const unitN = {};
  units.forEach(function (u) { if (unitState_(u['狀態']) !== '遺失/損壞') unitN[u['器材代號']] = (unitN[u['器材代號']] || 0) + 1; });
  out.usage = Object.keys(items).map(function (c) {
    const n = unitN[c] || 0, days = unitDays[c] || 0;
    return { c: c, name: items[c].name, cat: items[c].cat, units: n, days: days, times: itemN[c] || 0, rate: n && open ? Math.round(days / (n * open) * 1000) / 10 : 0, abnormal: abnItem[c] || 0 };
  });
  return out;
}
function diff_(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5); }
function nextMonth_(m) { let y = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)) + 1; if (n > 12) { n = 1; y++; } return y + '-' + ('0' + n).slice(-2); }

function setSetting_(k, v) {
  const sh = book_().getSheetByName(SH.SET);
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]) === k) { sh.getRange(i + 1, 2).setValue(safe_(v)); clearCache_(); return; }
  sh.appendRow([k, safe_(v), '']); clearCache_();
}

/* ===================== 復原（提示列的「復原」按鈕用） ===================== */

// 把器材單位的狀態、位置、盤點欄位改回之前的樣子
function admUnitsRestore(token, list) {
  const me = auth_(token);
  if (!me.can.items && !me.can.inventory) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  return withLock_(function () {
    const t = tbl_(SH.UNIT);
    const by = {}; t.rows.forEach(function (r) { by[r['編號']] = r; });
    const done = [];
    (list || []).slice(0, 2000).forEach(function (x) {
      const r = by[String(x.u)]; if (!r) return;
      stale_(x.v, unitSig_(r), r['編號']);
      if (x.state != null && UNIT_STATES.indexOf(unitState_(x.state)) >= 0) r['狀態'] = unitState_(x.state);
      if (x.place != null) r['存放位置'] = clip_(x.place, 40);
      if (x.prop != null) r['財產編號'] = clip_(x.prop, 40);
      if (x.model != null) r['型號'] = clip_(x.model, 60);
      if (x.brand != null) r['廠牌'] = clip_(x.brand, 40);
      if (x.note != null) r['備註'] = clip_(x.note, 300);
      if (x.check != null) r['最後盤點'] = d_(x.check) || '';
      if (x.result != null) r['盤點結果'] = INV_RESULTS.indexOf(x.result) >= 0 ? x.result : '';
      done.push(r);
    });
    putMany_(t, done);
    log_(me.name, '復原器材單位', done.map(function (r) { return r['編號']; }).join('、'), '');
    return { restored: done.length };
  });
}

// 把刪掉的教學加回去（同一個編號）
function admTipsRestore(token, list) {
  const me = auth_(token, 'tips');
  return withLock_(function () {
    const t = tbl_(SH.TIP);
    const have = {}; t.rows.forEach(function (r) { have[r['編號']] = true; });
    let n = 0;
    (list || []).forEach(function (x) {
      if (!x.id || have[x.id] || TIP_TYPES.indexOf(x.type) < 0 || !tipUrlOk_(x.type, String(x.url))) return;
      add_(t, { '編號': String(x.id), '器材代號': x.c || '全部', '類型': x.type, '標題': clip_(x.title, 80), '連結': clip_(x.url, 500), '狀態': x.show === false ? '隱藏' : '公開', '排序': String(x.order || 999), '建立時間': x.at || now_() });
      n++;
    });
    log_(me.name, '復原教學', '', n + ' 則');
    return { restored: n };
  });
}

/* ===================== 自動清理 ===================== */

function dailyClean() { cleanOldApps_(); trimLog_(); }
// 操作紀錄只留最近幾筆（標題列不算）
function trimLog_() {
  const keep = Math.max(200, num_(getSettings_()['操作紀錄保留筆數'], 1000));
  const n = book_().getSheetByName(SH.LOG).getLastRow() - 1 - keep;
  if (n <= 0) return;
  withLock_(function () {
    const sh = book_().getSheetByName(SH.LOG), more = sh.getLastRow() - 1 - keep;
    if (more > 0) sh.deleteRows(2, more);
  });
}

/* 紙本單繳交期限：從送出時間開始算幾小時，週末（設定為不開放時）與不開放借還的日子整天不算 */
function dueFn_() {
  const hours = Math.max(1, num_(getSettings_()['紙本單繳交期限'], 24));
  const why = blockedWhy_(closedSet_(), getSettings_()['週末不開放借還'] !== '否');
  const pad = function (n) { return ('0' + n).slice(-2); };
  return function (sent) {
    sent = String(sent || '');
    let d = sent.slice(0, 10), mins = Number(sent.slice(11, 13)) * 60 + Number(sent.slice(14, 16)) || 0, left = hours * 60;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
    for (let i = 0; i < 800; i++) {
      if (why(d)) { d = addDays_(d, 1); mins = 0; continue; }
      const room = 1440 - mins;
      if (left < room) { const m = mins + left; return d + ' ' + pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
      left -= room; d = addDays_(d, 1); mins = 0;
      if (!left) return d + ' 00:00';
    }
    return d + ' 23:59';
  };
}
// 超過紙本單繳交期限的申請自動取消（刪除）
function cleanOldApps_() {
  const due = dueFn_(), now = now_();
  const late = function (x) { const d = due(x['送出時間']); return d && d < now; };
  if (!tbl_(SH.APP).rows.some(late)) return;   // 沒有過期的就不用排隊等鎖定
  withLock_(function () {
    const t = tbl_(SH.APP);
    const old = t.rows.filter(late);
    if (old.length) delRows_(t, old);
    if (old.length) log_('系統', '自動取消待處理申請', old.map(function (x) { return x['單號']; }).join('、'), '超過紙本單繳交期限');
  });
}

/* ===================== 可借數量 ===================== */

function usableCount_(units, staff) {
  const n = {};
  units.forEach(function (u) { if (lendable_(u['狀態'], staff)) n[u['器材代號']] = (n[u['器材代號']] || 0) + 1; });
  return n;
}

// 每項器材在區間內，每一天被佔用的數量取最大值；可借 = 可借台數 − 最大佔用
// staff：後台用，「內部用」的器材也算進去
function availability_(start, end, excludeId, staff) {
  if (DIRTY_ && Object.keys(DIRTY_).length) return availNow_(start, end, excludeId, staff);   // 這次剛改過資料，不用快取
  const key = 'av' + (staff ? 's' : '') + ver_('v_loan') + ver_('tv_' + SH.UNIT) + ver_('tv_' + SH.APP) + now_().slice(0, 15) + start + end + (excludeId || '');
  const hit = cacheGet_(key);
  if (hit) return hit;
  const out = availNow_(start, end, excludeId, staff);
  cachePut_(key, out, 600);
  return out;
}
function availNow_(start, end, excludeId, staff) {
  const u = usage_(start, end, excludeId, staff), out = {};
  Object.keys(u.total).concat(Object.keys(u.occ)).forEach(function (c) {
    let mx = 0;
    if (u.occ[c]) Object.keys(u.occ[c]).forEach(function (d) { mx = Math.max(mx, u.occ[c][d]); });
    out[c] = { total: u.total[c] || 0, avail: Math.max(0, (u.total[c] || 0) - mx), by: u.by[c] || [] };
  });
  return out;
}
// 這段期間每項器材每天被占用幾台：{total, occ:{代號:{日期:台數}}, by, days}
function usage_(start, end, excludeId, staff) {
  const units = tbl_(SH.UNIT).rows, total = usableCount_(units, staff);
  const code = {}, counts = {};   // counts：這一台有沒有算在總數裡（內部用、維修中的那台被借走，不該再扣一次）
  units.forEach(function (u) { code[u['編號']] = u['器材代號']; counts[u['編號']] = !!lendable_(u['狀態'], staff); });
  const today = today_(), days = [];
  for (let d = start, i = 0; d <= end && i < 370; d = addDays_(d, 1), i++) days.push(d);
  const occ = {}, by = {};
  const use = function (id, a, b, need) {
    if (!a || !b || a > end || b < start) return;
    Object.keys(need).forEach(function (c) {
      const o = occ[c] = occ[c] || {};
      days.forEach(function (d) { if (d >= a && d <= b) o[d] = (o[d] || 0) + need[c]; });
      (by[c] = by[c] || []).push(id);
    });
  };
  tbl_(SH.LOAN).rows.forEach(function (r) {
    if (ACTIVE.indexOf(r['狀態']) < 0 || r['單號'] === excludeId) return;
    const need = {}, p = span_(r, today), one = function (u, c) { if (counts[u] !== false) { c = c || code[u]; need[c] = (need[c] || 0) + 1; } };
    if (r['狀態'] === '預訂') parseJ_(r['器材'], []).forEach(function (x) {
      if (x.u && x.u.length) x.u.forEach(function (u) { one(u, x.c); });
      else need[x.c] = (need[x.c] || 0) + num_(x.q, 1);
    });
    else {
      const ret = {}; parseJ_(r['歸還明細'], []).forEach(function (x) { ret[x.u] = true; });
      parseJ_(r['借出明細'], []).forEach(function (x) { if (!ret[x.u]) one(x.u, x.c); });
    }
    use(r['單號'], p.a, p.b, need);
  });
  // 線上送出、還在紙本期限內的申請：先保留器材
  const due = dueFn_(), now = now_();
  tbl_(SH.APP).rows.forEach(function (r) {
    if (r['單號'] === excludeId) return;
    const dd = due(r['送出時間']); if (dd && dd < now) return;
    const need = {}; parseJ_(r['器材'], []).forEach(function (x) { need[x.c] = (need[x.c] || 0) + num_(x.q, 1); });
    use(r['單號'], d_(r['借用日']), d_(r['歸還日']), need);
  });
  return { total: total, occ: occ, by: by, days: days };
}
// 這張單實際占用器材的期間：提早取件從取件那天算，逾期未還算到今天
function span_(r, today) {
  let a = d_(r['借用日']), b = d_(r['歸還日']);
  if (r['狀態'] !== '預訂') {
    const got = d_(r['借出時間']);
    if (got && got < a) a = got;
    if (b < today) b = today;
  }
  return { a: a, b: b };
}

function shortage_(form, excludeId) {
  const r = availability_(form.start, form.end, excludeId, true);   // 只有後台會檢查，所以「內部用」的也算
  const short = [];
  form.items.forEach(function (x) {
    const a = r[x.c] ? r[x.c].avail : 0;
    if (x.q > a) short.push(x.n + '：要 ' + x.q + '，可借 ' + a);
  });
  return short;
}

// 這段期間每一台被誰占用：其他預訂指定的編號、借出中還沒還的；回傳 {編號: 說明}
// onlyBook：只看「預訂指定」的（取件時用）
function unitBusy_(start, end, excludeId, onlyBook) {
  const m = {}, today = today_();
  tbl_(SH.LOAN).rows.forEach(function (r) {
    const st = r['狀態'];
    if (ACTIVE.indexOf(st) < 0 || r['單號'] === excludeId) return;
    if (onlyBook && st !== '預訂') return;
    const p = span_(r, today), a = p.a, b = p.b;
    if (!a || !b || a > end || b < start) return;
    const per = Number(a.slice(5, 7)) + '/' + Number(a.slice(8)) + '–' + Number(b.slice(5, 7)) + '/' + Number(b.slice(8));
    if (st === '預訂') parseJ_(r['器材'], []).forEach(function (x) { (x.u || []).forEach(function (u) { m[u] = r['單號'] + ' 已指定預訂（' + per + '）'; }); });
    else {
      const ret = {}; parseJ_(r['歸還明細'], []).forEach(function (x) { ret[x.u] = true; });
      parseJ_(r['借出明細'], []).forEach(function (x) { if (!ret[x.u]) m[x.u] = r['單號'] + ' 借出中（' + per + '）'; });
    }
  });
  return m;
}
// 代訂一定要指定編號：每台都要存在、屬於這項器材、可以借、這段期間沒被占用
function unitsCheck_(form, excludeId) {
  const units = {}; tbl_(SH.UNIT).rows.forEach(function (u) { units[u['編號']] = u; });
  const busy = unitBusy_(form.start, form.end, excludeId);
  form.items.forEach(function (x) {
    if (!x.u || !x.u.length) throw new Error(x.n + '：請勾選要借的編號（代訂一定要指定是哪幾台）。');
    x.u.forEach(function (id) {
      const u = units[id];
      if (!u || u['器材代號'] !== x.c) throw new Error('找不到 ' + x.n + ' 的編號 ' + id + '。');
      if (!lendable_(u['狀態'], true)) throw new Error(id + ' 目前是「' + unitState_(u['狀態']) + '」，不能預訂，請換一台。');
      if (busy[id]) throw new Error(id + ' 這段期間已被占用：' + busy[id] + '，請換一台。');
    });
  });
}

// 代訂畫面：每一台的狀態，以及這段期間有沒有被占用
function admBookUnits(token, start, end, excludeId) {
  const me = auth_(token);
  if (!me.can.booking && !me.can.edit) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  start = d_(start); end = d_(end);
  const ok = start && end && end >= start;
  const busy = ok ? unitBusy_(start, end, String(excludeId || '')) : {};
  const av = ok ? availability_(start, end, String(excludeId || ''), true) : {};
  const avail = {}; Object.keys(av).forEach(function (k) { avail[k] = av[k].avail; });
  return {
    units: tbl_(SH.UNIT).rows.filter(function (u) { return u['編號']; }).map(function (u) {
      return { u: u['編號'], c: u['器材代號'], prop: u['財產編號'], model: u['型號'] || '', brand: u['廠牌'] || '', place: u['存放位置'] || '', state: unitState_(u['狀態']), busy: busy[u['編號']] || '' };
    }),
    avail: ok ? avail : null
  };
}

// 目前借出中、還沒歸還的器材單位 → 單號
function outUnits_(loanRows, exceptId) {
  const m = {};
  loanRows.forEach(function (r) {
    if ((r['狀態'] !== '借出中' && r['狀態'] !== '部分歸還') || r['單號'] === exceptId) return;
    const ret = {}; parseJ_(r['歸還明細'], []).forEach(function (x) { ret[x.u] = true; });
    parseJ_(r['借出明細'], []).forEach(function (x) { if (!ret[x.u]) m[x.u] = r['單號']; });
  });
  return m;
}

/* ===================== 共用：表單、借用單 ===================== */

// 下架的器材不能借（keep：修改預訂時原本就有的器材可以保留）
function offCheck_(items, keep) {
  const off = {}; tbl_(SH.ITEM, true).rows.forEach(function (x) { if (x['顯示'] === '否') off[x['代號']] = x['名稱']; });
  (items || []).forEach(function (x) { if (off[x.c] && (keep || []).indexOf(x.c) < 0) throw new Error(off[x.c] + ' 已下架，目前無法借用。'); });
}
function checkForm_(f, staff, keep) {
  f = f || {};
  const form = {
    name: clip_(f.name, 30), dept: deptName_(clip_(f.dept, 40)), phone: clip_(f.phone, 30), place: clip_(f.place, 40),
    start: d_(f.start), end: d_(f.end), items: [], note: clip_(f.note, 300)
  };
  if (!form.name || !form.dept || !form.phone || !form.place) throw new Error('請填寫申請人、單位、電話與使用地點。');
  if (nameErr_(form.name)) throw new Error(nameErr_(form.name));
  if (!phoneOk_(form.phone)) throw new Error('聯絡電話格式不正確：請填手機（09 開頭 10 碼）、含區碼的市話，或勾選「校內分機」填 4 位數。');
  if (!form.start || !form.end) throw new Error('請選擇借用與歸還日期。');
  if (form.end < form.start) throw new Error('歸還日期不能早於借用日期。');
  if (!staff && form.start < today_()) throw new Error('借用日期不能是過去的日期。');
  if (addDays_(form.start, 366) < form.end) throw new Error('借用期間太長，請洽中心。');
  // 週末與不開放借用日不能借還；代訂由同仁自行決定，不受限制
  const why = staff ? function () { return ''; } : blockedWhy_(closedSet_(), getSettings_()['週末不開放借還'] !== '否');
  [['借用日', form.start], ['歸還日', form.end]].forEach(function (p) {
    const w = why(p[1]);
    if (w) throw new Error(p[1] + '（' + p[0] + '）' + w + '，請換一天。');
  });
  const items = {};
  tbl_(SH.ITEM, true).rows.forEach(function (x) { items[x['代號']] = x; });
  const seen = {};
  // 每項最多只能借到總台數（申請頁只算「可借」，代填連「內部用」也算）；沒設每單限借也一樣
  const totals = usableCount_(tbl_(SH.UNIT).rows, staff);
  (f.items || []).slice(0, 40).forEach(function (x) {
    const it = items[String(x.c)];
    // 代訂：指定編號，數量就是指定的台數
    const us = staff && Array.isArray(x.u) ? x.u.map(function (v) { return clip_(v, 20); }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).slice(0, 99) : null;
    const q = us ? us.length : Math.floor(Number(x.q));
    if (!it || !(q >= 1 && q <= 999) || seen[x.c]) return;
    const lim = limitOf_(it);
    if (lim && q > lim && !staff) throw new Error(it['名稱'] + ' 每張單最多借 ' + lim + ' 台。');
    if (it['顯示'] === '否' && (keep || []).indexOf(it['代號']) < 0) throw new Error(it['名稱'] + ' 已下架，目前無法借用，請從清單移除。');
    const total = totals[it['代號']] || 0;
    if (q > total) throw new Error(total ? it['名稱'] + ' 最多只能借 ' + total + ' 台。' : it['名稱'] + ' 目前無法借用，請從清單移除。');
    seen[x.c] = true;
    const o = { c: it['代號'], n: it['名稱'], q: q, note: clip_(x.note, 60) };
    if (us) o.u = us;
    form.items.push(o);
  });
  if (!form.items.length) throw new Error('借用清單是空的，請先加入器材。');
  return form;
}

// 姓名：不能有數字（半形、全形），至少要有一個文字；中文、英文、原住民族名和外文姓名都可以
function nameErr_(v) {
  v = String(v || '');
  return /[0-9０-９]/.test(v) ? '申請人姓名不能有數字，請確認有沒有填錯欄位。' : /\p{L}/u.test(v) ? '' : '申請人請填寫姓名。';
}
// 手機 09 開頭 10 碼；市話含區碼 9～10 碼（校內分機會加上學校總機號碼一起存）；後面可加「#123」或「分機123」
function phoneOk_(v) {
  const d = String(v || '').replace(/[\s\-()（）．.]/g, '').replace(/^\+?886/, '0');
  const m = d.match(/^(\d+)(?:(?:#|分機|轉|ext)\d{1,6})?$/i);
  return !!m && (/^09\d{8}$/.test(m[1]) || /^0[2-8]\d{7,8}$/.test(m[1]));
}

function createLoan_(form, how, me, fromApp, applyDate) {
  const id = nextId_('R');
  const t = tbl_(SH.LOAN);
  add_(t, { '單號': id, '狀態': '預訂', '建立方式': how, '申請人': form.name, '單位': form.dept, '電話': form.phone, '使用地點': form.place,
    '借用日': form.start, '歸還日': form.end, '申請日': applyDate || today_(), '器材': JSON.stringify(form.items), '器材摘要': summary_(form.items),
    '借出明細': '[]', '歸還明細': '[]', '備註': form.note || '', '來源申請': fromApp || '', '建立時間': now_(), '建立者': me.name, '更新時間': now_() });
  return id;
}

function findLoan_(id) {
  const t = tbl_(SH.LOAN);
  const row = t.rows.filter(function (x) { return x['單號'] === String(id); })[0];
  if (!row) throw new Error('找不到借用單 ' + id + '。');
  return { t: t, row: row };
}

const OWE = '未歸還配件：', OWE_DEP = '抵押證件還沒還給借用人';
function loanOut_(r) {
  const outs = parseJ_(r['借出明細'], []), rets = parseJ_(r['歸還明細'], []);
  const ret = {}; rets.forEach(function (x) { ret[x.u] = true; });
  const extras = parseJ_(r['加借配件'], []).map(function (x) { return { n: x.n, q: x.q, back: x.back || [], left: extraLeft_(x) }; });
  // 最後一次點收的時間（器材或加借配件）
  const lastRet = extras.reduce(function (a, x) { return a.concat(x.back); }, rets.slice()).sort(function (a, b) { return String(a.at || '') < String(b.at || '') ? -1 : 1; }).pop() || {};
  // 已經點收、但配件或證件還沒還的，列出來提醒；按「已補齊」後就不再顯示
  const owe = rets.filter(accOwe_).map(function (x) { return x.u + ' 的配件：' + String(x.note).split(OWE).pop(); });
  const oweAcc = owe.length > 0, st = loanSt_(r);
  // only：器材和加借配件都還了，只差證件，所以還沒結案
  const only = st === '部分歸還' && depOwe_(r) && outs.every(function (x) { return ret[x.u]; }) && extras.every(function (x) { return !x.left; });
  const oweDep = only || (['已歸還', '歸還異常'].indexOf(st) >= 0 && depOwe_(r));
  if (oweDep) owe.push(OWE_DEP);
  return {
    extras: extras, owe: owe, oweAcc: oweAcc, oweDep: oweDep, only: only,
    id: r['單號'], status: st, how: r['建立方式'], name: r['申請人'], dept: r['單位'], phone: r['電話'], place: r['使用地點'],
    start: d_(r['借用日']), end: d_(r['歸還日']), applyDate: d_(r['申請日']), items: parseJ_(r['器材'], []), summary: r['器材摘要'],
    ext: r['分機'], deposit: r['抵押證件'], outs: outs, outAt: r['借出時間'], outBy: r['借出同仁'], rets: rets,
    outUnits: outs.filter(function (x) { return !ret[x.u]; }).map(function (x) { return x.u; }),
    retDate: r['歸還日期'], retTime: lastRet.time || '', returner: r['歸還人'], returnerTel: r['歸還人電話'], inBy: r['收件同仁'], depositBack: r['證件歸還'],
    note: r['備註'], fromApp: r['來源申請'], created: r['建立時間'], createdBy: r['建立者']
  };
}

function appOut_(r) {
  return { id: r['單號'], at: r['送出時間'], name: r['申請人'], dept: r['單位'], phone: r['電話'], place: r['使用地點'],
    start: d_(r['借用日']), end: d_(r['歸還日']), items: parseJ_(r['器材'], []), summary: r['器材摘要'], note: r['備註'] || '' };
}

function itemOut_(x) {
  return { code: x['代號'], cat: x['類別'], name: x['名稱'], tag: x['標籤'], acc: splitList_(x['附帶配件']),
    rel: splitList_(x['常一起借']), desc: x['說明'], limit: limitOf_(x), off: x['顯示'] === '否' };
}

// 每張單最多能借幾台；0 代表不限制
function limitOf_(x) { const n = Math.floor(Number(x['每單限借'])); return n >= 1 ? n : 0; }

function summary_(items) { return items.map(function (x) { return x.n + ' ×' + x.q; }).join('、'); }
function byStart_(a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; }

function maskPhones_(obj, me, keys) {
  if (me.can.phone) return obj;
  keys.forEach(function (k) { (obj[k] || []).forEach(function (l) { l.phone = mask_(l.phone); l.returnerTel = mask_(l.returnerTel); }); });
  return obj;
}
function mask_(p) { p = String(p || ''); return p.length > 4 ? p.slice(0, 2) + '******' + p.slice(-3) : p; }

/* ===================== 學期、休息日 ===================== */

function termList_() {
  return tbl_(SH.TERM).rows.map(function (r) { return { year: String(r['學年度']), sem: String(r['學期']), start: d_(r['開始']), end: d_(r['結束']) }; })
    .filter(function (x) { return x.start && x.end; });
}
function termOf_(date) {
  const t = termList_().filter(function (x) { return date >= x.start && date <= x.end; })[0];
  if (t) return { year: t.year, sem: t.sem };
  const y = Number(date.slice(0, 4)) - 1911, m = Number(date.slice(5, 7));
  return m >= 8 ? { year: String(y), sem: '1' } : m === 1 ? { year: String(y - 1), sem: '1' } : { year: String(y - 1), sem: '2' };
}
function closedList_() {
  return tbl_(SH.CLOSE).rows.map(function (r) {
    const a = d_(r['開始']), b = d_(r['結束']) || a;
    let dates = unpackDates_(r['日期']);
    if (!dates.length && a) { for (let d = a, i = 0; d <= b && i < 1000; d = addDays_(d, 1), i++) dates.push(d); } // 舊資料只有起訖
    return { start: dates[0] || a, end: dates[dates.length - 1] || b, note: r['說明'], dates: dates };
  }).filter(function (x) { return x.dates.length; });
}
function blockedWhy_(closed, weekend) {
  return function (d) {
    if (closed[d]) return '不開放借還（' + closed[d] + '）';
    const wd = new Date(d + 'T00:00:00Z').getUTCDay();
    if (weekend && (wd === 0 || wd === 6)) return '是週末，不開放借還';
    return '';
  };
}
function closedSet_() { const m = {}; closedList_().forEach(function (c) { c.dates.forEach(function (d) { m[d] = c.note || '中心休息'; }); }); return m; }
// 連續的日期存成「起~迄」，不連續的用逗號分開
function packDates_(ds) {
  const out = [];
  for (let i = 0; i < ds.length;) {
    let j = i;
    while (j + 1 < ds.length && addDays_(ds[j], 1) === ds[j + 1]) j++;
    out.push(j > i ? ds[i] + '~' + ds[j] : ds[i]);
    i = j + 1;
  }
  return out.join(',');
}
function unpackDates_(txt) {
  const out = [];
  String(txt || '').replace(/^'/, '').split(/[,，\s]+/).forEach(function (part) {
    const m = part.split('~'), a = d_(m[0]), b = d_(m[1] || m[0]);
    if (!a || !b || b < a) return;
    for (let d = a, i = 0; d <= b && i < 1000; d = addDays_(d, 1), i++) out.push(d);
  });
  return out.sort();
}

/* ===================== 登入驗證 ===================== */

function auth_(token, perm, allowMustChange) {
  if (!/^[0-9a-f-]{44}$/.test(String(token || ''))) throw new Error('LOGIN');
  const c = CacheService.getScriptCache();
  const tk = parseJ_(c.get('tk_' + token), null);
  if (!tk) throw new Error('LOGIN');
  if ((tk.e || '') !== ENV_) env_(tk.e === 'T' ? 'T' : '');   // 測試帳號：這次執行全部改用測試資料
  const A = authData_();
  const u = Object.prototype.hasOwnProperty.call(A.users, tk.u) ? A.users[tk.u] : null;
  if (!u || u['狀態'] === '停用' || tk.s !== u.s) { c.remove('tk_' + token); throw new Error('LOGIN'); }
  if (Date.now() - (tk.t || 0) > 60000) tokenPut_(token, tk);   // 一分鐘最多延長一次
  const can = permsOf_(u['角色'], A.perms);
  if (u['需改密碼'] === '是' && !allowMustChange) throw new Error('MUSTCHANGE');
  if (perm && !can[perm]) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  return { u: u, name: u['姓名'], can: can };
}

// 帳號與權限：讀一次就快取，資料有改才重讀
function authData_() {
  const key = 'au' + ver_('v_user');
  const hit = cacheGet_(key);
  if (hit) return hit;
  const users = {};
  tbl_(SH.USER).rows.forEach(function (u) { users[u['帳號']] = { '帳號': u['帳號'], '姓名': u['姓名'], '角色': u['角色'], '狀態': u['狀態'], '需改密碼': u['需改密碼'], s: stamp_(u) }; });
  const perms = tbl_(SH.PERM).rows.map(function (p) { return [p['功能代碼'], p['管理員'], p['工讀生']]; });
  const out = { users: users, perms: perms };
  cachePut_(key, out, 1800);
  return out;
}

function permsOf_(role, perms) {
  const can = {};
  const col = role === '管理員' ? 1 : 2;
  (perms || authData_().perms).forEach(function (p) { can[p[0]] = role === '最高管理員' || p[col] === '是'; });
  can.users = role === '最高管理員';
  return can;
}

function meOut_(u) {
  return { acc: u['帳號'], name: u['姓名'], role: u['角色'], mustChange: u['需改密碼'] === '是', pic: picOf_(u['帳號']), test: ENV_ ? testProp_('TESTAT') || now_() : '', can: permsOf_(u['角色']), url: getSettings_()['網頁網址'] || '' };
}

/* ===================== 我的帳號：頭像 ===================== */
function picRow_(acc) { return tblSoft_(SH.PIC).rows.filter(function (x) { return x['帳號'] === acc; })[0]; }
function picOf_(acc) { const r = picRow_(acc); return r && /^data:image\//.test(r['圖片']) ? r['圖片'] : ''; }
function picOk_(v) {
  v = String(v || '');
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 40000) throw new Error('圖片格式不正確或太大，請換一張。');
  return v;
}
function admMe(token) {
  const me = auth_(token), r = picRow_(me.u['帳號']);
  return { me: meOut_(me.u), cfg: r ? parseJ_(r['設定'], null) : null };
}
// 每個人只能改自己的頭像；cfg 是自己組合時選的零件，下次打開可以接著改
function admMeSave(token, x) {
  const me = auth_(token), acc = me.u['帳號'], cfg = {};
  x = x || {};
  const pic = x.pic ? picOk_(x.pic) : '';
  if (x.cfg && typeof x.cfg === 'object') ['h', 'b', 'i', 'g', 'hc', 'sk', 'cc', 'bg', 'v'].forEach(function (k) { const v = String(x.cfg[k] || ''); if (/^[A-Za-z0-9-]{1,24}$/.test(v)) cfg[k] = v; });
  return withLock_(function () {
    const t = tblMk_(SH.PIC), r = t.rows.filter(function (y) { return y['帳號'] === acc; })[0];
    // 不開放自己上傳：只能用預設頭像，或自己組合的
    if (pic && !cfg.h && !(r && r['圖片'] === pic)) throw new Error('請從預設頭像挑選，或自己組合。');
    const o = { '帳號': acc, '圖片': pic, '設定': Object.keys(cfg).length ? JSON.stringify(cfg) : '', '更新時間': now_() };
    if (!pic) { if (r) delRows_(t, [r]); } else if (r) { Object.keys(o).forEach(function (k) { r[k] = o[k]; }); put_(t, r); } else add_(t, o);
    log_(me.name, pic ? '更換頭像' : '移除頭像', '', '');
    return { ok: true, me: meOut_(me.u) };
  });
}
function admAvatarKit(token) { auth_(token); return avatarKit_(); }

function addUser_(acc, name, role, pw) {
  const t = tbl_(SH.USER);
  const u = { '帳號': acc, '姓名': name, '角色': role, '狀態': '啟用', '需改密碼': '否', '錯誤次數': '0', '鎖定至': '', '最後登入': '', '建立時間': now_() };
  setPw_(u, pw);
  add_(t, u);
}
function setPw_(u, pw) { u['鹽'] = Utilities.getUuid().replace(/-/g, ''); u['雜湊'] = hash_(pw, u['鹽']); }
function hash_(pw, salt) {
  let h = salt + ':' + pw;
  for (let i = 0; i < 300; i++) {
    h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + ':' + salt, Utilities.Charset.UTF_8)
      .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  }
  return h;
}
function cleanAcc_(s) { s = String(s || '').trim().toLowerCase(); return /^[a-z0-9_]{3,20}$/.test(s) ? s : ''; }

/* ===================== 測試帳號 =====================
   三個身分各可以有一個測試帳號，由最高管理員在「帳號與權限」建立。用測試帳號登入後，
   所有讀寫都換到另一份「測試用」試算表，快取、單號、設定值也分開存，碰不到正式資料；申請頁永遠只用正式資料。 */
let ENV_ = '';   // 空白＝正式；'T'＝測試資料
const TEST_NAMES = { '最高管理員': '測試最高管理員', '管理員': '測試管理員', '工讀生': '測試工讀生' };
const TEST_STAFF = [['demo_wang', '王小芸', '管理員'], ['demo_chen', '陳冠宇', '工讀生'], ['demo_lin', '林思妤', '工讀生']];   // 模擬單上的經手人，密碼是亂數，不能登入
// 快取、設定值：測試時一律加上前綴，和正式的分開
function cache_() {
  const c = CacheService.getScriptCache(); if (!ENV_) return c;
  const p = ENV_ + '~';
  return {
    get: function (k) { return c.get(p + k); }, put: function (k, v, s) { c.put(p + k, v, s); }, remove: function (k) { c.remove(p + k); },
    putAll: function (o, s) { const n = {}; Object.keys(o).forEach(function (k) { n[p + k] = o[k]; }); c.putAll(n, s); },
    getAll: function (ks) { const r = c.getAll(ks.map(function (k) { return p + k; })), n = {}; Object.keys(r).forEach(function (k) { n[k.slice(p.length)] = r[k]; }); return n; }
  };
}
function props_() {
  const s = PropertiesService.getScriptProperties(); if (!ENV_) return s;
  const p = ENV_ + '~';
  return { getProperty: function (k) { return s.getProperty(p + k); }, setProperty: function (k, v) { s.setProperty(p + k, v); } };
}
function env_(e) { ENV_ = e; BOOK_ = null; MEMO_ = {}; V_ = null; DIRTY_ = null; }
// 暫時切到另一份資料做一件事，做完一定切回來
function inEnv_(e, fn) {
  if (ENV_ === e) return fn();
  if (DIRTY_) throw new Error('程式錯誤：存檔途中不能切換資料。');
  const old = [ENV_, BOOK_, MEMO_, V_];
  env_(e);
  try { return fn(); } finally { ENV_ = old[0]; BOOK_ = old[1]; MEMO_ = old[2]; V_ = old[3]; DIRTY_ = null; }
}
function noTest_() { if (ENV_) throw new Error('測試模式不能使用這項功能，它會建立正式的檔案和排程。請用正式帳號操作。'); }
function testProp_(k, v) { const p = PropertiesService.getScriptProperties(); if (v === undefined) return p.getProperty(k) || ''; p.setProperty(k, String(v)); return v; }
function testMap_() { return parseJ_(testProp_('TESTACC'), {}); }   // { 角色: 帳號名 }
function testBook_() {
  const id = testProp_('TESTSSID');
  if (!id || id === testProp_('SSID')) throw new Error('還沒有測試資料，請最高管理員用正式帳號到「帳號與權限」建立測試帳號。');
  try { return SpreadsheetApp.openById(id); } catch (e) { throw new Error('找不到測試用的試算表，可能已經被刪除。請最高管理員用正式帳號到「帳號與權限」重新建立測試帳號。'); }
}
function testReady_() { if (!testProp_('TESTSSID') || !testProp_('TESTAT')) return false; try { testBook_(); return true; } catch (e) { return false; } }
function testHas_(acc) { const m = testMap_(); return Object.keys(m).some(function (r) { return m[r] === acc; }); }
function testLock_(fn) {
  const lock = LockService.getUserLock();   // 準備測試資料比較久，不用正式存檔的那個鎖，才不會卡住別人
  if (!lock.tryLock(30000)) throw new Error('測試資料正在準備中，請稍後再試一次。');
  try { return fn(); } finally { lock.releaseLock(); }
}
function testInfo_() {
  const m = testMap_(), ok = testReady_();
  const rows = ok ? inEnv_('T', function () { return tbl_(SH.USER).rows.map(function (u) { return [u['帳號'], u['最後登入']]; }); }) : [];
  return { at: ok ? testProp_('TESTAT') : '', lost: !ok && Object.keys(m).length > 0,
    list: ROLES.map(function (r) { const u = m[r] && rows.filter(function (x) { return x[0] === m[r]; })[0]; return { role: r, acc: u ? m[r] : '', last: u ? u[1] : '' }; }) };
}
function admTestMake(token, role, acc, pw) {
  const me = auth_(token, 'users'); noTest_();
  if (ROLES.indexOf(role) < 0) throw new Error('請選擇身分。');
  acc = cleanAcc_(acc); pw = String(pw || '');
  if (!acc) throw new Error('帳號名請用英文、數字或底線，3～20 個字。');
  if (pwProblem_(pw)) throw new Error(pwProblem_(pw));
  if (tbl_(SH.USER).rows.some(function (u) { return u['帳號'] === acc; })) throw new Error('「' + acc + '」已經是正式帳號，請換一個帳號名。');
  testLock_(function () {
    if (!testReady_()) { testProp_('TESTACC', '{}'); testBuild_(); }
    const m = testMap_();
    if (m[role]) throw new Error(role + '的測試帳號已經建立過了。');
    inEnv_('T', function () { withLock_(function () {
      if (tbl_(SH.USER).rows.some(function (u) { return u['帳號'] === acc; })) throw new Error('「' + acc + '」已經有人用了，請換一個帳號名。');
      addUser_(acc, TEST_NAMES[role], role, pw);
    }); });
    m[role] = acc; testProp_('TESTACC', JSON.stringify(m));
  });
  log_(me.name, '建立測試帳號', acc, role);
  return { ok: true };
}
function admTestPw(token, role, pw) {
  const me = auth_(token, 'users'); noTest_();
  const acc = testMap_()[role]; pw = String(pw || '');
  if (!acc) throw new Error('找不到這個測試帳號。');
  if (pwProblem_(pw)) throw new Error(pwProblem_(pw));
  inEnv_('T', function () { withLock_(function () {
    const t = tbl_(SH.USER), u = t.rows.filter(function (x) { return x['帳號'] === acc; })[0];
    if (!u) throw new Error('找不到這個測試帳號。');
    setPw_(u, pw); u['需改密碼'] = '否'; u['錯誤次數'] = '0'; u['鎖定至'] = ''; u['狀態'] = '啟用';
    put_(t, u);
  }); });
  log_(me.name, '修改測試帳號密碼', acc, role);
  return { ok: true };
}
function admTestDrop(token, role) {
  const me = auth_(token, 'users'); noTest_();
  const m = testMap_(), acc = m[role];
  if (!acc) throw new Error('找不到這個測試帳號，可能已經刪除了。');
  if (testReady_()) inEnv_('T', function () { withLock_(function () { const t = tbl_(SH.USER); delRows_(t, t.rows.filter(function (x) { return x['帳號'] === acc; })); }); });
  delete m[role]; testProp_('TESTACC', JSON.stringify(m));
  log_(me.name, '刪除測試帳號', acc, role);
  return { ok: true };
}
// 重設測試資料：測試帳號自己可以按，正式的最高管理員也可以按。設定和器材重新從正式系統抄一份，借用單換成新的模擬單
function admTestReset(token) {
  const me = auth_(token);
  if (!ENV_ && !me.can.users) throw new Error('你的帳號沒有這項功能的權限，請洽最高管理員。');
  if (!testReady_()) throw new Error('還沒有測試資料，請先建立測試帳號。');
  testLock_(function () { inEnv_('', testFill_); });
  return { ok: true, at: testProp_('TESTAT') };
}
// 測試帳號的畫面需要照片、可借台數時走這裡，才會讀到測試資料
function admPub(token, fn, args) {
  auth_(token);
  const F = { pubPhotos: pubPhotos, pubPhotosMore: pubPhotosMore, pubAvail: pubAvail, pubFree: pubFree, pubCatalog: pubCatalog };
  if (!Object.prototype.hasOwnProperty.call(F, String(fn))) throw new Error('不允許。');
  return F[fn].apply(null, (Array.isArray(args) ? args : []).slice(0, 3));
}
function testBuild_() {
  let ok = false; try { ok = !!testBook_(); } catch (e) {}
  testProp_('TESTAT', '');
  if (!ok) testProp_('TESTSSID', SpreadsheetApp.create('測試用：' + (getSettings_()['系統名稱'] || LOOK_DEF.name) + '（可以隨時重設，不影響正式資料）').getId());
  testFill_();
}
// 在正式環境執行：先讀好要抄的分頁，再切過去寫。借用單、申請、帳號、頭像、操作紀錄都不抄，不會帶到任何借用人的資料
function testFill_() {
  if (ENV_) throw new Error('程式錯誤：要從正式資料開始抄。');
  env_('');
  const copy = [SH.SET, SH.ITEM, SH.UNIT, SH.PERM, SH.TERM, SH.CLOSE, SH.TIP, SH.PHOTO, SH.NEWS, SH.RULE, SH.FORM], src = {};
  copy.forEach(function (n) { src[n] = tblSoft_(n).rows.map(function (r) { return HEAD[n].map(function (h) { return r[h] == null ? '' : String(r[h]); }); }); });
  src[SH.SET].forEach(function (r) { if (r[0] === '網頁網址') r[1] = ''; });
  src[SH.UNIT].forEach(function (r) { r[HEAD[SH.UNIT].indexOf('備註')] = ''; });
  [SH.RULE, SH.FORM].forEach(function (n) { src[n].forEach(function (r) { r[HEAD[n].indexOf('建立者')] = ''; }); });
  const depts = deptRows_(), accs = testMap_();
  testProp_('TESTAT', '');
  inEnv_('T', function () {
    const book = book_(), keep = {};
    const us = book.getSheetByName(SH.USER);
    if (us && us.getLastRow() > 1) us.getRange(1, 1, us.getLastRow(), HEAD[SH.USER].length).getValues().slice(1).forEach(function (r) { keep[String(r[0])] = r.map(function (v) { return String(v); }); });
    const put = function (name, rows) {
      const n = HEAD[name].length; let sh = book.getSheetByName(name);
      if (!sh) { sh = book.insertSheet(name); sh.setFrozenRows(1); }
      const last = sh.getLastRow(); if (last > 1) sh.getRange(2, 1, last - 1, Math.max(n, sh.getLastColumn())).clearContent();
      room_(sh, rows.length + 60);
      sh.getRange(1, 1, 1, n).setValues([HEAD[name]]).setBackground('#8A4B00').setFontColor('#ffffff').setFontWeight('bold');
      sh.getRange(2, 1, sh.getMaxRows() - 1, n).setNumberFormat('@');
      for (let i = 0; i < rows.length; i += 200) { const g = rows.slice(i, i + 200); sh.getRange(i + 2, 1, g.length, n).setValues(g.map(function (r) { return r.map(safe_); })); }
    };
    copy.forEach(function (n) { put(n, src[n]); });
    deptWrite_(depts);
    bumpAll_(); MEMO_ = {};
    const sim = testSim_(depts), obj = function (name, list) { return list.map(function (o) { return HEAD[name].map(function (h) { return o[h] == null ? '' : String(o[h]); }); }); };
    if (Object.keys(sim.bad).length) {   // 異常單上的那一台改成維修中
      const cu = HEAD[SH.UNIT]; src[SH.UNIT].forEach(function (r) { const b = sim.bad[r[0]]; if (b) { r[cu.indexOf('狀態')] = '維修中'; r[cu.indexOf('備註')] = b; } }); put(SH.UNIT, src[SH.UNIT]);
    }
    put(SH.APP, obj(SH.APP, sim.apps)); put(SH.LOAN, obj(SH.LOAN, sim.loans)); put(SH.LOG, sim.log); put(SH.PIC, []);
    // 測試帳號：密碼留著，姓名、角色、狀態恢復原樣；模擬經手人的密碼是亂數
    const users = [];
    ROLES.forEach(function (role) { const r = accs[role] && keep[accs[role]]; if (r) users.push([r[0], TEST_NAMES[role], role, '啟用', r[4], r[5], '否', '0', '', r[9], r[10]]); });
    TEST_STAFF.forEach(function (x, i) { const u = {}; setPw_(u, Utilities.getUuid()); users.push([x[0], x[1], x[2], '啟用', u['雜湊'], u['鹽'], '否', '0', '', sim.last[i], sim.first]); });
    put(SH.USER, users);
    book.getSheets().forEach(function (s) { if (!HEAD[s.getName()] && book.getSheets().length > 1) book.deleteSheet(s); });
    const p = props_(); p.setProperty('seq_A', String(sim.apps.length)); p.setProperty('seq_R', String(sim.loans.length)); p.setProperty('PHNEXT', '');
    try { SpreadsheetApp.flush(); } catch (e) {}
    bumpAll_(); MEMO_ = {};
  });
  testProp_('TESTAT', now_());
}
/* 模擬單：日期都從今天算起，每一種狀態都有。人名、電話是編的，單位和器材用系統裡現有的 */
function testSim_(depts) {
  const today = today_(), nowMs = Date.now(), why = blockedWhy_(closedSet_(), getSettings_()['週末不開放借還'] !== '否');
  const wd = function (n) { let d = today, k = Math.abs(n), i = 0; while (k && i++ < 200) { d = addDays_(d, n < 0 ? -1 : 1); if (!why(d)) k--; } return d; };
  const ago = function (min) { return Utilities.formatDate(new Date(nowMs - min * 60000), TZ, 'yyyy-MM-dd HH:mm'); };
  const D = depts.filter(function (x) { return x.show && x.name !== DEPT_OTHER; }).map(function (x) { return x.name; }), dept = function (i) { return D.length ? D[(i * 7 + 3) % D.length] : '示範單位'; };
  const N = ['林佳穎', '張育誠', '黃詩涵', '李承翰', '吳雅婷', '劉俊宏', '蔡宜庭', '楊子傑', '許家瑜', '鄭文凱', '謝佩珊', '洪志明', '曾郁文', '賴建宏', '周思齊', '葉欣怡', '蘇柏翰', '江美玲', '何宗翰', '羅婉如', '高偉哲', '簡筱涵', '范志豪', '彭雅雯'];
  const PL = ['201 教室', '第一會議室', '103 視聽教室', '大禮堂', '301 教室', '502 研討室', '校外拍攝', '337 電腦教室'];
  const tel = function (i) { return '0900-000-' + ('00' + (101 + i)).slice(-3); }, who = function (i) { return TEST_STAFF[i % TEST_STAFF.length][1]; };
  // 器材：依類別輪流挑，讓單子看起來是各種設備都有人借。使用中的單，每一台只用一次
  const byCat = {}, info = {}, pool = {}, all = [];
  tbl_(SH.ITEM, true).rows.forEach(function (x) { if (x['代號'] && x['顯示'] !== '否') { info[x['代號']] = { n: x['名稱'], acc: splitList_(x['附帶配件']) }; (byCat[x['類別']] = byCat[x['類別']] || []).push(x['代號']); } });
  tbl_(SH.UNIT).rows.forEach(function (u) { if (info[u['器材代號']] && lendable_(u['狀態'])) (pool[u['器材代號']] = pool[u['器材代號']] || []).push(u['編號']); });
  const total = {}; Object.keys(pool).forEach(function (c) { total[c] = pool[c].slice(); });
  for (let i = 0, more = true; more; i++) { more = false; Object.keys(byCat).forEach(function (k) { const c = byCat[k][i]; if (c) { more = true; if (total[c]) all.push(c); } }); }
  let at = 0;
  const take = function (kinds, each) {   // 挑幾種、每種幾台
    const out = [];
    for (let i = 0; i < all.length && out.length < kinds; i++) { const c = all[at++ % all.length]; if (pool[c].length > (total[c].length > 2 ? 1 : 0)) out.push({ c: c, u: pool[c].splice(0, Math.min(each || 1, Math.max(1, pool[c].length - 1))) }); }
    return out;
  };
  const items = function (g, withU) { return g.map(function (x) { const o = { c: x.c, n: info[x.c].n, q: x.u.length }; if (withU) o.u = x.u; return o; }); };
  const units = function (g) { return g.reduce(function (a, x) { return a.concat(x.u.map(function (u) { return { u: u, acc: info[x.c].acc.slice(0, 6), c: x.c }; })); }, []); };
  const apps = [], loans = [], bad = {}; let p = 0;
  // 待處理申請：今天陸續送進來的
  [[1, 1, 1, 3, 410], [2, 1, 2, 4, 265], [1, 2, 3, 3, 150], [3, 1, 4, 7, 72], [1, 1, 6, 8, 18]].forEach(function (x, i) {
    const g = take(x[0], x[1]); if (!g.length) return; const L = items(g), k = p++;
    apps.push({ '單號': 'A-' + ('000' + (apps.length + 1)).slice(-4), '送出時間': ago(x[4]), '申請人': N[k], '單位': dept(k), '電話': tel(k), '使用地點': PL[k % PL.length], '借用日': wd(x[2]), '歸還日': wd(x[3]), '器材': JSON.stringify(L), '器材摘要': summary_(L), '備註': i === 1 ? '活動當天早上 8 點半會到中心領取。' : '' });
  });
  const add = function (g, o) {
    if (!g.length) return; const k = p++ % N.length, how = o.how || (p % 3 ? '線上申請' : '代填'), L = items(g, how === '代填'), made = o.made + ' ' + ['09:20', '10:45', '13:35', '15:10', '16:25'][p % 5];
    const r = { '狀態': o.st, '建立方式': how, '申請人': N[k], '單位': dept(p), '電話': tel(p % 90), '使用地點': PL[p % PL.length], '借用日': o.a, '歸還日': o.b, '申請日': o.made, '器材': JSON.stringify(L), '器材摘要': summary_(L), '借出明細': '[]', '歸還明細': '[]', '備註': o.note || '', '建立時間': made, '建立者': who(p), '更新時間': made };
    if (o.out) {
      const U = units(g), t = o.out + ' 09:4' + p % 10;
      r['借出明細'] = JSON.stringify(U); r['借出時間'] = t; r['借出同仁'] = who(p + 1); r['抵押證件'] = o.dep || ''; r['更新時間'] = t;
      if (o.ex) r['加借配件'] = JSON.stringify(o.ex);
      if (o.ret) {
        const B = U.slice(0, o.some ? Math.max(1, U.length - 1) : U.length).map(function (x, i) { const wrong = o.bad && !i; return { u: x.u, ok: !wrong, note: wrong ? o.bad : o.owe && !i ? OWE + o.owe : '', acc: o.owe && !i ? [] : x.acc, date: o.ret, time: '16:10', at: o.ret + ' 16:10', by: who(p + 2) }; });
        r['歸還明細'] = JSON.stringify(B); r['歸還日期'] = o.ret; r['歸還人'] = N[k]; r['歸還人電話'] = r['電話']; r['收件同仁'] = who(p + 2); r['更新時間'] = o.ret + ' 16:10';
        if (o.dep && !o.keep) r['證件歸還'] = '是';
        if (o.bad) bad[U[0].u] = '測試資料：' + o.bad;
      }
    }
    loans.push(r);
  };
  // 使用中的單
  const T = today, open = [
    [2, 1, { st: '預訂', a: T, b: wd(2), made: wd(-2) }], [1, 2, { st: '預訂', a: T, b: wd(1), made: wd(-1), how: '代填', note: '系辦會派人來領。' }],
    [1, 1, { st: '預訂', a: wd(-1), b: wd(3), made: wd(-4) }], [1, 1, { st: '預訂', a: wd(1), b: wd(3), made: wd(-1) }], [2, 1, { st: '預訂', a: wd(3), b: wd(6), made: wd(-2) }], [1, 2, { st: '預訂', a: wd(8), b: wd(10), made: wd(-3) }],
    [1, 2, { st: '借出中', a: wd(-2), b: T, made: wd(-4), out: wd(-2), dep: '學生證' }], [2, 1, { st: '借出中', a: wd(-3), b: T, made: wd(-5), out: wd(-3) }],
    [1, 1, { st: '借出中', a: wd(-6), b: wd(-2), made: wd(-8), out: wd(-6), dep: '學生證', ex: [{ n: '記憶卡', q: 2, back: [] }] }], [1, 1, { st: '借出中', a: wd(-5), b: wd(-1), made: wd(-6), out: wd(-5) }],
    [2, 1, { st: '借出中', a: wd(-1), b: wd(2), made: wd(-3), out: wd(-1), ex: [{ n: '延長線', q: 1, back: [] }] }], [1, 2, { st: '借出中', a: wd(-1), b: wd(4), made: wd(-2), out: wd(-1), dep: '教職員證' }], [1, 1, { st: '借出中', a: wd(-4), b: wd(7), made: wd(-6), out: wd(-4) }],
    [2, 1, { st: '部分歸還', a: wd(-4), b: wd(1), made: wd(-6), out: wd(-4), ret: wd(-1), some: true }],
    [1, 1, { st: '部分歸還', a: wd(-5), b: wd(-2), made: wd(-7), out: wd(-5), ret: wd(-2), dep: '學生證', keep: true }],
    [1, 1, { st: '歸還異常', a: wd(-7), b: wd(-3), made: wd(-9), out: wd(-7), ret: wd(-3), bad: '螢幕左下角有刮傷，已請借用人說明' }],
    [1, 1, { st: '歸還異常', a: wd(-6), b: wd(-2), made: wd(-8), out: wd(-6), ret: wd(-2), owe: '充電器' }],
    [1, 1, { st: '已取消', a: wd(2), b: wd(4), made: wd(-3), note: '活動改期。' }]
  ].map(function (x) { return function () { add(take(x[0], x[1]), x[2]); }; });
  open.forEach(function (f) { f(); });
  // 已經結案的歷史單：往前大約 7 個月，統計報表才有內容。同一台的日期不重疊
  const used = {};
  for (let i = 0; i < 34 && all.length; i++) {
    const a = wd(-14 - i * 4), len = 1 + i % 4, g = [], b = (function () { let d = a, k = len; while (k) { d = addDays_(d, 1); if (!why(d)) k--; } return d; })();
    for (let j = 0; j < 1 + i % 3; j++) {
      const c = all[(i * 5 + j * 3) % all.length], u = total[c][i % total[c].length];
      if (g.some(function (x) { return x.c === c; }) || (used[u] || []).some(function (x) { return x[0] <= b && x[1] >= a; })) continue;
      (used[u] = used[u] || []).push([a, b]); g.push({ c: c, u: [u] });
    }
    add(g, { st: '已歸還', a: a, b: b, made: addDays_(a, -3 - i % 4), out: a, ret: b, dep: i % 4 ? '' : '學生證' });
  }
  loans.sort(function (x, y) { return x['建立時間'] < y['建立時間'] ? -1 : 1; }).forEach(function (r, i) { r['單號'] = 'R-' + ('000' + (i + 1)).slice(-4); });
  // 操作紀錄：照單子上的時間排
  const log = [];
  loans.slice(-24).forEach(function (r) {
    log.push([r['建立時間'], r['建立者'], r['建立方式'] === '代填' ? '代填預訂' : '申請轉成預訂', r['單號'], r['器材摘要']]);
    const id = function (k) { return parseJ_(r[k], []).map(function (x) { return x.u; }).join('、'); };
    if (r['借出時間']) log.push([r['借出時間'], r['借出同仁'], '取件借出', r['單號'], id('借出明細')]);
    if (r['歸還日期']) log.push([r['歸還日期'] + ' 16:10', r['收件同仁'], '歸還點收', r['單號'], id('歸還明細')]);
  });
  log.sort(function (x, y) { return x[0] < y[0] ? -1 : 1; });
  return { apps: apps, loans: loans, bad: bad, log: log, last: [ago(35), ago(190), wd(-1) + ' 16:20'], first: addDays_(today, -240) + ' 10:00' };
}

/* ===================== 試算表工具 ===================== */

let BOOK_ = null, MEMO_ = {};
function book_() {
  if (BOOK_) return BOOK_;
  if (ENV_) { BOOK_ = testBook_(); return BOOK_; }   // 測試帳號：換成測試用的試算表
  const id = props_().getProperty('SSID');
  BOOK_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  return BOOK_;
}

// 讀整張表（同一次執行內只讀一次）。lite = 不讀「照片」欄，速度快很多
function tbl_(name, lite) {
  const key = name + (lite ? '#lite' : '');
  if (MEMO_[key]) return MEMO_[key];
  // 先看快取：資料沒改過就不用開試算表（快很多）；照片欄太大不放快取
  const big = (name === SH.ITEM || name === SH.PHOTO) && !lite;
  const ck = big ? '' : 'tb' + (lite ? 'L' : '') + '_' + name + '_' + ver_('tv_' + name);
  // 這次執行剛改過這張表：快取還沒換版本，直接讀試算表
  const hit = ck && !(DIRTY_ && DIRTY_[name]) ? bigGet_(ck) : null;
  if (hit) { const t0 = tblFrom_(name, hit.head, hit.v, !!lite); MEMO_[key] = t0; return t0; }
  const sh = book_().getSheetByName(name);
  if (!sh) throw new Error('找不到「' + name + '」分頁，請先執行選單的「1. 初始化」。');
  const lr = Math.max(1, sh.getLastRow()), lc = Math.max(1, sh.getLastColumn());
  let all;
  // 先讀一欄標題列判斷照片欄位置；精簡讀取時分左右兩段，略過照片
  const skip = lite ? HEAD[name].indexOf('照片') : -1;
  const headGuess = skip >= 0 ? sh.getRange(1, 1, 1, lc).getValues()[0].map(function (h) { return String(h).trim(); }) : null;
  const realSkip = headGuess ? headGuess.indexOf('照片') : -1;
  if (realSkip < 0) all = sh.getRange(1, 1, lr, lc).getValues();
  else {
    const left = realSkip > 0 ? sh.getRange(1, 1, lr, realSkip).getValues() : null;
    const right = realSkip + 1 < lc ? sh.getRange(1, realSkip + 2, lr, lc - realSkip - 1).getValues() : null;
    all = [];
    for (let i = 0; i < lr; i++) all.push((left ? left[i] : []).concat([i === 0 ? '照片' : '']).concat(right ? right[i] : []));
  }
  const head = all[0].map(function (h) { return String(h).trim(); });
  // 精簡成 [列號, 欄1, 欄2…]，日期轉成文字
  const v = [];
  for (let i = 1; i < all.length; i++) {
    if (!all[i].some(function (c) { return c !== ''; })) continue;
    v.push([i + 1].concat(all[i].map(function (c) { return c instanceof Date ? Utilities.formatDate(c, TZ, 'yyyy-MM-dd') : unsafe_(c); })));
  }
  if (ck && !(DIRTY_ && DIRTY_[name])) bigPut_(ck, { head: head, v: v }, 300);
  const t = tblFrom_(name, head, v, !!lite, sh);
  MEMO_[key] = t;
  return t;
}
function tblFrom_(name, head, v, lite, sh) {
  const rows = v.map(function (r) {
    const o = { _r: r[0] };
    head.forEach(function (h, j) { if (h) o[h] = r[j + 1] == null ? '' : r[j + 1]; });
    return o;
  });
  const t = { name: name, head: head, rows: rows, lite: lite, checked: !!sh };
  // 要寫入時才開試算表
  let sheet = sh || null;
  Object.defineProperty(t, 'sh', { get: function () { if (!sheet) sheet = book_().getSheetByName(name); return sheet; } });
  return t;
}
// 快取單筆上限 100KB（以位元組計，中文一個字 3 位元組），大的資料切成幾段存；第一段和段數放在同一筆
// 大的資料先壓縮再放進快取（大約剩六分之一），借用單累積很多張也放得下
function zip_(s) { return Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(s)).getBytes()); }
function unzip_(s) { return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(s), 'application/x-gzip')).getDataAsString('UTF-8'); }
function bigPut_(key, obj, sec) {
  try {
    let s = JSON.stringify(obj), z = '';
    if (s.length > 20000) { try { s = zip_(s); z = 'z'; } catch (e) {} }   // 壓縮失敗就照原樣存
    const size = /[^\x00-\x7f]/.test(s) ? 32000 : 95000;
    if (s.length > size * 40) return;
    const parts = [];
    for (let i = 0; i < s.length;) {
      let e = Math.min(s.length, i + size);
      const c = s.charCodeAt(e - 1);
      if (e < s.length && c >= 0xD800 && c <= 0xDBFF) e--;   // 不從表情符號中間切開
      parts.push(s.slice(i, e)); i = e;
    }
    const put = {};
    put[key] = z + parts.length + '|' + parts[0];
    for (let i = 1; i < parts.length; i++) put[key + '#' + i] = parts[i];
    cache_().putAll(put, sec);
  } catch (e) {}
}
function bigGet_(key) {
  try {
    const c = cache_(), v = c.get(key);
    if (!v) return null;
    const z = v.charAt(0) === 'z' ? 1 : 0, k = v.indexOf('|'), n = Number(v.slice(z, k));
    if (!n) return null;
    let s = v.slice(k + 1);
    if (n > 1) {
      const keys = []; for (let i = 1; i < n; i++) keys.push(key + '#' + i);
      const got = c.getAll(keys);
      for (let i = 0; i < keys.length; i++) { if (got[keys[i]] == null) return null; s += got[keys[i]]; }
    }
    return JSON.parse(z ? unzip_(s) : s);
  } catch (e) { return null; }
}
function rowOf_(t, o) { return t.head.map(function (h) { return o[h] == null ? '' : safe_(o[h]); }); }
// 寫入前確認列號沒有跑掉：有人直接在試算表刪列、插入列或排序時，暫存的列號會對不上，
// 這時不寫入（避免蓋到別人的資料），清掉暫存後請使用者再按一次
function verify_(t) {
  if (t.checked || !t.rows.length) return;
  let last = 0; t.rows.forEach(function (o) { if (o._r > last) last = o._r; });
  const sh = t.sh, n = Math.min(last, sh.getLastRow());
  const col = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [], k = t.head[0];
  const ok = t.rows.every(function (o) {
    const c = col[o._r - 2]; if (!c) return false;
    const v = c[0] instanceof Date ? Utilities.formatDate(c[0], TZ, 'yyyy-MM-dd') : unsafe_(c[0]);
    return v === String(o[k]);
  });
  if (!ok) {
    changed_(t.name); MEMO_ = {};
    throw new Error('試算表剛剛有人直接調整過，已重新讀取，請再按一次。');
  }
  t.checked = true;
}
// 精簡讀取（沒讀照片）的表：寫回時跳過照片欄，分左右兩段
function put_(t, o) {
  verify_(t);
  const row = rowOf_(t, o), p = t.lite ? t.head.indexOf('照片') : -1;
  if (p < 0) t.sh.getRange(o._r, 1, 1, row.length).setValues([row]);
  else {
    if (p > 0) t.sh.getRange(o._r, 1, 1, p).setValues([row.slice(0, p)]);
    if (p + 1 < row.length) t.sh.getRange(o._r, p + 2, 1, row.length - p - 1).setValues([row.slice(p + 1)]);
  }
  changed_(t.name);
}
// 一次寫回多列：列號相連的合成一段寫入，只寫有改的列
function putMany_(t, list) {
  if (!list.length) return;
  if (t.lite) throw new Error('程式錯誤：不能寫回精簡讀取的資料。');
  verify_(t);
  runs_(list).forEach(function (g) { t.sh.getRange(g[0]._r, 1, g.length, t.head.length).setValues(g.map(function (o) { return rowOf_(t, o); })); });
  changed_(t.name);
}
function runs_(list) {
  const a = list.slice().sort(function (x, y) { return x._r - y._r; }), out = [];
  a.forEach(function (o) {
    const g = out[out.length - 1], p = g && g[g.length - 1]._r;
    if (g && p === o._r) return;
    if (g && p + 1 === o._r) g.push(o); else out.push([o]);
  });
  return out;
}
// 工作表預設只有 1000 列，不夠時自動加列
function room_(sh, need) {
  const max = sh.getMaxRows();
  if (need > max) sh.insertRowsAfter(max, need - max + 200);
}
function add_(t, o) {
  verify_(t);
  const r = t.sh.getLastRow() + 1;
  room_(t.sh, r);
  t.sh.getRange(r, 1, 1, t.head.length).setNumberFormat('@').setValues([rowOf_(t, o)]);
  o._r = r; t.rows.push(o);
  changed_(t.name);
}
function delRows_(t, list) {
  if (!list.length) return;
  verify_(t);
  // Google 試算表不能把標題以外的列全部刪光，也會越刪越短：先補足空白列
  if (t.sh.getMaxRows() - list.length < 50) t.sh.insertRowsAfter(t.sh.getMaxRows(), list.length + 200);
  runs_(list).reverse().forEach(function (g) { t.sh.deleteRows(g[0]._r, g.length); });
  delete MEMO_[t.name]; delete MEMO_[t.name + '#lite'];
  changed_(t.name);
}
function replaceAll_(name, rows) {
  const sh = book_().getSheetByName(name);
  const n = HEAD[name].length;
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, n).clearContent();
  if (rows.length) { room_(sh, rows.length + 1); sh.getRange(2, 1, rows.length, n).setNumberFormat('@').setValues(rows.map(function (r) { return r.map(safe_); })); }
  delete MEMO_[name];
  changed_(name);
}

/* ===================== 快取 ===================== */
// 資料一改，相關快取的版本號就換掉，舊快取自然失效
const VER_OF = {};
VER_OF[SH.LOAN] = 'v_loan'; VER_OF[SH.UNIT] = 'v_loan';
VER_OF[SH.USER] = 'v_user'; VER_OF[SH.PERM] = 'v_user';
let V_ = null, DIRTY_ = null;
const VER_KEYS = ['v_photo', 'v_loan', 'v_user', 'v_set'].concat(Object.keys(SH).map(function (k) { return 'tv_' + SH[k]; }));
// 所有版本號一次讀進來，同一次執行不用一個一個問快取
function ver_(k) {
  const c = cache_();
  if (!V_) { try { V_ = c.getAll(VER_KEYS) || {}; } catch (e) { V_ = {}; } }
  if (!V_[k]) { V_[k] = String(Date.now()) + Math.floor(Math.random() * 1e9); try { c.put(k, V_[k], 21600); } catch (e) {} }
  return V_[k];
}
function bumpAll_() { bumpMany_(VER_KEYS); }
function bump_(k) { bumpMany_([k]); }
function bumpMany_(ks) {
  const put = {}, v = String(Date.now()) + Math.floor(Math.random() * 1e9);
  ks.forEach(function (k) { put[k] = v; if (V_) V_[k] = v; });
  try { cache_().putAll(put, 21600); } catch (e) {}
}
function changed_(name) {
  if (DIRTY_) { DIRTY_[name] = true; return; }   // 鎖定中：等全部寫完再一次更新
  commit_([name]);
}
function commit_(names) {
  if (!names.length) return;
  // 先把寫入真正送進試算表，再換快取版本；不然別人可能在寫入完成前讀到舊資料，又存成新版本的快取
  try { SpreadsheetApp.flush(); } catch (e) {}
  const ks = {};
  names.forEach(function (n) {
    ks['tv_' + n] = 1;
    if (VER_OF[n]) ks[VER_OF[n]] = 1;
    if (n === SH.ITEM || n === SH.UNIT || n === SH.TERM || n === SH.CLOSE || n === SH.TIP || n === SH.SET || n === SH.PHOTO || n === SH.DEPT || n === SH.NEWS || n === SH.RULE || n === SH.FORM) ks.v_set = 1;
    if (n === SH.SET || n === SH.CLOSE) ks.v_loan = 1;   // 紙本期限、休息日會影響可借數量
  });
  bumpMany_(Object.keys(ks));
  delete MEMO_['#set'];
}
function cacheGet_(key) { try { const v = cache_().get(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function cachePut_(key, obj, sec) { try { const s = JSON.stringify(obj); if (s.length < 95000) cache_().put(key, s, sec); } catch (e) {} }

// 直接在試算表裡修改資料時，讓網頁立刻讀到新內容
function onEdit(e) {
  if (!e || !e.range || typeof e.range.getSheet !== 'function') return;   // 只接受試算表觸發，網頁呼叫無效
  try { bumpAll_(); } catch (err) {}
}
// 刪列、插入列、排序不會觸發 onEdit，由「1. 初始化」建立的觸發條件呼叫這裡
function onSheetChange(e) {
  if (!e || !e.changeType || !e.source || typeof e.source.getId !== 'function') return;
  if (String(e.changeType) === 'EDIT') return;
  try { bumpAll_(); } catch (err) {}
}

function getSettings_() {
  if (MEMO_['#set']) return MEMO_['#set'];
  const key = 'set' + ver_('v_set'), own = DIRTY_ && DIRTY_[SH.SET];
  let o = own ? null : bigGet_(key);
  if (!o) {
    o = {};
    const sh = book_().getSheetByName(SH.SET);
    if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[0] && !/Logo$/.test(String(r[0]))) o[String(r[0])] = unsafe_(r[1]); });
    if (!own) bigPut_(key, o, 600);
  }
  MEMO_['#set'] = o;
  return o;
}

function clearCache_() { changed_(SH.SET); }

function nextId_(prefix) {
  const props = props_();
  const n = Number(props.getProperty('seq_' + prefix) || 0) + 1;
  props.setProperty('seq_' + prefix, String(n));
  return prefix + '-' + ('000' + n).slice(-Math.max(4, String(n).length));
}

function log_(who, action, id, text) {
  try {
    const sh = book_().getSheetByName(SH.LOG);
    sh.appendRow([now_(), safe_(who), safe_(action), safe_(id), safe_(clip_(text, 300))]);
  } catch (e) {}
}

function withLock_(fn) {
  if (DIRTY_) return fn();   // 已經在鎖定中
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('系統忙碌中，請稍後再試一次。');
  // 等鎖定的時候別人可能改過資料：重新拿最新的
  MEMO_ = {}; V_ = null; DIRTY_ = {};
  try { return fn(); } finally {
    const names = Object.keys(DIRTY_); DIRTY_ = null;
    try { commit_(names); } finally { lock.releaseLock(); }
  }
}

/* ===================== 文字與日期 ===================== */

// 防止試算表把輸入當成公式
function unsafe_(v) { return String(v).replace(/^'(?=[=+\-@\t\r])/, ''); }   // 讀回來時拿掉 safe_ 加的單引號
function safe_(v) { v = String(v == null ? '' : v); return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function clip_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n); }
function num_(v, def) { const n = Number(v); return isFinite(n) && String(v).trim() !== '' ? n : def; }
function parseJ_(s, def) { try { const v = JSON.parse(String(s || '').replace(/^'/, '')); return v == null ? def : v; } catch (e) { return def; } }
function splitList_(s) { return String(s || '').split(/[、,，\n]/).map(function (x) { return x.trim(); }).filter(String); }
function joinList_(v, max) {
  const a = Array.isArray(v) ? v : splitList_(v);
  return a.map(function (x) { return clip_(x, 40).replace(/[、,，]/g, ' '); }).filter(String).slice(0, max).join('、');
}
// 附帶配件可以寫數量：「電池×2、充電器」（× 也可以打 x 或 *；沒寫就是 1 個）
function accParse_(s) {
  const m = String(s || '').trim().match(/^(.*?)\s*[×xX*＊]\s*(\d{1,3})$/);
  return m && m[1].trim() ? { n: m[1].trim(), q: Math.max(1, Math.min(99, Number(m[2]))) } : { n: String(s || '').trim(), q: 1 };
}
function accJoin_(v) {
  const a = Array.isArray(v) ? v : splitList_(v);
  return a.map(accParse_).filter(function (x) { return x.n; }).slice(0, 20)
    .map(function (x) { const n = clip_(x.n, 30).replace(/[、,，×*＊]/g, ' ').trim(); return x.q > 1 ? n + '×' + x.q : n; }).join('、');
}
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function d_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const m = String(v || '').replace(/^'/, '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!m) return '';
  const s = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  const t = new Date(s + 'T00:00:00Z');
  return isNaN(t) || t.toISOString().slice(0, 10) !== s ? '' : s;
}
function addDays_(d, n) { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

/* ========== 申請單位清單 ========== */
// 申請單位的預設清單（範例），之後可以在後台「申請單位」修改。# 開頭是大類，底下每行：一級單位：單位|別名；單位…（只有一層的單位，底下的組名寫在別名，搜尋和以前的借用單都對得到）
const DEPT_SEED = [
  '#學院與教學單位',
  '文學院：文學院；中國文學系|中文系；歷史學系|歷史系；哲學系',
  '外語學院：外語學院；英國語文學系|英文系、英語系；日本語文學系|日文系、日語系；法國語文學系|法文系、法語系；德語語文學系|德文系、德語系',
  '傳播學院：傳播學院；新聞傳播學系|新傳系；影像傳播學系|影傳系；廣告傳播學系|廣告系',
  '教育學院：教育學院；教育學系|教育系；圖書資訊學系|圖資系；體育學系|體育系',
  '理工學院：理工學院；數學系；物理學系|物理系；化學系；資訊工程學系|資工系；電機工程學系|電機系',
  '管理學院：管理學院；企業管理學系|企管系；會計學系|會計系；資訊管理學系|資管系',
  '社會科學院：社會科學院；社會學系|社會系；心理學系|心理系；經濟學系|經濟系',
  '進修部：進修部',
  '#行政單位',
  '校長室：校長室',
  '秘書室：秘書室',
  '教務處：教務處；教務處註冊組|註冊組；教務處課務組|課務組；教務處招生組|招生組；教師發展中心|教發中心',
  '學生事務處：學生事務處|學務處；學生事務處生活輔導組|生輔組；學生事務處課外活動指導組|課外組；學生輔導中心|學輔中心',
  '總務處：總務處；總務處事務組|事務組；總務處保管組|保管組',
  '圖書館：圖書館',
  '資訊中心：資訊中心',
  '人事室：人事室',
  '會計室：會計室'
];
const DEPT_ADDED = [];   // 後來才加的單位：舊清單升級時補上
const DEPT_GONE = [];   // 後來拿掉的單位：舊清單升級時一起拿掉
const DEPT_OLD = ['教學與研究中心', '其他行政單位', '校級與使命單位'];   // 舊版清單自訂的分類：看到就換成現在的層級
const DEPT_OTHER = '其他（自行輸入）';
function lastOther_(list) { return list.filter(function (x) { return x.name !== DEPT_OTHER; }).concat(list.filter(function (x) { return x.name === DEPT_OTHER; })); }
function deptDefaults_() {
  const out = []; let group = '';
  DEPT_SEED.forEach(function (line) {
    if (line.charAt(0) === '#') { group = line.slice(1); return; }
    const i = line.indexOf('：'), cat = line.slice(0, i);
    line.slice(i + 1).split('；').forEach(function (x) { const p = x.split('|'); out.push({ name: p[0], cat: cat, alias: p[1] || '', show: true, group: group }); });
  });
  return out;
}
// 同一個一級單位的排在一起，一級單位本身排第一個
function deptOrder_(rows) {
  const cats = [], by = {};
  rows.forEach(function (r) { const k = '_' + r.cat; if (!by[k]) { by[k] = []; cats.push(k); } if (r.name === r.cat) by[k].unshift(r); else by[k].push(r); });
  return cats.reduce(function (o, k) { return o.concat(by[k]); }, []);
}
// 還沒有「申請單位」分頁時直接用預設清單，第一次在後台修改時才建立分頁
function deptRows_() {
  let t;
  try { t = tbl_(SH.DEPT); } catch (e) {
    if (!/^找不到「/.test(e.message)) throw e;
    if (!DIRTY_) bigPut_('tb_' + SH.DEPT + '_' + ver_('tv_' + SH.DEPT), { head: HEAD[SH.DEPT], v: [] }, 21600);   // 記住還沒有分頁，不用每次都開試算表確認
    return deptDefaults_();
  }
  let rows = t.rows.filter(function (r) { return r['名稱']; }).map(function (r) {
    return { name: String(r['名稱']).trim(), cat: String(r['分類'] || '').trim() || String(r['名稱']).trim(), alias: splitList_(r['別名']).filter(function (a, i, l) { return l.indexOf(a) === i; }).join('、'), show: r['顯示'] !== '否', group: String(r['大類'] || '').trim() };
  });
  if (!rows.length) return deptDefaults_();
  if (rows.some(function (r) { return DEPT_OLD.indexOf(r.cat) >= 0; })) rows = deptUpgrade_(rows);
  if (t.head.indexOf('大類') < 0) rows = deptRegroup_(rows);
  return deptOrder_(rows);
}
// 舊版建立的分頁：換成現在的層級，自己改過的名稱、別名、隱藏都保留
function deptUpgrade_(rows) {
  const def = deptDefaults_(), m = deptMap_(def), pos = {}, idx = {}, moved = {};
  rows = rows.filter(function (r) { return DEPT_GONE.indexOf(r.name) < 0; });
  const has = deptMap_(rows);
  def.forEach(function (x, i) {
    idx[x.name] = i; if (!(x.cat in pos)) pos[x.cat] = i;
    if (DEPT_ADDED.indexOf(x.name) >= 0 && ![x.name].concat(splitList_(x.alias)).some(function (a) { return deptFind_(has, a); })) { moved[x.name] = true; rows.push({ name: x.name, cat: x.cat, alias: x.alias, show: true }); }
  });
  rows.forEach(function (r) {
    const hit = [r.name].concat(splitList_(r.alias)).map(function (a) { return deptFind_(m, a); }).filter(Boolean)[0];
    if (DEPT_OLD.indexOf(r.cat) >= 0) { moved[r.name] = true; r.cat = hit && hit.cat !== hit.name ? hit.cat : r.name; }
    // 補上後來加的簡稱（別的單位已經在用的不加）
    if (hit && hit.name === r.name) r.alias = splitList_(r.alias).concat(splitList_(hit.alias).filter(function (a) { return !deptFind_(has, a) && splitList_(r.alias).indexOf(a) < 0; })).join('、');
    if (r.cat === '學生事務處' && r.name !== r.cat) moved[r.name] = true;   // 照學務處官網的順序重排
  });
  const at = function (r) { return r.cat in pos ? pos[r.cat] : 9999; };
  return rows.map(function (r, i) { return moved[r.name] ? [at(r), 1, idx[r.name] == null ? 9999 + i : idx[r.name], r] : [at(r), 0, i, r]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[3]; });
}
// 還沒有「大類」欄的清單：換成新的階層。改過的名稱、別名、隱藏都保留，併掉的組名留成上層單位的別名
function deptRegroup_(rows) {
  const used = [], ren = {};
  rows = rows.filter(function (r) { return DEPT_GONE.indexOf(r.name) < 0; });
  const out = deptDefaults_().map(function (d) {
    const keys = [d.name].concat(splitList_(d.alias)).map(deptKey_), free = rows.filter(function (r) { return used.indexOf(r) < 0; });
    const own = free.filter(function (r) { return r.name === d.name; })[0] || free.filter(function (r) { return splitList_(r.alias).indexOf(d.name) >= 0; })[0];
    let al = splitList_(d.alias);
    free.forEach(function (r) { if (r !== own && keys.indexOf(deptKey_(r.name)) < 0) return; used.push(r); al = al.concat(r === own ? [] : [r.name], splitList_(r.alias)); });
    const name = own ? own.name : d.name;
    if (d.name === d.cat && name !== d.name) ren[d.cat] = name;
    return { name: name, cat: d.cat, alias: al, show: own ? own.show : true, group: d.group };
  });
  rows.forEach(function (r) { if (used.indexOf(r) < 0) { const c = out.filter(function (x) { return x.cat === r.cat; })[0]; out.push({ name: r.name, cat: r.cat, alias: splitList_(r.alias), show: r.show, group: c ? c.group : '' }); } });
  const seen = {};
  out.forEach(function (x) { x.cat = ren[x.cat] || x.cat; seen[deptKey_(x.name)] = true; });
  out.forEach(function (x) { x.alias = x.alias.filter(function (a) { const k = deptKey_(a); if (seen[k]) return false; return seen[k] = true; }).join('、'); });
  return out;
}
function deptWrite_(rows) {
  const book = book_(), H = HEAD[SH.DEPT];
  let sh = book.getSheetByName(SH.DEPT);
  if (!sh) {
    sh = book.insertSheet(SH.DEPT);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, H.length).setBackground('#00517D').setFontColor('#ffffff').setFontWeight('bold');
  }
  const old = Math.max(1, sh.getLastRow()) - 1, n = Math.max(old, rows.length);
  room_(sh, n + 1);
  const v = rows.map(function (x) { return [safe_(x.name), safe_(x.cat), safe_(x.alias), x.show ? '是' : '否', safe_(x.group || '')]; });
  while (v.length < n) v.push(['', '', '', '', '']);
  try { if (sh.getMaxColumns() < H.length) sh.insertColumnsAfter(sh.getMaxColumns(), H.length - sh.getMaxColumns()); sh.hideColumns(H.length); } catch (e) {}   // 最後一欄只是「已換成新階層」的記號，不用看
  sh.getRange(1, 1, n + 1, H.length).setNumberFormat('@').setValues([H].concat(v));
  delete MEMO_[SH.DEPT];
  changed_(SH.DEPT);
}
function deptKey_(s) { return String(s || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase(); }
function deptMap_(rows) {
  const m = {};
  rows.forEach(function (x) { m['_' + deptKey_(x.name)] = x; });
  const seen = {};
  rows.forEach(function (x) {
    splitList_(x.alias).forEach(function (a) {
      const k = '_' + deptKey_(a);
      if (seen[k] && seen[k] !== x) { if (m[k] === seen[k]) delete m[k]; return; }   // 兩個單位用同一個別名：無法判斷，不採用
      if (!m[k]) { m[k] = x; seen[k] = x; }
    });
  });
  return m;
}
function deptFind_(m, s) { const k = deptKey_(s); return m['_' + k] || m['_' + k] || null; }
// 寫的是清單上的名稱或別名（例如「英文系」）→ 存成正式名稱；其他照原樣存
function deptName_(s) { if (!s) return ''; const x = deptFind_(deptMap_(deptRows_()), s); return x ? x.name : s; }

function admDepts(token) { auth_(token, 'settings'); return { rows: deptRows_() }; }
// x：{ old, name, cat, alias, show }，old 空白＝新增；cat 空白＝它本身就是一級單位
function admDeptSave(token, x) {
  const me = auth_(token, 'settings');
  x = x || {};
  const plain = function (v, n) { return clip_(v, n).replace(/[、,，]/g, ' '); };
  const name = plain(x.name, 40), cat = plain(x.cat, 40) || name, old = clip_(x.old, 40);
  if (!name) throw new Error('請填寫單位名稱。');
  if (/^其他(（自行輸入）)?$/.test(name) || cat === DEPT_OTHER) throw new Error('「其他」是保留給自行輸入用的，請換一個名稱。');
  return withLock_(function () {
    const rows = deptRows_(), before = JSON.parse(JSON.stringify(rows));
    const cur = old ? rows.filter(function (r) { return r.name === old; })[0] : null;
    if (old && !cur) throw new Error('找不到「' + old + '」，可能剛被其他人改過，請重新整理。');
    let al = splitList_(joinList_(x.alias, 20)).filter(function (a) { return deptKey_(a) !== deptKey_(name); });
    // 改名：舊名稱留在別名，以前的借用單才會繼續算在同一個單位
    if (cur && deptKey_(cur.name) !== deptKey_(name) && al.indexOf(cur.name) < 0) al.push(cur.name);
    al = al.filter(function (a, i) { return al.indexOf(a) === i; });
    const others = rows.filter(function (r) { return r !== cur; });
    [name].concat(al).forEach(function (a, i) {
      const k = deptKey_(a);
      others.forEach(function (r) {
        if (deptKey_(r.name) === k) throw new Error(i ? '別名「' + a + '」是另一個單位的名稱。' : '清單裡已經有「' + r.name + '」。');
        if (splitList_(r.alias).some(function (b) { return deptKey_(b) === k; })) throw new Error('「' + a + '」已經是「' + r.name + '」的別名。');
      });
    });
    const sib = rows.filter(function (r) { return r.cat === cat && r !== cur; })[0], g0 = cur && cur.cat === cat ? cur.group : sib ? sib.group : '';
    const row = { name: name, cat: cat, alias: al.join('、'), show: x.show !== false, group: name === cat && x.group != null ? plain(x.group, 20) : g0 };
    if (name === cat) rows.forEach(function (r) { if (r.cat === cat || cur && cur.name === cur.cat && r.cat === cur.name) r.group = row.group; });
    // 一級單位改名：底下的單位一起跟著改上層名稱
    if (cur && cur.name === cur.cat && cat === name) rows.forEach(function (r) { if (r.cat === cur.name) r.cat = name; });
    if (cur && cur.cat === cat) rows[rows.indexOf(cur)] = row;
    else { if (cur) rows.splice(rows.indexOf(cur), 1); rows.push(row); }   // 新增或換上層：排在最後面
    return deptDone_(me, before, deptOrder_(rows), (cur ? '修改' : '新增') + '申請單位', name);
  });
}
function deptDone_(me, before, rows, what, name) {
  deptWrite_(rows);
  log_(me.name, what, '', name);
  return { ok: true, rows: rows, undo: undoSave_(me, 'settings', { depts: { before: before, after: deptRows_() } }) };
}
function admDeptDelete(token, name) {
  const me = auth_(token, 'settings');
  return withLock_(function () {
    const rows = deptRows_(), before = JSON.parse(JSON.stringify(rows)), left = rows.filter(function (r) { return r.name !== name; });
    if (left.length === rows.length) throw new Error('找不到這個單位，可能已經被刪除。');
    if (!left.length) throw new Error('清單至少要留一個單位。');
    return deptDone_(me, before, left, '刪除申請單位', String(name));
  });
}
// 往上（-1）或往下（1）移一格：一級單位整組移動，二級單位在同一個一級單位裡移動
function admDeptMove(token, name, dir) {
  const me = auth_(token, 'settings'), step = Number(dir) < 0 ? -1 : 1;
  return withLock_(function () {
    const rows = deptRows_(), before = JSON.parse(JSON.stringify(rows)), me1 = rows.filter(function (r) { return r.name === name; })[0];
    if (!me1) throw new Error('找不到這個單位，請重新整理。');
    const end = function () { throw new Error('已經在最' + (step < 0 ? '上' : '下') + '面了。'); };
    let out;
    if (me1.name === me1.cat) {
      const cats = []; rows.forEach(function (r) { if (cats.indexOf(r.cat) < 0) cats.push(r.cat); });
      const i = cats.indexOf(me1.cat), j = i + step; if (!cats[j]) end();
      const other = cats[j], block = rows.filter(function (r) { return r.cat === me1.cat; }), rest = rows.filter(function (r) { return r.cat !== me1.cat; });
      const at = rest.findIndex(function (r) { return r.cat === other; }), len = rest.filter(function (r) { return r.cat === other; }).length;
      out = rest.slice(); Array.prototype.splice.apply(out, [step < 0 ? at : at + len, 0].concat(block));
    } else {
      const sib = rows.filter(function (r) { return r.cat === me1.cat && r.name !== r.cat; }), o = sib[sib.indexOf(me1) + step];
      if (!o) end();
      const i = rows.indexOf(me1), j = rows.indexOf(o); rows[i] = o; rows[j] = me1; out = rows;
    }
    return deptDone_(me, before, out, '調整申請單位順序', String(name));
  });
}
