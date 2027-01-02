/* 🧧 6 bao lì xì ôn bài Tết 2027 (cô chọn 1/1/2027: 10k gốc + 15k mỗi bao, tối đa 100k/em; 50 xu mỗi bao). Trang vỏ ở từng web (/A1-KID/tet/, …) nạp /tet/<lớp>/data.js rồi file này.
   TET = {cls, site, key, home, login:{mascot,title}, dir, words, packs:[{n, open:'2027-02-01', title, img, spots:{id:[trái,trên,rộng,cao] %}, qs:[…]}]}
   Dạng câu: tap {say, at} · pic {w, opts} · spell {w, x} · gap {s:'… ___ …', g, x:[2]} · order {s, vi?}. aud = tên tệp tiếng trong dir (không có thì là từ trong words).
   Lớp lớn (2/1/2027): type {s:'… ___ …', a:'đúng|cách khác', k, p} gõ · fix {b, e, a, z} chạm chữ sai rồi gõ lại · mc {p: bài đọc, q, g, x, fixed} · gap long = đoạn văn nhiều chỗ trống · h = gợi ý sau lần sai đầu · clip = đoạn nghe dùng cho nhiều câu.
   ?xem=1 = cô xem trước: không đăng nhập, mở hết, không lưu, không gửi. */
(function () {
  'use strict';
  var T = window.TET, QP = new URLSearchParams(location.search), XEM = QP.has('xem');
  var YA = !XEM && window.YumiAuth && YumiAuth.ready() ? YumiAuth : null, TESTERS = ['thedukeofgamers'];
  var END = Date.parse('2027-02-15T00:00:00+07:00'), URL_ = 'https://script.google.com/macros/s/AKfycbyAom9bBpL0ms0VD7_bz5w691011llkFzttYSjKDyRyMCjLLeUZ4EZGGJLtLMFWuiV4sA/exec';
  var app = document.getElementById('app'), A = new Audio(), FREE = XEM;
  var $ = function (q, el) { return (el || document).querySelector(q); }, $$ = function (q, el) { return [].slice.call((el || document).querySelectorAll(q)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var K = function (n) { return T.key + n; }, MEM = {};
  function load(n) { if (FREE) return MEM[n] || null; try { return JSON.parse(localStorage.getItem(K(n))); } catch (e) { return null; } }
  function save(n, v) { if (FREE) { MEM[n] = v; return; } try { localStorage.setItem(K(n), JSON.stringify(v)); } catch (e) {} }
  var opened = function (p) { return FREE || Date.now() >= Date.parse(p.open + 'T00:00:00+07:00'); }, over = function () { return !FREE && Date.now() >= END; };
  var dm = function (d) { var a = d.split('-'); return +a[2] + '/' + +a[1]; };
  /* ---- tiếng ---- */
  var wordSrc = function (w) { return T.words + 'audio/words/' + w + '.mp3'; }, picSrc = function (w) { return T.words + 'img/words/' + w + '.webp'; };
  var label = function (w) { return (T.labels || {})[w] || w; };
  var SHORT = { tap: 1, pic: 1, spell: 1 }; // câu có tiếng ngắn: tự đọc lại sau khi trả lời
  function srcOf(q) { return q.aud ? T.dir + 'a/' + q.aud + '.mp3' : q.w ? wordSrc(q.w) : ''; }
  function play(src, end) { A.onended = A.onerror = function () { A.onended = A.onerror = null; if (end) end(); }; A.src = src; var p = A.play(); if (p) p.catch(function () { if (end) end(); }); }
  function stop() { A.onended = A.onerror = null; A.pause(); }
  /* ---- so chữ em gõ: bỏ hoa thường, dấu câu cuối, khoảng trắng thừa; don't = do not ---- */
  function norm(v) { return String(v).toLowerCase().replace(/[’‘`´]/g, "'").replace(/\bcan't\b/g, 'cannot').replace(/\bcan not\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/'ve\b/g, ' have').replace(/[\s.,!?]+$/, '').replace(/,(?=\s)/g, '').replace(/\s+/g, ' ').trim(); }
  var right = function (q, v) { return q.a.split('|').some(function (a) { return norm(a) === norm(v); }); }, first = function (q) { return q.a.split('|')[0]; };
  /* ---- xáo cố định theo câu (mở lại không đổi chỗ) ---- */
  function mix(a, seed) { var x = 7; for (var i = 0; i < seed.length; i++) x = (x * 31 + seed.charCodeAt(i)) >>> 0; a = a.slice(); for (i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) >>> 0; var j = (x >>> 8) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var ui = function (f) { return '/tet/ui/' + f + '.webp'; }, env = function (cls, n) { return '<span class="env ' + cls + '"><img src="' + ui(cls === 'done' ? 'open' : 'env' + n) + '" alt="">' + '</span>'; };
  /* ---- chống bấm bừa (cô 1/1/2027): SAI mà bấm quá nhanh = đoán. 2 lần → nghỉ 10 giây; 6 lần → làm lại bao từ đầu. Vòng sửa lỗi: phải TỰ đúng mới hết câu, xem đáp án rồi thì câu đó quay lại. */
  var REST = 10, MAXFAST = 6;
  function quick(q) { return Date.now() - R.u < ({ tap: 900, pic: 900, gap: 1500, mc: 2000, fix: 1800 }[q.t] || (q.t === 'order' ? 500 * q.s.split(' ').length : q.t === 'type' ? 180 * first(q).length : 350 * label(q.w).length)); }
  var tries = function (q) { return !R.again ? 3 : q.t === 'pic' || q.t === 'gap' || q.t === 'mc' ? 1 : 2; };
  function slow() {
    var me = R, back = S.fast >= MAXFAST, d = document.createElement('div'), n = REST; stop(); d.className = 'slow';
    d.innerHTML = '<section class="card mid"><img class="goat" src="' + ui('goat') + '" alt=""><h2>' + (back ? 'Too many guesses!' : 'Slow down!') + '</h2><p>' + (back ? 'Let’s start this envelope again. Listen first, then choose.' : 'Listen first. Look at all the choices. Then tap.') + '</p><p class="vn">' + (back ? 'Em bấm đoán nhiều quá, làm lại bao này từ đầu nha.' : 'Từ từ nha, nghe kỹ rồi hãy chọn.') + '</p><button class="btn" id="rdy" disabled>' + n + '</button></section>';
    app.appendChild(d); var b = $('#rdy'), t = setInterval(function () { if (!b.isConnected) return clearInterval(t); if (--n > 0) { b.textContent = n; return; } clearInterval(t); b.disabled = false; b.textContent = back ? 'Start again' : 'I’m ready'; }, 1000);
    b.onclick = function () { d.remove(); if (back) { var k = (S.re || 0) + 1, f = (S.fsum || 0) + S.fast, at = S.at, old = S.old; S = fresh(); S.re = k; S.fsum = f; S.at = at; S.old = old; save(P.n, S); return next(); } if (R === me) show(me.q, me.i, me.again, me.wrong); };
  }
  function fresh() { return { i: 0, q: P.qs.map(function () { return { w: [], s: 0 }; }), again: null, fast: 0, at: new Date().toISOString(), old: null }; }

  /* ================= các bao lì xì ================= */
  function home() {
    stop(); document.body.className = 'home';
    var st = T.packs.map(function (p) { return load(p.n) || {}; }), nd = st.filter(function (s) { return s.done; }).length;
    app.innerHTML = petals() + '<section class="hero"><img class="goat" src="' + ui('goat') + '" alt=""><div><h1><span>Tết Lucky Money</span></h1><p>Open ' + T.packs.length + ' envelopes. Every envelope you finish = <b>more lucky money</b> from your teacher after Tết.</p>' + (T.story ? '<p class="story">🎨 ' + esc(T.story) + '</p>' : '') +
      '<p class="vn">Mỗi bao khoảng 10 phút. Làm lúc nào cũng được, tới hết 14/2.</p></div></section><div class="packs">' + T.packs.map(function (p, i) {
        var s = st[i], o = opened(p), c = s.done ? 'done' : !o ? 'lock' : over() ? 'lock' : 'open';
        return (i % 3 ? '' : '<img class="branch b3' + (i ? '' : ' b1') + '" src="' + ui('branch') + '" alt="">') + (i % 2 ? '' : '<img class="branch b2" src="' + ui('branch') + '" alt="">') + '<button class="pack ' + c + '" data-n="' + p.n + '"' + (c === 'lock' ? ' disabled' : '') + '>' + env(c, p.n) + '<span class="tag"><b>' + p.n + '. ' + esc(p.title) + '</b><small>' + (s.done ? '✓ Done · ' + s.first + '/' + p.qs.length : c === 'lock' ? (over() && o ? 'Finished' : 'Opens ' + dm(p.open)) : s.i ? 'Go on · ' + (s.i) + '/' + p.qs.length : 'Open me') + '</small></span></button>';
      }).join('') + '</div><p class="sum">' + (nd ? 'You have <b>' + nd + '</b> of ' + T.packs.length + ' envelopes' : 'No envelopes yet. Start with number 1!') + '</p>' +
      (FREE ? '<p class="sum"><button class="btn lite" id="all">👁 All questions + answers</button></p>' : '') + '<p class="sum"><a class="back" href="' + T.home + '">← Back to my homework</a></p>';
    $$('.pack', app).forEach(function (b) { b.onclick = function () { start(+b.dataset.n); }; });
    if ($('#all')) $('#all').onclick = all;
    T.packs.forEach(function (p) { var s = load(p.n); if (s && s.done && !s.sent) send(p, s); });
  }
  function petals() { var h = '<div class="petals" aria-hidden="true">'; for (var i = 0; i < 12; i++) h += '<i style="left:' + (i * 8.3 + 2) + '%;animation-delay:-' + (i * 1.7 % 12).toFixed(1) + 's;animation-duration:' + (10 + i % 5 * 1.6) + 's"' + (i % 2 ? ' class="pk"' : '') + '></i>'; return h + '</div>'; }
  /* ================= làm bài ================= */
  var HEARD = '', SD = '', P, S, R; // bao, trạng thái đã lưu, câu đang làm
  function start(n) {
    P = T.packs.filter(function (p) { return p.n === n; })[0]; S = load(n);
    if (!S || S.done || S.q.length !== P.qs.length) { var o = S && S.done ? { first: S.first, sent: S.sent, done: S.done } : null; S = fresh(); S.old = o; }
    document.body.className = 'play'; HEARD = ''; if (!S.i && P.img && !P.spots) return intro(); next();
  }
  function intro() {
    stop(); app.innerHTML = '<header><button class="x" id="x" aria-label="Back">←</button></header><section class="card mid intro"><h2>' + P.n + '. ' + esc(P.title) + '</h2><img class="photo" onerror="this.remove()" src="' + T.dir + P.img + '" alt=""><p>' + P.qs.length + ' questions · about 10 minutes</p><button class="btn" id="go">Start</button></section>';
    $('#x').onclick = home; $('#go').onclick = next; scrollTo(0, 0);
  }
  function next() {
    stop();
    if (S.i < P.qs.length) return show(P.qs[S.i], S.i, false);
    if (!S.again) { S.again = S.q.map(function (r, i) { return r.w.length ? i : -1; }).filter(function (i) { return i >= 0; }); S.ai = 0; save(P.n, S); if (S.again.length) return between(); }
    if (S.ai < S.again.length) return show(P.qs[S.again[S.ai]], S.again[S.ai], true);
    finish();
  }
  function between() {
    app.innerHTML = '<section class="card mid"><img class="goat" src="' + ui('goat') + '" alt=""><h2>One more time!</h2><p>Let’s fix ' + S.again.length + (S.again.length > 1 ? ' questions' : ' question') + '.</p><p class="vn">Làm lại mấy câu lúc nãy chưa đúng nha. Đúng hết mới mở được bao.</p><button class="btn" id="go">Go</button></section>';
    $('#go').onclick = next;
  }
  function bar(again) { var n = again ? S.q.filter(function (r) { return r.w.length; }).length : P.qs.length, left = again ? S.again.length - S.ai : 0, i = again ? n - left : S.i; return '<header><button class="x" id="x" aria-label="Back">←</button><div class="prog"><i style="width:' + Math.round(i / n * 100) + '%"></i></div><span>' + (again ? left + ' left' : (i + 1) + '/' + n) + '</span></header>'; }
  var ASK = { tap: 'Listen and tap', pic: 'Listen. Tap the picture', spell: 'Listen. Spell the word', gap: 'Choose the word', order: 'Make the sentence', type: 'Write the answer', fix: 'Find the mistake and fix it', mc: 'Choose the answer' };
  var ask = function (q) { return q.t === 'type' && q.k ? 'Use the word in the right form' : q.t === 'type' && q.p && !srcOf(q) ? 'Say it another way' : srcOf(q) && !SHORT[q.t] && (q.t === 'mc' || q.t === 'type') ? (q.t === 'mc' ? 'Listen and choose' : 'Listen and write') : q.t === 'mc' && q.p ? 'Read and choose' : ASK[q.t]; }, lis = function (q) { return srcOf(q) && q.t !== 'gap' && q.t !== 'order'; };
  function show(q, i, again, wr) {
    R = { q: q, i: i, again: again, wrong: wr || 0, t: Date.now(), u: 1e15, lock: true }; SD = again ? '~' + S.ai : ''; // vòng sửa: xáo lại chỗ, không nhớ vị trí được
    var h = bar(again) + '<section class="card q-' + q.t + (q.long ? ' long' : '') + '"><div class="ask"><h2>' + ask(q) + '</h2>' + (lis(q) ? '<span class="lsn">' + (q.clip ? '<button class="btn lite sk" data-s="-3" disabled>−3s</button>' : '') + '<button class="btn play" id="play">🔊 Listen</button>' + (q.clip ? '<button class="btn lite sk" data-s="3" disabled>+3s</button>' : '') + '</span>' : '') + '</div><p class="say" id="say"></p>' + body(q) + '<div class="foot" id="foot"></div></section>';
    app.innerHTML = h; $('#x').onclick = function () { stop(); home(); }; scrollTo(0, 0);
    bind(q);
    var pb = $('#play'), un = function () { if (q.clip) HEARD = q.aud; R.lock = false; R.u = Date.now(); app.classList.remove('wait'); $$('.q-type input,.q-type .btn,.sk', app).forEach(function (b) { b.disabled = false; }); if (pb) pb.textContent = '🔊 Again'; };
    $$('.sk', app).forEach(function (b) { b.onclick = function () { if (!A.duration) return; A.currentTime = Math.max(0, Math.min(A.duration - .1, A.currentTime + +b.dataset.s)); A.play().catch(function () {}); }; });
    if (pb && q.clip && HEARD === q.aud && !again) { pb.onclick = function () { play(srcOf(q)); }; un(); } // cùng đoạn nghe với câu trước: khỏi bắt nghe lại
    else if (pb) { app.classList.add('wait'); $$('.q-type input,.q-type .btn', app).forEach(function (b) { b.disabled = true; }); pb.onclick = function () { play(srcOf(q), un); }; var me = R; setTimeout(function () { if (R === me) play(srcOf(q), function () { if (R === me) un(); }); }, 450); } else un();
  }
  function body(q) {
    if (q.t === 'tap') return '<div class="scene" id="scene"><img src="' + T.dir + P.img + '" alt="">' + '</div>';
    if (q.t === 'pic') return '<div class="pics">' + mix([q.w].concat(q.opts), q.w + P.n + SD).map(function (w) { return '<button class="pic" data-v="' + w + '"><img src="' + picSrc(w) + '" alt=""></button>'; }).join('') + '</div>';
    if (q.t === 'spell') { var L = label(q.w).split(''); return '<div class="sp"><img src="' + picSrc(q.w) + '" alt=""><div class="slots">' + L.map(function () { return '<i></i>'; }).join('') + '</div><div class="tiles">' + mix(L.concat(q.x.split('')), q.w + 'sp' + SD).map(function (c) { return '<button class="tile">' + c + '</button>'; }).join('') + '</div></div>'; }
    var pho = q.clip && P.img ? '<img class="photo" onerror="this.remove()" src="' + T.dir + P.img + '" alt="">' : '', cue = q.k ? ' <span class="cue">' + esc(q.k) + '</span>' : '';
    if (q.t === 'mc') return pho + (q.p ? '<div class="txt">' + esc(q.p).replace(/\n/g, '<br>').replace(/(^|<br>)([ABC])\. /g, '$1<b>$2</b> ') + '</div>' : '') + '<p class="sen">' + esc(q.q) + '</p><div class="opts col">' + (q.fixed || mix([q.g].concat(q.x), q.q + SD)).map(function (w) { return '<button class="opt" data-v="' + esc(w) + '">' + esc(w) + '</button>'; }).join('') + '</div>';
    if (q.t === 'type') { var solo = q.s === '___', inp = '<input id="in" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:' + (solo ? 14 : Math.max(5, Math.min(19, first(q).length + 3))) + 'ch">'; return pho + (q.p ? '<p class="pre">' + esc(q.p) + '</p>' : '') + '<p class="sen">' + esc(q.s).replace('___', inp) + cue + '</p><p class="mid2"><button class="btn" id="chk">Check</button></p>'; }
    if (q.t === 'fix') return '<p class="sen fx">' + [['', q.b], ['bad', q.e], ['', q.z]].map(function (a) { return a[1].trim().split(/\s+/).filter(Boolean).map(function (w) { return '<button class="tk ' + a[0] + '">' + esc(w) + '</button>'; }).join(' '); }).join(' ').replace(/> +<button class="tk ">([.?!,]+)</g, '><button class="tk pu" disabled>$1<') + '</p><p class="mid2" id="fb">Tap the wrong word.</p>';
    if (q.t === 'gap') return (q.p ? '<p class="pre">' + esc(q.p) + '</p>' : '') + '<p class="sen">' + esc(q.s).replace('___', '<span class="hole">&nbsp;</span>').replace(/«(.+?)»/g, '<b class="was">$1</b>').replace(/……/g, '<i class="nxt">……</i>') + '</p><div class="opts">' + mix([q.g].concat(q.x), q.s + SD).map(function (w) { return '<button class="opt" data-v="' + esc(w) + '">' + esc(w) + '</button>'; }).join('') + '</div>';
    var W = q.s.split(' '); return '<div class="line" id="line"></div><div class="opts">' + mix(W, q.s + '!' + SD).map(function (w) { return '<button class="opt wd">' + esc(w) + '</button>'; }).join('') + '</div>';
  }
  function bind(q) {
    if (q.t === 'tap') {
      var sc = $('#scene'); sc.onclick = function (e) {
        if (R.lock) return; var r = sc.getBoundingClientRect(), id = hit(P.spots, (e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100, r);
        if (!id) return; ring(id, id === q.at ? 'ok' : 'no'); answer(id === q.at, id);
      };
    } else if (q.t === 'type') {
      var box = $('#in'), go = function () { if (R.lock || !box.value.trim()) return; var ok = right(q, box.value); box.className = ok ? 'ok' : 'no'; answer(ok, box.value.trim(), function () { box.className = ''; box.focus(); }); };
      $('#chk').onclick = go; box.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }; if (!lis(q) && matchMedia('(pointer:fine)').matches) setTimeout(function () { if (box.isConnected) box.focus(); }, 60);
      R.fill = function () { box.value = first(q); box.className = 'ok'; };
    } else if (q.t === 'fix') {
      var sp = $$('.bad', app), fb = $('#fb'), openIn = function () { // chạm đúng chỗ sai → gõ lại
        sp.slice(1).forEach(function (x) { x.remove(); }); var i = document.createElement('input'); i.id = 'in'; i.type = 'text'; i.autocomplete = 'off'; i.autocapitalize = 'off'; i.spellcheck = false; i.setAttribute('autocorrect', 'off'); i.style.width = Math.max(6, Math.min(19, q.a.length + 3)) + 'ch'; sp[0].replaceWith(i);
        fb.innerHTML = '<s>' + esc(q.e) + '</s> → ? <button class="btn" id="chk">Check</button>'; i.focus(); R.u = Date.now(); $$('.tk', app).forEach(function (b) { b.disabled = true; });
        var g2 = function () { if (R.lock || !i.value.trim()) return; var ok = right(q, i.value); i.className = ok ? 'ok' : 'no'; answer(ok, i.value.trim(), function () { i.className = ''; i.focus(); }); }; $('#chk').onclick = g2; i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); g2(); } };
      };
      $$('.tk', app).forEach(function (b) { b.onclick = function () { if (R.lock || b.disabled) return; if (b.classList.contains('bad')) return openIn(); b.classList.add('no'); answer(false, 'tap: ' + b.textContent, function () { b.classList.remove('no'); }); }; });
      R.fill = function () { if (!$('#in')) openIn(); $('#in').value = first(q); $('#in').className = 'ok'; $('#in').blur(); };
    } else if (q.t === 'pic' || q.t === 'gap' || q.t === 'mc') $$('[data-v]', app).forEach(function (b) { b.onclick = function () { if (R.lock || b.disabled) return; var v = b.dataset.v, ok = v === (q.w || q.g); b.classList.add(ok ? 'ok' : 'no'); if (!ok) b.disabled = true; answer(ok, v); }; });
    else if (q.t === 'spell') {
      var w = label(q.w), sl = $$('.slots i', app), got = [];
      var draw = function () { sl.forEach(function (s, k) { s.textContent = got[k] ? got[k].textContent : ''; }); };
      $$('.tile', app).forEach(function (b) { b.onclick = function () { if (R.lock || b.disabled || got.length >= w.length) return; b.disabled = true; got.push(b); draw(); if (got.length === w.length) { var s = got.map(function (x) { return x.textContent; }).join(''), ok = s === w; $('.slots', app).classList.add(ok ? 'ok' : 'no'); answer(ok, s, function () { got.forEach(function (x) { x.disabled = false; }); got = []; draw(); $('.slots', app).classList.remove('no'); }); } }; });
      $('.slots', app).onclick = function () { if (R.lock || !got.length) return; got.pop().disabled = false; draw(); };
      R.fill = function () { sl.forEach(function (s, k) { s.textContent = w[k]; }); $('.slots', app).className = 'slots ok'; };
    } else {
      var Wd = q.s.split(' '), ln = $('#line'), picked = [];
      var dr = function () { ln.innerHTML = picked.map(function (b) { return '<button class="opt in">' + b.innerHTML + '</button>'; }).join(''); $$('.in', ln).forEach(function (x, k) { x.onclick = function () { if (R.lock) return; picked.splice(k, 1)[0].disabled = false; dr(); }; }); };
      $$('.wd', app).forEach(function (b) { b.onclick = function () { if (R.lock || b.disabled) return; b.disabled = true; picked.push(b); dr(); if (picked.length === Wd.length) { var s = picked.map(function (x) { return x.textContent; }).join(' '), ok = s === q.s; ln.classList.add(ok ? 'ok' : 'no'); answer(ok, s, function () { picked.forEach(function (x) { x.disabled = false; }); picked = []; dr(); ln.classList.remove('no'); }); } }; });
      R.fill = function () { ln.className = 'line ok'; ln.innerHTML = '<b>' + esc(q.s) + '</b>'; };
    }
  }
  /* điểm chạm → vật: ô nhỏ nhất chứa điểm đó; ô nhỏ được nới tới 44px cho ngón tay */
  function hit(sp, x, y, r) {
    var best = null, bd = 1e9;
    Object.keys(sp).forEach(function (id) { var s = sp[id], mx = Math.max(0, (44 / r.width * 100 - s[2]) / 2), my = Math.max(0, (44 / r.height * 100 - s[3]) / 2);
      if (x >= s[0] - mx && x <= s[0] + s[2] + mx && y >= s[1] - my && y <= s[1] + s[3] + my) { var inn = x >= s[0] && x <= s[0] + s[2] && y >= s[1] && y <= s[1] + s[3], d = s[2] * s[3] + (inn ? 0 : 1e5); if (d < bd) { bd = d; best = id; } } });
    return best;
  }
  function ring(id, cls) { var s = P.spots[id], sc = $('#scene'); $$('.ring.no', sc).forEach(function (x) { x.remove(); }); var d = document.createElement('div'); d.className = 'ring ' + cls; d.style.cssText = 'left:' + s[0] + '%;top:' + s[1] + '%;width:' + s[2] + '%;height:' + s[3] + '%'; sc.appendChild(d); }
  var fullText = function (q) { return q.t === 'tap' ? q.say : q.t === 'mc' ? q.q + ' → ' + q.g : q.t === 'fix' ? (q.b + first(q) + q.z) : q.t === 'type' ? (q.s === '___' ? q.p + ' → ' + first(q) : q.s.replace('___', first(q))) : q.t === 'gap' ? q.s.replace('___', q.g).replace(/[«»]/g, '') : q.t === 'order' ? q.s : label(q.w); };
  /* tên câu gửi cho cô: đoạn văn dài thì chỉ lấy khúc quanh chỗ trống */
  function brief(q) { if (q.t === 'fix') return q.b + '[' + q.e + '] ' + q.z; if (!q.long) return fullText(q); var s = q.s.replace(/[«»]/g, ''), i = s.indexOf('___'); return '…' + s.slice(Math.max(0, i - 32), i) + '[' + q.g + ']' + s.slice(i + 3, i + 32) + '…'; }
  function answer(ok, v, undo) {
    var q = R.q, me = R; R.lock = true;
    if (!ok) {
      if (quick(q)) S.fast = (S.fast || 0) + 1; var rest = quick(q) && (S.fast % 2 === 0 || S.fast >= MAXFAST); R.wrong++; if (!R.again) { S.q[R.i].w.push(String(v).slice(0, 40)); } save(P.n, S); // lưu ngay: thoát giữa chừng vẫn tính là sai lần 1
      var c = $('.card', app); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
      if (rest && (S.fast >= MAXFAST || R.wrong < tries(q))) return setTimeout(function () { if (R === me) slow(); }, 900);
      if (R.wrong >= tries(q)) return setTimeout(function () { if (R === me) reveal(q); }, 900);
      setTimeout(function () { if (R !== me) return; if (undo) undo(); $$('.ring.no', app).forEach(function (x) { x.remove(); }); if (q.h) { $('#say').innerHTML = '<span class="hint">💡 ' + esc(q.h) + '</span>'; } var go = function () { if (R === me) { R.lock = false; R.u = Date.now(); } }; if (SHORT[q.t] && srcOf(q)) play(srcOf(q), go); else go(); }, R.wrong > 1 && SHORT[q.t] ? 2200 : 1100); return;
    }
    good(q);
  }
  function reveal(q) {
    if (q.t === 'tap') ring(q.at, 'ok'); else if (R.fill) R.fill(); else $$('[data-v]', app).forEach(function (b) { if (b.dataset.v === (q.w || q.g)) b.classList.add('ok'); });
    good(q, true);
  }
  function good(q, shown) {
    if (!R.again) S.q[R.i].s = Math.min(600, Math.round((Date.now() - R.t) / 1000));
    if (R.again) { if (shown) S.again.push(R.i); S.ai++; } else S.i++; save(P.n, S);
    var t = q.long ? q.g : q.t === 'mc' ? q.g : q.t === 'type' && q.s === '___' ? first(q) : fullText(q); $('#say').innerHTML = (shown ? '👉 ' : '✓ ') + esc(t) + (shown && R.again ? ' <small>We’ll try this one again.</small>' : ''); $('#say').classList.add(shown ? 'see' : 'yes');
    if (q.t === 'gap') { var h = $('.hole', app); h.textContent = q.g; h.classList.add('ok'); }
    if (srcOf(q) && !q.clip) play(srcOf(q)); $$('.tk,.opt,#chk', app).forEach(function (b) { b.disabled = true; }); if ($('#in')) $('#in').readOnly = true;
    $('#foot').innerHTML = '<button class="btn" id="nx">Next ▶</button>'; $('#nx').onclick = next; var nx = $('#nx'); nx.scrollIntoView({ block: 'nearest' }); if ($('#in')) setTimeout(function () { if (nx.isConnected) { $('#in').blur(); nx.focus({ preventScroll: true }); } }, 250);
  }
  function finish() {
    var first = S.q.filter(function (r) { return !r.w.length; }).length;
    if (S.old) { S = Object.assign(S, { first: Math.max(first, S.old.first), done: S.old.done, sent: S.old.sent, old: null }); } else { S.first = first; S.done = new Date().toISOString(); S.sent = false; }
    save(P.n, S);
    var nd = T.packs.filter(function (p) { var s = load(p.n); return s && s.done; }).length;
    app.innerHTML = '<section class="card mid fin"><h2 id="ft">Tap your envelope!</h2><button class="gift" id="gift">' + env('', P.n) + '</button><div id="res" hidden><p class="sc">' + first + '/' + P.qs.length + ' right the first time</p><p class="coin"><img src="' + ui('coins') + '" alt=""> +50 coins</p><p>You have <b>' + nd + '</b> of ' + T.packs.length + ' envelopes.</p><p class="vn">Đi học lại, cô sẽ lì xì theo số bao em đã mở.</p></div><p class="st" id="st"></p><button class="btn" id="hm" hidden>OK</button></section>';
    $('#gift').onclick = function () { this.onclick = null; this.innerHTML = env('done', P.n); this.classList.add('pop'); $('#ft').textContent = 'Envelope ' + P.n + ' is yours!'; $('#res').hidden = $('#hm').hidden = false; confetti(); };
    $('#hm').onclick = home; send(P, S);
  }
  function confetti() { for (var i = 0; i < 36; i++) { var d = document.createElement('i'); d.className = 'cf'; d.style.cssText = 'left:' + (i * 2.8) + '%;background:' + ['#ffcf3f', '#ff5b4d', '#ff9ec0', '#fff'][i % 4] + ';animation-delay:' + (i % 9) * .09 + 's'; document.body.appendChild(d); setTimeout(function (x) { x.remove(); }, 3200, d); } }
  /* ---- gửi: máy chủ cộng 50 xu (mỗi bao 1 lần) + ghi tab cho cô ---- */
  var busy = {};
  function send(p, s, n) {
    var el = function (t) { var e = $('#st'); if (e) e.textContent = t; };
    if (FREE) return el('Preview: nothing is saved or sent.');
    if (s.sent || busy[p.n] || !YA) return; busy[p.n] = 1; el('Sending…');
    fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ app: 'tet', token: YA.token(), cls: T.cls, pack: p.n, first: s.first, total: p.qs.length, startedAt: s.at, endedAt: s.done, fast: (s.fast || 0) + (s.fsum || 0), re: s.re || 0, items: s.q.map(function (r, i) { return { q: brief(p.qs[i]), w: r.w.slice(0, 3), s: r.s }; }) }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        busy[p.n] = 0; if (!j.ok && j.auth && !n) return YA.authFailed(T.login).then(function () { send(p, s, 1); });
        if (!j.ok) throw new Error(j.error || 'server'); var c = load(p.n); if (c) { c.sent = true; save(p.n, c); } s.sent = true; el('✓ Your teacher got it.');
      }).catch(function () { busy[p.n] = 0; el('Not sent yet. Check the internet, then open this page again.'); });
  }
  /* ================= cô / tài khoản thử: mọi câu + đáp án trên 1 trang ================= */
  function all() {
    stop(); document.body.className = 'home';
    app.innerHTML = '<p class="sum"><button class="btn lite" id="bk">← Envelopes</button></p>' + T.packs.map(function (p) {
      return '<section class="card all"><h2>' + p.n + '. ' + esc(p.title) + ' · opens ' + dm(p.open) + '</h2><div class="scene"><img src="' + T.dir + p.img + '" alt="">' + p.qs.filter(function (q) { return q.t === 'tap'; }).map(function (q, i) { var s = p.spots[q.at]; return '<div class="ring ok" style="left:' + s[0] + '%;top:' + s[1] + '%;width:' + s[2] + '%;height:' + s[3] + '%"><b>' + (i + 1) + '</b></div>'; }).join('') + '</div>' + Object.keys(p.clips || {}).map(function (k) { return '<p class="tr"><button class="spk" data-a="' + T.dir + 'a/' + p.n + '-' + k + '.mp3">🔊</button> ' + esc(p.clips[k]) + '</p>'; }).join('') + '<ol>' + p.qs.map(function (q, i) {
        var np = q.t === 'mc' && q.p && (!i || p.qs[i - 1].p !== q.p) ? '<div class="txt">' + esc(q.p).replace(/\n/g, '<br>') + '</div>' : ''; if (q.long && i && p.qs[i - 1].long) return '<li><b>' + esc(q.g) + '</b> <s>' + q.x.map(esc).join(', ') + '</s></li>';
        if (q.t === 'type' || q.t === 'mc' || q.t === 'fix') return '<li>' + np + '<small>' + ask(q) + (q.p && q.t === 'type' ? ': ' + esc(q.p) : '') + (q.k ? ' (' + esc(q.k) + ')' : '') + '</small> ' + (q.t === 'mc' ? esc(q.q) + ' <b>' + esc(q.g) + '</b> <s>' + (q.fixed ? '' : q.x.map(esc).join(' / ')) + '</s>' : q.t === 'fix' ? esc(q.b) + '<s>' + esc(q.e) + '</s> <b>' + esc(q.a) + '</b>' + esc(q.z) : q.s === '___' ? '<b>' + esc(q.a.replace(/\|/g, ' / ')) + '</b>' : esc(q.s).replace('___', '<b>' + esc(q.a.replace(/\|/g, ' / ')) + '</b>')) + '</li>';
        return '<li>' + (srcOf(q) ? '<button class="spk" data-a="' + srcOf(q) + '">🔊</button> ' : '') + '<small>' + ASK[q.t] + '</small> <b>' + esc(fullText(q)) + '</b>' + (q.x && q.t === 'gap' ? ' <s>' + q.x.map(esc).join(', ') + '</s>' : q.opts ? ' <s>' + q.opts.map(label).join(', ') + '</s>' : '') + '</li>'; }).join('') + '</ol></section>';
    }).join('');
    $('#bk').onclick = home; $$('.spk', app).forEach(function (b) { b.onclick = function () { play(b.dataset.a); }; }); scrollTo(0, 0);
  }
  window.TETAPP = { start: start, all: all, home: home, hit: hit };
  function boot() {
    if (window.IN_ZALO) return;
    if (YA && !YA.me()) { YA.require(T.login).then(boot); return; }
    if (YA && TESTERS.indexOf(String(YA.me().user).toLowerCase()) >= 0) FREE = true;
    home();
  }
  boot();
})();
