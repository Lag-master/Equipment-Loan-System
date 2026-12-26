/* 展示站：把所有畫面攤開、拉線、點進去放大操作。申請頁和後台共用同一個示範後端（gas-mock.js），所以會互相連動。 */
(function () {
  'use strict';
  const $ = i => document.getElementById(i), $$ = s => document.querySelectorAll(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), sleep = ms => new Promise(r => setTimeout(r, ms));
  const W = window.WORLD, F = window.FRAMES, SC = window.SECTIONS, BY = Object.fromEntries(F.map(f => [f.id, f])), H = 780, PW = 390, OX = 430, WD = { b: 1390, p: 390, o: 1100, s: 1100, n: 1100 }, Q = new URLSearchParams(location.search), SHOT = Q.get('shot');
  F.forEach(f => { f.w = WD[f.k]; });
  const devX = (f, d) => d === 'O' && f.k === 'b' ? OX : 0, devW = (f, d) => f.k === 'b' && d === 'O' ? 960 : d === 'P' ? PW : f.w, ZO = 960 / 1100, dz = (f, d) => f.k === 'b' && d === 'O' && !nar() ? ZO : 1, UA = new URL('.', document.baseURI).href;

  // ---------- 版面：每一區排成一列 ----------
  const PD = 60, TT = 256, GX = 140, SH = TT + H + 90, GAP = 60, RY = r => r * (SH + GAP), GOAL = 2900;
  SC.forEach(s => { s.f = s.f.split(' '); s.w = s.f.reduce((w, id) => w + BY[id].w, 0) + GX * (s.f.length - 1) + PD * 2; s.h = SH; s.y = RY(s.r); });
  const ROWS = [...new Set(SC.map(s => s.r))].map(r => SC.filter(s => s.r === r)), RW = r => r.reduce((w, s) => w + s.w, 0) + GAP * (r.length - 1) + (r[0].r === 0 ? GOAL + GAP : 0), WW = Math.max(...ROWS.map(RW)), WH = RY(ROWS.length) - GAP, GW = GOAL;
  const SB = Object.fromEntries(SC.map(s => [s.id, s]));
  // 每一列補滿同樣的寬度
  ROWS.forEach(r => { const more = (WW - RW(r)) / r.length; let x = r[0].r === 0 ? GOAL + GAP : 0; r.forEach(s => { s.w += more; s.x = x; x += s.w + GAP; }); });
  SC.forEach(s => { let x = s.x + PD; const g = s.f.length > 1 ? (s.w - PD * 2 - s.f.reduce((w, id) => w + BY[id].w, 0)) / (s.f.length - 1) : 0; s.f.forEach(id => { const f = BY[id]; f.s = s; f.X = x; f.Y = s.y + TT; x += f.w + g; f.g = g; }); });
  // ---------- 連線：起點是畫面上真正的按鈕（位置由畫面實際量出來） ----------
  const POS = window.POS || {}, bend = p => { let o = `M${p[0]}`; for (let i = 1; i < p.length - 1; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], cut = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, m = Math.min(34, l / 2); return [b[0] + (q[0] - b[0]) * m / l, b[1] + (q[1] - b[1]) * m / l]; }; o += `L${cut(a)}Q${b} ${cut(c)}`; } return o + `L${p[p.length - 1]}`; };
  let s = '';
  F.forEach(f => (f.to || []).forEach(([id, dev, , , kind]) => {
    let b = POS[f.id + '>' + id]; if (!b) return; const far = b[1] < 0 || b[1] + b[3] > H; if (far) b = [devW(f, dev), H / 2, 0, 0]; const t = BY[id], r = { x: f.X + devX(f, dev) + b[0], y: f.Y + b[1], w: b[2], h: b[3] }; let p, q, v, path;
    if (kind === 'under') { p = [r.x + r.w / 2, r.y + r.h]; q = [t.X + devX(t, dev) + (dev === 'P' ? PW : t.w - devX(t, dev)) / 2, t.Y + H]; v = [0, 1]; const y = f.Y + H + 48; path = bend([p, [p[0], y], [q[0], y], [q[0], q[1] + 22]]); }
    else if (kind === 'up') { p = [r.x + r.w / 2, r.y]; q = [t.X + t.w / 2, t.Y + H]; v = [0, 1]; const y = f.s.y - 78; path = bend([p, [p[0], y], [q[0], y], [q[0], q[1] + 22]]); }
    else if (kind === 'over') { p = [r.x + r.w / 2, r.y]; q = [t.X + t.w / 2, t.Y]; v = [0, -1]; const y = f.Y - 62; path = bend([p, [p[0], y], [q[0], y], [q[0], q[1] - 22]]); }
    else { p = [r.x + r.w, r.y + r.h / 2]; q = [t.X, t.Y + (dev === 'P' ? H * .5 : Math.min(H - 60, Math.max(60, b[1] + b[3] / 2)))]; v = [-1, 0]; const mx = f.X + f.w + (t.X - f.X - f.w) / 2; path = Math.abs(p[1] - q[1]) < 4 ? `M${p}L${q[0] - 22} ${q[1]}` : bend([p, [mx, p[1]], [mx, q[1]], [q[0] - 22, q[1]]]); }
    s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="6"${far ? ' display="none"' : ''}/><path d="${path}"/><circle cx="${p[0]}" cy="${p[1]}" r="10"/><polygon points="${q} ${q[0] + v[0] * 34 + v[1] * 17},${q[1] + v[1] * 34 + v[0] * 17} ${q[0] + v[0] * 34 - v[1] * 17},${q[1] + v[1] * 34 - v[0] * 17}"/>`;
  }));
  const pic = f => (f.k === 'b' || f.k === 'p' ? `<img class="p" src="img/${f.id}-p.jpg" alt="${f.k === 'b' ? '借用人的手機：' : ''}${f.n}" draggable="false" loading="lazy">` : '') + (f.k !== 'p' ? `<img class="o" src="img/${f.id}-o.jpg" alt="${f.k === 'b' ? '承辦人的電腦：' : ''}${f.n}" draggable="false" loading="lazy">` : '');
  $('ph').insertAdjacentHTML('beforebegin', `<div class="goal" style="left:0;top:0;width:${GW}px"><h1>線上選器材，哪一台<br>借給誰一查就知道</h1><ul><li><b>借用人</b>選好日期就看得到還能借幾台</li><li><b>承辦人</b>依編號點交、歸還，逾期會標出來</li><li><b>主管</b>隨時看借用統計</li><li><b>資料</b>都存在自己的 Google 試算表</li></ul><p>個人作品，資料皆為虛構。點任何畫面都能操作。</p><a class="mo" href="install-guide/">看安裝與功能說明</a></div>`
    + SC.map(c => `<div class="sc" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px"><button class="st" data-s="${c.id}">${c.n}</button></div>` + c.f.map(id => `<button class="f" data-f="${id}" data-k="${BY[id].k}" style="left:${BY[id].X}px;top:${BY[id].Y}px;width:${BY[id].w}px"><span>${BY[id].n}</span>${pic(BY[id])}</button>`).join('')).join('') + `<svg width="1" height="1" aria-hidden="true">${s}</svg>`);
  $('nav').innerHTML = `<button data-s="">全部</button>` + SC.map(c => `<button data-s="${c.id}">${c.t}</button>`).join('');

  // ---------- 鏡頭 ----------
  const st = $('stage'), w = $('w'); let FIRST = true, cam = { x: 0, y: 0, k: .15 }, SEL = '', SEC = '', et, own = false, sy = 0;
  const nar = () => innerWidth <= 1000 && !SHOT;
  function draw(e) { w.classList.toggle('e', !!e); clearTimeout(et); if (e) et = setTimeout(() => w.classList.remove('e'), 560); w.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`; w.style.setProperty('--k', cam.k); w.classList.toggle('sm', cam.k < .2); }
  function fit(e) {
    own = false; const f = BY[SEL], c = SB[SEC], vw = innerWidth, vh = innerHeight; let b, x0, x1, y0, y1;
    if (f) { const m = Math.max(214, vw * (f.k === 'b' ? .15 : .2)); b = { x: f.X, y: f.Y, w: f.w, h: H }; [x0, x1, y0, y1] = [m, vw - m, 76, vh - 26]; }
    else { b = c || { x: 0, y: 0, w: WW, h: WH }; [x0, x1, y0, y1] = [24, vw - 24, 70, vh - 18]; }
    const k = Math.min((x1 - x0) / b.w, (y1 - y0) / b.h, 1.2); cam = { k, x: (x0 + x1 - b.w * k) / 2 - b.x * k, y: (y0 + y1 - b.h * k) / 2 - b.y * k }; draw(e); place();
  }
  addEventListener('resize', () => { if (!own) fit(false); });
  st.addEventListener('wheel', e => { if (SEL || nar()) return; e.preventDefault(); own = true; const u = e.deltaMode ? 32 : 1; if (e.ctrlKey || e.metaKey) { const k = Math.max(.06, Math.min(1.5, cam.k * Math.exp(-e.deltaY * u * .0025))); cam = { k, x: e.clientX - (e.clientX - cam.x) * k / cam.k, y: e.clientY - (e.clientY - cam.y) * k / cam.k }; } else { cam.x -= (e.shiftKey ? e.deltaY : e.deltaX) * u; cam.y -= (e.shiftKey ? 0 : e.deltaY) * u; } keep(); }, { passive: false });
  const keep = () => { cam.x = Math.min(innerWidth - 120, Math.max(120 - WW * cam.k, cam.x)); cam.y = Math.min(innerHeight - 120, Math.max(120 - WH * cam.k, cam.y)); draw(); };
  let pt, mv = 0; st.addEventListener('pointerdown', e => { mv = 0; if (!SEL && !nar() && !e.button) pt = [e.clientX, e.clientY]; });
  addEventListener('pointermove', e => { if (!pt) return; const x = e.clientX - pt[0], y = e.clientY - pt[1]; mv += Math.abs(x) + Math.abs(y); pt = [e.clientX, e.clientY]; if (mv > 6) { own = true; st.classList.add('drag'); cam.x += x; cam.y += y; keep(); } });
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => { pt = null; st.classList.remove('drag'); });
  st.addEventListener('scroll', () => { st.scrollLeft = st.scrollTop = 0; });

  // ---------- 示範後端：接手機頁、辦公頁和試算表對話框的呼叫 ----------
  const FR = { P: $('P'), O: $('O') }, BOX = { P: $('ph'), O: $('of'), S: $('sh'), N: $('nb') }, WT = {}, UP = { P: false, O: false }; let ID = 0, GEN = 0, BUSY = Promise.resolve(), LIVE = false, AUTO = null, EPOCH = 0;
  const CHANGE = /^pub(Submit|Withdraw)$/;
  const send = (d, act, arg) => new Promise(r => { if (!UP[d]) return r(); const id = ++ID; WT[id] = r; FR[d].contentWindow.postMessage({ type: 'act', id, act, arg }, '*'); setTimeout(() => { if (WT[id]) { delete WT[id]; r(); } }, 15000); });
  addEventListener('message', e => {
    const m = e.data, d = e.source === FR.P.contentWindow ? 'P' : e.source === FR.O.contentWindow ? 'O' : ''; if (!m || !d) return;
    if (m.type === 'act-ret' && WT[m.id]) { WT[m.id](m.r); delete WT[m.id]; }
    if (m.type === 'link' && /問 AI/.test(m.text)) { stop(); return go('x1'); }
    if (m.type === 'link') note('展示版不會離開這一頁', '正式系統會另開新分頁：' + m.text);
    if (m.type === 'gas') { const src = e.source, ep = EPOCH; setTimeout(() => { if (ep !== EPOCH) return; let r = null, err = ''; try { if (typeof m.fn !== 'string' || !/^(pub[A-Z]\w*|adm[A-Z]\w*|login|logout|whoami|changePw)$/.test(m.fn)) throw new Error('Script function not found'); r = W.call(m.fn, ...m.args); } catch (x) { err = String(x && x.message || x); }
      src.postMessage({ type: 'gas-ret', id: m.id, r, err }, '*'); if (!err && CHANGE.test(m.fn)) setTimeout(() => { if (ep === EPOCH) for (const o of ['P', 'O']) if (o !== d) send(o, 'again'); }, 700); }, SHOT ? 10 : /^admAiSync$/.test(m.fn) ? 60 : 180 + Math.random() * 200); }
  });
  // 畫面下方的說明
  let quiet = false; const note = (t, x) => { if (quiet || SHOT) return; const e = document.createElement('div'); e.innerHTML = `<b>${esc(t)}</b>${esc(x)}`; $('no').append(e); while ($('no').children.length > 3) $('no').firstChild.remove(); setTimeout(() => e.remove(), 5200); };

  const key = u => W.call('login', u, 'demo1234').token;
  const SRV = { call: (fn, ...a) => W.call(fn, ...a), adm: (fn, ...a) => W.call(fn, key('admin'), ...a), skip: ms => W.skipMs(ms), menu: (fn, a) => W.menu(fn, a),
    loan: (st, name) => { const d = W.sheets['借用單']._d, h = d[0]; const r = d.slice(1).filter(x => x[h.indexOf('狀態')] === st && (!name || x[h.indexOf('申請人')] === name)).pop(); return r ? r[0] : ''; } };  const mount = (d, html, o) => new Promise(r => { UP[d] = false; if (!html.includes('<head>')) html = `<!DOCTYPE html><html><head></head><body>${html}</body></html>`; html = html.split("https://i.ytimg.com/vi/' + esc(t.yt) + '/hqdefault.jpg").join('app/tip.svg'); const h = html.replace('<head>', () => `<head><base href="${esc(UA)}"><script>window.__DEMO=${JSON.stringify(o).replace(/</g, '\\u003c')}<\/script><script src="app/bridge.js"><\/script>`); FR[d].onload = () => { UP[d] = true; r(); }; FR[d].srcdoc = h; });
  const rate = () => AUTO ? +$('rate').value : 1.15;
  function tool(g) {
    const nav = async (d, p) => { await d.ev('tap', { sel: '[data-nav="' + p + '"]' }); }; const dead = () => g !== GEN, dev = d => { const t = { ev: async (x, y) => dead() ? undefined : send(d, x, y), cur: async (sel, o) => { if (dead()) return; if (nar()) front(d); const r = await t.ev('cur', { sel, rate: rate(), ...o }); if (!r && !dead()) console.warn('找不到', d, sel, o && o.text || ''); return r; }, click: (sel, text) => t.cur(sel, { click: true, text }), type: (sel, v) => t.cur(sel, { type: v }), until: async (x, y) => { for (let i = 0; i < 100 && !dead(); i++) { if (await t.ev(x, y)) return true; await sleep(60); } } }; return t; };
    const a = { dead, SRV, P: dev('P'), O: dev('O'), nav: async (p, x) => { const d = x || a.O; await nav(d, p); await a.idle(); }, skip: ms => { W.skipMs(ms); },
      idle: async () => { await sleep(SHOT ? 40 : 150); const t = Date.now(); while (!dead() && Date.now() - t < 9000) { const n = (await a.P.ev('pend') || 0) + (await a.O.ev('pend') || 0); if (!n) break; await sleep(50); } await sleep(SHOT ? 60 : 120); },
      cell: async (sel, v) => { const L = $$(sel), e = L[L.length - 1]; if (!e || dead()) return; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.style.outline = '3px solid #0d8ce0'; e.value = ''; for (const c of v) { if (dead()) break; e.value += c; await sleep(60 / rate()); } put(e); await sleep(500); e.style.outline = ''; },
      sheetMenu: async t => { $('ml').hidden = false; await sleep(500 / rate()); menu(t); await sleep(600); }, dg: async v => { const i = $('dgi'); if (i && v != null) { i.value = ''; for (const c of v) { if (dead()) return; i.value += c; await sleep(60 / rate()); } } await sleep(900 / rate()); const b = $('dg').querySelector('.ok'); if (b && !dead()) b.click(); await sleep(500 / rate()); }, tab: async t => { sheet(t); await sleep(300); } };
    a.ask = (i, now) => ask(i, now, dead); a.real = () => real(true);
    return a;
  }
  async function job(fn) { const g = ++GEN; await BUSY; if (g !== GEN) return; BUSY = fn(tool(g)).catch(console.error); await BUSY; }
  const front = d => { for (const x of ['P', 'O']) { BOX[x].classList.toggle('back', x !== d); } $$('#dt button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.dv === d))); };
  const off = () => { for (const k in BOX) BOX[k].classList.remove('on'); document.body.classList.remove('run', 'live'); $('dg').hidden = true; $('ml').hidden = true; };
  async function enter(a, id) {
    const f = BY[id]; LIVE = false; R = []; off(); $('ld').textContent = '載入中…'; EPOCH++; for (const i in WT) { WT[i](); delete WT[i]; } UP.P = UP.O = false; quiet = true; $('no').innerHTML = '';
    W.reset(); f.x = f.pre ? f.pre(SRV) : null; const hasP = f.k === 'b' || f.k === 'p', hasO = f.k === 'b' || f.k === 'o', o = () => ({ now: W.now(), ls: { themePref: '淺色', ...(f.ls || {}) } }), adm = () => (f.out ? {} : { tk: JSON.stringify(key(f.as || 'admin')) }), jobs = [];
    if (hasP) jobs.push(mount('P', W.page(f.adm ? { view: 'admin' } : {}), { ...o(), phone: 1, pub: !f.adm, ss: f.adm ? adm() : {} }));
    if (hasO) jobs.push(mount('O', W.page(f.pub ? {} : { view: 'admin' }), { ...o(), pub: !!f.pub, ss: f.pub ? {} : adm() }));
    quiet = false; for (const [d, x] of Object.entries(BOX)) { x.style.left = f.X + (d === 'P' || d === 'O' ? devX(f, d) : 0) + 'px'; x.style.top = f.Y + 'px'; } $('of').style.width = (f.k === 'b' ? 960 : 1100) + 'px'; FR.O.className = f.k === 'b' ? 'z' : '';
    await Promise.all(jobs); if (a.dead()) return;
    const ready = async (d, ad) => d.until('has', { sel: ad ? (f.out ? '#lf' : '#main .ph1') : '.nc.card' });
    if (hasP) await ready(a.P, f.adm); if (hasO) await ready(a.O, !f.pub); await a.idle();
    if (f.k === 's') sheet(f.tab); if (f.k === 'n') nb(); if (f.set) await f.set(a, f.x); await a.idle(); if (f.k === 's') { const D = SHOT && Q.get('do'); if (D === 'menu') $('ml').hidden = false; if (D === 'acc') menu('2. 新增帳號'); if (D && W.sheets[D]) sheet(D); }    if (a.dead()) return; await sleep(80); if (a.dead()) return;
    if (SHOT) await sleep(500); if (hasP) $('ph').classList.add('on'); if (hasO && f.k !== 's') $('of').classList.add('on'); if (f.k === 's') $('sh').classList.add('on'); if (f.k === 'n') $('nb').classList.add('on'); document.body.classList.add('live'); LIVE = true; $('ld').textContent = ''; poll();
  }
  function go(id, sec) {
    const was = SEL; if (nar() && !was && id) sy = scrollY; SEL = id; NOW = HOV = -1; if (id) SEC = BY[id].s.id; else SEC = sec || ''; LIVE = false; R = []; const f = BY[id]; off(); document.body.classList.toggle('in', !!id); document.body.classList.toggle('two', !!f && f.k === 'b'); $$('.f').forEach(x => x.classList.toggle('on', x.dataset.f === id)); if (f) front((f.notes[0][1] === 'O' && f.k === 'b') || f.k === 'o' ? 'O' : 'P');
    $('ti').textContent = f ? f.n : ''; $('ti').parentNode.hidden = !f; $('ld').textContent = ''; for (const b of ['bk', 'pv', 'nx']) $(b).hidden = !f; $('nav').hidden = !!f; $('in').hidden = !!f; $$('#nav button').forEach(b => b.setAttribute('aria-current', String(b.dataset.s === SEC)));
    if (!SHOT) try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {}
    $('ns').hidden = !f; $('ns').scrollTop = 0; $('ns').innerHTML = f ? f.notes.map((n, i) => { const t = typeof n[6] === 'string' ? '前往：' + BY[n[6]].n : n[7]; return `<button class="n" data-n="${i}"><b>${n[4]}</b>${n[5]}${t ? `<br><em>${t}</em>` : ''}</button>`; }).join('') : ''; $('lines').innerHTML = '';
    if (f) job(a => enter(a, id)); else { ++GEN; EPOCH++; UP.P = UP.O = false; FR.P.srcdoc = FR.O.srcdoc = ''; }
    fit(!FIRST); FIRST = false; setTimeout(place, 580); if (nar()) { if (!id && sec != null) { const e = document.querySelector(`.st[data-s="${sec}"]`); scrollTo(0, e ? e.getBoundingClientRect().top + scrollY - 70 : 0); } else if (!id) scrollTo(0, sy); }
  }

  // ---------- 標註：跟著畫面上真正的元件走 ----------
  let R = [], pb = false;
  const local = (q, d) => { const B = BOX[d], G = $(d === 'S' ? 'sG' : 'nbC'), o = B.getBoundingClientRect(), k = nar() ? 1 : o.width / 1100 || 1; if (!q || !G) return null; const g = G.getBoundingClientRect(), e = [...(B.querySelector('.nbp') || B).querySelectorAll(q.sel)].find(x => x.getClientRects().length && (!q.text || x.textContent.trim().startsWith(q.text))); if (!e) return null; const r = e.getBoundingClientRect(), inG = G.contains(e), x0 = inG ? Math.max(r.left, g.left) : r.left, x1 = inG ? Math.min(r.right, g.right) : r.right, y0 = inG ? Math.max(r.top, g.top) : r.top, y1 = inG ? Math.min(r.bottom, g.bottom) : r.bottom; return { x: (x0 - o.left) / k, y: (y0 - o.top) / k, w: (x1 - x0) / k, h: (y1 - y0) / k }; };
  const near = (f, d, fresh) => { try { const w = FR[d].contentWindow; if (fresh) w.__track(f.notes.map(n => n[1] === d ? { sel: n[2], text: n[3] } : null)); return w.__rects(); } catch (e) { return null; } };
  function measure(f, fresh) { const p = near(f, 'P', fresh), o = near(f, 'O', fresh); return f.notes.map((n, i) => { const r = !FR[n[1]] ? local({ sel: n[2], text: n[3] }, n[1]) : (n[1] === 'P' ? p : o) && (n[1] === 'P' ? p : o)[i]; const z = dz(f, n[1]); return r ? { x: r.x * z + devX(f, n[1]), y: r.y * z, w: r.w * z, h: r.h * z, l: devX(f, n[1]), r: devX(f, n[1]) + devW(f, n[1]) } : null; }); }
  // 每一格畫面都重新對位置，捲動時框線才不會落後；每 0.2 秒重新找一次元件
  function poll() { if (pb) return; pb = true; let last = '', t = -1e9; const next = () => document.hidden ? setTimeout(() => tick(performance.now()), 220) : requestAnimationFrame(tick), tick = now => { if (!SEL || !LIVE) { pb = false; return; } const fresh = now - t > 200; if (fresh) t = now; const r = measure(BY[SEL], fresh), k = SEL + JSON.stringify(r); if (k !== last || !R.length) { last = k; R = r; place(); } next(); }; tick(performance.now()); }
  // 正在講解的那一則：說明、框、線一起換成強調色
  let NOW = -1, HOV = -1; const mark = i => { NOW = i; [...$('ns').children].forEach((e, j) => e.classList.toggle('now', j === i)); place(); }, cls = i => i === NOW ? 'on' : i === HOV ? 'hv' : NOW >= 0 ? 'dim' : '';
  for (const [e, f] of [['mouseover', e => { const n = e.target.closest('.n'); return n ? +n.dataset.n : -1; }], ['mouseleave', () => -1]]) $('ns').addEventListener(e, x => { const i = f(x); if (i !== HOV) { HOV = i; place(); } });
  function place() {
    const f = BY[SEL]; if (!f) return;
    if (nar()) { const n = f.notes[NOW], r = n && R[NOW], b = n && BOX[n[1]], q = b && b.getBoundingClientRect(); let o = ''; if (r && q && q.width) { const x0 = Math.max(q.left, q.left + r.x - r.l), y0 = Math.max(q.top, q.top + r.y), x1 = Math.min(q.right, q.left + r.x - r.l + r.w), y1 = Math.min(q.bottom, q.top + r.y + r.h); if (x1 > x0 && y1 > y0) o = `<rect class="on" x="${x0 + 2}" y="${y0}" width="${Math.max(0, x1 - x0 - 4)}" height="${y1 - y0}" rx="5"/>`; } $('lines').innerHTML = o; return; }
    const L = cam.x + f.X * cam.k, T = cam.y + f.Y * cam.k, B = T + H * cam.k, Rt = L + f.w * cam.k, mw = Math.min(300, L - 46); let o = '', top = '';
    for (const sd of ['L', 'R']) {
      const g = f.notes.map((n, i) => ({ i, n, r: R[i], el: $('ns').children[i] })).filter(x => x.n[0] === sd); g.forEach(x => { x.el.style.width = mw + 'px'; x.h = x.el.offsetHeight; });
      const tot = g.reduce((q, x) => q + x.h, 0), gap = Math.max(10, Math.min(60, (innerHeight - 90 - tot) / (g.length + 1))); let y = Math.max(68, Math.min(T + (B - T - tot - gap * (g.length - 1)) / 2, innerHeight - 14 - tot - gap * (g.length - 1)));
      g.forEach((x, j) => {
        const x0 = sd === 'L' ? L - 32 - mw : Rt + 32; x.el.style.left = x0 + 'px'; x.el.style.top = y + 'px'; const ok = x.r && x.r.w > 0 && x.r.h > 0 && x.r.y + x.r.h > 4 && x.r.y < H - 4; x.el.classList.toggle('off', LIVE && R.length > 0 && !ok);
        if (ok) {
          const qx = Math.max(L + x.r.l * cam.k, L + x.r.x * cam.k), qy = Math.max(T, T + x.r.y * cam.k), qw = Math.min(L + (x.r.x + x.r.w) * cam.k, L + x.r.r * cam.k) - qx, qh = Math.min(T + (x.r.y + x.r.h) * cam.k, B) - qy, cy = y + x.h / 2, m = sd === 'L' ? L - 20 - j * 3 : Rt + 20 + j * 3, sx = sd === 'L' ? x0 + mw : x0, ex = sd === 'L' ? qx : qx + qw;
          const c = cls(x.i); let z = `<rect class="${c}" x="${qx}" y="${qy}" width="${qw}" height="${qh}" rx="5"/>`; const pd = Math.abs(m - ex) > 90 ? `M${sx} ${cy}H${m}V${qy + qh + 7}H${sd === 'L' ? qx + Math.min(26, qw / 2) : qx + qw - Math.min(26, qw / 2)}V${qy + qh}` : `M${sx} ${cy}H${m}V${qy + qh / 2}H${ex}`; z += `<path class="h" d="${pd}"/><path class="${c}" d="${pd}"/>`; if (c === 'on' || c === 'hv') top += z; else o += z;
        }
        y += x.h + gap;
      });
    }
    $('lines').innerHTML = o + top;
  }
  // 執行一個標註：示範操作、前往下一個畫面，或只是把畫面捲到那裡
  async function run(a, id, i) {
    const x = BY[id].notes[i], el = $('ns').children[i], d = FR[x[1]] ? a[x[1]] : null, seen = async () => !d || !!(await d.ev('has', { sel: x[2], text: x[3] })); if (!LIVE) await enter(a, id); if (a.dead()) return;
    if (x[6] && !(await seen())) await enter(a, id); if (a.dead()) return;
    mark(i); if (nar()) { el.scrollIntoView({ block: 'nearest' }); if (d) front(x[1]); } document.body.classList.add('run');
    if (!x[6]) { if (d) await d.ev('into', { sel: x[2], text: x[3] || undefined, block: 'nearest' }); else { const e = BOX[x[1]].querySelector(x[2]); if (e) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } await sleep(AUTO ? 0 : 700); }
    else if (typeof x[6] === 'string') { if (d && BY[id].k !== 's' && !x[9]) { if (x[8]) await x[8](a); await d.cur(x[2], { text: x[3] || undefined, click: !!x[7] }); await sleep(420); } if (!a.dead()) setTimeout(() => go(x[6])); }
    else { await x[6](a); await sleep(400); await a.P.ev('hide'); await a.O.ev('hide'); }
    if (!a.dead()) { document.body.classList.remove('run'); }
  }

  // ---------- 自動展示 ----------
  const nap = async (my, ms) => { let t = 0; while (AUTO === my && t < ms) { await sleep(50); if (!my.p) t += 50 * rate(); } }, ORD = SC.flatMap(c => c.f);
  async function auto() {
    const my = AUTO = { p: false }; document.body.classList.add('auto'); $('au').textContent = '停止'; $('pz').hidden = $('rate').hidden = false; $('pz').textContent = '暫停';
    for (const id of ORD.slice(Math.max(0, ORD.indexOf(SEL)))) {
      const f = BY[id], act = i => typeof f.notes[i][6] === 'function'; go(id); for (let i = 0; i < 400 && !LIVE && AUTO === my; i++) await sleep(60); await nap(my, 900);
      for (const i of f.notes.map((n, i) => i).sort((x, y) => act(x) - act(y))) { if (AUTO !== my) return; if (typeof f.notes[i][6] === 'string') { const e = $('ns').children[i], n = f.notes[i]; mark(i); if (nar()) { e.scrollIntoView({ block: 'nearest' }); if (f.k === 'b') front(n[1]); } if (FR[n[1]]) await send(n[1], 'into', { sel: n[2], text: n[3] || undefined, block: 'nearest' }); await nap(my, 1700); } else { await job(a => run(a, id, i)); if (AUTO !== my) return; await nap(my, 1700); } }
    }
    if (AUTO === my) { stop(); go(''); }
  }
  function stop() { if (!AUTO) return; AUTO = null; document.body.classList.remove('auto', 'run'); $('au').textContent = '自動展示'; $('pz').hidden = $('rate').hidden = true; }
  $('au').onclick = () => AUTO ? stop() : auto(); $('pz').onclick = () => { AUTO.p = !AUTO.p; $('pz').textContent = AUTO.p ? '繼續' : '暫停'; };

  // ---------- 試算表、通知、報表 ----------
  let TAB = '';
  const SETK = ['網頁網址', '中心名稱', '分機', '辦公室位置', '服務時間', '申請單更新日期', '更多注意事項', '紙本單繳交期限', '常用加借配件', '錯誤上限', '鎖定分鐘', '閒置登出分鐘', '電話清理提醒', '操作紀錄保留筆數', '系統名稱'];
  const can = (n, r, c, h, row) => n === '設定' ? c === 2 && SETK.includes(row[0]) : n === '器材單位' ? ['存放位置', '備註'].includes(h) : false;
  function sheet(n) {
    TAB = n; $('sN').textContent = '特殊器材借用系統（Google 試算表）'; $('ml').hidden = true; const sh = W.sheets[n], d = sh._d.map(r => Array.from(r, v => v == null ? '' : v)), last = sh.getLastRow(), cols = Math.max(...d.slice(0, last).map(r => r.length)), from = n === '借用單' ? Math.max(1, last - 12) : 1, idx = [0]; for (let i = from; i < Math.min(last, from + 60); i++) idx.push(i);
    $('sT').innerHTML = W.order.map(k => `<button role="tab" data-t="${esc(k)}" aria-selected="${k === n}">${esc(k)}</button>`).join(''); const head = d[0] || [];
    $('sG').innerHTML = `<table>${idx.map(i => { const r = d[i] || []; return `<tr><td class="rn">${i + 1}</td>${Array.from({ length: cols }, (_, j) => { let v = r[j] == null ? '' : String(r[j]); if (v.startsWith('data:image')) v = '（照片資料）'; if (i && (head[j] === '雜湊' || head[j] === '鹽')) v = '（加密後的亂碼）'; const t = esc(v.slice(0, 90)).replace(/\n/g, ' ⏎ '); if (!i) return `<th>${t}</th>`; if (can(n, i + 1, j + 1, head[j], r)) return `<td><input data-r="${i + 1}" data-c="${j + 1}" aria-label="${esc((n === '設定' ? r[0] : head[j]) + '，第 ' + (i + 1) + ' 列')}" value="${esc(v)}" autocomplete="off"></td>`; return `<td title="${esc(v.slice(0, 300))}">${t}</td>`; }).join('')}</tr>`; }).join('')}</table>`;
    $('sG').scrollTop = $('sG').scrollLeft = 0;
  }
  const put = e => W.edit(TAB, +e.dataset.r, +e.dataset.c, e.value);
  const MENU = [['1. 初始化', 'setup'], ['2. 新增帳號', 'addAccountMenu'], ['3. 修改帳號密碼', 'setPasswordMenu'], ['4. 整理版面', 'tidySheets']];
  // 試算表選單：和正式版一樣一題一題問。每答一題就把答案從頭重跑一次，直到沒有下一題
  function menu(t) {
    $('ml').hidden = true; const m = MENU.find(x => x[0] === t); if (!m) return; const ans = []; let seen = 0; const D = $('dg');
    const box = (g, ask, next) => { D.hidden = false; D.innerHTML = `<div><h3>${esc(g.title || '特殊器材借用系統')}</h3><p>${esc(g.text)}</p>${ask ? '<input id="dgi" aria-label="回答" autocomplete="off">' : ''}<div class="ac"><button class="bt ok">確定</button>${ask ? '<button class="bt no">取消</button>' : ''}</div></div>`; const i = $('dgi'); if (i) { i.focus({ preventScroll: true }); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) next(i.value); }; D.querySelector('.no').onclick = () => next(null); } D.querySelector('.ok').onclick = () => next(i ? i.value : 'ok'); };
    const step = () => { const r = W.menu(m[1], ans), al = r.dialogs.filter(x => x.k === 'alert').slice(seen); let i = 0; const show = () => { if (i < al.length) { seen++; return box(al[i++], false, show); } if (r.ask) return box(r.ask, true, v => { ans.push(v); step(); }); D.hidden = true; sheet(W.sheets[TAB] ? TAB : '帳號'); }; show(); };
    step();
  }
  $('mn').onclick = () => { $('ml').hidden = !$('ml').hidden; };  $('ml').style.left = '340px'; $('ml').innerHTML = MENU.map(m => `<button data-m="${m[0]}">${m[0]}</button>`).join(''); $('ml').onclick = e => { const b = e.target.closest('[data-m]'); if (b) menu(b.dataset.m); };
  $('sG').addEventListener('change', e => { if (e.target.dataset.r) put(e.target); }); $('sT').onclick = e => { const b = e.target.closest('[data-t]'); if (b) sheet(b.dataset.t); };
  // ---------- 點擊 ----------
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-s]'); if (c && mv < 7) return go('', c.dataset.s);
    const v = e.target.closest('[data-dv]'); if (v) return front(v.dataset.dv);
    const b = e.target.closest('.f'); if (b && mv < 7 && !SEL) return go(b.dataset.f);
    const n = e.target.closest('.n'); if (n) { stop(); const id = SEL, i = +n.dataset.n; job(a => run(a, id, i)); }
  });
  // ---------- AI 筆記本：回答是實際問 Gemini Notebook 得到的原文 ----------
  const QA = window.AIQA, md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  function nb() {
    $('nb').innerHTML = `<div class="nbh">器材借用現況總覽<small>Gemini Notebook</small><button class="nbr">看實際截圖</button></div><div class="nbg"><div class="nbs"><b>來源</b><span>器材現況（給 AI 筆記本用）</span><p>系統每 5 分鐘檢查一次，有變動就更新。</p></div><div class="nbm"><div id="nbC" tabindex="0" aria-label="對話"><h2>器材借用現況總覽</h2><p>${esc(QA.sum)}</p></div><div class="nbq">${QA.list.map((x, i) => `<button data-q="${i}">${esc(x.q)}</button>`).join('')}</div><div class="nbi">點上面的問題，看 AI 怎麼回答</div><p class="nbw">Gemini Notebook 可能會出錯，能不能借以申請頁為準。</p></div></div>`;
  }
  const real = on => { const o = $('nb').querySelector('.nbp'); if (o) o.remove(); if (on) $('nb').insertAdjacentHTML('beforeend', '<div class="nbp"><div><span>實際問 Gemini Notebook 的畫面</span><button class="bt" data-nbx>關閉</button></div><img src="img/ai-real.jpg" alt="Gemini Notebook 實際回答大型擴音器借不到，建議改借手提擴音器"></div>'); };
  async function ask(i, now, dead) {
    const C = $('nbC'), I = $('nb').querySelector('.nbi'), x = QA.list[i], gone = () => dead() || $('nbC') !== C, w = ms => now ? 0 : sleep(ms / rate()); if (!C) return; real(false);
    if (!now) { I.classList.add('on'); I.textContent = ''; for (const c of x.q) { if (gone()) return; I.textContent += c; await w(32); } await w(300); } if (gone()) return;
    C.querySelectorAll(`[data-a="${i}"]`).forEach(e => e.removeAttribute('data-a')); I.classList.remove('on'); I.textContent = '點上面的問題，看 AI 怎麼回答';
    const b = document.createElement('div'); b.dataset.a = i; b.innerHTML = `<div class="q">${esc(x.q)}</div><p class="th">思考中…</p>`; C.append(b); const top = () => { C.scrollTop += b.getBoundingClientRect().top - C.getBoundingClientRect().top; }; top(); await w(1100); if (gone()) return; b.querySelector('.th').remove();
    let ul = null, li = null; for (const [k, t] of x.a) {
      if (gone()) return; if (k === 'li' || k === 's') { if (k === 'li') { if (!ul) b.append(ul = document.createElement('ul')); ul.append(li = document.createElement('li')); li.innerHTML = md(t); } else { let s = li.querySelector('ul'); if (!s) li.append(s = document.createElement('ul')); s.insertAdjacentHTML('beforeend', `<li>${md(t)}</li>`); } }
      else { ul = null; b.insertAdjacentHTML('beforeend', k === 'hr' ? '<hr>' : `<${k}>${md(t)}</${k}>`); } top(); await w(230); }
  }
  $('nb').addEventListener('click', e => { if (e.target.closest('.nbr')) return real(true); if (e.target.closest('[data-nbx]')) return real(false); const b = e.target.closest('[data-q]'); if (b) { stop(); job(a => a.ask(+b.dataset.q)); } });
  const step = k => { stop(); go(ORD[(ORD.indexOf(SEL) + k + ORD.length) % ORD.length]); };
  $('bk').onclick = () => { stop(); go('', nar() ? undefined : ''); }; $('pv').onclick = () => step(-1); $('nx').onclick = () => step(1); addEventListener('keydown', e => { if (e.key !== 'Escape') return; stop(); if (SEL || SEC) go(''); });
  const start = () => { const h = location.hash.slice(1); go(BY[h] ? h : ''); };
  // 檢查與截圖用
  window.TOUR = { get live() { return LIVE; }, get sel() { return SEL; }, get rects() { return R; }, go, tool, measureTo: async id => { const f = BY[id], o = {}; for (const [t, d, sel, text] of f.to || []) { const r = await send(d, 'rects', [{ sel, text }]); const z = dz(f, d); if (r && r[0]) o[id + '>' + t] = [r[0].x, r[0].y, r[0].w, r[0].h].map(v => Math.round(v * z)); } return o; }, run: (id, i) => job(a => run(a, id, i)) };
  if (SHOT) { document.body.classList.add('shot'); go(SHOT); const d = Q.get('dev'); if (d) { front(d); setInterval(() => { document.title = LIVE ? 'ready' : 'wait'; }, 50); } } else { addEventListener('hashchange', start); start(); }
})();
