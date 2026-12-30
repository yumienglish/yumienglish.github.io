/* 👁 TÀI KHOẢN TESTER (cô 30/12: "luôn được check các câu từ đầu đến cuối, ko cần làm từng cái như học sinh, ko bị khóa").
   Các trang bài tập chỉ nạp file này khi người đang đăng nhập là tester. Có nút "👁 Show answers": hiện đáp án của MỌI câu ngay,
   không lưu, không gửi (biến window.T_VIEW = true → save() của trang bỏ qua). "✏️ Hide answers" = tải lại trang, bài đang làm còn nguyên.
   Trang dùng khung chung (KET, PET, B2, Graduation, A1 KID, IELTS Foundation): tự nhận. Trang khác: YumiTester.button(hàm hiện đáp án). */
(function () {
  if (window.YumiTester) return;
  const has = f => { try { return !!f(); } catch (e) { return false; } };
  let b = null;
  /* cô 30/12: nút nổi che chữ → nút nằm TRONG thanh có sẵn của trang: đề IELTS = thanh trên cạnh ☰, trang bài tập = thanh dưới cạnh Submit.
     Thanh dưới đang ẩn (đang sửa lần 2, đã xong) thì hiện lại, chỉ có nút này. Trang không có thanh nào: nút nổi như cũ, cách đáy `up` px. */
  function button(show, ready, up) {
    if (b) return; b = document.createElement('button'); b.type = 'button'; b.id = 'tView';
    const $ = q => document.querySelector(q), menu = $('.ebar .menu'), bar = menu ? null : $('#bar .bar-in') && $('#bar');
    const label = () => { const s = innerWidth < 600, t = window.T_VIEW ? (s ? '✏️ Hide' : '✏️ Hide answers') : s ? '👁 Answers' : '👁 Show answers'; if (b.textContent !== t) b.textContent = t; }; label();
    b.style.cssText = 'flex:none;white-space:nowrap;border:0;border-radius:999px;font:800 ' + (menu ? '14px' : '16px') + ' Nunito,Figtree,system-ui,sans-serif;background:#2b2d42;color:#fff;cursor:pointer;padding:' + (menu ? '6px 14px;margin:0 8px' : '11px 18px')
      + (menu || bar ? '' : ';position:fixed;left:12px;bottom:' + (up || 92) + 'px;z-index:70;box-shadow:0 4px 12px rgba(0,0,0,.3)');
    if (menu) { menu.style.cssText += ';display:flex;align-items:center'; menu.prepend(b); } else if (bar) { const s = $('#bar #submitBtn'); s && s.parentNode === $('#bar .bar-in') ? s.before(b) : $('#bar .bar-in').append(b); } else document.body.appendChild(b);
    document.head.insertAdjacentHTML('beforeend', '<style>body.t-view .card.summary{display:none!important}' // thẻ điểm + câu trêu: không cần khi chỉ xem đáp án
      + 'body.t-bar #bar.bar{display:block!important}body.t-bar #bar .bar-in{justify-content:flex-end}body.t-bar #bar .bar-in>:not(#tView){display:none!important}</style>');
    const sync = () => {
      const on = !!window.T_VIEW || !ready || has(ready); b.style.display = on ? '' : 'none'; label();
      if (bar) document.body.classList.toggle('t-bar', on && bar.hidden);
    };
    sync(); setInterval(sync, 500);
    b.onclick = () => {
      if (window.T_VIEW) { location.reload(); return; }
      const y = window.scrollY; window.T_VIEW = true; document.body.classList.add('t-view'); show(); label(); sync();
      window.scrollTo(0, y); setTimeout(() => window.scrollTo(0, y), 120);
    };
  }
  window.YumiTester = { button };
  const copy = o => JSON.parse(JSON.stringify(o)), now = () => new Date().toISOString();
  /* câu tester đã Check ở chế độ từng câu trước đây → mở khoá lại */
  function unlock() {
    const Q = ['ql', 'qok', 'qv', 'qa1', 'qx', 'qr', 'qs', 'qbest']; if (!Q.some(k => k in S)) return false;
    Q.forEach(k => delete S[k]); return true;
  }
  if (has(() => typeof S === 'object' && S && 'phase' in S && typeof gradeNow === 'function')) { // KET, PET, B2, Graduation
    if (S.phase === 'work' && unlock()) { save(); paintAll(); }
    button(() => { const c = copy(S); if (c.phase !== 'done') { c.r1 = Object.assign({ at: now(), leaves: 0 }, gradeNow()); c.r2 = null; c.phase = 'done'; c.sent1 = true; } S = c; paintAll(); },
      () => S.phase !== 'done' && !!document.querySelector('#work') && !document.querySelector('#work').hidden);
  } else if (has(() => typeof S === 'object' && S && 'submitted' in S && typeof grade === 'function')) { // A1 KID, IELTS Foundation
    if (!S.submitted && unlock()) { save(); paintAll(); }
    button(() => { const c = copy(S); c.submitted = true; c.sent = c.sent2 = true; c.submittedAt = c.submittedAt || now(); c.r1 = c.r1 || snap(grade()); c.done = true; S = c; render(); },
      () => !!S.startedAt && !S.done && !!document.querySelector('#work') && !document.querySelector('#work').hidden);
  }
})();
