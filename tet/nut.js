/* 🧧 Thẻ "Tết Lucky Money" ở trang chủ các web bài tập. Chỉ 6 lớp có bao lì xì, chỉ từ 1/2 tới hết 14/2/2027 (tài khoản thử thấy ngay). Gắn: <script src="/tet/nut.js?v=1"></script> sau /yumi-auth.js */
(function () {
  'use strict';
  var A = window.YumiAuth, C = { mv02: 'a1kid-tet-', ket01: 'tet-ket01-', pet01: 'tet-pet01-', pie02: 'tet-pie02-', pie01: 'tet-pie02-', ie504: 'tet-ie504-', ie503: 'tet-ie503-' }, el = null;
  if (!A || window.IN_ZALO) return;
  var from = Date.parse('2027-02-01T00:00:00+07:00'), to = Date.parse('2027-02-15T00:00:00+07:00');
  function who() { var m = A.me && A.me(); if (!m) return ''; if (String(m.user).toLowerCase() === 'thedukeofgamers') return 'test'; var k = String(m.cls || '').toLowerCase().replace(/\s/g, ''), n = Date.now(); return C[k] && n >= from && n < to ? k : ''; }
  function home() { var h = document.getElementById('home'); if (h) return !h.hidden; var b = document.getElementById('back'); if (b) return b.hidden; var q = new URLSearchParams(location.search); return !q.has('w') && !q.has('sua') && !q.has('week'); } // các web: nút về trang chủ ẩn = đang ở trang chủ
  function tick() {
    var k = who(), app = document.getElementById('app') || document.querySelector('main'); if (!app) return;
    if (!k || !home()) { if (el) { el.remove(); el = null; } return; }
    if (el && el.isConnected) return;
    var n = 0; for (var i = 1; i <= 6; i++) { try { if (JSON.parse(localStorage.getItem(C[k] + i) || '{}').done) n++; } catch (e) {} }
    el = document.createElement('a'); el.id = 'tetCard'; el.href = '/' + (location.pathname.split('/')[1] || '') + '/tet/'; // mỗi web giữ đăng nhập riêng → mở trang bao trong chính web đó
    el.style.cssText = 'display:flex;align-items:center;gap:14px;box-sizing:border-box;width:calc(100% - 24px);max-width:760px;margin:14px auto;padding:10px 18px;border-radius:22px;text-decoration:none;color:#ffe9a8;background:linear-gradient(120deg,#d32418,#a8150e);border:4px solid #f0bd45;box-shadow:0 6px 18px rgba(140,20,10,.35);font-family:inherit;position:relative;z-index:5;text-align:left';
    el.innerHTML = '<img src="/tet/ui/env1.webp" alt="" style="height:84px;flex:none"><span style="flex:1"><b style="display:block;font-size:24px;line-height:1.2;color:#ffe08a">Tết Lucky Money</b><span style="display:block;font-size:17px;color:#fff4d9">' + (n ? n + ' of 6 envelopes opened' : 'Open 6 envelopes. More envelopes = more lucky money!') + '</span></span><b style="background:#ffcf3f;color:#8c1a0e;border-radius:14px;padding:10px 18px;font-size:19px;white-space:nowrap">' + (n ? 'Go on' : 'Open') + '</b>';
    app.parentNode.insertBefore(el, app);
    el.style.marginBottom = Math.max(14, 14 - (parseFloat(getComputedStyle(app).marginTop) || 0)) + 'px'; // web có khung kéo lên đè đầu trang thì chừa thêm chỗ
  }
  tick(); setInterval(tick, 800);
})();
