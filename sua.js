/* ============ 🖍️ SỬA BÀI TRÊN LỚP cho KET, PET, B2 First (cô 27/12 + 29/12, giống A1 KID) ============
   Link trong mail tổng kết + Mia: ./?w=3&sua=1.2,3.4 (số bài.số câu, như cột "Câu" trong file Word; B2 thêm &b=1|2).
   app.js chỉ tải file này khi có ?sua=. Không cần đăng nhập, không lưu, không gửi gì (save() tự bỏ qua).
   Chỉ hiện các câu trong link (link trống / không khớp câu nào → cả bài). Mỗi lần 1 câu, đủ đề + hình + audio:
   ▶ Listen → 👁 Answer → Next question. Câu khác nằm chung đoạn văn / hội thoại thì điền sẵn đáp án.
   Phím → / PageDown = nút chính, ← / PageUp = câu trước (dùng được bút chiếu). */
(() => {
  const KET = typeof itemList === 'function'; // KET lưu theo từng dạng bài; PET + B2 dùng chung danh sách QS
  let steps = [], at = 0;                       // steps: [{e, sec, el, keys, whole}]
  const seen = new Set();                       // câu đã mở đáp án
  const pickKeys = new Map();                   // khoá → {id: 'bài.câu', correct}

  /* ---------- KET: mỗi dạng bài 1 kiểu lưu ---------- */
  const kEx = k => LESSON.ex.find(e => k.startsWith(e.id + '-'));
  function kSet(k, correct){
    const e = kEx(k), n = Number(k.slice(e.id.length + 1)), it = (e.items || [])[n - 1];
    if (e.type === 'fixit'){ S.ch[k] = it.fix ? 'bad' : 'ok'; if (it.fix) S.t[k + 'w'] = alts(it.fix)[0]; }
    else if (e.type === 'pick') S.ch[k] = it.key;
    else if (e.type === 'choose') S.ch[k] = blanksOf(it.t).map(x => alts(x)[0]);
    else if (e.type === 'spot'){ S.ch[k] = it.bad; S.t[k + 'w'] = it.key; }
    else if (e.type === 'wsq') S.ch[k] = true;
    else if (e.type === 'plural' && it){ S.t[k + 's'] = alts(it.s)[0]; S.t[k + 'p'] = alts(it.p)[0]; }
    else if (e.type === 'plural') S.t[k] = alts(e.puzzle.key)[0];
    else if (e.type === 'xword') S.t[k] = n ? alts(e.rows[n - 1].key)[0].toUpperCase() : e.secret.key;
    else if (e.type === 'cells') S.t[k] = it.key.toUpperCase();
    else if (e.type === 'fill' && e.adj && k.startsWith(adjKey(e) + '-')){ const v = e.adj.valid.slice(0, 3); S.ch[adjKey(e)] = v; }
    else if (e.type === 'info'){ let i = 0; e.people.forEach(p => p.rows.forEach(r => { if (!r.ex && ++i === n) S.t[k] = r.show || alts(r.key)[0]; })); }
    else S.t[k] = e.type === 'write' ? it.show || alts(it.key)[0] : correct;
  }
  const kRow = k => $(`[data-qk="${k}"]`) || $(`[data-qk="${k.replace(/-adj-\d+$/, '-adj')}"]`);
  function kEl(k, e){ // phần tử của câu đang sửa
    if (e.type === 'spell'){ const i = $(`input.txt[data-k="${k}"]`); return i && i.closest('.sp'); }
    if (e.type === 'info'){ const i = $(`input.txt[data-k="${k}"]`); return i && i.closest('.qrow'); }
    return kRow(k);
  }
  function kPaint(){
    paintMarks(); paintNew();
    $$('input.txt, textarea.txt').forEach(el => { const v = S.t[el.dataset.k] || ''; if (el.value !== v) el.value = v; });
  }

  /* ---------- PET / B2: danh sách QS ---------- */
  const aNoun = tok => { // danh từ theo số lượng: PET có nounAns (a cat / two cats); B2 chỉ a / an
    if (tok.cnt || typeof nounAns === 'function') return nounAns(tok).split(' / ')[0];
    return (/^[aeiou]/i.test(tok.sg) ? 'an ' : 'a ') + tok.sg; };
  const qSet = q => { S.a[q.k] = q.tok.kind === 'ch' ? q.tok.correct.slice() : q.tok.kind === 'noun' ? aNoun(q.tok) : unv(q.tok.alts[0]); };
  function qPaint(){ if (typeof paintSlots === 'function') paintSlots(); paintMarks(); paintChoices();
    $$('input.txt').forEach(el => { const v = S.a[el.dataset.k] || ''; if (el.value !== v) el.value = v; }); }

  const paint = () => (KET ? kPaint() : qPaint());
  const setRight = k => { if (KET) kSet(k, pickKeys.get(k).correct); else qSet(qOf(k)); };
  const lock = k => { const it = S.r1.items[k]; it.ok = true; it.ans = pickKeys.get(k).correct; };

  /* ---------- các màn ---------- */
  function build(keys){
    const want = new Set(keys), out = [];
    LESSON.ex.forEach(e => {
      const sec = $('#ex' + e.id); if (!sec) return;
      if (KET){
        const by = new Map();
        [...pickKeys.keys()].filter(k => kEx(k) === e && want.has(k)).forEach(k => { const g = k.replace(/-adj-\d+$/, '-adj'); by.set(g, (by.get(g) || []).concat(k)); });
        const talk = e.type === 'xword' || e.para || e.chat || (e.items || []).some(it => it.who != null);
        by.forEach((ks, g) => { const el = kEl(ks[0], e); out.push({ e, sec, el, keys: ks, whole: talk && !/-(adj|w)$/.test(g) }); });
        return;
      }
      const qs = QS.filter(q => q.e === e && want.has(q.k));
      if (e.type === 'text'){ qs.forEach(q => out.push({ e, sec, el: $(`[data-item="${e.id}-${q.it.n}"]`, sec), keys: [q.k], whole: true })); return; }
      const by = new Map(); qs.forEach(q => by.set(q.it.n, (by.get(q.it.n) || []).concat(q.k)));
      by.forEach((ks, n) => out.push({ e, sec, el: $(`[data-item="${e.id}-${n}"]`, sec), keys: ks, whole: !!e.conv && /\bconversation\b/i.test(e.how) }));
    });
    return out;
  }
  const ITEMS = KET ? '.sp, .person, .qrow, .qi, .ex0, .wex, .pkx, .plg > .plc' : '[data-item], .example, .lg';
  const seenStep = s => s.keys.every(k => seen.has(k));
  const audioOf = s => $('audio', s.el) || $('.listen audio', s.sec);

  /* ---------- ▶ Listen: phát đúng đoạn của câu (sua-cue.js: {'track|id bài': {số câu: [giây đầu, giây cuối]}}) ---------- */
  function cueOf(s){
    const c = (window.SUA_CUE || {})[s.e.track + '|' + s.e.id]; if (!c || audioOf(s) !== $('.listen audio', s.sec)) return null;
    const r = s.keys.map(k => { const l = k.slice(s.e.id.length + 1); return c[l] || c[parseInt(l)]; }).filter(Boolean); // 1a, 1b = cùng câu 1
    return r.length ? [Math.min(...r.map(x => x[0])), Math.max(...r.map(x => x[1]))] : null;
  }
  let seg = null; // đoạn đang phát: {a, c, i}
  setInterval(() => {
    if (!seg || seg.over || seg.a.paused || seg.a.seeking) return;
    const t = seg.a.currentTime, [x, y] = seg.c;
    if (t < x - 1 || t > y + 1) seg = null; // cô tự kéo thanh nghe ra ngoài đoạn → phát bình thường
    else if (t >= y){ seg.a.pause(); seg.over = true; }
  }, 60);
  function listen(s, a){
    if (!a.paused){ a.pause(); return; }
    const c = cueOf(s); if (!c){ seg = null; a.play().catch(() => {}); return; }
    const cont = seg && seg.a === a && seg.i === at && !seg.over && a.currentTime > c[0] && a.currentTime < c[1]; // dừng giữa đoạn → nghe tiếp
    seg = { a, c, i: at };
    const go = () => { if (!cont) a.currentTime = c[0]; a.play().catch(() => {}); };
    if (a.readyState >= 1) go(); else { a.addEventListener('loadedmetadata', go, { once: true }); a.load(); }
  }
  function back5(a){ // lùi 5 giây (trong đoạn thì không lùi quá đầu đoạn), đã dừng ở cuối đoạn thì phát lại 5 giây cuối
    const c = seg && seg.a === a && seg.i === at ? seg.c : null;
    a.currentTime = Math.max(c ? c[0] : 0, a.currentTime - 5); if (seg && seg.over){ seg.over = false; a.play().catch(() => {}); }
  }

  function show(i, scroll = true){
    at = Math.max(0, Math.min(steps.length - 1, i));
    const s = steps[at];
    $$('section.card.ex').forEach(x => x.classList.toggle('sua-sec', x === s.sec));
    $$('.sua-hide').forEach(x => x.classList.remove('sua-hide'));
    $$('.sua-cur, .sua-gap').forEach(x => x.classList.remove('sua-cur', 'sua-gap'));
    if (!s.whole) $$(ITEMS, s.sec).forEach(x => { if (x !== s.el && !x.contains(s.el) && !s.el.contains(x)) x.classList.add('sua-hide'); });
    if (s.e.type === 'xword') $$('.pzq', s.sec).forEach(x => { if (x !== s.el) x.classList.add('sua-hide'); });
    // bài nhiều câu 1 khối (đoạn văn, hội thoại): giữ cả khối, tô câu đang sửa
    s.el.classList.add('sua-cur');
    if (!KET) s.keys.forEach(k => { const g = $(`.ch[data-k="${k}"], .slot[data-k="${k}"], input.txt[data-k="${k}"]`, s.sec); if (g) g.classList.add('sua-gap'); });
    bar(); fit();
    if (scroll){ window.scrollTo(0, 0); const r = s.el.getBoundingClientRect(); if (r.bottom > innerHeight - 10 || r.top < $('#suabar').offsetHeight) s.el.scrollIntoView({ block: 'center' }); }
  }
  function bar(){
    const s = steps[at], b = $('#suabar'), a = audioOf(s), last = at === steps.length - 1, done = seenStep(s);
    b.innerHTML = `<button type="button" class="sb lite" id="suaB" aria-label="Previous question"${at ? '' : ' disabled'}>◀</button>
      <div class="sua-n">Question ${at + 1} / ${steps.length}</div>
      ${a ? `<button type="button" class="sb lite" id="suaR" aria-label="Back 5 seconds">⏪ 5s</button><button type="button" class="sb lite" id="suaP">${a.paused ? '▶ Listen' : '⏸ Pause'}</button>` : ''}
      ${!done ? '<button type="button" class="sb org" id="suaA">👁 Answer</button>' : last ? '<b class="sdone">🎉 All done!</b>' : '<button type="button" class="sb grn" id="suaN">Next question ▶</button>'}`;
    const on = (q, f) => { const x = $(q); if (x) x.onclick = f; };
    on('#suaB', () => { hush(); show(at - 1); }); on('#suaN', () => { hush(); show(at + 1); }); on('#suaA', reveal);
    on('#suaP', () => listen(s, a)); on('#suaR', () => back5(a));
  }
  const hush = () => { seg = null; $$('audio').forEach(a => a.pause()); };
  function reveal(){
    const s = steps[at]; if (seenStep(s)) return;
    const wrong = []; // lựa chọn em vừa bấm thử mà sai → tô đỏ
    $$('.opt.on, .pk.on, .cb.on, .tf.on, [data-sw].on', s.el).forEach(b => wrong.push(b));
    const g = gradeNow().items, tried = s.keys.some(k => g[k].ans), right = s.keys.every(k => g[k].ok);
    s.keys.forEach(k => { setRight(k); seen.add(k); lock(k); });
    paint();
    wrong.forEach(b => { if (!b.classList.contains('on')) b.classList.add('sua-no'); });
    if (typeof sfx === 'function') sfx(tried && !right ? 'bad' : 'ok');
    bar(); fit();
  }

  /* ---------- màn chiếu: chữ đề ≥ 36px ở màn 1920, hình vừa 1 màn ---------- */
  function fit(){
    const w = innerWidth, t = w >= 1800 ? 36 : w >= 1500 ? 30 : w >= 1200 ? 25 : 0, root = document.documentElement, s = steps[at], work = $('#work');
    if (!t){ work.style.zoom = ''; root.style.setProperty('--sz', 1); return; }
    work.style.zoom = 1; root.style.setProperty('--sz', 1);
    let f = 99; const tw = document.createTreeWalker(s.el, 4); // cỡ chữ nhỏ nhất trong câu (bỏ số thứ tự)
    while (tw.nextNode()){ const x = tw.currentNode.parentElement; if (tw.currentNode.textContent.trim() && x.offsetParent && !x.closest('.cn, sup, .pnum')) f = Math.min(f, parseFloat(getComputedStyle(x).fontSize)); }
    if (f === 99) f = 17;
    const set = z => { work.style.zoom = z; root.style.setProperty('--sz', z); }, z = Math.min(2.8, Math.max(1, t / f)), full = () => root.scrollHeight > innerHeight + 4;
    set(z);
    // hình: phần còn lại của màn hình sau chữ
    root.style.setProperty('--simg', '60vh');
    for (let h = 62; h >= 26; h -= 6){ root.style.setProperty('--simg', h + 'vh'); if (s.whole || !full()) break; }
    // khung từ / bảng chữ dài: thu chữ xuống tối đa 25% cho vừa 1 màn
    const grid = s.e.type === 'xword' || s.e.type === 'wsq', low = grid ? .5 : .75; // ô chữ: cả bảng phải nằm trong 1 màn
    if ((!s.whole || grid) && full()){ for (let k = .95; k >= low; k -= .05){ set(z * k); if (!full()) break; } if (full() && !grid) set(z); return; }
    // câu ngắn: còn chỗ thì phóng thêm (tối đa 1,35 lần)
    if (!s.whole && !full()) for (let k = 1.35; k > 1; k -= .07){ set(z * k); if (!full() && root.scrollWidth <= innerWidth) return; }
    set(z);
  }

  function start(){
    document.body.classList.add('sua'); if (KET) document.body.classList.add('after1');
    document.title = '🖍️ ' + LESSON.code + ' – ' + LESSON.title;
    S = blank(); buildLesson();
    $('#start').hidden = true; $('#work').hidden = false;
    const b = document.createElement('div'); b.id = 'suabar'; $('#app').before(b);
    if (KET) itemList().forEach(i => pickKeys.set(i.k, { id: i.sec + '.' + i.n, correct: String(i.correct) }));
    else QS.forEach(q => pickKeys.set(q.k, { id: exNo(q.e) + '.' + q.label, correct: correctText(q) }));
    // tách theo dấu phẩy trước khi giải mã
    const want = ((location.search.match(/[?&]sua=([^&]*)/) || [])[1] || '').split(',').map(x => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch (e) { return x; } });
    const all = [...pickKeys.keys()], hit = all.filter(k => want.includes(pickKeys.get(k).id)), keys = hit.length ? hit : all;
    S.phase = 'retry'; S.r1 = { items: {}, score: 0, total: all.length, leaves: 0 };
    all.forEach(k => { S.r1.items[k] = { ans: '', v: null, ok: false }; });
    all.filter(k => !keys.includes(k)).forEach(k => { setRight(k); lock(k); });
    if (KET) PZ_WIN = null; // ô chữ bí mật đã điền sẵn: không bắn pháo giấy
    paint();
    steps = build(keys);
    // hình to hơn phần còn trống thì tính lại khi ảnh tải xong
    $$('#work img').forEach(im => { im.loading = 'eager'; if (!im.complete) im.addEventListener('load', () => { clearTimeout(start.t); start.t = setTimeout(fit, 80); }, { once: true }); });
    ['play', 'pause', 'ended'].forEach(ev => document.addEventListener(ev, e => { const x = $('#suaP'), a = steps.length && audioOf(steps[at]); if (x && e.target === a) x.textContent = a.paused ? '▶ Listen' : '⏸ Pause'; }, true));
    addEventListener('resize', () => { clearTimeout(start.t); start.t = setTimeout(fit, 120); });
    document.addEventListener('keydown', ev => {
      if (ev.target.matches('input, textarea') || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      const q = ev.key === 'ArrowRight' || ev.key === 'PageDown' ? '#suaA, #suaN' : ev.key === 'ArrowLeft' || ev.key === 'PageUp' ? '#suaB:not([disabled])' : '', x = q && $(q);
      if (q) ev.preventDefault(); if (x) x.click();
    });
    show(0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    window.SUA_T = { get steps(){ return steps; }, get at(){ return at; }, get seg(){ return seg; }, cueOf, show, reveal, pickKeys, seen, seenStep }; // cho bài kiểm tự động
  }
  // giờ từng câu trong bài nghe: tải xong mới dựng (không tải được thì ▶ Listen phát cả bài)
  const js = document.createElement('script'); js.src = '/sua-cue.js?v=1'; js.onload = js.onerror = start; document.body.appendChild(js);
})();
