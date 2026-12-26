/* 展示站的畫面清單。
   k：b 手機＋後台並排、p 手機、o 電腦、s 試算表；pub：電腦畫面放申請頁（沒寫就是後台）；adm：手機畫面放後台；as：用哪個帳號登入
   pre：先在示範後端做的事；set：載入後在畫面上做的事；to：從哪個按鈕拉線到哪個畫面 [目標, 裝置, 選擇器, 文字, 走法]
   notes：標註 [左右, 裝置, 選擇器, 文字, 標題, 說明, 示範動作或前往的畫面, 按鈕文字, 前往前要做的事] */
(function () {
  'use strict';
  const D1 = '2026-12-23', D2 = '2026-12-24', PRI = '.modal .acts .btn.pri', day = d => `.modal [data-d="${d}"]`, sleep = ms => new Promise(r => setTimeout(r, ms));
  const FORM = { name: '陳大文', dept: '影像傳播學系', phone: '0900-000-123', place: '教學大樓 301', start: D1, end: D2, note: '', items: [{ c: 'B6', q: 1 }, { c: 'B9', q: 1 }], agree: true };
  // 靜靜做完（準備畫面用）
  const t = (d, sel, text) => d.ev('tap', { sel, text }), v = (d, sel, x) => d.ev('fill', { sel, v: x });
  const dates = async (a, d) => { await t(d, '[data-dp="start"]'); await d.until('has', { sel: '.modal #rpk' }); await t(d, day(D1)); await t(d, day(D2)); await t(d, PRI); await a.idle(); };
  const add = async (a, d, L) => { for (const c of L) await t(d, `[data-add="${c}"]`); await a.idle(); };
  const cart = async (a, d) => { await dates(a, d); await add(a, d, ['B6', 'B9']); await t(d, '[data-go="cart"]'); await d.until('has', { sel: '#f_name' }); await a.idle(); };
  const form = async (a, d) => { await cart(a, d); await v(d, '#f_name', FORM.name); await t(d, '#f_dept_b'); await d.until('has', { sel: '#dpq' }); await v(d, '#dpq', FORM.dept); await sleep(200); await t(d, `.modal [data-u="${FORM.dept}"]`); await v(d, '#f_phone', FORM.phone); await v(d, '#f_place', FORM.place); };
  // 一步一步示範（看得到游標）
  const pickDates = async (a, d) => { await d.click('[data-dp="start"]'); await d.until('has', { sel: '.modal #rpk' }); await d.click(day(D1)); await d.click(day(D2)); await d.click(PRI); await a.idle(); };
  const nav = (p, sel) => async a => { await a.nav(p); if (sel) await a.O.until('has', { sel }); await a.idle(); };
  const open = async (a, id) => { await t(a.O, `[data-loan="${id}"]`); await a.O.until('has', { sel: '#reprint' }); await a.idle(); };
  const into = (sel, text) => a => a.O.ev('into', { sel, text, block: 'start' });
  const ok = a => a.O.click('.modal .acts .btn.pri,.modal .acts .btn.dark');

  window.FRAMES = [
    // ---------- 一張借用單，從頭到尾 ----------
    { id: 'h1', n: '選日期、選器材', k: 'b', set: async a => { await dates(a, a.P); await a.P.ev('into', { sel: '.nc.card', block: 'center' }); }, to: [['h2', 'P', '.cartlink', '', 'over']], notes: [
      ['L', 'P', '.finder', '', '先選借用期間', '選好日期，每項器材就會顯示這段期間還能借幾台。', async a => { await a.P.ev('top'); await pickDates(a, a.P); }, '示範選日期'],
      ['L', 'P', '[data-add]', '', '加入借用清單', '每按一次加一台；已經借完的不能加。', async a => { await a.P.click('[data-add="B6"]'); await a.P.click('[data-add="B9"]'); await a.idle(); }, '加入兩項器材'],
      ['L', 'P', '.cartlink', '', '借用清單', '選好之後從這裡填申請資料。', 'h2'],
      ['R', 'O', '.kpis', '', '承辦人的今日總覽', '待處理、未提領、今天到期、已逾期，一打開就看得到。'],
      ['R', 'O', '#llist', '', '借用總清單', '所有借用單都在這裡，紅底是逾期，黃底是該取件還沒取。', 'a1']] },
    { id: 'h2', n: '填寫申請資料', k: 'b', set: async a => { await form(a, a.P); await a.P.ev('into', { sel: '#submit', block: 'end' }); }, to: [['h3', 'P', '#submit', '', 'under']], notes: [
      ['L', 'P', '#f_name', '', '申請人資料', '姓名、單位、電話、使用地點都要填。電話可以勾「校內分機」，只填 4 碼。'],
      ['L', 'P', '#f_dept_b,#f_dept', '', '申請單位', '用搜尋找系所，打簡稱也找得到；找不到可以自行輸入。'],
      ['L', 'P', '#submit', '', '送出申請', '勾選同意借用規定後送出，接著列印申請單。', 'h3', '', async a => { await a.P.cur('#agree', { check: true }); }],
      ['R', 'O', '.kpi', '待處理', '還沒送出', '送出之前，後台不會有這筆資料。']] },
    { id: 'h3', n: '列印申請單，送到後台', k: 'b', set: async a => { await form(a, a.P); await t(a.P, '#agree'); await t(a.P, '#submit'); await a.P.until('has', { sel: '#pgo' }); await a.nav('pending'); }, to: [['h4', 'O', '[data-conv]', '立即借出', '']], notes: [
      ['L', 'P', '.page,#parea', '', '列印申請單', '送出後會出現可以列印的申請單，請老師或單位簽章。'],
      ['R', 'O', 'tr', '陳大文', '馬上出現在後台', '紙本期限內會先保留器材，別人訂不到；逾期沒交紙本會自動取消。'],
      ['R', 'O', '[data-conv]', '立即借出', '立即借出', '人已經在現場時用，會直接打開取件畫面。台數不夠時會先提醒。', 'h4'],
      ['R', 'O', '[data-mode="book"]', '', '通過預約', '還沒到借用日時用，先建立預訂，來取件時再借出。']] },
    { id: 'h4', n: '取件：依編號點交', k: 'o', pre: s => s.adm('admPendingConvert', s.call('pubSubmit', FORM).id, false).id, set: open, to: [['h5', 'O', '#dopick', '', '']], notes: [
      ['L', 'O', '[data-unit]', '', '選實際借出的編號', '系統會先勾好；要換一台就改勾別的編號。'],
      ['L', 'O', '.accs', '', '附帶配件', '一起點交的配件都列出來，沒有給的就取消勾選。'],
      ['L', 'O', '.exq', '', '加借配件', '延長線、電池等額外借出的東西，按一下就加入。', async a => { await a.O.click('[data-exq]', '延長線'); }, '加借延長線'],
      ['R', 'O', '#cancel', '', '修改、取消預訂', '還沒取件都能改器材和日期。取消後可以按「復原」，之後也能「恢復預訂」。', async a => { await a.O.click('#cancel'); await a.idle(); }, '示範取消'],
      ['R', 'O', '#pdep', '', '抵押證件', '有收證件就選「有」，歸還時會提醒要還給對方。'],
      ['R', 'O', '#signed', '', '確認紙本簽章', '沒有勾選就不能借出。', async a => { await a.O.cur('#signed', { check: true }); }, '勾選'],
      ['R', 'O', '#dopick', '', '確認借出', '記錄時間和借出同仁，15 分鐘內可以復原。', 'h5', '', async a => { await a.O.cur('#signed', { check: true }); }]] },
    { id: 'h5', n: '歸還：逐台點收', k: 'o', pre: s => { const id = s.adm('admPendingConvert', s.call('pubSubmit', FORM).id, false).id, l = s.adm('admLoan', id), pick = ['B6', 'B9'].map(c => { const u = l.units.find(x => x.c === c && x.state === '可借' && !x.out && !x.held); return { u: u.u, acc: (l.itemInfo[c].acc || []) }; }); s.adm('admPickup', id, { units: pick, deposit: '有', extras: [{ n: '延長線', q: 1 }] }); return id; }, set: open, to: [['h6', 'O', '#doret', '', '']], notes: [
      ['L', 'O', '[data-ret]', '', '這次還了哪幾台', '取消勾選的會留在「借出中」，下次再收。'],
      ['L', 'O', '[data-raccw]', '', '配件逐項核對', '少了配件就取消勾選，會自動寫進紀錄。'],
      ['L', 'O', '.exret', '', '加借配件', '選「已歸還」「還沒還」或「遺失/損壞」。'],
      ['R', 'O', 'input[value="bad"]', '', '標記異常', '要填說明；完成後這台會自動變成「維修中」，暫停借出。', async a => { await a.O.click('input[value="bad"]'); await a.O.type('[data-note]', '鏡頭蓋遺失'); }, '示範標記異常'],
      ['R', 'O', '#rdep', '', '證件已歸還', '有收抵押證件才會出現。還沒還給對方，就取消勾選。'],
      ['R', 'O', '#doret', '', '完成點收', '記錄歸還時間和收件同仁。', 'h6']] },
    { id: 'h6', n: '結案，紀錄都留著', k: 'o', pre: s => { const f = window.FRAMES.find(x => x.id === 'h5'), id = f.pre(s), l = s.adm('admLoan', id); s.adm('admReturn', id, { items: l.outs.map(o => ({ u: o.u, ok: true, note: '', acc: o.acc })), extras: [{ n: '延長線', q: 1, ok: true }], date: '2026-12-22', time: '14:30', returner: '', tel: '', depositBack: true }); return id; }, set: open, notes: [
      ['L', 'O', '.info', '', '誰借、誰收', '借用資料、借出和收件的人、時間都在。'],
      ['L', 'O', 'table.t', '', '器材明細', '每一台的編號、配件和歸還狀況。'],
      ['R', 'O', '#reprint', '', '重印申請單', '需要紙本時，隨時可以再印。'],
      ['R', 'O', '#einfo', '', '修改資料', '資料填錯，或對方要延後歸還，都從這裡改。', async a => { await a.O.click('#einfo'); }, '打開看看'],
      ['R', 'O', '#ldel', '', '刪除', '只有最高管理員看得到。']] },

    // ---------- 申請頁 ----------
    { id: 'n1', n: '申請頁首頁', k: 'o', pub: 1, to: [['n2', 'O', '[data-open="B8"]', '', '']], notes: [
      ['L', 'O', '.newsbox', '', '公告', '重要的可以置頂，或設定成一打開就跳出來。', async a => { await a.O.click('[data-news]'); }, '看公告內容'],
      ['L', 'O', '#q', '', '搜尋', '名稱、用途、配件都能找。', async a => { await a.O.type('#q', '腳架'); await sleep(500); }, '搜尋「腳架」'],
      ['L', 'O', '[data-cat]', '攝影設備', '分類', '點一下只看這一類。', async a => { await a.O.click('[data-cat]', '攝影設備'); }, '只看攝影設備'],
      ['R', 'O', '.nxhd', '', '上方選單', '器材分類、借用說明、重印申請單都從這裡進去。'],
      ['R', 'O', '.askai', '', '問 AI 怎麼選', '說出想做什麼，AI 依現有器材推薦。接上 AI 筆記本後才會出現。', 'x1']] },
    { id: 'n2', n: '器材介紹', k: 'o', pub: 1, set: async a => { await dates(a, a.O); await t(a.O, '[data-open="B8"]'); await a.O.until('has', { sel: '[data-adddetail]' }); }, notes: [
      ['L', 'O', '.galwrap', '', '多張照片', '會自動輪播，也可以自己切換。'],
      ['L', 'O', '[data-adddetail]', '', '從這裡加入清單', '有設定「每單限借」的器材，超過就不能再加。', async a => { await a.O.click('[data-adddetail]'); await a.idle(); }, '加入清單'],
      ['R', 'O', '.tip', '', '使用教學', '影片、文件或網站，由後台設定。'],
      ['R', 'O', '.rel', '', '常一起借', '提醒需要搭配的器材，例如相機配腳架。']] },
    { id: 'n3', n: '填寫借用申請', k: 'o', pub: 1, set: async a => { await form(a, a.O); }, to: [['n4', 'O', '#submit', '', '']], notes: [
      ['L', 'O', '[data-cq]', '', '調整數量', '不借的按「×」，或勾選多項一次刪除。'],
      ['L', 'O', '#f_dept_b', '', '選申請單位', '輸入簡稱也能找到，例如「影傳系」。', async a => { await a.O.click('#f_dept_b'); await a.O.type('#dpq', '日文系'); }, '示範搜尋'],
      ['R', 'O', '#f_isext', '', '校內分機', '勾選後只要填 4 碼。'],
      ['R', 'O', '#submit', '', '送出並列印', '同一支電話每小時最多送出 5 次；重複的申請會先提醒。', 'n4', '', async a => { await a.O.cur('#agree', { check: true }); }]] },
    { id: 'n4', n: '列印申請單', k: 'o', pub: 1, set: async a => { await form(a, a.O); await t(a.O, '#agree'); await t(a.O, '#submit'); await a.O.until('has', { sel: '#pgo' }); }, notes: [
      ['L', 'O', '.page', '', '和紙本格式一樣', '一頁 5 項，超過會自動接到第 2 頁並標上頁碼。'],
      ['R', 'O', '#pgo', '', '列印', '印出來給老師或單位簽章，在期限內交到中心。'],
      ['R', 'O', '#pback', '', '返回', '送出後 6 小時內，要改內容可以把申請抽回來重填。']] },
    { id: 'n5', n: '找回、重印申請單', k: 'o', pub: 1, pre: s => s.call('pubSubmit', FORM).id, set: async a => { await t(a.O, '[data-act="reprint"]'); await a.O.until('has', { sel: '#rf_n' }); await v(a.O, '#rf_n', FORM.name); await v(a.O, '#rf_p', FORM.phone); }, notes: [
      ['L', 'O', '#rf_n', '', '姓名和電話', '要和申請時填的一樣，才找得到。'],
      ['R', 'O', '.modal .acts .btn.pri,.modal .acts .btn.dark', '', '找回申請單', '還沒處理的申請都會列出來。有好幾張時選一張印，印完再選下一張。', async a => { await ok(a); await a.idle(); }, '找找看']] },
    { id: 'n6', n: '使用教學', k: 'o', pub: 1, set: async a => { await t(a.O, '[data-go="tips"]'); await a.idle(); }, notes: [
      ['L', 'O', '.tip', '', '所有器材的教學', '依器材排好，借之前就能先看。'],
      ['R', 'O', '.nxhd [data-menu="guide"]', '', '從「借用說明」進來', '辦法、教學、重印申請單都在同一個選單。', async a => { await a.O.click('[data-menu="guide"]'); }, '打開選單']] },
    { id: 'n7', n: '手機版、深色模式', k: 'p', ls: { themePref: '深色' }, notes: [
      ['L', 'P', '.nxhd', '', '手機也能申請', '畫面會自動調整，不用安裝。'],
      ['R', 'P', '.nc.card', '', '深色模式', '勾「跟隨裝置」就跟著手機，也可以自己切換。']] },

    // ---------- 後台：每天處理 ----------
    { id: 'a1', n: '借用總清單', k: 'o', set: into('.lhead'), to: [['a2', 'O', '[data-nav="book"]', '', '']], notes: [
      ['L', 'O', '.chips', '', '依狀態看', '未提領、未歸還、異常分開看，數字就是筆數。', async a => { await a.O.click('[data-st="未歸還"]'); }, '只看未歸還'],
      ['L', 'O', '#lq', '', '搜尋', '單號、姓名、單位、器材或編號都可以。', async a => { await a.O.type('#lq', 'B6'); await sleep(500); }, '找 B6'],
      ['L', 'O', '#lhow', '', '篩選、排序', '依期間、類別、建立方式、單位篩選；點欄位標題可以排序。', async a => { await a.O.click('[data-sort="start"]'); }, '依借用日排序'],
      ['R', 'O', '#exall', '', '匯出', '把目前篩選的結果存成 Excel 能開的檔案，內含個資，請小心保管。'],
      ['R', 'O', '[data-sel]', '', '勾選多筆', '可以一起匯出或取消預訂。', async a => { await a.O.click('[data-sel]'); }, '勾選一筆'],
      ['R', 'O', '#lold', '', '更早的紀錄', '平常只列近 6 個月和沒結案的，需要時再載入。']] },
    { id: 'a2', n: '代訂借用單', k: 'o', set: async a => { await t(a.O, '[data-nav="book"]'); await a.O.until('has', { sel: '#b_name' }); await t(a.O, '#b_per'); await t(a.O, day('2026-12-28')); await t(a.O, day('2026-12-29')); await t(a.O, PRI); await a.idle(); await v(a.O, '#b_name', '王小明'); await v(a.O, '#b_place', '國際會議廳'); }, notes: [
      ['L', 'O', '.bk-form', '', '幫別人訂', '電話或現場預約時，由同仁直接建立；週末和休息日也能訂。'],
      ['L', 'O', '#b_scan', '', '輸入編號加入', '打編號按 Enter 就會加入，適合拿著器材登記。', async a => { await a.O.type('#b_scan', 'B6-02'); }, '示範輸入'],
      ['L', 'O', '[data-bu]:not([disabled])', '', '指定是哪一台', '代訂一定要指定編號，取件時就借這幾台。', async a => { await a.O.click('[data-bu]:not([disabled])'); }, '勾選一台'],
      ['R', 'O', '#b_only', '', '只看能借的', '這段期間已被訂走的會先隱藏。', async a => { await a.O.click('#b_only'); }, '試試看'],
      ['R', 'O', '#b_go', '', '送出代訂', '完成後可以列印申請單，或直接借出。']] },
    { id: 'a3', n: '預訂行事曆', k: 'o', set: nav('cal', '#calbox table,#calbox [data-id],#calbox button'), notes: [
      ['L', 'O', '[data-mode="month"]', '', '月曆', '每天有哪些借用，點色塊就會打開那張單。'],
      ['L', 'O', '[data-mode="week"]', '', '週曆', '列出每天要處理的取件、到期和逾期。', async a => { await a.O.click('[data-mode="week"]'); await a.idle(); }, '看週曆'],
      ['R', 'O', '[data-mode]:nth-of-type(3)', '', '甘特圖', '一項器材一列，看得出哪幾天被借走。', async a => { await a.O.click('[data-mode]:nth-of-type(3)'); await a.idle(); }, '看甘特圖'],
      ['R', 'O', '#availbox', '', '可用器材反查', '給日期，反過來找那幾天還能借什麼。', 'a4']] },
    { id: 'a4', n: '可用器材反查', k: 'o', set: async a => { await nav('cal', '#aa')(a); await v(a.O, '#aa', '2026-12-28'); await v(a.O, '#ab', '2026-12-30'); await a.idle(); await a.O.ev('into', { sel: '#availbox', block: 'start' }); }, notes: [
      ['L', 'O', '#aa', '', '選期間', '有人打電話問「那幾天還有什麼可以借」時用。'],
      ['L', 'O', '#alist', '', '還能借的台數', '已經扣掉預訂和還在紙本期限內的申請。'],
      ['R', 'O', '#abook', '', '用這段期間代訂', '把日期帶到代訂畫面，不用再選一次。', async a => { await a.O.click('#abook'); await a.idle(); }, '帶日期去代訂']] },
    { id: 'a5', n: '逾期與部分歸還', k: 'o', pre: s => s.loan('部分歸還'), set: open, notes: [
      ['L', 'O', 'h1', '', '還有幾台沒還', '先還一部分也沒關係，剩下的會留在這張單。'],
      ['L', 'O', '#rd', '', '實際歸還時間', '預設是現在，補登時可以改。'],
      ['L', 'O', '#rp', '', '別人代還', '填歸還人姓名和電話。'],
      ['R', 'O', '#accall', '', '全部點收', '配件很多時，一次勾完。']] },
    { id: 'a6', n: '異常結案', k: 'o', pre: s => s.loan('歸還異常'), set: open, notes: [
      ['L', 'O', 'table.t', '', '異常說明', '點收時寫的狀況會留在這裡。'],
      ['R', 'O', '#resolve', '', '異常結案', '修好或賠償完成後再按。器材要恢復借出，請到「器材管理」改回可借。', async a => { await a.O.click('#resolve'); }, '看確認畫面']] },
    { id: 'a7', n: '清除舊電話', k: 'o', set: async a => { await t(a.O, '#oldph'); await a.O.until('has', { sel: '.pclist' }); }, notes: [
      ['L', 'O', '.pclist', '', '個資不要留太久', '結案超過一段時間的借用單，會提醒你清除電話。'],
      ['R', 'O', '.modal .acts', '', '清除或先保留', '只會拿掉電話，統計不受影響。清除後 15 分鐘內可以復原。']] },
    { id: 'a8', n: '手機版後台', k: 'p', adm: 1, notes: [
      ['L', 'P', '.mmenu', '', '選單', '所有功能都收在這裡。', async a => { await a.P.click('.mmenu'); }, '打開選單'],
      ['R', 'P', '.kpis', '', '一樣的資料', '人不在位子上，也能用手機點交和歸還。']] },

    // ---------- 器材、盤點、統計 ----------
    { id: 'g1', n: '器材管理', k: 'o', set: async a => { await nav('items', '#ilist')(a); await t(a.O, '[data-pick="B6"]'); await a.O.until('has', { sel: '#e_name' }); await a.idle(); }, notes: [
      ['L', 'O', '#inew', '', '新增器材', '代號儲存後就固定，其他欄位隨時可以改。'],
      ['L', 'O', '#ilist', '', '選一項器材', '左邊選，右邊改。'],
      ['R', 'O', '#ishelf', '', '下架', '申請頁不再顯示，紀錄都保留，隨時可以「重新上架」。借過的器材不能刪除。'],
      ['R', 'O', '#accrows', '', '附帶配件', '寫上名稱和數量，借出、歸還時會逐項核對。'],
      ['R', 'O', '#isave', '', '儲存', '改完一定要按；沒存就離開會提醒你。']] },
    { id: 'g2', n: '照片和教學', k: 'o', set: async a => { await nav('items', '#ilist')(a); await t(a.O, '[data-pick="B8"]'); await a.O.until('has', { sel: '#pgal img' }); await a.idle(); await a.O.ev('into', { sel: '#pgal', block: 'center' }); }, notes: [
      ['L', 'O', '#pgal', '', '多張照片', '可以一次選好幾張。第一張是封面，可以換封面或刪除。'],
      ['L', 'O', '[data-pmv]:not([disabled])', '', '調整順序', '按箭頭移動，會自動儲存。', async a => { await a.O.click('[data-pmv]:not([disabled])'); await a.idle(); }, '換一下順序'],
      ['R', 'O', '#tpanel', '', '教學連結', '貼 YouTube、Google 雲端或網站連結，可以先隱藏。文件要設成「知道連結的任何人都能檢視」。']] },
    { id: 'g3', n: '每一台的資料', k: 'o', set: async a => { await nav('items', '#ilist')(a); await t(a.O, '[data-pick="B6"]'); await a.O.until('has', { sel: '[data-uedit]' }); await a.idle(); await a.O.ev('into', { sel: '#uadd', block: 'start' }); }, notes: [
      ['L', 'O', '#ugrid', '', '像試算表一樣改', '廠牌、型號、財產編號、位置、狀態可以直接改，再按「儲存變更」。'],
      ['L', 'O', '[data-gsel]', '', '勾選多台', '一次改狀態或存放位置。建錯的可以刪除，有借用紀錄的不能刪。', async a => { await a.O.click('[data-gsel]'); }, '勾選一台'],
      ['R', 'O', '#uadd', '', '新增一台', '編號會自動往下接。'],
      ['R', 'O', '[data-uedit]', '', '編輯', '備註和維修紀錄寫在這裡。', async a => { await a.O.click('[data-uedit]'); }, '打開看看']] },
    { id: 'g4', n: '批次上架、下架', k: 'o', set: async a => { await nav('items', '#many')(a); await t(a.O, '#many'); await t(a.O, '[data-isel="C1"]'); await t(a.O, '[data-isel="C2"]'); await a.idle(); }, notes: [
      ['L', 'O', '#ibarw', '', '一次處理多項', '勾選後可以一起上架、下架或刪除。'],
      ['R', 'O', '#imoff', '', '下架', '兩項一起從申請頁拿掉。', async a => { await a.O.click('#imoff'); await a.idle(); }, '下架這兩項'],
      ['R', 'O', '#imdel', '', '刪除', '會先列出能不能刪；有借用紀錄的不能刪。', async a => { await a.O.click('#imdel'); await a.idle(); }, '看確認畫面']] },
    { id: 'g5', n: '盤點', k: 'o', set: nav('inv', '#ugrid [data-gsel]'), notes: [
      ['L', 'O', '[data-kst]', '', '各種狀態幾台', '點方塊只看那一種。', async a => { await a.O.click('[data-kst]', '維修中'); }, '只看維修中'],
      ['L', 'O', '#ist', '', '篩選', '依類別、廠牌、位置或狀態找。'],
      ['R', 'O', '#iexp', '', '匯出清單', '可以印出來拿去現場對。'],
      ['R', 'O', '#ugrid', '', '現場改狀態', '改完按「儲存變更」。借出中的要歸還後才能改。']] },
    { id: 'g6', n: '統計報表', k: 'o', set: nav('stats', '#sbody svg,#sbody table'), notes: [
      ['L', 'O', '#sk', '', '選期間', '學期、月份或自己選日期。'],
      ['L', 'O', '#sbody .kpis,#sbody section', '', '重點數字', '借用單、借出件次、平均天數、異常。往下還有每月長條圖、器材和單位排行。'],
      ['R', 'O', '[data-cmp]', '', '和之前比', '對比上一期或去年同期。', async a => { await a.O.click('[data-cmp]:nth-of-type(2)'); await a.idle(); }, '換一種比較'],
      ['R', 'O', '#sprint', '', '列印報告', '也可以下載成 Excel 能開的檔案。']] },
    { id: 'g7', n: '使用率與報告摘要', k: 'o', set: async a => { await nav('stats', '#stext')(a); await a.O.ev('into', { sel: '#sbody h2', text: '器材使用率', block: 'start' }); }, notes: [
      ['L', 'O', '#sbody [data-sort]', '', '器材使用率', '看哪些常被借、哪些很少用，採購時可以參考。'],
      ['R', 'O', '#scopy', '', '報告摘要', '已經寫成一段文字，複製就能貼進簽呈或報告。']] },

    // ---------- 公告、規則與設定 ----------
    { id: 's1', n: '公告', k: 'o', set: nav('news', '#nadd'), notes: [
      ['L', 'O', '#nadd', '', '新增公告', '可以設開始和結束日期，到期自動不顯示。', async a => { await a.O.click('#nadd'); }, '打開看看'],
      ['R', 'O', '[data-ned]', '', '編輯', '「跳出」會在打開申請頁時顯示，對方可以按「今天不再顯示」；「置頂」固定在最上方。']] },
    { id: 's2', n: '辦法章程', k: 'o', set: nav('rules', '#rfile,#r_x'), notes: [
      ['L', 'O', '#redit', '', '換成新版本', '上傳 Word（.docx）或文字檔，也可以直接改文字。PDF 請先另存成 .docx。'],
      ['R', 'O', '#rprev', '', '先預覽', '確認排版沒問題，再按「更換成這一版」。'],
      ['R', 'O', '[data-ru],[data-rv],h2', '', '歷次版本', '舊版都留著，可以改回來。']] },
    { id: 's3', n: '帳號與權限', k: 'o', set: nav('users', '#psave'), notes: [
      ['L', 'O', 'table.t', '', '帳號', '只有最高管理員看得到這一頁。離職或換人時按「停用」。'],
      ['L', 'O', '[data-uact="edit"]', '', '編輯', '改姓名和身份。', async a => { await a.O.click('[data-uact="edit"]'); }, '打開看看'],
      ['L', 'O', '.side .me', '', '左下角', '改密碼、登出、切換深色，還有「開啟申請頁」。'],
      ['R', 'O', '[data-pk]', '', '各身份能做什麼', '勾選後自動儲存，對方下次操作就生效。工讀生預設看不到完整電話。'],
      ['R', 'O', 'h2', '新增帳號', '新增帳號、改密碼', '為了安全，只能在試算表的選單做。', 'd2']] },
    { id: 's4', n: '學期與不開放日', k: 'o', set: nav('terms', '#tadd'), notes: [
      ['L', 'O', '#tadd', '', '學期', '統計報表用這裡的日期，每學年記得新增。'],
      ['L', 'O', '#twk', '', '週末', '勾選後，申請人不能選週末借還。'],
      ['R', 'O', '[data-cpick]', '', '不開放的日期', '國定假日、寒暑假休息都設在這裡，月曆上會反灰。', async a => { await a.O.click('[data-cpick]'); }, '用月曆選']] },
    { id: 's5', n: '申請單位', k: 'o', set: nav('depts', '#dadd'), notes: [
      ['L', 'O', '#dlist', '', '單位清單', '分成一級、二級兩層，例如教務處和招生組。可以改名、排序、隱藏。'],
      ['L', 'O', '[data-ded]', '', '別名', '填上簡稱，搜尋時就找得到，統計也會算在一起。', async a => { await a.O.click('[data-ded]', '編輯'); }, '打開看看'],
      ['R', 'O', '#dadd', '', '新增單位', '新系所成立時加在這裡。']] },
    { id: 's6', n: '外觀設定', k: 'o', set: nav('look', '#lsave'), notes: [
      ['L', 'O', '#lname', '', '名稱和標誌', '換成自己單位的標誌，建議用去背的 PNG。'],
      ['L', 'O', '[data-sw]', '', '顏色', '選色票或輸入色碼，下面馬上看得到效果。', async a => { await a.O.click('[data-sw]:nth-of-type(3)'); }, '換一個顏色'],
      ['R', 'O', '[name="lmode"]', '', '深色模式', '自動、永遠淺色、永遠深色。選「自動」時，對方可以自己切換。'],
      ['R', 'O', '#lsave', '', '儲存並套用', '申請頁重新整理後就會換。']] },
    { id: 's7', n: '設定', k: 'o', set: nav('settings', '[data-s]'), notes: [
      ['L', 'O', '[data-s="中心名稱"]', '', '聯絡資料', '中心名稱、分機、位置、服務時間會顯示在申請頁。改完自動儲存。'],
      ['L', 'O', '[data-s="紙本單繳交期限"]', '', '紙本期限', '超過時間沒交紙本，申請會自動取消。週末和休息日不算。'],
      ['R', 'O', '[data-s="錯誤上限"]', '', '登入安全', '密碼錯幾次要暫停、閒置多久自動登出。'],
      ['R', 'O', '#pcnow', '', '舊電話提醒', '設定多久提醒一次，也可以馬上查看。']] },
    { id: 'x1', n: '問 AI 怎麼選器材', k: 'n', set: async a => { if (/[?&]shot=/.test(location.search)) await a.ask(1, true); }, notes: [
      ['L', 'N', '.nbs', '', '只看得到器材現況', '來源是系統自動產生的器材說明和可借台數，沒有借用人資料。'],
      ['L', 'N', '[data-a="0"],[data-q="0"]', '', '說出想做什麼', '不用知道器材名稱，講用途和日期就好。', async a => { await a.ask(0); }, '示範提問'],
      ['L', 'N', '[data-a="1"],[data-q="1"]', '', '借不到會建議別的', '會看那幾天還有幾台，借完了就推薦替代的器材。', async a => { await a.ask(1); }, '示範提問'],
      ['R', 'N', '.nbr,.nbp img', '', '真的問過', '這三題的回答，是用展示資料實際問 Gemini Notebook 得到的原文。', async a => { a.real(); }, '看實際截圖'],
      ['R', 'N', '[data-a="2"],[data-q="2"]', '', '沒有的就說沒有', '只推薦清單裡有的器材。', async a => { await a.ask(2); }, '示範提問'],
      ['R', 'N', '.nbw', '', '最後看申請頁', 'AI 可能會說錯，能不能借以申請頁為準。借用人要登入 Google 才能使用。', 'n1']] },
    { id: 's8', n: '設定 AI 筆記本', k: 'o', set: async a => { await nav('settings', '#aibox')(a); await t(a.O, '#aion'); await a.idle(); await a.O.ev('into', { sel: '#aibox', block: 'center' }); }, notes: [
      ['L', 'O', '#aibox', '', '器材現況自動更新', '系統會另外建立一份試算表，只有器材說明和未來 30 天可借台數，沒有借用人資料。'],
      ['R', 'O', '#ainow', '', '立即更新', '平常每 5 分鐘檢查一次，急的時候按這裡。不用了就按旁邊的「停止自動更新」。', async a => { await a.O.click('#ainow'); await a.idle(); }, '更新一次'],
      ['R', 'O', '[data-s="AI 筆記本網址"]', '', '貼上筆記本網址', '申請頁就會出現「問 AI 怎麼選器材」；留空就不顯示。', 'x1']] },

    // ---------- Google 試算表 ----------
    { id: 'd0', n: '登入後台', k: 'o', out: 1, notes: [
      ['L', 'O', '#la', '', '帳號密碼', '帳號由試算表的選單建立，沒有「忘記密碼」；忘了請管理者重設。'],
      ['L', 'O', '#lp', '', '連續輸錯會暫停', '預設錯 5 次暫停 15 分鐘，次數和時間都能在設定裡改。', async a => { await a.O.type('#la', 'helper'); await a.O.type('#lp', '1111'); await a.O.click('#lf .btn'); await a.idle(); }, '示範輸錯'],
      ['R', 'O', '#lf .btn', '', '用工讀生身份登入', '不同身份看到的選單不一樣，工讀生只會看到平常用得到的功能。', async a => { await a.O.type('#la', 'helper'); await a.O.type('#lp', 'demo1234'); await a.O.click('#lf .btn'); await a.O.until('has', { sel: '.kpis' }); await a.idle(); }, '登入看看']] },
    { id: 'd1', n: '試算表選單', k: 's', tab: '設定', set: async () => { document.getElementById('ml').hidden = false; }, notes: [
      ['L', 'S', '#mn', '', '器材借用系統選單', '安裝後會出現在試算表上方，只有能編輯試算表的人用得到。'],
      ['L', 'S', '#ml button', '1. 初始化', '初始化', '第一次使用時執行。重跑只會補缺少的項目，不會刪資料。', async a => { await a.sheetMenu('1. 初始化'); }, '執行看看'],
      ['R', 'S', '#ml button', '3. 修改帳號密碼', '修改帳號密碼', '有人忘記密碼，或連續輸錯被暫停登入時用。'],
      ['R', 'S', '#ml button', '4. 整理版面', '整理版面', '把各分頁的標題和欄寬恢復整齊。']] },
    { id: 'd2', n: '新增帳號', k: 's', tab: '帳號', notes: [
      ['L', 'S', '#sG table', '', '帳號分頁', '密碼不會直接存，只留加密後的亂碼。'],
      ['R', 'S', '#mn', '', '2. 新增帳號', '依序輸入身份、帳號、密碼和顯示名稱。', async a => { await a.sheetMenu('2. 新增帳號'); for (const x of ['3', 'mei', 'demo5678', '小雯']) await a.dg(x); await a.dg(); }, '示範新增'],
      ['R', 'S', '#sT', '', '不要改分頁名稱', '分頁和標題列改了名字，系統會找不到資料。']] },
    { id: 'd3', n: '設定分頁', k: 's', tab: '設定', notes: [
      ['L', 'S', '#sG input', '', '網頁網址', '部署完成後，把網址貼在這一格。'],
      ['R', 'S', '#sG table', '', '也能直接改', '黃底的格子可以改，網頁會跟著更新。平常建議在後台改，比較不會填錯。']] },
    { id: 'd4', n: '借用單分頁', k: 's', tab: '借用單', notes: [
      ['L', 'S', '#sG table', '', '所有紀錄', '每張借用單一列，隨時可以備份。'],
      ['R', 'S', '#sT', '', '內有個資', '試算表連結不要給別人，只留給承辦人。']] }
  ];
  // 2026-12-26 用展示資料的「器材現況」實際問 Gemini Notebook，回答照原文
  window.AIQA = {
    sum: '這份資料為系統自動更新的器材庫存清單，詳細記錄了各項設備的代號、名稱、分類、特色、用途與隨附配件。內容涵蓋錄音、攝影、繪圖、視訊、電腦及擴音等多種類別，並明確規範每筆申請的單次借用上限。清單中清楚列出每日的可借用數量，若跨多天借用則以期間內庫存最少的那天計算。',
    list: [
      { q: '12/28 到 12/29 要在戶外訪談一位來賓，需要錄影和收音，可以借哪些器材？', a: [['p', '根據現有器材資料（以 12/28 至 12/29 期間內各天**最少可借台數**計算），為您整理戶外訪談錄影與收音適用的器材與庫存現況：'], ['h3', '📹 錄影與攝影設備'], ['li', '**DV 攝影機（代號：B6）：可借 4 台**'], ['s', '特點：操作簡單，附電池×2、充電器、記憶卡與攝影包，非常適合戶外訪談與記錄。'], ['li', '**數位相機組（代號：B8）：可借 2 台**'], ['s', '特點：附變焦鏡頭、電池×2、記憶卡等，適合需要較高畫質的拍攝。'], ['li', '**3D 攝影機（代號：B7）：可借 2 台**（可切換為一般 2D 拍攝模式）。'], ['li', '**攝影機腳架（代號：B9）：可借 5 台**'], ['s', '建議：油壓雲台，戶外訪談非常建議搭配腳架確保畫面穩定。'], ['hr'],
        ['h3', '🎙️ 收音與錄音設備'], ['li', '⚠️ **重要提醒**：最適合作為戶外訪談的 **無線領夾式麥克風（A4）在 12/28 已無庫存（可借 0 台）**，因此跨日期間**無法借用**。'], ['li', '**USB 麥克風（多種收音模式）（代號：A3）：可借 1 台**'], ['s', '特點：可切換訪談收音模式。（提醒：戶外使用需連接筆電等設備供電與錄音）'], ['li', '**USB 麥克風（桌上型）（代號：A1）：可借 3 台**'], ['li', '**USB 電容式麥克風（代號：A2）：可借 1 台**'], ['li', '**手提擴音器（代號：F1）：可借 2 台**'], ['s', '特點：附 1 支無線麥克風，充電後約可用 6 小時，適合戶外使用。'], ['hr'],
        ['h3', '💡 戶外補光與輔助設備'], ['li', '**手持棒燈（代號：B3）：可借 1 台**（附充電線與收納袋，適合戶外靈活補光）。'], ['li', '**藍牙手機自拍腳架（代號：B2）：可借 2 台**（若預計使用手機作為備用攝影）。'], ['hr'], ['p', '🎥 需不需要我幫您規劃一套包含主機、腳架與備用收音的推薦器材借用清單？']] },
      { q: '12/28 到 12/30 可以借大型擴音器嗎？借不到的話可以改借什麼？', a: [['p', '**無法借用**大型擴音器（F2）。'], ['p', '在 12/28 到 12/30 期間，**大型擴音器（F2）**的每日可借台數均為 **0 台**（已全部借出）。'], ['hr'], ['h3', '📢 建議替代方案'], ['p', '您可以改借 **手提擴音器（代號：F1）**：'], ['li', '**可借數量**：12/28～12/30 期間每天均有 **2 台** 可借。'], ['li', '**設備特點**：附 **1 支無線麥克風**，充電後約可用 6 小時，輕便且非常適合戶外使用。'], ['li', '**使用建議**：若場地較大或參與人數較多，可評估同時借用 2 台來擴大聲音覆蓋範圍。'], ['hr'], ['p', '📢 需要幫您確認 12/28 到 12/30 其他搭配器材（如攝影機或腳架）的庫存現況嗎？']] },
      { q: '有空拍機可以借嗎？', a: [['p', '根據器材現況清單，目前**沒有空拍機（無人機）**可供借用。'], ['p', '目前清單中可借用的攝影設備主要為地面拍攝器材：'], ['li', '**DV 攝影機（代號：B6）**'], ['li', '**數位相機組（代號：B8）**'], ['li', '**3D 攝影機（代號：B7）**'], ['li', '**攝影機腳架（代號：B9）** 及 **藍牙手機自拍腳架（代號：B2）**'], ['p', '如果戶外訪談有高角度或廣角畫面的需求，可以考慮搭配攝影機腳架調高視角拍攝。'], ['p', '📹 需要為您建議其他適合戶外訪談的替代攝影設備搭配方案嗎？']] }
    ] };
  window.SECTIONS = [
    { id: 'h', r: 0, n: '一張借用單，從頭到尾', t: '借用流程', f: 'h1 h2 h3 h4 h5 h6' },
    { id: 'n', r: 1, n: '申請頁：借用人看到的', t: '申請頁', f: 'n1 n2 n3 n4 n5 n6 n7' },
    { id: 'c', r: 1, n: '後台：公告與辦法', t: '公告與辦法', f: 's1 s2' },
    { id: 'a', r: 2, n: '後台：每天處理', t: '每天處理', f: 'd0 a1 a2 a3 a4 a5 a6 a7 a8' },
    { id: 'g', r: 3, n: '後台：器材、盤點、統計', t: '器材與統計', f: 'g1 g2 g3 g4 g5 g6 g7' },
    { id: 'x', r: 3, n: 'AI 選器材', t: 'AI 選器材', f: 'x1 s8' },
    { id: 's', r: 4, n: '後台：帳號與設定', t: '帳號與設定', f: 's3 s4 s5 s6 s7' },
    { id: 'd', r: 4, n: 'Google 試算表', t: '試算表', f: 'd1 d2 d3 d4' }
  ];
})();