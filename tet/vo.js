/* Vỏ trang bao lì xì cho KET01, PET01, PIE02, IE504, IE503. Mỗi web giữ đăng nhập riêng nên trang đặt trong từng web (/KET/tet/, /PET/tet/, /B2-First/tet/, /ielts-homework/tet/); lớp lấy theo tài khoản. /tet/ chỉ để xem trước. Xem trước: ?xem=1&c=pet01 (không c = danh sách lớp). MV02 có trang riêng ở A1 KID. */
(function () {
  var V = 3, Q = new URLSearchParams(location.search), xem = Q.has('xem'), c = (Q.get('c') || '').toLowerCase(), A = window.YumiAuth;
  var L = { ket01: 'KET01', pet01: 'PET01', pie02: 'PIE02', ie504: 'IE504', ie503: 'IE503' }, TWIN = { pie01: 'pie02' };
  var add = function (u) { var s = document.createElement('script'); s.src = u; s.async = false; document.body.appendChild(s); };
  var open = function (k) { add('/tet/' + k + '/data.js?v=' + V); add('/tet/app.js?v=' + V); };
  var menu = function () { document.getElementById('app').innerHTML = '<div class="menu"><a class="btn" href="/A1-KID/tet/' + (xem ? '?xem=1' : '') + '">MV02</a>' + Object.keys(L).map(function (k) { return '<a class="btn" href="?c=' + k + (xem ? '&xem=1' : '') + '">' + L[k] + '</a>'; }).join('') + '</div>'; };
  function go() {
    if (window.IN_ZALO) return;
    if (xem) return L[c] ? open(c) : menu();
    if (!A || !A.ready()) return menu();
    var m = A.me(); if (!m) { A.require({ mascot: '/tet/ui/goat.webp', title: 'Tết Lucky Money', sub: 'Log in to open your envelopes' }).then(go); return; }
    if (String(m.user).toLowerCase() === 'thedukeofgamers') return L[c] ? open(c) : menu();
    var k = String(m.cls || '').toLowerCase().replace(/\s/g, ''); k = TWIN[k] || k;
    if (k === 'mv02') return location.replace('/A1-KID/tet/');
    if (L[k]) return open(k);
    document.getElementById('app').innerHTML = '<section class="card mid"><img class="goat" src="/tet/ui/goat.webp" alt=""><h2>Happy New Year!</h2><p>There are no envelopes for your class.</p></section>';
  }
  go();
})();
