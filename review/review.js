/* Yumi English – 🔁 Daily review (ôn câu sai mỗi ngày), dùng chung cho mọi trang có Tủ đồ.
 * Nạp tự động bởi /avatar/avatar.js; nút "🔁 Review" tự gắn ngay trước nút Wardrobe ở trang chủ (không phải sửa từng trang).
 * Máy chủ (Code.gs): GET ?action=review&token=… → câu hôm nay; POST {action:'review', answers:[{key, pick}]} → chấm, xu, chuỗi.
 * Mỗi ngày ≤ 8 câu trắc nghiệm từ câu SAI của chính em; đúng 3 lần ở 3 ngày khác nhau = thuộc. 2 xu / câu đúng (≤ 15 xu / ngày).
 * Chữ cho học sinh: tiếng Anh, thật ngắn (cô dặn: không thông báo / hướng dẫn dài dòng).
 */
(function () {
  'use strict';
  if (window.YumiReview) return;
  var HIDDEN = true; // cô 28/12/2026: ẩn nút 🔁 Review ở mọi trang (cả tháng chỉ 3 em bấm). Mở lại = false
  var A = function () { return window.YumiAuth; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var CK = function () { var m = A() && A().me(); return 'yumi-review-' + (m && m.user); };
  var CSS = '' +
    '.yr-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(10,8,28,.62);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:14px}' +
    '.yr-card{width:min(520px,100%);max-height:92vh;overflow:auto;background:var(--yr-card,#fff);color:var(--yr-text,#22303c);border-radius:22px;padding:18px 18px 20px;box-shadow:0 18px 50px rgba(0,0,0,.35);font-family:var(--yr-font,system-ui)}' +
    '.yr-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}' +
    '.yr-top h3{margin:0;font-size:1.25rem;flex:1;font-family:var(--yr-head,inherit)}' +
    '.yr-x{border:0;background:rgba(0,0,0,.07);color:inherit;border-radius:99px;width:34px;height:34px;font-size:1.1rem;cursor:pointer}' +
    '.yr-fire{font-weight:800;white-space:nowrap}' +
    '.yr-bar{height:12px;border-radius:99px;background:rgba(0,0,0,.08);overflow:hidden}' +
    '.yr-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#34d399,#10b981);transition:width .5s}' +
    '.yr-bl{display:flex;justify-content:space-between;font-size:.85rem;opacity:.8;margin:4px 2px 14px}' +
    '.yr-n{font-size:.85rem;opacity:.7;margin-bottom:6px}' +
    '.yr-q{font-size:1.15rem;font-weight:700;line-height:1.45;margin:0 0 14px;white-space:pre-wrap}' +
    '.yr-tag{display:inline-block;margin-left:6px;padding:1px 10px;border-radius:99px;background:var(--yr-acc,#8a5cff);color:#fff;font-weight:800;opacity:1}' +
    '.yr-cur{color:var(--yr-acc,#8a5cff);background:rgba(138,92,255,.13);border-radius:8px;padding:0 5px}' +
    '.yr-opts{display:grid;gap:10px}' +
    '.yr-opt{font:inherit;font-size:1.05rem;font-weight:700;text-align:left;padding:12px 14px;border-radius:14px;border:2px solid rgba(0,0,0,.12);background:rgba(255,255,255,.7);color:inherit;cursor:pointer}' +
    '.yr-opt:hover{border-color:var(--yr-acc,#8a5cff)}' +
    '.yr-opt.ok{background:#d1fae5;border-color:#10b981;color:#065f46}' +
    '.yr-opt.bad{background:#fee2e2;border-color:#ef4444;color:#7f1d1d}' +
    '.yr-opt:disabled{cursor:default}' +
    '.yr-go{display:block;margin:16px auto 0;font:inherit;font-weight:800;font-size:1.05rem;border:0;border-radius:99px;padding:11px 26px;color:#fff;background:var(--yr-acc,#8a5cff);cursor:pointer}' +
    '.yr-end{text-align:center;padding:8px 0}' +
    '.yr-end .big{font-size:2.6rem}' +
    '.yr-end p{font-size:1.1rem;font-weight:700;margin:8px 0}' +
    '.yr-badge{display:inline-block;min-width:20px;padding:1px 6px;border-radius:99px;background:#ef4444;color:#fff;font-size:.78rem;line-height:18px;margin-left:2px}' +
    '.yr-badge.done{background:#10b981}';
  function injectCss() { if (document.getElementById('yr-css')) return; var s = document.createElement('style'); s.id = 'yr-css'; s.textContent = CSS; document.head.appendChild(s); }

  function get() {
    return fetch(A().url + '?action=review&token=' + encodeURIComponent(A().token())).then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok) { try { sessionStorage.setItem(CK(), JSON.stringify({ at: Date.now(), j: j })); } catch (_) {} } return j; });
  }
  function cached() { try { var c = JSON.parse(sessionStorage.getItem(CK())); return c && Date.now() - c.at < 5 * 60000 ? c.j : null; } catch (_) { return null; } }
  function send(answers) {
    return fetch(A().url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'review', token: A().token(), answers: answers }) }).then(function (r) { return r.json(); });
  }
  function paintBadges(j) {
    [].forEach.call(document.querySelectorAll('[data-yr-btn]'), function (b) {
      b.style.display = j && j.off ? 'none' : ''; // chưa tới ngày mở ôn tập
      var old = b.querySelector('.yr-badge'); if (old) old.remove();
      if (!j || !j.ok) return;
      var sp = document.createElement('span');
      if (j.doneToday) { sp.className = 'yr-badge done'; sp.textContent = '✓'; }
      else if (j.items && j.items.length) { sp.className = 'yr-badge'; sp.textContent = j.items.length; }
      else return;
      b.appendChild(sp);
    });
  }

  function open(opts) {
    opts = opts || {}; injectCss();
    var th = opts.theme || {};
    var ov = document.createElement('div'); ov.className = 'yr-ov';
    var card = document.createElement('div'); card.className = 'yr-card';
    card.style.setProperty('--yr-acc', th.acc2 || th.acc || '#8a5cff');
    if (th.text && !th.dark) card.style.setProperty('--yr-text', th.text);
    if (th.font) card.style.setProperty('--yr-font', th.font);
    if (th.head) card.style.setProperty('--yr-head', th.head);
    ov.appendChild(card); document.body.appendChild(ov);
    var answers = [], sent = false, data = null;
    function close() {
      if (answers.length && !sent) { sent = true; send(answers).then(after).catch(function () {}); }
      ov.remove(); if (opts.onClose) opts.onClose();
    }
    function after(j) { if (j && j.ok) { try { sessionStorage.removeItem(CK()); } catch (_) {} paintBadges({ ok: true, doneToday: true }); } return j; }
    function head(j) {
      var pct = j.total ? Math.round(j.mastered / j.total * 100) : 0;
      return '<div class="yr-top"><h3>🔁 Daily review</h3>' + (j.streak ? '<span class="yr-fire">🔥 ' + j.streak + (j.streak > 1 ? ' days' : ' day') + '</span>' : '') +
        '<button class="yr-x" type="button" aria-label="Close">✕</button></div>' +
        '<div class="yr-bar"><i style="width:' + pct + '%"></i></div><div class="yr-bl"><span>Mastered</span><b>' + j.mastered + ' / ' + j.total + '</b></div>';
    }
    function bindX() { var x = card.querySelector('.yr-x'); if (x) x.onclick = close; }
    function msg(j, big, text) {
      card.innerHTML = head(j) + '<div class="yr-end"><div class="big">' + big + '</div><p>' + text + '</p></div><button class="yr-go" type="button">OK</button>';
      bindX(); card.querySelector('.yr-go').onclick = close;
    }
    function ask(i) {
      var it = data.items[i];
      // câu nhiều chỗ trống em cùng sai: máy chủ đánh số (1) ___ (2) ___, it.blank = chỗ đang hỏi → nhãn "Câu n" + tô chỗ đó
      var qh = esc(it.q), tag = '';
      if (it.blank) { tag = ' <span class="yr-tag">Câu ' + it.blank + '</span>'; qh = qh.replace(new RegExp('\\(' + it.blank + '\\) (_{3,}|\\[[^\\]]*\\])'), '<b class="yr-cur">$&</b>'); }
      card.innerHTML = head(data) + '<div class="yr-n">' + (i + 1) + ' / ' + data.items.length + tag + '</div><p class="yr-q">' + qh + '</p><div class="yr-opts">' +
        it.opts.map(function (o, k) { return '<button class="yr-opt" type="button" data-k="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      bindX();
      var bs = card.querySelectorAll('.yr-opt');
      [].forEach.call(bs, function (b) {
        b.onclick = function () {
          var k = Number(b.getAttribute('data-k')), right = k === it.ans;
          answers.push({ key: it.key, pick: it.opts[k] });
          [].forEach.call(bs, function (x) { x.disabled = true; });
          if (bs[it.ans]) bs[it.ans].classList.add('ok');
          if (!right) b.classList.add('bad');
          var next = function () { if (i + 1 < data.items.length) ask(i + 1); else finish(); };
          if (right) setTimeout(next, 750);
          else { var g = document.createElement('button'); g.className = 'yr-go'; g.type = 'button'; g.textContent = 'Next ➜'; g.onclick = next; card.appendChild(g); }
        };
      });
    }
    function finish() {
      card.innerHTML = head(data) + '<div class="yr-end"><div class="big">⏳</div></div>'; bindX();
      sent = true;
      send(answers).then(after).then(function (j) {
        if (!j || !j.ok) { if (j && j.auth && A().authFailed) { ov.remove(); A().authFailed(opts); return; } msg(data, '😢', 'Couldn’t save. Try again later.'); return; }
        msg(j, j.right === j.n ? '🌟' : '✅', j.right + ' / ' + j.n + ' correct' + (j.added ? ' · +' + j.added + ' 🪙' : ''));
      }).catch(function () { msg(data, '😢', 'Couldn’t save. Check your connection.'); });
    }
    card.innerHTML = '<div class="yr-top"><h3>🔁 Daily review</h3><button class="yr-x" type="button" aria-label="Close">✕</button></div><div class="yr-end"><div class="big">⏳</div></div>';
    bindX();
    get().then(function (j) {
      if (!j || !j.ok) { if (j && j.auth && A().authFailed) { ov.remove(); A().authFailed(opts); return; } msg({ mastered: 0, total: 0 }, '😢', 'Couldn’t load. Try again later.'); return; }
      data = j; paintBadges(j);
      if (j.doneToday) msg(j, '✅', 'Done for today! See you tomorrow.');
      else if (!j.items.length) msg(j, '🎉', j.total ? 'Nothing to review today.' : 'No mistakes to review!');
      else ask(0);
    }).catch(function () { msg({ mastered: 0, total: 0 }, '😢', 'Couldn’t load. Check your connection.'); });
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
  }

  function button(opts) {
    injectCss(); var c = cached();
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ya-trophy'; b.setAttribute('data-yr-btn', '1');
    b.style.background = 'linear-gradient(135deg,#10b981,#0ea5e9)'; b.style.color = '#fff';
    b.innerHTML = '🔁 <span>Review</span>'; if (!c) b.style.display = 'none'; // hiện khi máy chủ trả lời (chưa mở → vẫn ẩn)
    b.onclick = function () { open(opts); };
    if (c) setTimeout(function () { paintBadges(c); }, 0);
    else if (A() && A().token()) get().then(paintBadges).catch(function () {});
    return b;
  }
  /** Gắn nút Review ngay trước nút Wardrobe (gọi từ avatar.js). */
  function attachNear(wb, opts) {
    if (HIDDEN) return;
    setTimeout(function () {
      var row = wb && wb.parentNode; if (!row || !A() || !A().token()) return;
      if (row.querySelector('[data-yr-btn]')) return;
      row.insertBefore(button(opts), wb);
    }, 0);
  }
  window.YumiReview = { open: open, button: button, attachNear: attachNear };
})();
