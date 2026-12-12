/* 🌾 YumiFarm v2 – nông trại học tập dùng chung cho KET + A1 KID
 * Mọi tiến triển chỉ đến từ trả lời ĐÚNG & hoàn thành BTVN:
 *   🌱 Vườn từ vựng: gieo hạt = học 1 từ; tưới = ôn đúng từ đó (10 phút → 18 giờ → 40 giờ) → thu hoạch
 *      ⚡ Bình tưới thần (boosts): tặng 1 bình khởi đầu + 1 bình & +15 🌽 mỗi khi hoàn thành 1 tuần BTVN
 *   🐔 Trại gà ngữ pháp: mỗi điểm ngữ pháp = 1 con gà; 3 câu đúng/ngày → 1 quả trứng; 3 ngày không sai → gà vàng
 *      Chống bấm bừa: sai 1 câu đọc mẹo ~2.5s; sai 2 câu liên tiếp → gà nghỉ 10 phút
 *   🏪 Chợ: khách gọi món bằng tiếng Anh (4/6/8 khách/ngày); hàng lấy từ vườn + trại gà; phục vụ đúng → 🌽
 *   🛒 Shop: hạt mới, ô đất, nâng sạp, trang trí quanh sân vườn; đổi 10 🌽 = 1 🪙 có xác nhận chọn mức (server giới hạn 15 🪙/ngày + nộp bài 14 ngày)
 * Dữ liệu: localStorage cfg.key (ket-farm / a1kid-farm) → yumi-auth tự đồng bộ theo tài khoản.
 *
 * Trang gọi:
 *   YumiFarm.init({ site, key, words:[{k,w,vi,ipa,e,pic}], extra:[…], gram:[{id,s,g,x:[…],h,pt}],
 *                   points:{pt:{name, tip}}, say(text), sfx(name), tester, onClose,
 *                   hwLocked, nextWeek, maxHens, petHtml })
 *   YumiFarm.card() · YumiFarm.bind() · YumiFarm.open(tab) · YumiFarm.addCorn(n, why) · YumiFarm.hwReward(weekId) · YumiFarm.stats()
 */
(function () {
  'use strict';
  var SRC = (document.currentScript && document.currentScript.src) || '';
  var BASE = SRC ? SRC.replace(/[^/]*(\?.*)?$/, '') : '/farm/';
  var VER = '3.3';
  var H = 3600e3, MIN = 60e3;
  var CFG = null;

  /* ---------- dữ liệu cố định ---------- */
  var CROPS = {
    carrot:  { name: 'carrot',     pl: 'carrots',      e: '🥕', price: 6,  unlock: 0 },
    tomato:  { name: 'tomato',     pl: 'tomatoes',     e: '🍅', price: 9,  unlock: 40 },
    straw:   { name: 'strawberry', pl: 'strawberries', e: '🍓', price: 12, unlock: 80 },
    pumpkin: { name: 'pumpkin',    pl: 'pumpkins',     e: '🎃', price: 18, unlock: 140 }
  };
  var GOODS = {
    carrot: CROPS.carrot, tomato: CROPS.tomato, straw: CROPS.straw, pumpkin: CROPS.pumpkin,
    egg:  { name: 'egg',        pl: 'eggs',        e: '🥚', price: 8 },
    gegg: { name: 'golden egg', pl: 'golden eggs', e: '🌟', price: 20 }
  };
  var CUSTOMERS_KID = [['bunny', '🐰', 'Bella the bunny'], ['bear', '🐻', 'Ben the bear'], ['cat', '🐱', 'Kiki the cat'],
    ['fox', '🦊', 'Fred the fox'], ['pig', '🐷', 'Peppy the pig'], ['duck', '🦆', 'Dot the duck']];
  var CUSTOMERS_KET = [['bunny', '🐰', 'Bella'], ['bear', '🐻', 'Ben'], ['cat', '🐱', 'Kiki'],
    ['fox', '🦊', 'Fred'], ['pig', '🐷', 'Peppy'], ['duck', '🦆', 'Dot']];
  var PLOT_PRICES = [50, 80, 120];             // ô thứ 7, 8, 9
  var STALL = [{ price: 0, n: 4 }, { price: 100, n: 6 }, { price: 200, n: 8 }];
  var DECOR = [
    { id: 'fence', name: 'Fence', e: '🪵', price: 20 }, { id: 'scare', name: 'Scarecrow', e: '🧑‍🌾', price: 30 },
    { id: 'flower', name: 'Flower bed', e: '🌷', price: 40 }, { id: 'hive', name: 'Beehive', e: '🐝', price: 60 },
    { id: 'pond', name: 'Pond', e: '💧', price: 80 }, { id: 'tree', name: 'Apple tree', e: '🌳', price: 90 },
    { id: 'mill', name: 'Windmill', e: '🌬️', price: 150 }, { id: 'barn', name: 'Big barn', e: '🏠', price: 200 }
  ];
  var EX_RATE = 10, EX_DAY = 15, GAME_CORN = 15, HEN_FEED = 3, REVIEW_AFTER = 7 * 24 * H;
  var WATER_DELAY_0 = 10 * MIN, WATER_DELAY_1 = 18 * H, WATER_DELAY_2 = 40 * H;
  var HEN_COOL_MS = 10 * MIN, HW_BONUS_CORN = 15;
  var NUM = ['zero', 'one', 'two', 'three', 'four', 'five'];

  /* ---------- tiện ích ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function now() { return Date.now(); }
  function today() { return new Date().toLocaleDateString('en-CA'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sfx(n) { try { CFG && CFG.sfx && CFG.sfx(n); } catch (e) {} }
  function say(t) {
    try { if (CFG && CFG.say) return CFG.say(t); } catch (e) {}
    try { var u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = .9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
  }
  function pic(name, e, cls) {
    return '<span class="yfi ' + (cls || '') + '" data-e="' + esc(e || '') + '"><img src="' + BASE + 'img/' + name + '.webp?v=' + VER + '" alt="" draggable="false" onerror="this.parentNode.classList.add(\'yfnoimg\')"></span>';
  }
  function T(ms) { return CFG && CFG.tester ? Math.max(5e3, Math.round(ms / 720)) : ms; } // tài khoản thử: nhanh (1 giờ = 5 giây)
  function left(ms) {
    if (ms <= 0) return 'now';
    var m = Math.ceil(ms / MIN); if (m < 60) return m + ' min';
    var h = Math.round(m / 60); return h < 24 ? h + ' h' : Math.round(h / 24) + ' d';
  }
  function viShort(v) { var s = String(v || '').replace(/\s*\([^)]*\)/g, '').split(/[;,]/)[0].trim(); return s || v; }

  /* ---------- trạng thái ---------- */
  var S = null;
  function blank() {
    return { v: 2, corn: 0, made: 0, nPlots: 6, plots: [], seeds: { carrot: 1 }, barn: {}, words: {}, hens: {},
      stall: { lvl: 0, day: '', served: 0 }, decor: [], ex: { day: '', n: 0 }, games: { day: '', n: 0 },
      boosts: 1, hwDone: {}, harvested: 0, eggs: 0, sold: 0, updatedAt: 0 };
  }
  function load() {
    var d = null; try { d = JSON.parse(localStorage.getItem(CFG.key)); } catch (e) {}
    var b = blank();
    if (d && typeof d === 'object') {
      if (d.boosts == null) d.boosts = 1;
      if (!d.hwDone || typeof d.hwDone !== 'object') d.hwDone = {};
      S = Object.assign(b, d);
    } else {
      S = b;
    }
    while (S.plots.length < S.nPlots) S.plots.push(null);
    return S;
  }
  function save() {
    S.updatedAt = now();
    try { localStorage.setItem(CFG.key, JSON.stringify(S)); } catch (e) {}
  }
  function earn(n) { S.corn += n; S.made += n; }

  /* ---------- từ vựng ---------- */
  function wordsMap() { var m = {}; (CFG.words || []).concat(CFG.extra || []).forEach(function (w) { if (!m[w.k]) m[w.k] = w; }); return m; }
  function W(k) { return wordsMap()[k] || { k: k, w: k, vi: '' }; }
  function hasPic(w) { return !!(w.pic || w.e); }
  function wordPic(w, cls) { return w.pic ? '<img class="' + (cls || 'yfwp') + '" src="' + esc(w.pic) + '" alt="">' : '<span class="' + (cls || 'yfwp') + ' yfemo">' + esc(w.e || '❓') + '</span>'; }
  function growing() { var a = []; S.plots.forEach(function (p) { if (p) a.push(p.k); }); return a; }
  function nextWord() {
    var g = growing(), t = now();
    var fresh = (CFG.words || []).filter(function (w) { return g.indexOf(w.k) < 0 && !(S.words[w.k] && S.words[w.k].h); });
    if (fresh.length) return fresh[0].k;
    var old = (CFG.words || []).filter(function (w) { var r = S.words[w.k]; return g.indexOf(w.k) < 0 && r && r.h && t - r.h >= T(REVIEW_AFTER); })
      .sort(function (a, b) { return S.words[a.k].h - S.words[b.k].h; });
    return old.length ? old[0].k : null;
  }
  function wrongWords(k, n, field) {
    var me = W(k), seen = {}, out = [];
    seen[String(field === 'vi' ? viShort(me.vi) : me[field] || '').toLowerCase()] = 1;
    var pool = shuffle(CFG.words || []).concat(shuffle(CFG.extra || []));
    for (var i = 0; i < pool.length && out.length < n; i++) {
      var w = pool[i], key = String(field === 'vi' ? viShort(w.vi) : field === 'pic' ? (w.pic || w.e) : w.w).toLowerCase();
      if (w.k === k || !key || seen[key]) continue;
      if (field === 'pic' && !hasPic(w)) continue;
      seen[key] = 1; out.push(w);
    }
    return out;
  }
  function spellable(w) { return /^[a-z]{3,10}$/.test(w.w || ''); }

  /* ---------- bảng câu hỏi (bottom sheet) ---------- */
  function sheet(html, cls) {
    var ov = document.createElement('div'); ov.className = 'yfq ' + (cls || '');
    ov.innerHTML = '<div class="yfqc"><button class="yfqx" type="button" aria-label="Close">✕</button>' + html + '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('.yfqx')) close(); });
    function close() { ov.remove(); if (sheet.onclose) { var f = sheet.onclose; sheet.onclose = null; f(); } }
    return { el: ov, body: $('.yfqc', ov), close: close };
  }
  function mcq(box, opts, ans, cb, after) {
    var area = document.createElement('div'); area.className = 'yfopts' + (opts.some(function (o) { return o.pic; }) ? ' pics' : '');
    area.innerHTML = opts.map(function (o) { return '<button class="yfopt" type="button" data-v="' + esc(o.v) + '">' + o.html + '</button>'; }).join('');
    box.appendChild(area);
    var done = false;
    area.addEventListener('click', function (e) {
      var b = e.target.closest('.yfopt'); if (!b || done) return; done = true;
      var right = b.dataset.v === String(ans);
      $$('.yfopt', area).forEach(function (x) { x.disabled = true; if (x.dataset.v === String(ans)) x.classList.add('yfok'); });
      if (!right) b.classList.add('yfbad');
      sfx(right ? 'ok' : 'bad');
      if (after) after(right);
      cb(right);
    });
  }
  function spell(box, word, cb) {
    var extra = shuffle('abcdefghijklmnopqrstuvwxyz'.split('').filter(function (c) { return word.indexOf(c) < 0; })).slice(0, 2);
    var tiles = shuffle(word.split('').concat(extra));
    var area = document.createElement('div'); area.className = 'yfspell';
    area.innerHTML = '<div class="yfslots">' + word.split('').map(function () { return '<i></i>'; }).join('') + '</div>' +
      '<div class="yftiles">' + tiles.map(function (c, i) { return '<button type="button" class="yft" data-i="' + i + '">' + c + '</button>'; }).join('') +
      '<button type="button" class="yft back" aria-label="Delete">⌫</button></div>';
    box.appendChild(area);
    var got = [], done = false;
    function draw() { $$('.yfslots i', area).forEach(function (s, i) { s.textContent = got[i] != null ? tiles[got[i]] : ''; }); }
    area.addEventListener('click', function (e) {
      var b = e.target.closest('.yft'); if (!b || done) return;
      if (b.classList.contains('back')) { var j = got.pop(); if (j != null) $('.yft[data-i="' + j + '"]', area).disabled = false; draw(); return; }
      got.push(+b.dataset.i); b.disabled = true; sfx('pop'); draw();
      if (got.length === word.length) {
        done = true;
        var typed = got.map(function (i) { return tiles[i]; }).join(''), right = typed === word;
        $('.yfslots', area).classList.add(right ? 'yfok' : 'yfbad');
        if (!right) area.insertAdjacentHTML('beforeend', '<div class="yfans">✅ ' + esc(word) + '</div>');
        $$('.yft', area).forEach(function (x) { x.disabled = true; });
        sfx(right ? 'ok' : 'bad'); cb(right);
      }
    });
  }
  function nextBtn(box, label, fn, delayMs) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'yfbtn yfgo'; b.textContent = label;
    b.onclick = fn; box.appendChild(b);
    if (delayMs > 0) {
      b.disabled = true;
      setTimeout(function () { b.disabled = false; try { b.focus(); } catch (e) {} }, delayMs);
    } else {
      b.focus();
    }
    return b;
  }

  /* ---------- 🌱 VƯỜN ---------- */
  function plotState(p) {
    if (!p) return 'empty';
    if (p.st >= 3) return 'ripe';
    var t = now();
    if (t >= p.due) return t - p.due > T(48 * H) || p.wilt ? 'thirsty' : 'due';
    return 'wait';
  }
  /* ---------- 🎬 v3: cảnh nông trại 2.5D (nền + hình nhìn chéo, đặt theo % của khung 2:3) ---------- */
  function cyc(sec) { return 'animation-delay:-' + ((now() / 1000) % sec).toFixed(1) + 's'; } // vẽ lại không làm mây/bướm nhảy về đầu
  function worldOpen(kind) {
    var wd = wide(); return '<div class="yfworld w-' + kind + (wd ? ' land' : '') + '"><img class="yfbg" src="' + BASE + 'img/bg' + (wd ? 'w' : '') + '-' + kind + '.webp?v=' + VER + '" alt="" draggable="false">' +
      '<i class="yfcl c1" style="' + cyc(70) + '"></i><i class="yfcl c2" style="' + cyc(95) + '"></i><i class="yfcl c3" style="' + cyc(120) + '"></i>';
  }
  function at(x, y, extra) { return 'left:' + x + '%;top:' + y + '%;z-index:' + Math.round(y * 10) + ';' + (extra || ''); }
  /* bố cục: P = khung dọc (điện thoại), W = khung ngang (máy tính); số = % của khung */
  var LAYP = { grid: [50, 67, 14.8, 5.4, 34], dpos: { barn: [50, 27, 34], mill: [15, 30, 22], tree: [86, 31, 26], pond: [12, 50, 24], scare: [89, 47, 17], flower: [13, 92, 22], hive: [91, 80, 14], fence: [84, 99, 30] },
    yard: [50, 70, 44, 26, 52], walk: [12, 88, 52, 90], home: [[27, 60], [73, 60], [50, 68], [22, 78], [78, 78], [50, 88]], hen: 20, coop: [50, 44, 38],
    stall: [56, 66], stallW: [62, 70, 78], queue: [[24, 86], [11, 80], [36, 92]], cust: [26, 17] };
  var LAYW = { grid: [50, 66, 9.2, 6.2, 21], dpos: { barn: [50, 30, 17], mill: [24, 33, 11], tree: [76, 34, 13], pond: [17, 60, 13], scare: [83, 57, 8], flower: [20, 88, 11], hive: [84, 82, 7], fence: [70, 97, 15] },
    yard: [50, 56, 46, 34, 44], walk: [10, 90, 44, 88], home: [[30, 52], [50, 50], [70, 52], [20, 66], [40, 65], [60, 65], [80, 66], [36, 80], [64, 80]], hen: 9.5, coop: [50, 40, 15],
    stall: [52, 72], stallW: [32, 35, 38], queue: [[33, 90], [24, 86], [42, 94]], cust: [11, 8.5] };
  var MQW = window.matchMedia ? matchMedia('(min-width:900px) and (min-aspect-ratio:1/1)') : null;
  function wide() { return !!(MQW && MQW.matches); }
  function LAY() { return wide() ? LAYW : LAYP; }
  if (MQW) { var onMq = function () { WALK = {}; if (OV && !$('.yfq')) render(); }; if (MQW.addEventListener) MQW.addEventListener('change', onMq); else if (MQW.addListener) MQW.addListener(onMq); }
  function slotXY(i) { var g = LAY().grid, r = Math.floor(i / 3), c = i % 3; return [g[0] + (c - r) * g[2], g[1] + (c + r - 2) * g[3]]; }
  function plotImg(p) {
    var s = plotState(p);
    if (s === 'empty') return 'pl-dry';
    if (s === 'ripe') return 'pl-' + p.crop;
    if (s === 'thirsty') return 'pl-wilt';
    if (p.st === 0) return s === 'due' ? 'pl-dry' : 'pl-wet';
    return p.st === 1 ? 'pl-seed' : 'pl-young';
  }
  function gardenWorld() {
    var h = worldOpen('garden');
    S.decor.forEach(function (id) { var d = LAY().dpos[id]; if (d) h += '<span class="yfdec" style="' + at(d[0], d[1], 'width:' + d[2] + '%') + '">' + pic('v-' + id, '', 'spr') + '</span>'; });
    for (var i = 0; i < 9; i++) {
      var xy = slotXY(i), p = S.plots[i], pw = 'width:' + LAY().grid[4] + '%';
      if (i >= S.plots.length) {
        if (i === S.plots.length && S.nPlots < 6 + PLOT_PRICES.length) h += '<button type="button" class="yfplot s-sale" data-shop="1" data-i="' + i + '" style="' + at(xy[0], xy[1], pw) + '">' + pic('pl-sale', '', 'spr') + '<i class="yfhit"></i><em class="yfbb yfsale">🛒 ' + PLOT_PRICES[i - 6] + ' 🌽</em></button>';
        continue;
      }
      var s = plotState(p), tag;
      if (s === 'empty') tag = '<em class="yfbb yfplant">＋</em>';
      else if (s === 'ripe') tag = '<em class="yfbb yfripe">🧺</em>';
      else if (s === 'due' || s === 'thirsty') tag = '<em class="yfbb yfdue">💧</em>';
      else tag = '<em class="yfbb yfwait">⏳ ' + left(p.due - now()) + '</em>';
      var lvl = p ? '<span class="yfst">' + [0, 1, 2].map(function (j) { return '<i class="' + (j < p.st ? 'yfon' : '') + '"></i>'; }).join('') + '</span>' : '';
      h += '<button type="button" class="yfplot s-' + s + ' g' + (p ? p.st : 0) + '" data-p="' + i + '" data-i="' + i + '" style="' + at(xy[0], xy[1], pw) + '" aria-label="plot ' + (i + 1) + '">' + pic(plotImg(p), '', 'spr') + '<i class="yfhit"></i>' + tag + lvl + '</button>';
    }
    if (CFG && CFG.petHtml) h += '<div class="yfsc-pet" style="' + at(83, 90) + '">' + CFG.petHtml + '</div>';
    h += '<i class="yfbf b1" style="' + cyc(17) + '">🦋</i><i class="yfbf b2" style="' + cyc(23) + '">🦋</i>';
    return h + '</div>';
  }
  /* hiệu ứng sau khi đóng bảng câu hỏi */
  function fxAt(i, html, ms) {
    var el = OV && $('.yfworld ' + (typeof i === 'string' ? i : '[data-i="' + i + '"]'), OV); if (!el) return;
    var w = $('.yfworld', OV), fx = document.createElement('div');
    fx.className = 'yffx'; fx.style.cssText = el.style.cssText + ';z-index:2000'; fx.innerHTML = html; w.appendChild(fx);
    setTimeout(function () { fx.remove(); }, ms || 1600);
    return el;
  }
  function fxWater(i) {
    fxAt(i, '<span class="yfcan">' + pic('fx-can', '🚿', 'spr') + '</span>' + [0, 1, 2, 3, 4, 5].map(function (j) { return '<b class="yfdrop" style="left:' + (38 + j * 5) + '%;animation-delay:' + (0.25 + j * 0.09) + 's"></b>'; }).join(''), 1700);
    setTimeout(function () { var el = OV && $('.yfworld [data-i="' + i + '"]', OV); if (el) { el.classList.add('yfgrow'); } sfx('pop'); }, 1300);
  }
  function fxPop(i, emo, txt) {
    fxAt(i, '<span class="yfspark">' + pic('fx-spark', '✨', 'spr') + '</span><b class="yffly">' + emo + (txt ? ' <small>' + txt + '</small>' : '') + '</b>', 1600);
  }
  function fxLeave(cid) {
    var w = OV && $('.yfworld', OV); if (!w || TAB !== 'market') return;
    var Q = LAY().queue[0], el = document.createElement('span');
    el.className = 'yfleave'; el.style.cssText = at(Q[0], Q[1], 'width:' + LAY().cust[0] + '%;z-index:2000');
    el.innerHTML = '<span class="yfi spr"><img src="' + BASE + 'img/c-' + cid + '-mad.webp?v=' + VER + '" onerror="this.src=\'' + BASE + 'img/c-' + cid + '.webp\'" alt=""></span><em class="yfbb yfgr">😠</em>';
    w.appendChild(el); setTimeout(function () { el.remove(); }, 2300);
  }
  function bump() { var c = OV && $('.yfcorn', OV); if (c) { c.classList.remove('yfbump'); void c.offsetWidth; c.classList.add('yfbump'); } }

  function gardenHtml() {
    var due = 0, ripe = 0, waiting = 0;
    S.plots.forEach(function (p) { var s = plotState(p); if (s === 'due' || s === 'thirsty') due++; if (s === 'ripe') ripe++; if (s === 'wait') waiting++; });
    var boostBar = (S.boosts > 0 && waiting > 0)
      ? '<div class="yfhint yfboostbar">⚡ Magic Watering Can × <b>' + S.boosts + '</b> — tap any ⏳ plant to water it right away!<small class="yfvn">Em có ' + S.boosts + ' bình tưới thần: chạm vào cây đang chờ để tưới ngay (nhận thêm khi nộp BTVN tuần!).</small></div>'
      : '';
    return '<div class="yfhint">' + (due ? '💧 <b>' + due + '</b> plant' + (due > 1 ? 's need' : ' needs') + ' water — answer to water!' : ripe ? '🧺 Ready to harvest!' : '🌱 Plant seeds to learn new words.') +
      '<small class="yfvn">' + (due ? 'Trả lời đúng từ của cây = tưới nước. Cây lớn sau mỗi lần ôn.' : 'Mỗi hạt = 1 từ mới. Tưới lần 1 sau 10 phút, ôn đủ 3 lần là thu hoạch!') + '</small></div>' +
      boostBar + gardenWorld() +
      '<div class="yfnote">🧠 Words learned: <b>' + Object.keys(S.words).filter(function (k) { return S.words[k].h; }).length + '</b> · growing: <b>' + growing().length + '</b>' +
      (S.boosts ? ' · ⚡ Magic cans: <b>' + S.boosts + '</b>' : '') + '</div>';
  }
  function tapPlot(i) {
    var p = S.plots[i], s = plotState(p);
    if (s === 'empty') return plantFlow(i);
    if (s === 'ripe') return harvest(i);
    if (s === 'due' || s === 'thirsty') return waterFlow(i);
    var w = W(p.k);
    var q = sheet('<div class="yfqh">' + pic(p.st ? (p.st === 1 ? 'sprout' : 'young') : 'soilw', '🌱', 'yfbig') + '<b>Growing: ' + esc(w.w) + ' (' + p.st + '/3)</b></div>' +
      '<p class="yfc">Come back in <b>' + left(p.due - now()) + '</b> to water it 💧<small class="yfvn">Ôn cách quãng giúp nhớ lâu: quay lại sau ' + left(p.due - now()) + ' để tưới.</small></p><div class="yfbtns-row" id="yfWaitBtns"></div>');
    var row = $('#yfWaitBtns', q.body);
    if (S.boosts > 0) {
      var bb = document.createElement('button'); bb.type = 'button'; bb.className = 'yfbtn yfblue';
      bb.textContent = '⚡ Water now (' + S.boosts + ' left)';
      bb.onclick = function () {
        S.boosts--; p.due = now(); save(); sfx('pop'); q.close(); render(); waterFlow(i);
      };
      row.appendChild(bb);
    }
    var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'yfbtn yfgo'; ok.textContent = 'OK';
    ok.onclick = q.close; row.appendChild(ok);
  }
  function plantFlow(i) {
    var k = nextWord();
    if (!k) {
      var wkMsg = CFG.nextWeek ? 'Finish Week ' + CFG.nextWeek + ' homework to unlock new seeds + ⚡ Magic Can!' : 'Do this week’s homework to get new seeds 🌱';
      var q0 = sheet('<div class="yfqh">' + pic('seeds', '🌰', 'yfbig') + '<b>No new seeds yet</b></div><p class="yfc">All your words are growing! ' + esc(wkMsg) + '<small class="yfvn">Hết từ mới để gieo. Hoàn thành bài tập tuần để mở thêm hạt giống nhé!</small></p>');
      return nextBtn(q0.body, 'OK', q0.close);
    }
    var crops = Object.keys(CROPS).filter(function (c) { return S.seeds[c]; });
    var q = sheet('<div class="yfqh">' + pic('seeds', '🌰', 'yfbig') + '<b>Choose a seed</b></div><div class="yfseeds">' + crops.map(function (c) {
      return '<button type="button" class="yfseed" data-c="' + c + '">' + pic(c, CROPS[c].e, 'mid') + '<b>' + CROPS[c].name + '</b><small>sells ' + CROPS[c].price + ' 🌽</small></button>';
    }).join('') + '</div>' + (crops.length < 4 ? '<p class="yfc yfsm">More seeds in the 🛒 Shop</p>' : ''));
    q.body.addEventListener('click', function (e) {
      var b = e.target.closest('.yfseed'); if (!b) return;
      learnCard(q, k, b.dataset.c, i);
    });
  }
  function learnCard(q, k, crop, i) {
    var w = W(k);
    q.body.innerHTML = '<button class="yfqx" type="button" aria-label="Close">✕</button><div class="yfqh"><b>🌱 New word for your ' + CROPS[crop].name + '</b></div>' +
      '<div class="yflearn">' + (hasPic(w) ? wordPic(w, 'yfwp yfbig') : '') + '<div class="lw"><b>' + esc(w.w) + '</b> <button type="button" class="yfsay" aria-label="Listen">🔊</button></div>' +
      (w.ipa ? '<div class="ipa">' + esc(w.ipa) + '</div>' : '') + '<div class="lvi">' + esc(w.vi) + '</div></div>' +
      '<p class="yfc yfsm">Remember it! Water in <b>10 min</b> by answering about this word.<small class="yfvn">Nhớ từ này nhé: 10 phút nữa quay lại tưới cây (hoặc dùng ⚡ bình tưới thần).</small></p>';
    $('.yfsay', q.body).onclick = function () { say(w.w); };
    say(w.w);
    nextBtn(q.body, 'Plant it! 🌱', function () {
      S.plots[i] = { k: k, crop: crop, st: 0, due: now() + T(WATER_DELAY_0), at: now(), wilt: 0 };
      S.words[k] = Object.assign({ ok: 0, bad: 0 }, S.words[k] || {}); S.words[k].planted = now();
      save(); sfx('pop'); q.close(); render(); fxPop(i, '🌱');
    });
  }
  function waterFlow(i) {
    var p = S.plots[i], w = W(p.k), q = sheet('<div class="yfqh">' + pic('can', '🚿', 'mid') + '<b>Water your ' + CROPS[p.crop].name + '</b></div><div class="yfask"></div>');
    var box = $('.yfask', q.body), mode = p.st;
    if (mode === 2 && !spellable(w)) mode = 3;
    function done(right) {
      var r = S.words[p.k] = Object.assign({ ok: 0, bad: 0 }, S.words[p.k] || {});
      if (right) {
        r.ok++; p.st++; p.wilt = 0; earn(1); sheet.onclose = function () { fxWater(i); bump(); };
        p.due = p.st === 1 ? now() + T(WATER_DELAY_1) : p.st === 2 ? now() + T(WATER_DELAY_2) : now();
        box.insertAdjacentHTML('beforeend', '<div class="yffb yfok">' + (p.st >= 3 ? '🎉 It’s ready to harvest!' : '💧 Great! It grew! Come back in ' + left(p.due - now()) + '.') + ' <b>+1 🌽</b>' +
          (p.st < 3 ? '<small class="yfvn">Cây lớn rồi! Quay lại sau ' + left(p.due - now()) + ' để tưới tiếp.</small>' : '') + '</div>');
      } else {
        r.bad++; p.wilt = 1; p.due = now() + T(10 * MIN);
        box.insertAdjacentHTML('beforeend', '<div class="yffb yfbad">🥀 Oops! <b>' + esc(w.w) + '</b> = ' + esc(w.vi) + '<small class="yfvn">Chưa đúng. Đọc lại từ này, 10 phút nữa tưới lại nha.</small></div>');
        say(w.w);
      }
      save(); render();
      nextBtn(box, 'OK', q.close);
    }
    if (mode === 0) {
      var usePic = CFG.site === 'a1' && hasPic(w) && wrongWords(p.k, 3, 'pic').length >= 3;
      box.innerHTML = '<div class="yfprompt"><b class="bigw">' + esc(w.w) + '</b> <button type="button" class="yfsay">🔊</button><div class="yfph">What does it mean?</div></div>';
      var ws = wrongWords(p.k, 3, usePic ? 'pic' : 'vi').concat([w]);
      mcq(box, shuffle(ws).map(function (o) { return { v: o.k, pic: usePic, html: usePic ? wordPic(o) : esc(viShort(o.vi)) }; }), p.k, done);
      say(w.w);
    } else if (mode === 1) {
      box.innerHTML = '<div class="yfprompt">' + (hasPic(w) ? wordPic(w, 'yfwp mid') : '') + '<div class="yfvi">' + esc(viShort(w.vi)) + '</div><div class="yfph">Which English word?</div></div>';
      mcq(box, shuffle(wrongWords(p.k, 3, 'w').concat([w])).map(function (o) { return { v: o.k, html: esc(o.w) }; }), p.k, done, function () { say(w.w); });
    } else if (mode === 2) {
      box.innerHTML = '<div class="yfprompt">' + (hasPic(w) ? wordPic(w, 'yfwp mid') : '') + '<div class="yfvi">' + esc(viShort(w.vi)) + '</div><button type="button" class="yfsay">🔊</button><div class="yfph">Spell the word!</div></div>';
      spell(box, w.w, done); say(w.w);
    } else {
      // cụm từ nghe → chọn, có nút gợi ý phụ nếu máy tắt tiếng / loa lỗi
      box.innerHTML = '<div class="yfprompt"><button type="button" class="yfsay yfbig">🔊</button><div class="yfph">Listen. Which one do you hear?</div>' +
        '<button type="button" class="yflink" id="yfNoSnd">🔇 No sound? Show hint</button><div id="yfAltHint" hidden></div></div>';
      mcq(box, shuffle(wrongWords(p.k, 3, 'w').concat([w])).map(function (o) { return { v: o.k, html: esc(o.w) }; }), p.k, done);
      var ns = $('#yfNoSnd', box);
      if (ns) ns.onclick = function () {
        ns.remove();
        var ah = $('#yfAltHint', box);
        ah.hidden = false;
        ah.innerHTML = (hasPic(w) ? wordPic(w, 'yfwp mid') : '') + '<div class="yfvi">' + esc(viShort(w.vi)) + '</div>';
      };
      say(w.w);
    }
    var sb = $('.yfsay', box); if (sb) sb.onclick = function () { say(w.w); };
  }
  function harvest(i) {
    var p = S.plots[i], w = W(p.k);
    S.barn[p.crop] = (S.barn[p.crop] || 0) + 1; S.harvested++;
    var r = S.words[p.k] = Object.assign({ ok: 0, bad: 0 }, S.words[p.k] || {}); r.h = now(); r.n = (r.n || 0) + 1;
    S.plots[i] = null; save(); sfx('win');
    var q = sheet('<div class="yfqh">' + pic(p.crop, CROPS[p.crop].e, 'yfbig yfpop') + '<b>You harvested a ' + CROPS[p.crop].name + '!</b></div>' +
      '<p class="yfc">You know <b>“' + esc(w.w) + '”</b> now 🧠 Sell it at the 🏪 Market!<small class="yfvn">Em đã thuộc từ này. Mang ra chợ bán lấy 🌽 nhé!</small></p>');
    sheet.onclose = function () { fxPop(i, CROPS[p.crop].e, '+1'); };
    nextBtn(q.body, 'Yay! 🎉', function () { q.close(); });
    render();
  }

  /* ---------- 🐔 TRẠI GÀ ---------- */
  function henList() {
    var by = {};
    (CFG.gram || []).forEach(function (g) { (by[g.pt] = by[g.pt] || []).push(g); });
    return Object.keys(CFG.points || {}).filter(function (pt) { return (by[pt] || []).length >= 3; }).map(function (pt) { return { pt: pt, items: by[pt], P: CFG.points[pt] }; });
  }
  function henOf(pt) {
    var h = S.hens[pt] || (S.hens[pt] = {}), def = { day: '', fed: 0, wrong: 0, egg: 0, perfect: 0, gold: 0, laid: 0, bad: {}, coolUntil: 0 };
    for (var f in def) if (h[f] == null) h[f] = def[f];
    if (h.day !== today()) { h.day = today(); h.fed = 0; h.wrong = 0; h.coolUntil = 0; }
    return h;
  }
  function henCardHtml(x) {
    var h = henOf(x.pt), full = h.fed >= HEN_FEED, cool = !full && h.coolUntil > now();
    var spr = h.gold ? pic('hen-gold', '🐓', 'spr') : full ? pic('hen-sleep', '😴', 'spr') : h.fed ? pic('hen-eat', '🐔', 'spr') : pic('hen', '🐔', 'spr');
    var action = full
      ? '<span class="yfbtn yflite" aria-disabled="true">😴 Full today</span>'
      : cool
        ? '<span class="yfbtn yflite" aria-disabled="true">⏳ Rest ' + left(h.coolUntil - now()) + '</span>'
        : '<button type="button" class="yfbtn yfgo" data-feed="' + x.pt + '">Feed 🌾</button>';
    return '<div class="yfhen' + (full ? ' yffull' : '') + (h.gold ? ' yfgold' : '') + '">' + spr +
      (h.egg ? '<button type="button" class="yfegg" data-egg="' + x.pt + '">' + (h.gold ? pic('gegg', '🌟', 'yfeg') : pic('egg', '🥚', 'yfeg')) + '<b>' + h.egg + '</b></button>' : '') +
      '<b class="hn">' + esc(x.P.name) + '</b>' +
      '<span class="yfgrain">' + Array.apply(null, Array(HEN_FEED)).map(function (_, j) { return '<i class="' + (j < h.fed ? 'yfon' : '') + '"></i>'; }).join('') + '</span>' +
      '<small class="pf">' + (h.gold ? '✨ Golden hen' : '⭐ ' + Math.min(h.perfect, 3) + '/3 perfect days') + '</small>' +
      action + '</div>';
  }
  var WALK = {};
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function inYard(x, y) { var Y = LAY().yard; return Math.abs(x - Y[0]) / Y[2] + Math.abs(y - Y[1]) / Y[3] <= 1 && y >= Y[4]; }
  function henPos(pt, idx) { if (WALK[pt]) return WALK[pt]; var H = LAY().home, h = H[(idx || 0) % H.length]; return (WALK[pt] = { x: h[0], y: h[1], hx: h[0], hy: h[1], d: Math.random() < .5 ? -1 : 1 }); }
  function henImg(h, mode) { return (h.gold ? 'hg-' : 'h-') + (mode || 'walk'); }
  function henSprite(x, idx) {
    var h = henOf(x.pt), full = h.fed >= HEN_FEED, cool = !full && h.coolUntil > now(), p = henPos(x.pt, idx);
    var st = full ? 'sleep' : cool ? 'rest' : 'walk';
    
    var bub = h.egg ? '<button type="button" class="yfbb yfeggb" data-egg="' + x.pt + '">' + pic(h.gold ? 'gegg' : 'egg', '🥚', 'ico') + (h.egg > 1 ? '×' + h.egg : '') + '</button>'
      : full ? '<em class="yfbb yfzz">💤</em>' : cool ? '<em class="yfbb yfwait">⏳ ' + left(h.coolUntil - now()) + '</em>' : '<em class="yfbb yfhun">🌾</em>';
    return '<div class="yfhen3 ' + st + (p.d < 0 ? ' flip' : '') + (h.gold ? ' gold' : '') + '" data-hen="' + x.pt + '" style="' + at(p.x.toFixed(1), p.y.toFixed(1), 'width:' + LAY().hen + '%') + '">' +
      '<button type="button" class="yfhb"' + (full || cool ? ' data-henmsg="' + x.pt + '"' : ' data-feed="' + x.pt + '"') + ' aria-label="' + esc(x.P.name) + '">' +
      pic(henImg(h, full || cool ? 'sleep' : 'walk'), '🐔', 'spr') + '</button>' + bub +
      '<span class="yfnt">' + esc(x.P.name) + '<span class="yfgrain">' + Array.apply(null, Array(HEN_FEED)).map(function (_, j) { return '<i class="' + (j < h.fed ? 'yfon' : '') + '"></i>'; }).join('') + '</span></span></div>';
  }
  function wander() {
    if (!OV || TAB !== 'hens' || document.hidden) return;
    $$('.yfhen3.walk', OV).forEach(function (el) {
      var p = WALK[el.dataset.hen], im = $('.yfhb img', el), r = Math.random(); if (!p || !im || el._busy) return;
      if (r < .45) {
        var C = LAY().walk, sx = wide() ? 6 : 12, nx = clamp(p.hx + (Math.random() * sx - sx / 2), C[0], C[1]), ny = clamp(p.hy + (Math.random() * 5 - 2.5), C[2], C[3]); if (!inYard(nx, ny)) return;
        var dist = Math.sqrt((nx - p.x) * (nx - p.x) + (ny - p.y) * (ny - p.y) * 2.25), dur = Math.max(.8, dist * .11);
        p.d = nx > p.x ? 1 : -1; p.x = nx; p.y = ny;
        el.classList.toggle('flip', p.d < 0); el.classList.add('moving'); el._busy = 1;
        el.style.transition = 'left ' + dur + 's linear, top ' + dur + 's linear';
        el.style.left = nx + '%'; el.style.top = ny + '%'; el.style.zIndex = Math.round(ny * 10);
        setTimeout(function () { el.classList.remove('moving'); el._busy = 0; }, dur * 1000);
      } else if (r < .75) {
        im.src = im.src.replace(/h(g?)-walk/, 'h$1-peck'); el._busy = 1;
        setTimeout(function () { im.src = im.src.replace(/h(g?)-peck/, 'h$1-walk'); el._busy = 0; }, 1100 + Math.random() * 700);
      }
    });
  }
  function hensHtml() {
    var L = henList();
    if (!L.length) return '<div class="yfempty">' + pic('chick', '🐣', 'yfbig') + '<p>Finish your homework to unlock grammar hens!<small class="yfvn">Hoàn thành bài tập tuần để mở khoá các chú gà ngữ pháp nhé.</small></p></div>';
    var hungry = L.filter(function (x) { var h = henOf(x.pt); return h.fed < HEN_FEED && !(h.coolUntil > now()); }).length;
    var nh = LAY().home.length, limit = Math.min(CFG.maxHens || nh, nh, L.length);
    var ordered = L.slice().sort(function (a, b) {
      var ha = henOf(a.pt), hb = henOf(b.pt);
      var sa = (ha.egg ? 4 : 0) + (ha.fed < HEN_FEED && !(ha.coolUntil > now()) ? 2 : 0) + (ha.fed > 0 && ha.fed < HEN_FEED ? 1 : 0);
      var sb = (hb.egg ? 4 : 0) + (hb.fed < HEN_FEED && !(hb.coolUntil > now()) ? 2 : 0) + (hb.fed > 0 && hb.fed < HEN_FEED ? 1 : 0);
      return sb - sa;
    });
    var main = ordered.slice(0, limit), rest = ordered.slice(limit);
    return '<div class="yfhint">' + (hungry ? '🌾 <b>' + hungry + '</b> hungry hen' + (hungry > 1 ? 's' : '') + ' — tap a hen to feed it! (' + HEN_FEED + ' right answers)' : '😴 All hens are full or resting. Come back later!') +
      '<small class="yfvn">Mỗi con gà = 1 điểm ngữ pháp. Chạm vào gà, đúng ' + HEN_FEED + ' câu → gà đẻ 1 trứng. 3 ngày không sai → gà vàng! (Sai 2 câu liền gà nghỉ 10 phút.)</small></div>' +
      worldOpen('hens') + '<span class="yfdec" style="' + at(LAY().coop[0], LAY().coop[1], 'width:' + LAY().coop[2] + '%') + '">' + pic('coop', '🏠', 'spr') + '</span>' +
      main.map(henSprite).join('') + '</div>' +
      (rest.length ? '<details class="yfmorehens"><summary>🐔 More hens (' + rest.length + ') ▸</summary><div class="yfhens">' + rest.map(henCardHtml).join('') + '</div></details>' : '');
  }
  function blankOut(s, g) {
    var re = new RegExp('(^|[^A-Za-z’\'])(' + g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z’\'])');
    return re.test(s) ? s.replace(re, '$1_____') : s.replace(g, '_____');
  }
  function feedFlow(pt) {
    var x = henList().filter(function (y) { return y.pt === pt; })[0]; if (!x) return;
    var h = henOf(pt);
    if (h.coolUntil > now()) { toast('🐔 This hen is resting for ' + left(h.coolUntil - now()) + '!'); return; }
    var last = [], consecWrong = 0;
    var q = sheet('<div class="yfqh">' + pic(h.gold ? 'hen-gold' : 'hen', '🐔', 'mid') + '<b>' + esc(x.P.name) + '</b><span class="yfgrain" id="yfGr"></span></div><div class="yfask"></div>');
    var box = $('.yfask', q.body);
    function gr() { $('#yfGr', q.body).innerHTML = Array.apply(null, Array(HEN_FEED)).map(function (_, j) { return '<i class="' + (j < h.fed ? 'yfon' : '') + '"></i>'; }).join(''); }
    function one() {
      gr();
      var c = shuffle(x.items.filter(function (it) { return last.indexOf(it.id) < 0; }))
        .sort(function (a, b) { return (h.bad[b.id] || 0) - (h.bad[a.id] || 0); });
      var it = c[0] && (h.bad[c[0].id] && Math.random() < .6 ? c[0] : pick(c.slice(0, Math.max(3, c.length)))) || pick(x.items);
      last = last.concat(it.id).slice(-2);
      box.innerHTML = '<div class="yfprompt yfgr"><div class="yfsent">' + esc(blankOut(it.s, it.g)).replace('_____', '<i class="yfgap">_____</i>') + '</div><div class="yfph">Choose the right word</div></div>';
      mcq(box, shuffle([it.g].concat(it.x)).map(function (o) { return { v: o, html: esc(o) }; }), it.g, function (right) {
        if (right) { h.fed++; consecWrong = 0; sfx('pop'); }
        else { h.wrong++; consecWrong++; h.bad[it.id] = (h.bad[it.id] || 0) + 1; }
        $('.yfsent', box).innerHTML = esc(blankOut(it.s, it.g)).replace('_____', '<b class="yffill ' + (right ? 'yfok' : 'yfbad') + '">' + esc(it.g) + '</b>');
        say(it.s);
        var cooled = !right && consecWrong >= 2;
        if (!right) {
          box.insertAdjacentHTML('beforeend', '<div class="yffb yfbad">💡 ' + esc(it.h || x.P.tip || '') +
            (cooled ? '<small class="yfvn">Sai 2 câu liên tiếp rồi! Đọc kỹ mẹo trên, 10 phút nữa cho gà ăn tiếp nha 🐔</small>' : '') + '</div>');
        }
        if (cooled) { h.coolUntil = now() + T(HEN_COOL_MS); }
        var fullNow = h.fed >= HEN_FEED;
        if (fullNow) {
          h.egg++; h.laid++;
          if (!h.wrong) { h.perfect++; if (h.perfect >= 3 && !h.gold) { h.gold = 1; box.insertAdjacentHTML('beforeend', '<div class="yffb yfgold">✨ 3 perfect days — your hen turned GOLDEN! Golden eggs sell for more!</div>'); } }
          box.insertAdjacentHTML('beforeend', '<div class="yffb yfok">🥚 Your hen laid ' + (h.gold ? 'a golden egg' : 'an egg') + '! Collect it on the farm.' +
            (h.wrong ? '<small class="yfvn">Hôm nay sai ' + h.wrong + ' câu – mai không sai câu nào để tiến tới gà vàng nha!</small>' : '') + '</div>');
          sfx('win');
        }
        gr(); save(); render();
        var pause = !right && !cooled ? (CFG && CFG.tester ? 400 : 2500) : 0;
        nextBtn(box, fullNow ? 'Done 🎉' : cooled ? 'OK, I’ll review 📖' : 'Next ▶', function () {
          (fullNow || cooled) ? q.close() : one();
        }, pause);
      });
    }
    one();
  }
  function collectEgg(pt) {
    var h = henOf(pt); if (!h.egg) return;
    var k = h.gold ? 'gegg' : 'egg'; S.barn[k] = (S.barn[k] || 0) + h.egg; S.eggs += h.egg; var n = h.egg; h.egg = 0; save(); sfx('pop'); render(); fxPop('[data-hen="' + pt + '"]', k === 'gegg' ? '🌟' : '🥚', '+' + n);
  }

  /* ---------- 🏪 CHỢ ---------- */
  function stock() { return Object.keys(GOODS).filter(function (g) { return S.barn[g] > 0; }); }
  function custToday() { if (S.stall.day !== today()) { S.stall.day = today(); S.stall.served = 0; } return STALL[S.stall.lvl].n - S.stall.served; }
  function qty(n, g) { var G = GOODS[g]; return n === 1 ? (/^[aeiou]/.test(G.name) ? 'an ' : 'a ') + G.name : NUM[n] + ' ' + G.pl; }
  function makeOrder() {
    var st = shuffle(stock()), kids = CFG.site === 'a1';
    var types = st.slice(0, Math.min(st.length, kids ? (Math.random() < .5 ? 1 : 2) : (Math.random() < .35 ? 1 : 2)));
    var items = types.map(function (g) { return { g: g, n: 1 + Math.floor(Math.random() * Math.min(S.barn[g], kids ? 3 : 4)) }; });
    var list = items.map(function (it) { return qty(it.n, it.g); });
    var phr = list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0];
    var notG = Object.keys(GOODS).filter(function (g) { return types.indexOf(g) < 0 && g !== 'gegg'; });
    var T1 = kids ? ['Hello! Can I have ' + phr + ', please?', 'Hi! I’d like ' + phr + ', please.', phr.charAt(0).toUpperCase() + phr.slice(1) + ', please!']
      : ['Hello! Could I have ' + phr + ', please?', 'Hi there! I’d like ' + phr + ', please.', 'Good morning! I need ' + phr + ' for my picnic.'];
    if (!kids && notG.length) { var ng = pick(notG); T1.push('I don’t need any ' + GOODS[ng].pl + ' today. Just ' + phr + ', please.'); T1.push('Have you got any ' + GOODS[ng].pl + '? Oh, never mind. I’ll take ' + phr + '.'); }
    var c = custAt(0);
    return { items: items, text: pick(T1), c: c };
  }
  function custAt(j) { var L = CFG.site === 'a1' ? CUSTOMERS_KID : CUSTOMERS_KET; return L[(S.stall.served + j + new Date().getDate()) % L.length]; }
  function marketHtml() {
    var st = stock(), left_ = custToday(), list = CFG.site === 'a1' ? CUSTOMERS_KID : CUSTOMERS_KET;
    var inv = Object.keys(GOODS).map(function (g) { return S.barn[g] ? '<span class="yfinv">' + pic(g, GOODS[g].e, 'ico') + '<b>' + S.barn[g] + '</b></span>' : ''; }).join('');
    var Q = LAY().queue, CW = LAY().cust, q = '';
    if (left_ > 0 && st.length) for (var j = 0; j < Math.min(left_, 3); j++) {
      var c = custAt(j);
      var tg = j ? 'span' : 'button';
      q += '<' + tg + (j ? '' : ' type="button" id="yfNext" aria-label="Serve this customer"') + ' class="yfcq' + (j ? '' : ' first') + '" style="' + at(Q[j][0], Q[j][1], 'width:' + CW[j ? 1 : 0] + '%;animation-delay:' + (j * .35) + 's') + '">' + pic('c-' + c[0], c[1], 'spr') + (j ? '' : '<em class="yfbb yftap">👆 Tap me!</em>') + '</' + tg + '>';
    }
    return '<div class="yfhint">' + (left_ <= 0 ? '🌙 The market is closed. Come back tomorrow!<small class="yfvn">Hôm nay hết khách rồi. Mai quay lại nha!</small>'
        : !st.length ? '🥕 No goods to sell. Harvest plants 🌱 and collect eggs 🐔 first!<small class="yfvn">Chưa có hàng. Thu hoạch rau và nhặt trứng trước nhé!</small>'
        : '👆 Tap the customer and LISTEN to the order!<small class="yfvn">Chạm vào khách đứng đầu, nghe khách gọi món (không có chữ) rồi chọn đúng hàng + số lượng. Sai là khách bực mình bỏ đi!</small>') + '</div>' +
      worldOpen('market') + '<span class="yfdec yfstall3" style="' + at(LAY().stall[0], LAY().stall[1], 'width:' + LAY().stallW[S.stall.lvl] + '%') + '">' + pic(['cart1', 'stall-2', 'stall-3'][S.stall.lvl], '🏪', 'spr') + '</span>' + q +
      '<span class="yfsign3">👥 <b>' + Math.max(0, left_) + '</b> / ' + STALL[S.stall.lvl].n + '</span>' + (left_ <= 0 ? '<span class="yfclosed">🌙 Closed</span>' : '') + '</div>' +
      '<div class="yfbarn"><b>🧺 Your goods:</b> ' + (inv || '<i>nothing yet</i>') + '</div>';
  }
  function serveFlow() {
    if (custToday() <= 0 || !stock().length) return;
    var o = makeOrder(), tries = 0, basket = {};
    var q = sheet('<div class="yfcust">' + pic('c-' + o.c[0], o.c[1], 'cust') + '<div class="yfbub yfear"><small>' + esc(o.c[2]) + '</small><button type="button" class="yfsay yflisten">🔊 Listen again</button><span class="ord" hidden>' + esc(o.text) + '</span><small class="yfvn">Nghe khách gọi món – không có chữ!</small></div></div>' +
      '<div class="yfbasket" id="yfBk"></div><div class="yfgoods">' + stock().map(function (g) {
        return '<button type="button" class="yfgood" data-g="' + g + '">' + pic(g, GOODS[g].e, 'mid') + '<small>' + GOODS[g].name + ' · ' + S.barn[g] + '</small></button>';
      }).join('') + '</div><div class="yfask"></div>', 'market');
    var box = $('.yfask', q.body);
    $('.yfsay', q.body).onclick = function () { say(o.text); };
    setTimeout(function () { say(o.text); }, 350);
    function drawB() {
      var ks = Object.keys(basket).filter(function (g) { return basket[g]; });
      $('#yfBk', q.body).innerHTML = '<b>🧺</b> ' + (ks.length ? ks.map(function (g) { return '<button type="button" class="yfchip" data-g="' + g + '">' + GOODS[g].e + ' × ' + basket[g] + ' <i>✕</i></button>'; }).join('') : '<i class="yfmut">Tap the goods to fill the basket</i>');
    }
    drawB();
    var btn = nextBtn(box, 'Serve ✔', serve);
    q.body.addEventListener('click', function (e) {
      var g = e.target.closest('.yfgood'), c = e.target.closest('.yfchip');
      if (g && !q.done) { var k = g.dataset.g; if ((basket[k] || 0) < S.barn[k]) { basket[k] = (basket[k] || 0) + 1; sfx('pop'); drawB(); } }
      if (c && !q.done) { basket[c.dataset.g]--; drawB(); }
    });
    function serve() {
      var ok = o.items.every(function (it) { return basket[it.g] === it.n; }) && Object.keys(basket).every(function (g) { return !basket[g] || o.items.some(function (it) { return it.g === g; }); });
      tries++;
      var old = $('.yffb', box); if (old) old.remove();
      if (ok) {
        q.done = true; btn.remove();
        var pay = o.items.reduce(function (s, it) { return s + GOODS[it.g].price * it.n; }, 0), tip = tries === 1 ? Math.ceil(pay * .2) : 0;
        o.items.forEach(function (it) { S.barn[it.g] -= it.n; });
        earn(pay + tip); S.sold += o.items.reduce(function (s, it) { return s + it.n; }, 0); S.stall.served++; save(); render(); sfx('win'); bump();
        box.insertAdjacentHTML('beforeend', '<div class="yffb yfok">😄 Thank you! <b>+' + pay + ' 🌽</b>' + (tip ? ' + tip <b>' + tip + ' 🌽</b>' : '') + '<small class="yfvn">Khách nói: “' + esc(o.text) + '”</small></div>');
        bonusQ(box, q);
      } else {
        q.done = true; btn.remove(); S.stall.served++; save(); sfx('bad');
        var cu = $('.yfcust', q.body), im = $('.yfcust .yfi img', q.body);
        if (im) { var ok0 = im.src; im.onerror = function () { im.onerror = null; im.src = ok0; }; im.src = BASE + 'img/c-' + o.c[0] + '-mad.webp?v=' + VER; }
        cu.classList.add('yfmad'); $('.yfear', q.body).innerHTML = '<small>' + esc(o.c[2]) + '</small><b class="yfgrr">😠 Hmph! That’s wrong!</b>';
        box.insertAdjacentHTML('beforeend', '<div class="yffb yfbad">😠 The customer left!<br>They said: “' + hl(o) + '”<small class="yfvn">Sai món hoặc số lượng → khách bực mình bỏ đi. Đọc lại câu khách nói (chữ tô màu).</small></div>');
        sheet.onclose = function () { fxLeave(o.c[0]); };
        nextBtn(box, 'OK', q.close);
      }
    }
  }
  function hl(o) {
    var t = esc(o.text);
    o.items.forEach(function (it) { var p = esc(qty(it.n, it.g)); t = t.replace(p, '<mark>' + p + '</mark>'); });
    return t;
  }
  function bonusQ(box, q) {
    var known = (CFG.words || []).filter(function (w) { return S.words[w.k] && S.words[w.k].h; });
    if (known.length < 2) return nextBtn(box, 'Next ▶', function () { q.close(); if (custToday() > 0 && stock().length) serveFlow(); });
    var w = pick(known), area = document.createElement('div'); area.className = 'yfbonus';
    area.innerHTML = '<div class="yfph">💬 “Before I go… what does <b>' + esc(w.w) + '</b> mean?” <span class="tipx">+3 🌽</span></div>';
    box.appendChild(area); say(w.w);
    mcq(area, shuffle(wrongWords(w.k, 2, 'vi').concat([w])).map(function (o) { return { v: o.k, html: esc(viShort(o.vi)) }; }), w.k, function (right) {
      if (right) { earn(3); save(); render(); }
      area.insertAdjacentHTML('beforeend', '<div class="yffb ' + (right ? 'yfok">😊 Right! +3 🌽' : 'yfbad">' + esc(w.w) + ' = ' + esc(w.vi)) + '</div>');
      nextBtn(area, custToday() > 0 && stock().length ? 'Next customer ▶' : 'Close', function () { q.close(); if (custToday() > 0 && stock().length) serveFlow(); });
    });
  }

  /* ---------- 🛒 SHOP ---------- */
  function shopHtml() {
    var rows = [];
    Object.keys(CROPS).forEach(function (c) { if (CROPS[c].unlock) rows.push({ id: 'seed:' + c, art: pic(c, CROPS[c].e, 'mid'), name: CROPS[c].name + ' seeds', sub: 'sells ' + CROPS[c].price + ' 🌽 each', price: CROPS[c].unlock, own: !!S.seeds[c] }); });
    var np = S.nPlots - 6;
    if (np < PLOT_PRICES.length) rows.push({ id: 'plot', art: pic('soil', '🟫', 'mid'), name: 'More land', sub: 'one more plot = one more word', price: PLOT_PRICES[np] });
    if (S.stall.lvl < STALL.length - 1) rows.push({ id: 'stall', art: pic(['cart1', 'stall-2', 'stall-3'][S.stall.lvl + 1], '🏪', 'mid'), name: 'Bigger stall', sub: STALL[S.stall.lvl + 1].n + ' customers a day', price: STALL[S.stall.lvl + 1].price });
    DECOR.forEach(function (d) { rows.push({ id: 'decor:' + d.id, art: pic('v-' + d.id, d.e, 'mid'), name: d.name, sub: 'decoration', price: d.price, own: S.decor.indexOf(d.id) >= 0 }); });
    var ex = S.ex.day === today() ? S.ex.n : 0, canEx = Math.min(EX_DAY - ex, Math.floor(S.corn / EX_RATE));
    var logged = window.YumiAuth && YumiAuth.token && YumiAuth.token();
    return '<div class="yfex">' + pic('corns', '🌽', 'mid') + '<div><b>Change 🌽 → 🪙</b><small>' + EX_RATE + ' 🌽 = 1 🪙 for your wardrobe · today ' + ex + '/' + EX_DAY + ' 🪙</small></div>' +
      (logged ? '<button type="button" class="yfbtn yfgo" id="yfEx"' + (canEx > 0 ? '' : ' disabled') + '>' + (canEx > 0 ? 'Change 🌽 → 🪙' : ex >= EX_DAY ? 'Done today' : 'Need ' + EX_RATE + ' 🌽') + '</button>' : '<small>Log in to change</small>') + '</div>' +
      '<div class="yfshop">' + rows.map(function (r) {
        return '<div class="yfitem' + (r.own ? ' own' : '') + '">' + r.art + '<b>' + esc(r.name) + '</b><small>' + esc(r.sub) + '</small>' +
          (r.own ? '<span class="yfbtn yflite" aria-disabled="true">✓ Yours</span>' : '<button type="button" class="yfbtn' + (S.corn >= r.price ? ' yfgo' : '') + '" data-buy="' + r.id + '"' + (S.corn >= r.price ? '' : ' disabled') + '>' + r.price + ' 🌽</button>') + '</div>';
      }).join('') + '</div>';
  }
  function buy(id) {
    var price = 0, p = id.split(':');
    if (p[0] === 'seed') { if (S.seeds[p[1]]) return; price = CROPS[p[1]].unlock; }
    else if (p[0] === 'plot') price = PLOT_PRICES[S.nPlots - 6];
    else if (p[0] === 'stall') price = STALL[S.stall.lvl + 1].price;
    else if (p[0] === 'decor') { if (S.decor.indexOf(p[1]) >= 0) return; price = DECOR.filter(function (d) { return d.id === p[1]; })[0].price; }
    if (!price || S.corn < price) return;
    S.corn -= price;
    if (p[0] === 'seed') S.seeds[p[1]] = 1;
    else if (p[0] === 'plot') { S.nPlots++; S.plots.push(null); }
    else if (p[0] === 'stall') S.stall.lvl++;
    else S.decor.push(p[1]);
    save(); sfx('win'); render();
  }
  // xác nhận chọn mức đổi 🌽 → 🪙 (tránh bấm nhầm bay hết bắp đang tiết kiệm)
  function exchangeModal() {
    var ex = S.ex.day === today() ? S.ex.n : 0, maxN = Math.min(EX_DAY - ex, Math.floor(S.corn / EX_RATE));
    if (maxN <= 0 || !window.YumiAuth) return;
    var choices = [];
    if (maxN > 1) choices.push(1);
    if (maxN > 5) choices.push(5);
    choices.push(maxN);
    var q = sheet('<div class="yfqh">' + pic('corns', '🌽', 'mid') + '<b>Change 🌽 to 🪙?</b></div>' +
      '<p class="yfc yfsm">You have <b>' + S.corn + ' 🌽</b>. Today left: <b>' + (EX_DAY - ex) + ' 🪙</b>.<small class="yfvn">Đổi sang xu tủ đồ rồi không đổi ngược lại thành 🌽 được. Chọn mức muốn đổi nhé!</small></p>' +
      '<div class="yfexopts">' + choices.map(function (n, idx) {
        var cls = idx === choices.length - 1 ? 'yfbtn yfgo' : 'yfbtn yfblue';
        var lbl = (idx === choices.length - 1 && choices.length > 1 ? 'Max: ' : '') + (n * EX_RATE) + ' 🌽 → ' + n + ' 🪙';
        return '<button type="button" class="' + cls + '" data-exn="' + n + '">' + lbl + '</button>';
      }).join('') + '<button type="button" class="yfbtn" data-exn="0">Cancel</button></div>');
    q.body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-exn]'); if (!b) return;
      var n = +b.dataset.exn;
      if (!n) return q.close();
      doExchange(n, b, q);
    });
  }
  function doExchange(n, btn, q) {
    if (n <= 0 || !window.YumiAuth) return;
    $$('[data-exn]', q.body).forEach(function (x) { x.disabled = true; });
    btn.textContent = '…';
    fetch(YumiAuth.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'farm', token: YumiAuth.token(), n: n, site: CFG.site }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) throw new Error((j && j.error) || 'Could not change coins.');
        var add = j.added || 0;
        S.corn -= add * EX_RATE; S.ex = { day: today(), n: (S.ex.day === today() ? S.ex.n : 0) + add };
        if (j.capped && !add) S.ex = { day: today(), n: EX_DAY };
        save(); q.close(); render(); sfx(add ? 'win' : 'bad');
        toast(add ? '🪙 +' + add + ' coins for your wardrobe!' : 'You already changed ' + EX_DAY + ' 🪙 today.');
        try { localStorage.removeItem(Object.keys(localStorage).filter(function (k) { return /^yumi-wallet-/.test(k); })[0]); } catch (e) {}
      }).catch(function (err) {
        q.close(); render();
        toast((err && err.message && err.message !== 'Failed to fetch') ? err.message : 'Could not connect. Try again later.');
      });
  }
  function toast(t) {
    var el = $('#yfToast'); if (!el) { el = document.createElement('div'); el.id = 'yfToast'; el.className = 'yftoast'; document.body.appendChild(el); }
    el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  /* ---------- khung chính ---------- */
  var OV = null, TAB = 'garden';
  var TABS = [['garden', '🌱', 'Garden'], ['hens', '🐔', 'Hens'], ['market', '🏪', 'Market'], ['shop', '🛒', 'Shop']];
  function badgeOf(t) {
    if (t === 'garden') { return S.plots.filter(function (p) { var s = plotState(p); return s === 'due' || s === 'thirsty' || s === 'ripe'; }).length; }
    if (t === 'hens') return henList().filter(function (x) { var h = henOf(x.pt); return (h.fed < HEN_FEED && !(h.coolUntil > now())) || h.egg; }).length;
    if (t === 'market') return stock().length && custToday() > 0 ? custToday() : 0;
    return 0;
  }
  function render() {
    if (!OV) return;
    $('.yfcorn b', OV).textContent = S.corn;
    var bo = $('.yfboost', OV);
    if (bo) { bo.hidden = !S.boosts; $('b', bo).textContent = S.boosts; }
    $('.yftabs', OV).innerHTML = TABS.map(function (t) { var b = badgeOf(t[0]); return '<button type="button" class="yftab' + (TAB === t[0] ? ' yfon' : '') + '" data-tab="' + t[0] + '"><span>' + t[1] + '</span>' + t[2] + (b ? '<i>' + b + '</i>' : '') + '</button>'; }).join('');
    var body = $('.yfbody', OV);
    body.className = 'yfbody t-' + TAB;
    body.innerHTML = TAB === 'garden' ? gardenHtml() : TAB === 'hens' ? hensHtml() : TAB === 'market' ? marketHtml() : shopHtml();
  }
  function open(tab) {
    if (!CFG) return;
    load(); TAB = tab || TAB;
    if (OV) OV.remove();
    OV = document.createElement('div'); OV.className = 'yf';
    OV.innerHTML = '<div class="yfwin"><div class="yftop"><b class="yfttl">🌾 My Farm</b>' +
      '<span class="yfboost" title="Magic Watering Cans" hidden>⚡<b>0</b></span>' +
      '<span class="yfcorn">' + pic('corn', '🌽', 'ico') + '<b>0</b></span>' +
      '<button type="button" class="yfx" aria-label="Close">✕</button></div><div class="yftabs"></div><div class="yfbody"></div></div>';
    document.body.appendChild(OV); document.documentElement.classList.add('yf-open');
    OV.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('.yfx')) return close();
      var tb = t.closest('.yftab'); if (tb) { TAB = tb.dataset.tab; sfx('tick'); return render(); }
      var pl = t.closest('.yfplot'); if (pl) { if (pl.dataset.shop) { TAB = 'shop'; return render(); } return tapPlot(+pl.dataset.p); }
      var fd = t.closest('[data-feed]'); if (fd) return feedFlow(fd.dataset.feed);
      var eg = t.closest('[data-egg]'); if (eg) return collectEgg(eg.dataset.egg);
      var hm = t.closest('[data-henmsg]'); if (hm) { var hh = henOf(hm.dataset.henmsg); sfx('tick'); return toast(hh.fed >= HEN_FEED ? '😴 This hen is full today. Come back tomorrow!' : '⏳ This hen is resting. Read the tip and try again soon!'); }
      if (t.closest('#yfNext')) return serveFlow();
      var by = t.closest('[data-buy]'); if (by) return buy(by.dataset.buy);
      var ex = t.closest('#yfEx'); if (ex) return exchangeModal();
    });
    OV._key = function (e) { if (e.key === 'Escape' && !$('.yfq')) close(); };
    document.addEventListener('keydown', OV._key);
    render();
    clearInterval(open.tm); open.tm = setInterval(function () { if (OV && !$('.yfq')) render(); }, 30e3);
    clearInterval(open.wt); open.wt = setInterval(wander, 1600);
  }
  function close() {
    if (!OV) return;
    document.removeEventListener('keydown', OV._key); OV.remove(); OV = null; clearInterval(open.tm); clearInterval(open.wt);
    document.documentElement.classList.remove('yf-open');
    try { speechSynthesis.cancel(); } catch (e) {}
    if (CFG.onClose) CFG.onClose();
  }

  /* ---------- thẻ trang chủ ---------- */
  function card() {
    if (!CFG) return '';
    load();
    var locked = CFG.hwLocked && !S.plots.some(Boolean) && !S.harvested && !(CFG.words || []).length;
    if (locked) {
      var wLbl = CFG.nextWeek ? 'Week ' + CFG.nextWeek : 'your first lesson';
      return '<section class="card yfcard yflocked" id="yfCard"><div class="yfcpic">' + pic('coop', '🏡', 'cp') + pic('h-walk', '🐔', 'cp2') + pic('pl-carrot', '🥕', 'cp3') + '</div>' +
        '<div class="yfct"><b>🔒 🌾 My Farm</b><span>Finish ' + esc(wLbl) + ' to unlock your farm!</span>' +
        '<small>Hoàn thành bài tập ' + esc(wLbl) + ' để mở khoá nông trại + nhận gói hạt giống đầu tiên &amp; ⚡ bình tưới thần!</small></div></section>';
    }
    if (!S.plots.some(Boolean) && !S.harvested && !(CFG.words || []).length && !henList().length) return '';
    var dueN = badgeOf('garden'), henN = badgeOf('hens'), cust = badgeOf('market');
    var todo = [];
    if (dueN) todo.push('🌱 ' + dueN + ' plant' + (dueN > 1 ? 's' : ''));
    if (henN) todo.push('🐔 ' + henN + ' hen' + (henN > 1 ? 's' : ''));
    if (cust) todo.push('🏪 ' + cust + ' customer' + (cust > 1 ? 's' : ''));
    var hwLine = CFG.nextWeek ? '<small class="yfhw">🎁 Finish Week ' + esc(CFG.nextWeek) + ' → new seeds, hens, +' + HW_BONUS_CORN + ' 🌽 &amp; ⚡ Magic Can!</small>' : '';
    return '<section class="card yfcard" id="yfCard"><div class="yfcpic">' + pic('coop', '🏡', 'cp') + pic('h-walk', '🐔', 'cp2') + pic('pl-carrot', '🥕', 'cp3') + '</div>' +
      '<div class="yfct"><b>🌾 My Farm</b><span>' + (todo.length ? 'Waiting for you: ' + todo.join(' · ') : 'Grow words, feed hens, sell at the market!') + '</span>' +
      '<small>' + pic('corn', '🌽', 'ico') + ' ' + S.corn + (S.boosts ? ' · ⚡ ' + S.boosts : '') + ' · 🧠 ' + Object.keys(S.words).filter(function (k) { return S.words[k].h; }).length + ' words harvested</small>' +
      hwLine + '</div>' +
      '<button class="btn orange yfgo" id="yfGo" type="button">' + (S.plots.some(Boolean) || S.harvested ? 'Go ▶' : 'Start ▶') + '</button></section>';
  }
  var bound = false;
  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#yfGo')) { sfx('tick'); open(); } });
  }

  function addCorn(n, why) {
    if (!CFG || !(n > 0)) return 0;
    load(); if (S.games.day !== today()) S.games = { day: today(), n: 0 };
    var g = Math.max(0, Math.min(n, GAME_CORN - S.games.n)); if (!g) return 0;
    S.games.n += g; earn(g); save(); return g;
  }
  // thưởng nông trại khi học sinh nộp xong 1 tuần BTVN (chỉ tặng 1 lần mỗi tuần)
  function hwReward(weekId) {
    if (!CFG || !weekId) return null;
    load();
    var k = String(weekId);
    if (S.hwDone[k]) return null;
    S.hwDone[k] = now();
    S.boosts = (S.boosts || 0) + 1;
    earn(HW_BONUS_CORN);
    save();
    return { corn: HW_BONUS_CORN, boosts: 1 };
  }
  function stats() { if (!CFG) return {}; load(); return { corn: S.corn, boosts: S.boosts || 0, harvested: S.harvested, eggs: S.eggs, sold: S.sold, words: Object.keys(S.words).filter(function (k) { return S.words[k].h; }).length }; }

  function init(cfg) {
    CFG = cfg;
    var old = document.getElementById('yfCss');
    if (!old) { var l = document.createElement('link'); l.id = 'yfCss'; l.rel = 'stylesheet'; l.href = BASE + 'farm.css?v=' + VER; document.head.appendChild(l); }
    load(); bind();
  }
  window.YumiFarm = { init: init, card: card, bind: bind, open: open, close: close, addCorn: addCorn, hwReward: hwReward, stats: stats, GAME_CORN: GAME_CORN, _S: function () { return S; } };
})();
