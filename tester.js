/* 👁 TÀI KHOẢN TESTER (cô 30/12: "luôn được check các câu từ đầu đến cuối, ko cần làm từng cái như học sinh, ko bị khóa").
   Các trang bài tập chỉ nạp file này khi người đang đăng nhập là tester. Có nút "👁 Show answers": hiện đáp án của MỌI câu ngay,
   không lưu, không gửi (biến window.T_VIEW = true → save() của trang bỏ qua). "✏️ Hide answers" = tải lại trang, bài đang làm còn nguyên.
   Trang dùng khung chung (KET, PET, B2, Graduation, A1 KID, IELTS Foundation): tự nhận. Trang khác: YumiTester.button(hàm hiện đáp án). */
(function () {
  if (window.YumiTester) return;
  const has = f => { try { return !!f(); } catch (e) { return false; } };
  let b = null;
  function button(show, ready, up) { // up = cách đáy màn hình (px)
    if (b) return; b = document.createElement('button'); b.type = 'button'; b.id = 'tView'; b.textContent = '👁 Show answers'; b.hidden = !!ready;
    b.style.cssText = 'position:fixed;left:12px;bottom:' + (up || 92) + 'px;z-index:70;border:0;border-radius:999px;padding:11px 18px;font:800 16px Nunito,Figtree,system-ui,sans-serif;background:#2b2d42;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,.3);cursor:pointer';
    document.body.appendChild(b);
    document.head.insertAdjacentHTML('beforeend', '<style>body.t-view .card.summary{display:none!important}</style>'); // thẻ điểm + câu trêu: không cần khi chỉ xem đáp án
    if (ready) setInterval(() => { if (!window.T_VIEW) b.hidden = !has(ready); }, 500);
    b.onclick = () => {
      if (window.T_VIEW) { location.reload(); return; }
      const y = window.scrollY; window.T_VIEW = true; document.body.classList.add('t-view'); show(); b.textContent = '✏️ Hide answers';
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
