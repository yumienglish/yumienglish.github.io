/* Yumi English – nhân vật đại diện + tủ đồ + shop + rương Exquisite (dùng chung, mỗi lớp 1 bộ nhân vật "style").
 * Nạp SAU yumi-auth.js:  <script src="/avatar/avatar.js?v=1"></script>
 * Danh mục từng bộ: /avatar/<style>/catalog.js  → gọi YumiAvatar.register(style, {w, h, items:{id:{slot,name,price,src,img,x,y,w,h,rar}}})
 *   src: 'free' (có sẵn) | 'shop' (mua bằng xu, shop đổi hàng mỗi tuần) | 'chest' (chỉ có trong rương Exquisite)
 *   img = file PNG/WebP đã cắt sát hình; x,y,w,h = vị trí trên khung gốc w×h (để chồng lớp khớp nhau).
 * API:
 *   YumiAvatar.html(outfitStr, {size, crop:'full'|'head'})  → HTML nhân vật (dùng cho bảng xếp hạng / trang chủ)
 *   YumiAvatar.ensure(opts)   → nếu em chưa có nhân vật bộ này thì mở màn Tạo nhân vật (Promise)
 *   YumiAvatar.open(opts)     → mở Tủ đồ / Shop / Rương. opts = {style, theme, tab}
 *   YumiAvatar.button(opts)   → nút "👕 Tủ đồ" để gắn vào trang chủ
 */
(function () {
  'use strict';
  var BASE = (function () { try { return new URL('.', document.currentScript.src).href; } catch (_) { return '/avatar/'; } })();
  var CATS = {}, LOADING = {};
  var SLOTS = [
    ['body', '🧑', 'Boy / Girl'], ['hair', '💇', 'Hair'], ['face', '😊', 'Face'], ['top', '👕', 'Tops'], ['bottom', '👖', 'Bottoms'], ['dress', '👗', 'Dresses'],
    ['set', '🎽', 'Outfits'], ['shoes', '👟', 'Shoes'], ['wings', '🪽', 'Wings'], ['hat', '🧢', 'Hats'], ['glasses', '🕶️', 'Glasses'],
    ['bag', '👜', 'Bags'], ['hand', '🎸', 'In hand'], ['pet', '🐾', 'Pets'], ['petacc', '🎀', 'Pet items']
  ];
  // trang trí căn phòng sau nhân vật theo bộ: [cửa sổ (góc trên phải), 2 món trên tường trái]; số sao theo độ hiếm
  var DECOR = { teen: ['✨ 🌙', '💡', '🎧'], ket: ['🪐 ✨', '🛰️', '🚀'], a1: ['☀️ 🌳', '🦉', '🌻'] };
  var STARS = { c: 1, r: 2, e: 3, x: 4 };
  // khung tính cỡ nhân vật trong tủ đồ: bỏ lề trống 2 bên (cánh / thú cưng vẫn được vẽ tràn ra ngoài)
  // bộ đầu to (A1, KET chibi) cần khung rộng hơn, không thì đầu/tay lấn sang dải nhóm bên phải
  var FIG_X = { a1: 0.05, ket: 0.1 };
  var figBox = function (cat) { var m = FIG_X[cat.dir] != null ? FIG_X[cat.dir] : 0.16; return { x: cat.w * m, y: 0, w: cat.w * (1 - 2 * m), h: cat.h }; };
  // nhóm lọc trong Shop (gộp nhiều ô cho ít nút, dễ tìm; dải dọc chỉ hiện biểu tượng) – 'new' = hàng mới tuần này
  var SHOP_CATS = [
    ['new', '🆕', 'New'], ['look', '💇', 'Hair & Face', ['hair', 'face']],
    ['clothes', '👕', 'Clothes', ['top', 'bottom', 'dress', 'set']], ['shoes', '👟', 'Shoes', ['shoes']],
    ['acc', '🧢', 'Accessories', ['hat', 'glasses', 'bag', 'hand']], ['pets', '🐾', 'Pets', ['pet', 'petacc']], ['wings', '🪽', 'Wings', ['wings']]
  ];
  // thứ tự vẽ (dưới → trên)
  var Z = ['wings', 'body', 'bottom', 'shoes', 'top', 'dress', 'set', 'bag', 'face', 'hair', 'glasses', 'hat', 'hand', 'petacc', 'pet']; // túi dưới tóc dài; đồ thú cưng (đệm, bệ, hộp quà) dưới thú cưng
  var RAR = { c: 'Common', r: 'Rare', e: 'Epic', x: 'Exquisite' };
  var RAR_THEME = {
    c: { a: '#ffe999', b: '#f5b841', glow: 'rgba(255,215,102,.65)', beam: 'rgba(255,235,160,.85)', cols: ['#ffffff', '#fff7cc', '#ffd54f', '#ffe082', '#c5e8ff'] },
    r: { a: '#93f5ff', b: '#38bdf8', glow: 'rgba(56,189,248,.75)', beam: 'rgba(125,230,255,.9)', cols: ['#ffffff', '#e0faff', '#7ef9ff', '#38bdf8', '#ffe680'] },
    e: { a: '#e9b8ff', b: '#a855f7', glow: 'rgba(179,116,255,.8)', beam: 'rgba(220,165,255,.92)', cols: ['#ffffff', '#f5d8ff', '#d88aff', '#ff79c6', '#ffe680'] },
    x: { a: '#fff3a8', b: '#ff9d2e', glow: 'rgba(255,204,64,.9)', beam: 'rgba(255,244,185,.96)', cols: ['#ffffff', '#fff7b2', '#ffd54f', '#ff7eb6', '#7ef9ff', '#d8a4ff'] }
  };
  var CHEST_SKIP = ['pet', 'petacc', 'hand']; // rương không rơi thú cưng, đệm ngồi, đồ cầm tay
  // Sự kiện (khớp AV_EVENTS trong Code.gs): đồ giới hạn thời gian
  // ltd = biểu tượng nhãn 'Limited' trên món; chest = dòng giới thiệu đồ sự kiện trong rương
  var EVENTS = [{ id: 'xmas', icon: '🎄', ltd: '❄️', name: 'Christmas Event', start: '2026-12-01', end: '2026-12-31', chest: 'Christmas items inside!', chestSub: 'Snow Queen, Ice Prince, snowflake wings…' },
    { id: 'tet', icon: '🧧', ltd: '🧧', name: 'Tết Event', start: '2027-01-02', end: '2027-02-28', chest: 'Tết items inside!', chestSub: 'Lion Dance Hero, Pastel Bow Áo Dài, Young General ponytail, firework wings…' }];
  var evById = function (id) { return EVENTS.filter(function (e) { return e.id === id; })[0] || null; };
  var todayStr = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var eventNow = function () { var t = todayStr(); return EVENTS.filter(function (e) { return e.start <= t && e.end >= t; })[0] || null; };
  var eventSoon = function () { var t = new Date(), lim = new Date(t.getTime() + 10 * 86400000); return EVENTS.filter(function (e) { return new Date(e.start + 'T00:00:00') > t && new Date(e.start + 'T00:00:00') <= lim; })[0] || null; };
  var daysTo = function (e) { return Math.max(1, Math.ceil((new Date(e.start + 'T00:00:00') - new Date()) / 86400000)); };
  var daysLeft = function (e) { return Math.max(0, Math.round((new Date(e.end + 'T23:59:59') - new Date()) / 86400000)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // 🔁 Daily review (ôn câu sai mỗi ngày): nạp /review/review.js – nút Review tự gắn cạnh nút Wardrobe
  (function () { if (window.YumiReview || document.getElementById('yr-js')) return; var s = document.createElement('script'); s.id = 'yr-js';
    s.src = BASE + '../review/review.js?v=' + (window.YUMI_RV_V || 1); document.head.appendChild(s); })();
  function register(style, cat) { CATS[style] = cat; }
  function load(style) {
    if (CATS[style]) return Promise.resolve(CATS[style]);
    if (LOADING[style]) return LOADING[style];
    LOADING[style] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = BASE + style + '/catalog.js?v=' + Math.max(window.YUMI_AV_V || 0, 11);
      s.onload = function () { if (CATS[style]) res(CATS[style]); else { delete LOADING[style]; rej(new Error('catalog')); } };
      s.onerror = function () { delete LOADING[style]; rej(new Error('catalog')); };
      document.head.appendChild(s);
    });
    return LOADING[style];
  }
  function parse(str) { // "teen:{...}" → {style, o}
    var m = /^([a-z0-9]+):(\{.*\})$/.exec(String(str || ''));
    if (!m) return null;
    try { return { style: m[1], o: JSON.parse(m[2]) }; } catch (_) { return null; }
  }
  function stringify(style, o) { return style + ':' + JSON.stringify(o); }
  /** Bỏ món xung đột: set ⟂ áo/quần/váy; váy ⟂ áo/quần. */
  function normalize(o, slot) {
    o = Object.assign({}, o);
    if (slot === 'set' && o.set) { delete o.top; delete o.bottom; delete o.dress; }
    if (slot === 'dress' && o.dress) { delete o.top; delete o.bottom; delete o.set; }
    if ((slot === 'top' || slot === 'bottom') && o[slot]) { delete o.dress; delete o.set; }
    return o;
  }
  function genderOf(cat, o) { var b = o && o.body && cat.items[o.body]; return b && b.g || ''; } // 'm' | 'f' | ''
  function fitG(it, g) { return !it.g || !g || it.g === g; }
  function variant(it, g) { var v = it.imgs && it.imgs[g]; return v ? Object.assign({}, it, v) : it; } // biểu cảm: hình riêng theo thân
  function withDefaults(cat, o) { // ô trống bắt buộc (người, mặt) → món miễn phí đầu tiên
    o = Object.assign({}, o);
    // món đã đổi ô (mũ cũ → "tóc liền mũ" ô hair, 2026-11-30): chuyển về đúng ô; mũ cũ thay cho tóc đang mặc
    Object.keys(o).forEach(function (k) { var it = cat.items[o[k]]; if (k !== 'body' && it && it.slot && it.slot !== k) { if (k === 'hat' || !o[it.slot]) o[it.slot] = o[k]; delete o[k]; } });
    ['body'].forEach(function (slot) { // mặt gốc có sẵn trong người → ô Mặt để trống = mặc định
      if (!o[slot]) { var id = Object.keys(cat.items).filter(function (k) { return cat.items[k].slot === slot && cat.items[k].src === 'free' && !cat.items[k].hide; })[0]; if (id) o[slot] = id; }
    });
    return o;
  }
  /** Vẽ nhân vật (các lớp ảnh chồng nhau theo % để co giãn theo khung). crop 'head' = chỉ phần đầu (avatar tròn). */
  function headBox(cat) { return cat.head || { x: cat.w * 0.3, y: 0, w: cat.w * 0.4, h: cat.w * 0.4 }; }
  /** Các lớp ảnh (dưới → trên) của 1 bộ đồ. */
  function layersOf(cat, o) {
    o = withDefaults(cat, o || {});
    var g = genderOf(cat, o);
    var held = o.hand && cat.items[o.hand]; // món cầm tay vẽ cả bàn tay mới → thân dùng ảnh không có bàn tay phải (tránh 2 bàn tay)
    // đồ bộ: ownShoes = có sẵn giày/ủng → không vẽ giày đang mặc; shoesOver = bộ chân trần → vẽ giày đè lên bộ
    var setIt = o.set && cat.items[o.set], order = Z.slice();
    // tóc dài: phần sau lưng (back) vẽ ngay trên thân, dưới áo/quần → áo che tóc phía sau (Linh 01/12)
    order.splice(order.indexOf('body') + 1, 0, 'hairback');
    // cat.shoesUnder (teen): giày vẽ dưới quần → ống quần phủ cổ giày
    if (cat.shoesUnder) { order = order.filter(function (s) { return s !== 'shoes'; }); order.splice(order.indexOf('bottom'), 0, 'shoes'); }
    if (setIt && setIt.shoesOver) { order = order.filter(function (s) { return s !== 'shoes'; }); order.splice(order.indexOf('set') + 1, 0, 'shoes'); }
    // hem = dòng y gấu quần dài → phần giày / cổ bốt nằm trên gấu được giấu trong ống quần; long = ảnh bốt không quả bông, dùng khi mặc quần dài; tight = legging bó → bốt mang ra ngoài (Mai 27/12)
    var legs = setIt || (o.dress && cat.items[o.dress]) || (o.bottom && cat.items[o.bottom]), boot = o.shoes && cat.items[o.shoes];
    if (legs && legs.tight && boot && boot.y < legs.hem - 40 && !legs.ownShoes) { order = order.filter(function (s) { return s !== 'shoes'; }); order.splice(order.indexOf(legs.slot) + 1, 0, 'shoes'); }
    if (setIt && setIt.hairUp) { order = order.filter(function (s) { return s !== 'hairback'; }); order.splice(order.indexOf('set') + 1, 0, 'hairback'); } // hairUp = bộ có mũ trùm: tóc dài phủ ra trước mũ
    var bareIt = [setIt, o.top && !setIt && cat.items[o.top]].filter(function (x) { return x && x.bare; })[0];
    // giày có feet = dòng y (khung gốc) mà từ đó trở xuống giày phủ kín cổ chân → ẩn bàn chân trần của thân dưới dòng này (hết lòi ngón / mép bàn chân)
    var shoeIt = o.shoes && cat.items[o.shoes] && !(setIt && setIt.ownShoes) ? cat.items[o.shoes] : null;
    if (!shoeIt && setIt && setIt.ownShoes && setIt.feet) shoeIt = setIt; // bộ có giày riêng + feet (VD Snow Queen KET) → ẩn gót/ngón chân thân lòi ra ngoài giày của bộ (Linh 22/12)
    return order.map(function (slot) {
      if (slot === 'hairback') { var hb = o.hair && cat.items[o.hair] && variant(cat.items[o.hair], g); return hb && hb.back ? Object.assign({ slot: 'hairback' }, hb.back) : null; }
      var it = o[slot] && cat.items[o[slot]];
      if (slot === 'shoes' && setIt && setIt.ownShoes) return null;
      if (it && slot === 'body' && held && held.nohand && it.nohand) it = Object.assign({}, it, { img: it.nohand });
      if (it && slot === 'body' && bareIt && it.g === bareIt.g) it = Object.assign({}, it, { img: bareIt.bare + (held && held.nohand && it.nohand ? '-nh' : '') + '.webp' }); // bộ / áo có thân riêng (Tết 2027): chỉ vẽ phần da thấy được → không lộ áo phông / vai / tay thân
      if (it && slot === 'body' && shoeIt && shoeIt.feet) it = Object.assign({}, it, { cutY: shoeIt.feet });
      if (it && slot === 'shoes' && legs && legs.hem && !legs.tight && it.y < legs.hem - 16) it = Object.assign({}, it, { cutTop: legs.hem - 16, img: it.long || it.img });
      // đệm / bệ ngồi (seat) → nâng thú cưng lên để chân đặt trên mặt đệm (~45% chiều cao đệm tính từ trên)
      var acc = o.petacc && cat.items[o.petacc];
      if (it && slot === 'pet' && acc && acc.seat) {
        var at = acc.y + acc.h * (acc.seat === 1 || !it.stand ? 0.45 : acc.seat);
        if (it.stand) { var vw = it.w * it.stand, sc = Math.min(1, acc.w * 1.12 / vw); it = Object.assign({}, it, { x: Math.max(0, acc.x + acc.w / 2 - vw * sc / 2), y: it.y + it.h * (1 - sc), w: it.w * sc, h: it.h * sc }); } // stand = thú đứng 4 chân: thu vừa mặt đệm, cả 4 chân đặt trên đệm; số = phần bề ngang ảnh có hình
        var lift = (it.y + it.h) - at; if (lift > 0) it = Object.assign({}, it, { y: it.y - lift });
      }
      return it ? variant(it, g) : null; }).filter(Boolean);
  }
  function render(cat, o, opts) {
    opts = opts || {};
    var W = cat.w, H = cat.h, box = opts.box || (opts.crop === 'head' ? headBox(cat) : { x: 0, y: 0, w: W, h: H });
    var layers = layersOf(cat, o).map(function (it) {
      // cutY: chỉ giữ phần ảnh phía trên dòng cutY (bàn chân trần nằm dưới giày)
      var mk = it.cutY ? (function (p) { var g = 'linear-gradient(to bottom,#000 ' + p + '%,transparent ' + p + '%)'; return ';-webkit-mask-image:' + g + ';mask-image:' + g; })(((it.cutY - it.y) / it.h * 100).toFixed(2)) : '';
      if (it.cutTop) mk = (function (c) { return ';-webkit-clip-path:' + c + ';clip-path:' + c; })('inset(' + ((it.cutTop - it.y) / it.h * 100).toFixed(2) + '% 0 0 0)'); // giấu phần trên gấu quần
      return '<img alt="" draggable="false" src="' + esc(BASE + cat.dir + '/' + it.img) + '" style="position:absolute;left:' + ((it.x - box.x) / box.w * 100) + '%;top:' +
        ((it.y - box.y) / box.h * 100) + '%;width:' + (it.w / box.w * 100) + '%;height:' + (it.h / box.h * 100) + '%' + mk + '">';
    }).join('');
    return '<div class="yav' + (opts.crop === 'head' ? ' yav-head' : '') + '" style="position:relative;overflow:' + (opts.box ? 'visible' : 'hidden') + ';aspect-ratio:' + box.w + '/' + box.h + ';' + (opts.size ? 'width:' + opts.size + 'px;' : 'width:100%;') + '">' + layers + '</div>';
  }
  /** HTML nhân vật từ chuỗi outfit (bảng xếp hạng). Danh mục chưa nạp → chỗ trống, nạp xong tự vẽ lại. */
  /* Đầu nhân vật (bảng xếp hạng, trang chủ): ghép các lớp thành 1 ảnh nhỏ 128px rồi nhớ lại → mỗi bạn 1 ảnh nhỏ thay vì 5–8 lớp ảnh lớn. */
  var HEAD_PX = 128, HEAD_VER = 'h19', HKEY = 'yumi-heads', HMAX = 60, HMEM = {}, HPEND = {}, IMGS = {};
  var canHead = (function () { try { var c = document.createElement('canvas'); return !!(c.getContext && c.getContext('2d')); } catch (_) { return false; } })();
  function headStore() { try { return JSON.parse(localStorage.getItem(HKEY)) || {}; } catch (_) { return {}; } }
  function headGet(k) {
    if (HMEM[k]) return HMEM[k];
    var s = headStore(); if (s[k] && s[k].u) { HMEM[k] = s[k].u; return s[k].u; }
    return null;
  }
  function headPut(k, u, onlyStore) {
    if (!onlyStore) HMEM[k] = u;
    if (!/^data:image\/webp/.test(u) || u.length > 20000) return; // chỉ lưu bản webp nhỏ (iPhone chưa xuất được webp → chỉ nhớ trong lúc mở trang)
    try { var s = headStore(); s[k] = { u: u, t: Date.now() }; var ks = Object.keys(s);
      if (ks.length > HMAX) ks.sort(function (a, b) { return s[a].t - s[b].t; }).slice(0, ks.length - HMAX).forEach(function (x) { delete s[x]; });
      localStorage.setItem(HKEY, JSON.stringify(s)); } catch (_) {}
  }
  function loadImg(src) { // giải mã ảnh ở luồng phụ (decode) → lúc vẽ canvas không bị khựng
    return IMGS[src] || (IMGS[src] = new Promise(function (res, rej) { var i = new Image(); i.decoding = 'async';
      i.onload = function () { if (i.decode) i.decode().then(function () { res(i); }, function () { res(i); }); else res(i); };
      i.onerror = function () { delete IMGS[src]; rej(new Error('img')); }; i.src = src; }));
  }
  var hq = Promise.resolve(); // ghép lần lượt từng đầu, nghỉ 1 nhịp giữa các đầu → không dồn việc làm đứng màn hình
  function nextTick() { return new Promise(function (r) { (window.requestAnimationFrame || setTimeout)(function () { setTimeout(r, 0); }); }); }
  function headUrl(cat, o) {
    var box = headBox(cat), L = layersOf(cat, o);
    return Promise.all(L.map(function (l) { return loadImg(BASE + cat.dir + '/' + l.img); })).then(function (ims) {
      var job = hq.then(nextTick).then(function () { return draw(ims); }); hq = job.catch(function () {}); return job;
    });
    function draw(ims) {
      var c = document.createElement('canvas'); c.width = c.height = HEAD_PX; var x = c.getContext('2d');
      x.imageSmoothingEnabled = true; try { x.imageSmoothingQuality = 'medium'; } catch (_) {} // 'high' chậm gấp 6 lần, ở 128px nhìn như nhau
      var kx = HEAD_PX / box.w, ky = HEAD_PX / box.h;
      ims.forEach(function (im, i) { var l = L[i]; x.drawImage(im, (l.x - box.x) * kx, (l.y - box.y) * ky, l.w * kx, l.h * ky); });
      // nén ảnh ở luồng phụ (toBlob) → hiện bằng blob URL; bản webp đổi sang chuỗi để lưu (lúc rảnh)
      if (c.toBlob && window.URL && URL.createObjectURL) return new Promise(function (res) {
        c.toBlob(function (b) {
          if (!b) { res({ show: c.toDataURL('image/png') }); return; }
          var keep = null;
          if (b.type === 'image/webp' && window.FileReader) keep = new Promise(function (r) { var f = new FileReader(); f.onload = function () { r(String(f.result)); }; f.onerror = function () { r(null); }; f.readAsDataURL(b); });
          res({ show: URL.createObjectURL(b), keep: keep });
        }, 'image/webp', 0.82);
      });
      return { show: c.toDataURL('image/png') };
    }
  }
  function headHtml(u, opts) {
    return '<div class="yav yav-head" style="position:relative;overflow:hidden;aspect-ratio:1/1;' + (opts.size ? 'width:' + opts.size + 'px;' : 'width:100%;') + '">' +
      '<img alt="" draggable="false" src="' + esc(u) + '" style="display:block;width:100%;height:100%"></div>';
  }
  function headLater(p, str, opts) { // chỗ trống → ghép xong thì thay (cùng 1 nhân vật chỉ ghép 1 lần)
    var k = HEAD_VER + '.' + (window.YUMI_AV_V || 1) + '|' + str, id = 'yav' + Math.random().toString(36).slice(2);
    var job = HPEND[k] || (HPEND[k] = load(p.style).then(function (cat) { return headUrl(cat, p.o); }).then(function (r) {
      HMEM[k] = r.show; delete HPEND[k];
      if (r.keep) r.keep.then(function (u) { if (u) headPut(k, u, true); }); else if (/^data:image\/webp/.test(r.show)) headPut(k, r.show, true);
      return r.show; },
      function (e) { delete HPEND[k]; throw e; }));
    job.then(function (u) { var el = document.getElementById(id); if (el) el.outerHTML = headHtml(u, opts); },
      function () { load(p.style).then(function (cat) { var el = document.getElementById(id); if (el) el.outerHTML = render(cat, p.o, opts); }).catch(function () {}); }); // lỗi → vẽ kiểu cũ
    return '<div id="' + id + '" class="yav yav-head" style="aspect-ratio:1/1;' + (opts.size ? 'width:' + opts.size + 'px;' : 'width:100%;') + '"></div>';
  }
  function html(str, opts) {
    var p = parse(str); if (!p) return '';
    opts = opts || {};
    if (opts.crop === 'head' && canHead) {
      var u = headGet(HEAD_VER + '.' + (window.YUMI_AV_V || 1) + '|' + str);
      return u ? headHtml(u, opts) : headLater(p, str, opts);
    }
    if (CATS[p.style]) return render(CATS[p.style], p.o, opts);
    var id = 'yav' + Math.random().toString(36).slice(2);
    load(p.style).then(function (cat) { var el = document.getElementById(id); if (el) el.outerHTML = render(cat, p.o, opts); }).catch(function () {});
    return '<div id="' + id + '" class="yav" style="aspect-ratio:1;width:100%"></div>';
  }

  /* ---------------- CSS ---------------- */
  var CSS = '' +
    // khung kiểu game thay đồ: thanh trên · căn phòng (nhân vật to, dải nhóm dọc, nút lưu nổi) · cột đồ bên phải tự cuộn
    '.yw-ov,.yw-ov *{box-sizing:border-box}' +
    '.yw-ov{position:fixed;inset:0;z-index:2147483001;background:var(--ya-bg,#120d2b);color:var(--ya-text,#fff);font-family:var(--ya-font,system-ui);overflow:hidden;' +
      '--w1:#2a2157;--w2:#4a3a86;--f1:#6d4c38;--f2:#3f2a20;--rug1:#ff7ab8;--rug2:#c2185b;--win1:#0e0a2e;--win2:#3b2a78}' +
    '.yw-st-ket{--w1:#e6f4ff;--w2:#c9e3ff;--f1:#b9c8df;--f2:#8ea2c2;--rug1:#a8d8ff;--rug2:#5aa9f0;--win1:#0b1240;--win2:#2b3a8f}' +
    '.yw-st-a1{--w1:#eef9e2;--w2:#d3eebf;--f1:#dcae7a;--f2:#b47e4c;--rug1:#ffd9a8;--rug2:#f0a35e;--win1:#7fd0ff;--win2:#d4f3ff}' +
    '.yw{--yw-lw:31%;--yw-rw:42px;position:relative;height:100%;max-width:1100px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) var(--yw-lw);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"bar bar" "zone list";overflow:hidden;' +
      'background:linear-gradient(180deg,var(--w1) 0,var(--w2) 70%,var(--f1) 70%,var(--f2) 100%)}' +
    '.yw:before{content:"";position:absolute;left:0;right:0;top:70%;height:6px;background:rgba(0,0,0,.16)}' +
    '.yw.wide{--yw-lw:58%}.yw.norail{--yw-rw:0px}' +
    // thanh trên
    '.yw-bar{grid-area:bar;position:relative;z-index:3;display:flex;align-items:center;gap:6px;padding:8px 8px 6px}' +
    '.yw-x{flex:none;border:0;background:rgba(255,255,255,.92);color:#2b2440;width:38px;height:38px;border-radius:50%;font-size:18px;font-weight:800;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.2)}' +
    '.yw-title{flex:1;margin:0;font-family:var(--ya-head,inherit);font-size:20px}' +
    '.yw-tabs{flex:1;min-width:0;display:flex;gap:5px}' +
    '.yw-tabs button{flex:1 1 auto;min-width:0;border:0;border-radius:99px;padding:8px 6px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;background:rgba(255,255,255,.9);color:#3a2f5c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,.15)}' +
    '.yw-tabs button.on{background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6));color:#fff}' +
    '.yw-coin{flex:none;font-weight:800;font-size:15px;background:#fff7dc;color:#5a3300;border:2px solid #f5a623;border-radius:99px;padding:5px 11px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.18)}' +
    // căn phòng + nhân vật
    '.yw-zone{grid-area:zone;position:relative;min-width:0;min-height:0}' +
    '.yw-win{position:absolute;top:3%;right:calc(var(--yw-rw) + 18px);width:28%;max-width:150px;aspect-ratio:6/5;border-radius:10px;border:5px solid rgba(255,255,255,.95);background:linear-gradient(var(--win1),var(--win2));display:flex;align-items:center;justify-content:center;font-size:clamp(13px,3.6vw,24px);box-shadow:0 2px 0 rgba(0,0,0,.12)}' +
    '.yw-dec{position:absolute;line-height:1;pointer-events:none;font-size:clamp(26px,7vw,46px)}.yw-dec.a{top:19%;left:5%}.yw-dec.b{top:38%;left:4%}' +
    '.yw-figwrap{position:absolute;top:4px;bottom:8px;left:0;right:calc(var(--yw-rw) + 4px);display:flex;align-items:flex-end;justify-content:center;pointer-events:none}' +
    '.yw-fig{position:relative;flex:none}.yw-fig .yav{filter:drop-shadow(0 6px 8px rgba(0,0,0,.22))}' +
    '.yw-rug{position:absolute;left:50%;bottom:0;width:min(78%,320px);height:7%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(var(--rug1),var(--rug2));opacity:.8}' +
    // dải nút nhóm dọc
    '.yw-rail{position:absolute;top:0;bottom:0;right:3px;box-sizing:border-box;width:calc(var(--yw-rw) + 7px);z-index:2;display:flex;flex-direction:column;gap:5px;overflow-y:auto;scrollbar-width:none;padding:8px 7px 10px 0}.yw-rail::-webkit-scrollbar{display:none}' +
    '.yw-rail>:first-child{margin-top:auto}.yw-rail>:last-child{margin-bottom:auto}' +
    '.yw-rail button{position:relative;flex:none;width:100%;border:0;border-radius:12px;padding:4px 1px 3px;background:rgba(255,255,255,.9);color:#3a2f5c;font:inherit;font-size:8px;font-weight:800;line-height:1.05;overflow-wrap:anywhere;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.18)}' +
    '.yw-rail button i{display:block;font-style:normal;font-size:17px;line-height:1.2;margin-bottom:1px}' +
    '.yw-rail button.on{background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6));color:#fff}' +
    '.yw-rail .yw-cn{position:absolute;top:-6px;right:-7px;margin:0;font-size:8px;padding:0 4px}' +
    '.yw-rail.ic button{padding:6px 0}.yw-rail.ic button i{font-size:19px;margin:0}' + // Shop: nút chỉ có biểu tượng
    // nút lưu nổi (góc trên trái; góc dưới trái là chỗ thú cưng)
    '.yw-save{position:absolute;left:8px;top:6px;z-index:2;border:0;border-radius:99px;padding:11px 18px;font:inherit;font-weight:800;font-size:15px;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6));box-shadow:0 4px 12px rgba(0,0,0,.28)}' +
    '.yw-save[disabled]{opacity:.55;cursor:default;box-shadow:none}' +
    // cột đồ
    '.yw-list{grid-area:list;position:relative;z-index:2;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:rgba(255,255,255,.9);color:#2b2440;padding:8px 7px 28px;border-radius:18px 0 0 0;box-shadow:-4px 0 18px rgba(0,0,0,.18)}' +
    '.yw-dark .yw-list{background:rgba(24,17,56,.92);color:#fff}' +
    '.yw-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}' +
    '.yw-it{position:relative;display:block;width:100%;border:2px solid rgba(60,40,120,.14);background:#fff;border-radius:14px;padding:5px 5px 7px;cursor:pointer;text-align:center;color:inherit;font:inherit}' +
    '.yw-dark .yw-it{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.16)}' +
    '.yw-ov .yw-r-r{border-color:#4fc3f7}.yw-ov .yw-r-e{border-color:#b388ff}.yw-ov .yw-r-x{border-color:#ffd54f;background:linear-gradient(160deg,rgba(255,213,79,.24),rgba(255,255,255,.06))}' +
    '.yw-ov .yw-it.on{border-color:var(--ya-acc,#ff2e88);box-shadow:0 0 0 3px rgba(255,46,136,.28)}' +
    '.yw-it .yw-th{aspect-ratio:1;display:flex;align-items:center;justify-content:center;overflow:hidden}' +
    '.yw-it .yw-th img{max-width:100%;max-height:100%;object-fit:contain}' +
    '.yw-it b{display:block;font-size:11.5px;line-height:1.25;margin-top:3px}' +
    '.yw-it small{display:block;font-size:10.5px;opacity:.8;margin-top:1px}' +
    '.yw-stars{display:block;font-size:10px;letter-spacing:1px;color:#ffb300;margin-top:2px}' +
    '.yw-it small.yw-ltdt{color:#e53935;opacity:1;font-weight:800}' +
    '.yw-chk{position:absolute;top:5px;right:5px;z-index:1;width:20px;height:20px;border-radius:50%;background:var(--ya-acc,#ff2e88);color:#fff;font-size:12px;font-weight:900;line-height:20px;box-shadow:0 0 0 2px #fff}' +
    '.yw-new,.yw-soon{position:absolute;top:5px;left:5px;z-index:1;color:#fff;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:99px;background:linear-gradient(135deg,#ff2e88,#ffb300)}.yw-soon{background:#e53935}' +
    '.yw-buy{display:block;margin-top:5px;border:1.5px solid #e08e0b;border-radius:10px;padding:6px 4px;font:inherit;font-weight:800;font-size:12px;cursor:pointer;background:linear-gradient(180deg,#fff3c4,#ffd24c);color:#4a2900;width:100%}' +
    '.yw-buy[disabled]{opacity:.55;cursor:default}' +
    '.yw-retry{display:inline-block;margin-top:6px;border:0;border-radius:12px;padding:8px 14px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6))}' +
    '.yw-own{display:block;margin-top:5px;font-size:11px;font-weight:800;color:#2e9d4f}.yw-dark .yw-own{color:#7ee2a0}' +
    '.yw-it.lock{cursor:default;opacity:.6}.yw-it.lock .yw-th{filter:grayscale(.5)}' +
    '.yw-cn{display:inline-block;margin-left:4px;background:linear-gradient(135deg,#ff2e88,#ffb300);color:#fff;font-size:9px;font-weight:800;padding:1px 5px;border-radius:99px;animation:yw-pulse 1.6s ease-in-out infinite}' +
    '@keyframes yw-pulse{50%{transform:scale(1.12)}}' +
    '.yw-note{font-size:11.5px;opacity:.85;margin:2px 2px 8px;line-height:1.35}.yw-vi{display:block;font-size:10.5px;opacity:.7;font-style:italic;margin-top:2px}' +
    '.yw-sec{font-size:11px;font-weight:800;opacity:.8;margin:14px 2px 6px}' +
    '.yw-ev{background:linear-gradient(135deg,#c62828,#2e7d32);color:#fff;border-radius:12px;padding:7px 9px;margin:0 0 8px;font-weight:800;font-size:12px;line-height:1.25}.yw-ev small{display:block;font-weight:600;opacity:.92;font-size:10.5px;margin-top:2px}' +
    // rương 3D phép thuật + vòng tròn ma pháp + sao lấp lánh twinkle/blink + sân khấu mở rương toàn màn hình
    '.yw-chest{text-align:center;padding:4px 2px;position:relative}' +
    '.yw-c3d-stage{position:relative;width:214px;max-width:100%;height:178px;margin:0 auto 2px;perspective:760px;overflow:visible}' +
    // vầng hào quang kép xoay ngược chiều
    '.yw-c3d-rays{position:absolute;left:50%;top:48%;width:250px;height:250px;margin:-125px 0 0 -125px;border-radius:50%;pointer-events:none;opacity:.34;transition:opacity .5s ease,transform .6s ease;' +
      'background:repeating-conic-gradient(from 0deg,rgba(255,226,120,.42) 0 8deg,transparent 8deg 22deg,rgba(192,132,252,.28) 22deg 27deg,transparent 27deg 45deg);' +
      '-webkit-mask-image:radial-gradient(circle,#000 12%,transparent 68%);mask-image:radial-gradient(circle,#000 12%,transparent 68%);animation:yw-spin 22s linear infinite}' +
    '.yw-c3d-rays:after{content:"";position:absolute;inset:14px;border-radius:50%;background:repeating-conic-gradient(from 15deg,rgba(126,249,255,.32) 0 6deg,transparent 6deg 30deg);' +
      '-webkit-mask-image:radial-gradient(circle,#000 15%,transparent 66%);mask-image:radial-gradient(circle,#000 15%,transparent 66%);animation:yw-spinr 16s linear infinite}' +
    '.yw-c3d-stage.st-shake .yw-c3d-rays,.yw-c3d-stage.st-keyin .yw-c3d-rays,.yw-c3d-stage.st-keyhold .yw-c3d-rays,.yw-c3d-stage.st-keyturn .yw-c3d-rays{opacity:.82;animation-duration:5s}' +
    '.yw-c3d-stage.st-open .yw-c3d-rays,.yw-c3d-stage.st-reveal .yw-c3d-rays{opacity:1;transform:scale(1.22);animation-duration:7s}' +
    '@keyframes yw-spin{to{transform:rotate(360deg)}}' +
    '@keyframes yw-spinr{to{transform:rotate(-360deg)}}' +
    '@keyframes yw-pop{from{transform:scale(.82);opacity:0}}' +
    // vòng tròn ma pháp 3D đặt dưới đáy rương
    '.yw-c3d-rune{position:absolute;left:50%;bottom:6px;width:184px;height:184px;margin-left:-92px;margin-bottom:-66px;pointer-events:none;transform:rotateX(73deg);transition:transform .36s ease,opacity .35s ease}' +
    '.yw-c3d-rune:before,.yw-c3d-rune:after{content:"";position:absolute;inset:0;border-radius:50%}' +
    '.yw-c3d-rune:before{border:2px dashed rgba(255,226,130,.78);box-shadow:0 0 18px rgba(255,213,79,.45),inset 0 0 24px rgba(179,136,255,.38);background:radial-gradient(circle,rgba(255,230,140,.34) 0%,rgba(168,85,247,.2) 44%,transparent 72%);animation:yw-spin 16s linear infinite}' +
    '.yw-c3d-rune:after{inset:18px;border:1.5px solid rgba(126,249,255,.68);box-shadow:0 0 14px rgba(126,249,255,.45),inset 0 0 14px rgba(255,224,130,.3);animation:yw-spinr 11s linear infinite}' +
    '.yw-c3d-stage.st-shake .yw-c3d-rune,.yw-c3d-stage.st-keyin .yw-c3d-rune,.yw-c3d-stage.st-keyhold .yw-c3d-rune,.yw-c3d-stage.st-keyturn .yw-c3d-rune{transform:rotateX(73deg) scale(1.22)}' +
    '.yw-c3d-stage.st-shake .yw-c3d-rune:before,.yw-c3d-stage.st-keyhold .yw-c3d-rune:before,.yw-c3d-stage.st-keyturn .yw-c3d-rune:before{animation-duration:3.2s;border-color:#fff2a6;box-shadow:0 0 32px rgba(255,226,115,.9),inset 0 0 34px rgba(126,249,255,.7)}' +
    '.yw-c3d-stage.st-open .yw-c3d-rune,.yw-c3d-stage.st-reveal .yw-c3d-rune{transform:rotateX(73deg) scale(1.42)}' +
    '.yw-c3d-shadow{position:absolute;left:50%;bottom:14px;width:138px;height:26px;margin-left:-69px;border-radius:50%;background:radial-gradient(rgba(16,8,44,.52),transparent 70%);transition:transform .25s}' +
    '.yw-c3d-stage.st-idle .yw-c3d-shadow{animation:yw-csh 3s ease-in-out infinite}' +
    '@keyframes yw-csh{50%{transform:scale(.84);opacity:.55}}' +
    // khối rương 3D trung tâm
    '.yw-c3d{position:absolute;left:50%;top:55%;width:142px;height:96px;margin:-48px 0 0 -71px;transform-style:preserve-3d;transform:rotateX(-14deg) rotateY(-21deg);transition:transform .28s cubic-bezier(.22,1.15,.36,1)}' +
    '.yw-c3d-stage.st-idle .yw-c3d{animation:yw-cfloat 3s ease-in-out infinite}' +
    '@keyframes yw-cfloat{0%,100%{transform:translateY(0) rotateX(-14deg) rotateY(-21deg)}50%{transform:translateY(-10px) rotateX(-10deg) rotateY(-12deg)}}' +
    '.yw-c3d-stage.st-keyin .yw-c3d,.yw-c3d-stage.st-keyhold .yw-c3d{transform:translateY(-4px) rotateX(-15deg) rotateY(-30deg)}' +
    '.yw-c3d-stage.st-keyturn .yw-c3d{transform:translateY(-5px) rotateX(-15deg) rotateY(-30deg);animation:yw-ctremble .12s ease-in-out .46s infinite}' +
    '@keyframes yw-ctremble{0%,100%{transform:translateY(-5px) scale(1.02,.98) rotateX(-15deg) rotateY(-30deg) rotateZ(0)}33%{transform:translateY(-7px) scale(.98,1.03) rotateX(-14deg) rotateY(-32deg) rotateZ(-2.8deg)}66%{transform:translateY(-4px) scale(1.03,.97) rotateX(-16deg) rotateY(-27deg) rotateZ(2.8deg)}}' +
    '.yw-c3d-stage.st-shake .yw-c3d{animation:yw-ccharge .16s ease-in-out infinite}' +
    '@keyframes yw-ccharge{0%,100%{transform:translateY(-6px) scale(1.04,.95) rotateX(-13deg) rotateY(-19deg) rotateZ(0)}25%{transform:translateY(-11px) scale(.97,1.06) rotateX(-10deg) rotateY(-27deg) rotateZ(-5deg)}55%{transform:translateY(-4px) scale(1.06,.93) rotateX(-16deg) rotateY(-11deg) rotateZ(5deg)}80%{transform:translateY(-12px) scale(.96,1.07) rotateX(-10deg) rotateY(-24deg) rotateZ(-4deg)}}' +
    '.yw-c3d-stage.st-inhale .yw-c3d{transform:translateY(6px) scale(1.12,.85) rotateX(-18deg) rotateY(-19deg);transition:transform .06s cubic-bezier(.5,0,.85,.4)}' +
    '.yw-c3d-stage.st-open .yw-c3d,.yw-c3d-stage.st-reveal .yw-c3d{transform:translateY(14px) scale(.92) rotateX(-16deg) rotateY(-18deg);transition:transform .3s cubic-bezier(.16,1.35,.32,1)}' +
    // thân rương 3D hoàng gia khảm vàng + đinh tán + khe sáng phép thuật
    '.yw-c3d-base{position:absolute;left:0;bottom:0;width:142px;height:58px;transform-style:preserve-3d}' +
    '.yw-c3d-base>i,.yw-c3d-lid>i{position:absolute;display:block;font-style:normal;backface-visibility:visible}' +
    '.yw-c3d-base .f{width:142px;height:58px;transform:translateZ(40px);border-radius:0 0 10px 10px;border:3px solid #f9d45c;box-sizing:border-box;' +
      'background:radial-gradient(circle at 9px 10px,#fff6c2 0 2px,#b56d08 2.4px,transparent 3px),radial-gradient(circle at 127px 10px,#fff6c2 0 2px,#b56d08 2.4px,transparent 3px),' +
      'radial-gradient(circle at 9px 44px,#fff6c2 0 2px,#b56d08 2.4px,transparent 3px),radial-gradient(circle at 127px 44px,#fff6c2 0 2px,#b56d08 2.4px,transparent 3px),' +
      'linear-gradient(90deg,transparent 16px,#d48a0c 16px,#fff1ad 21px,#f5b82e 26px,#9e5b04 28px,transparent 28px,transparent 108px,#d48a0c 108px,#fff1ad 113px,#f5b82e 118px,#9e5b04 120px,transparent 120px),' +
      'repeating-linear-gradient(180deg,#5b256f 0 17px,#3e164f 17px 19px,#6d2e84 19px 36px,#3a144b 36px 38px);box-shadow:inset 0 -10px 16px rgba(12,4,28,.55),inset 0 2px 6px rgba(255,235,150,.35)}' +
    '.yw-c3d-base .b{width:142px;height:58px;transform:rotateY(180deg) translateZ(40px);background:#2d103d;border:3px solid #c98a18;border-radius:0 0 10px 10px}' +
    '.yw-c3d-base .r{width:80px;height:58px;left:31px;transform:rotateY(90deg) translateZ(71px);border:3px solid #e0a624;border-radius:0 0 8px 8px;' +
      'background:radial-gradient(circle at 50% 54%,transparent 9px,#ffe794 10px,#d48a0c 14px,transparent 15.5px),repeating-linear-gradient(180deg,#481c59 0 17px,#311040 17px 19px);box-shadow:inset 0 -8px 14px rgba(0,0,0,.45)}' +
    '.yw-c3d-base .l{width:80px;height:58px;left:31px;transform:rotateY(-90deg) translateZ(71px);border:3px solid #e0a624;border-radius:0 0 8px 8px;background:repeating-linear-gradient(180deg,#512066 0 17px,#381449 17px 19px)}' +
    '.yw-c3d-base .in{width:134px;height:72px;left:4px;top:-36px;transform:rotateX(90deg) translateZ(0px);background:radial-gradient(circle,#ffffff 12%,#fff099 40%,#ff9e2c 74%,#7c3aed 100%);box-shadow:0 0 36px rgba(255,224,112,.95),0 0 60px rgba(192,132,252,.65)}' +
    // khe ánh sáng phép thuật rò rỉ giữa nắp & thân rương
    '.yw-c3d-seam{position:absolute;left:3px;right:3px;top:-4px;height:7px;border-radius:99px;background:linear-gradient(90deg,transparent,#fff6b8 20%,#ffffff 50%,#7ef9ff 80%,transparent);opacity:.48;filter:blur(1.5px);animation:yw-seam 2.2s ease-in-out infinite}' +
    '@keyframes yw-seam{0%,100%{opacity:.34;transform:scaleX(.94)}50%{opacity:.92;transform:scaleX(1.03)}}' +
    '.yw-c3d-stage.st-shake .yw-c3d-seam,.yw-c3d-stage.st-keyturn .yw-c3d-seam,.yw-c3d-stage.st-inhale .yw-c3d-seam{opacity:1;height:10px;filter:blur(2px);box-shadow:0 0 18px #fff5a8,0 0 32px #c084fc;animation:yw-seamb .22s ease-in-out infinite}' +
    '@keyframes yw-seamb{50%{opacity:.6;transform:scaleX(1.06)}}' +
    // ổ khóa pha lê lấp lánh + lỗ tra chìa khóa + chìa khóa vàng 3D đút vào & xoay
    '.yw-c3d-lock{position:absolute;left:50%;top:-14px;width:32px;height:32px;margin-left:-16px;border-radius:10px;background:linear-gradient(145deg,#fff7c7,#f7b731 52%,#a85e00);border:2px solid #fffbe0;box-shadow:0 4px 10px rgba(0,0,0,.4),0 0 16px rgba(255,213,79,.7);display:flex;align-items:center;justify-content:center;transition:box-shadow .18s}' +
    '.yw-c3d-lock:before{content:"";width:16px;height:16px;transform:rotate(45deg);border-radius:3px;background:linear-gradient(135deg,#ffffff 8%,#7ef9ff 42%,#38bdf8 72%,#7c3aed 100%);box-shadow:0 0 12px #7ef9ff,0 0 22px rgba(126,249,255,.7);animation:yw-gem 1.9s ease-in-out infinite}' +
    '.yw-c3d-lock:after{content:"";position:absolute;top:-5px;right:-4px;width:16px;height:16px;background:#fff;clip-path:polygon(50% 0%,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0% 50%,40% 40%);filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 10px #7ef9ff);animation:yw-blink 2.1s ease-in-out infinite}' +
    '.yw-c3d-kh{position:absolute;left:50%;top:50%;width:10px;height:14px;margin:-7px 0 0 -5px;z-index:2;transition:transform .58s cubic-bezier(.34,.1,.22,1.2)}' +
    '.yw-c3d-kh:before{content:"";position:absolute;left:2px;top:1px;width:6px;height:6px;border-radius:50%;background:#1b0a3d;box-shadow:0 0 0 1.2px #fff6b8,inset 0 1px 2px #000}' +
    '.yw-c3d-kh:after{content:"";position:absolute;left:3px;top:6px;width:4px;height:7px;background:#1b0a3d;clip-path:polygon(15% 0,85% 0,100% 100%,0 100%);filter:drop-shadow(0 0 1px #fff6b8)}' +
    '.yw-c3d-stage.st-keyturn .yw-c3d-kh,.yw-c3d-stage.st-inhale .yw-c3d-kh{transform:rotate(120deg)}' +
    '@keyframes yw-gem{0%,100%{filter:brightness(1)}50%{filter:brightness(1.45) drop-shadow(0 0 8px #fff)}}' +
    '@keyframes yw-blink{0%,100%{opacity:.12;transform:scale(.35) rotate(0deg)}42%{opacity:.22;transform:scale(.45) rotate(12deg)}50%{opacity:1;transform:scale(1.18) rotate(32deg)}58%{opacity:.3;transform:scale(.5) rotate(45deg)}66%{opacity:.92;transform:scale(.95) rotate(58deg)}76%{opacity:.15;transform:scale(.35) rotate(72deg)}}' +
    '.yw-c3d-stage.st-keyin .yw-c3d-lock,.yw-c3d-stage.st-keyhold .yw-c3d-lock{box-shadow:0 0 20px #fff7c2,0 0 36px #7ef9ff}' +
    '.yw-c3d-stage.st-shake .yw-c3d-lock,.yw-c3d-stage.st-keyturn .yw-c3d-lock,.yw-c3d-stage.st-inhale .yw-c3d-lock{box-shadow:0 0 26px #ffffff,0 0 46px #ffd54f,0 0 66px #7ef9ff}' +
    // chìa khóa vàng 3D cắm thẳng vào ổ khóa & xoay mở khóa
    '.yw-c3d-key-wrap{position:absolute;left:50%;top:40px;width:0;height:0;transform-style:preserve-3d;pointer-events:none;transform:translateZ(42px);visibility:hidden}' +
    '.yw-c3d-stage.st-keyin .yw-c3d-key-wrap,.yw-c3d-stage.st-keyhold .yw-c3d-key-wrap,.yw-c3d-stage.st-keyturn .yw-c3d-key-wrap,.yw-c3d-stage.st-inhale .yw-c3d-key-wrap{visibility:visible}' +
    '.yw-c3d-key{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d;transform:translateZ(68px)}' +
    '.yw-c3d-key3d{position:absolute;left:0;top:-22px;width:90px;height:44px;transform-style:preserve-3d;transform-origin:0 22px;transform:rotateY(-90deg)}' +
    '.yw-key-side{position:absolute;inset:0;display:block;backface-visibility:visible}' +
    '.yw-key-side svg{display:block;width:100%;height:100%;overflow:visible}' +
    '.yw-key-side.b{transform:translateZ(-2px)}' +
    '.yw-key-side.a{transform:translateZ(0)}' +
    '.yw-key-side.c{transform:translateZ(2px)}' +
    '.yw-key-rib{position:absolute;left:5px;top:19px;width:47px;height:6px;border-radius:3px;background:linear-gradient(90deg,#c97a08,#fff6c2 45%,#f5b82e 80%,#a85e00);transform:rotateX(90deg);backface-visibility:visible}' +
    '.yw-key-rim{position:absolute;left:54px;top:18px;width:30px;height:8px;border-radius:4px;background:linear-gradient(90deg,#f5b82e,#fff8cc 50%,#d97706);transform:rotateX(90deg);backface-visibility:visible}' +
    '.yw-c3d-stage.st-keyin .yw-c3d-key{animation:yw-keyin .72s cubic-bezier(.22,.78,.28,1) forwards}' +
    '.yw-c3d-stage.st-keyin .yw-key-side,.yw-c3d-stage.st-keyin .yw-key-rib,.yw-c3d-stage.st-keyin .yw-key-rim{animation:yw-keypop .22s ease-out both}' +
    '.yw-c3d-stage.st-keyhold .yw-c3d-key{transform:translateZ(-20px) rotateZ(0deg)}' +
    '.yw-c3d-stage.st-keyturn .yw-c3d-key{animation:yw-keyturn .64s cubic-bezier(.36,.08,.24,1.16) forwards}' +
    '.yw-c3d-stage.st-inhale .yw-c3d-key{transform:translateZ(-20px) rotateZ(120deg) scale(1.15);transition:transform .07s ease-out}' +
    '.yw-c3d-stage.st-inhale .yw-key-side,.yw-c3d-stage.st-inhale .yw-key-rib,.yw-c3d-stage.st-inhale .yw-key-rim{opacity:0;transition:opacity .07s ease-out}' +
    '@keyframes yw-keypop{from{opacity:0}to{opacity:1}}' +
    '@keyframes yw-keyin{0%{transform:translateZ(82px) rotateZ(-14deg) scale(.62)}26%{transform:translateZ(52px) rotateZ(-2deg) scale(1.04)}48%{transform:translateZ(48px) rotateZ(0deg) scale(1)}91%{transform:translateZ(-23px) rotateZ(0deg) scale(1)}100%{transform:translateZ(-20px) rotateZ(0deg) scale(1)}}' +
    '@keyframes yw-keyturn{0%{transform:translateZ(-20px) rotateZ(0deg)}20%{transform:translateZ(-20px) rotateZ(16deg)}76%{transform:translateZ(-20px) rotateZ(132deg)}90%{transform:translateZ(-20px) rotateZ(116deg)}100%{transform:translateZ(-20px) rotateZ(120deg)}}' +
    // vòng sáng phép thuật xoay theo nhịp vặn chìa khóa ngay trên ổ khóa
    '.yw-c3d-turnfx{position:absolute;left:-32px;top:-32px;width:64px;height:64px;border-radius:50%;transform:translateZ(2px) scale(.3);opacity:0;pointer-events:none}' +
    '.yw-c3d-turnfx:before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,transparent 0 175deg,rgba(126,249,255,.55) 235deg,#fff5a8 320deg,#ffffff 360deg);-webkit-mask-image:radial-gradient(circle,transparent 56%,#000 62%,#000 84%,transparent 90%);mask-image:radial-gradient(circle,transparent 56%,#000 62%,#000 84%,transparent 90%)}' +
    '.yw-c3d-turnfx:after{content:"";position:absolute;inset:12px;border-radius:50%;border:2px solid #fff7c2;box-shadow:0 0 18px #ffd54f,0 0 28px #7ef9ff}' +
    '.yw-c3d-stage.st-keyin .yw-c3d-turnfx{animation:yw-kseat .26s ease-out .54s forwards}' +
    '.yw-c3d-stage.st-keyturn .yw-c3d-turnfx{animation:yw-kturnfx .64s ease-out forwards}' +
    '@keyframes yw-kseat{0%{opacity:0;transform:translateZ(2px) scale(.35)}45%{opacity:.95;transform:translateZ(2px) scale(.92)}100%{opacity:0;transform:translateZ(2px) scale(1.25)}}' +
    '@keyframes yw-kturnfx{0%{opacity:0;transform:translateZ(2px) scale(.55) rotate(0deg)}25%{opacity:1;transform:translateZ(2px) scale(1.05) rotate(40deg)}78%{opacity:1;transform:translateZ(2px) scale(1.18) rotate(135deg)}100%{opacity:.25;transform:translateZ(2px) scale(1.45) rotate(165deg)}}' +
    // nắp rương 3D có bản lề thật phía sau
    '.yw-c3d-lid{position:absolute;left:0;top:0;width:142px;height:38px;transform-style:preserve-3d;transform-origin:50% 38px -40px;transition:transform .34s cubic-bezier(.16,1.38,.32,1)}' +
    '.yw-c3d-stage.st-open .yw-c3d-lid,.yw-c3d-stage.st-reveal .yw-c3d-lid{transform:rotateX(118deg)}' +
    '.yw-c3d-lid .lf{width:142px;height:38px;transform:translateZ(40px);border-radius:16px 16px 0 0;border:3px solid #f9d45c;border-bottom:3px solid #fff3b8;box-sizing:border-box;' +
      'background:linear-gradient(90deg,transparent 16px,#d48a0c 16px,#fff3b8 21px,#f5b82e 26px,#9e5b04 28px,transparent 28px,transparent 108px,#d48a0c 108px,#fff3b8 113px,#f5b82e 118px,#9e5b04 120px,transparent 120px),' +
      'linear-gradient(180deg,#8d42ab 0%,#672b80 58%,#4a1b61 100%);box-shadow:inset 0 4px 10px rgba(255,245,200,.3)}' +
    '.yw-c3d-lid .lb{width:142px;height:38px;transform:rotateY(180deg) translateZ(40px);background:#341247;border:3px solid #c98a18;border-radius:16px 16px 0 0}' +
    '.yw-c3d-lid .lt{width:142px;height:80px;top:-40px;transform:rotateX(90deg) translateZ(0px);border:3px solid #f9d45c;border-radius:12px;box-sizing:border-box;' +
      'background:linear-gradient(90deg,transparent 16px,#d48a0c 16px,#fff5c4 21px,#f5b82e 26px,#9e5b04 28px,transparent 28px,transparent 108px,#d48a0c 108px,#fff5c4 113px,#f5b82e 118px,#9e5b04 120px,transparent 120px),' +
      'linear-gradient(180deg,#a455c4 0%,#773594 52%,#56226e 100%)}' +
    '.yw-c3d-lid .lr{width:80px;height:38px;left:31px;transform:rotateY(90deg) translateZ(71px);border:3px solid #e0a624;border-radius:14px 14px 0 0;background:linear-gradient(180deg,#6b2d87,#421757)}' +
    '.yw-c3d-lid .ll{width:80px;height:38px;left:31px;transform:rotateY(-90deg) translateZ(71px);border:3px solid #e0a624;border-radius:14px 14px 0 0;background:linear-gradient(180deg,#773494,#4c1c63)}' +
    // cột ánh sáng phép thuật đa tầng mềm mịn (feather mask, không cạnh cứng) từ lòng rương
    '.yw-c3d-beam{position:absolute;left:50%;bottom:48px;width:210px;height:250px;margin-left:-105px;pointer-events:none;opacity:0;transform:scaleY(.18);transform-origin:50% 100%;transition:opacity .24s,transform .36s cubic-bezier(.16,1.25,.35,1);' +
      'background:linear-gradient(180deg,transparent 0%,var(--yw-beam,rgba(255,232,140,.46)) 46%,rgba(255,252,226,.95) 100%);clip-path:polygon(4% 0,96% 0,68% 100%,32% 100%);filter:blur(6px);' +
      '-webkit-mask-image:linear-gradient(180deg,transparent 0%,rgba(0,0,0,.45) 36%,#000 84%,#000 100%);mask-image:linear-gradient(180deg,transparent 0%,rgba(0,0,0,.45) 36%,#000 84%,#000 100%)}' +
    '.yw-c3d-beam:after{content:"";position:absolute;inset:24px 44px 0;background:linear-gradient(180deg,transparent 0%,rgba(255,255,255,.9) 68%,#fff 100%);clip-path:polygon(14% 0,86% 0,64% 100%,36% 100%);filter:blur(2px)}' +
    '.yw-c3d-stage.st-open .yw-c3d-beam,.yw-c3d-stage.st-reveal .yw-c3d-beam{opacity:1;transform:scaleY(1)}' +
    // sao 4 cánh lấp lánh nhấp nháy quanh rương & vật phẩm (twinkle + double-blink)
    '.yw-twks{position:absolute;inset:-14px;pointer-events:none;z-index:5}' +
    '.yw-twk{position:absolute;left:var(--x);top:var(--y);width:var(--s,16px);height:var(--s,16px);margin:calc(var(--s,16px)/-2) 0 0 calc(var(--s,16px)/-2);' +
      'background:var(--c,#fff7c2);clip-path:polygon(50% 0%,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0% 50%,40% 40%);' +
      'filter:drop-shadow(0 0 6px var(--c,#ffd54f)) drop-shadow(0 0 12px rgba(255,255,255,.8));opacity:0;animation:yw-twk var(--d,2.2s) ease-in-out var(--dl,0s) infinite}' +
    '@keyframes yw-twk{0%,100%{opacity:0;transform:scale(.18) rotate(0deg)}24%{opacity:.98;transform:scale(1.15) rotate(26deg)}36%{opacity:.18;transform:scale(.42) rotate(42deg)}48%{opacity:.88;transform:scale(.95) rotate(58deg)}68%{opacity:0;transform:scale(.15) rotate(82deg)}}' +
    '.yw-chest .yw-note{font-size:12px}' +
    '.yw-chest .yw-btns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0}' +
    '.yw-chest .yw-btns button{position:relative;overflow:hidden;border:0;border-radius:14px;padding:10px 14px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6));box-shadow:0 4px 12px rgba(0,0,0,.22)}' +
    '.yw-chest .yw-btns button[disabled]{opacity:.45;cursor:default;box-shadow:none}' +
    // sân khấu mở rương toàn màn hình (cinematic magical stage)
    '.yw-cine{position:fixed;inset:0;z-index:2147483004;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px 14px;overflow-y:auto;color:#fff;font-family:var(--ya-font,system-ui);' +
      'background:radial-gradient(ellipse at 50% 46%,#351c75 0%,#180d3d 48%,#070316 100%);animation:yw-fade .2s ease}' +
    '.yw-cine *{box-sizing:border-box}' +
    '@keyframes yw-fade{from{opacity:0}}' +
    '.yw-cine-aurora{position:fixed;inset:-20%;pointer-events:none;opacity:.55;background:radial-gradient(circle at 30% 35%,rgba(192,132,252,.36),transparent 42%),radial-gradient(circle at 72% 62%,rgba(56,189,248,.28),transparent 44%),radial-gradient(circle at 50% 50%,rgba(255,213,79,.22),transparent 48%);animation:yw-aur 8s ease-in-out infinite alternate}' +
    '@keyframes yw-aur{0%{transform:scale(1) rotate(0deg)}100%{transform:scale(1.12) rotate(9deg)}}' +
    '.yw-cine-cv{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}' +
    '.yw-cine-flash{position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(circle at 50% 50%,#ffffff 0%,rgba(255,246,188,.92) 28%,rgba(192,132,252,.45) 62%,transparent 85%)}' +
    '.yw-cine-flash.boom{animation:yw-flash .46s cubic-bezier(.15,.85,.35,1) forwards}' +
    '@keyframes yw-flash{0%{opacity:0;transform:scale(.6)}16%{opacity:1;transform:scale(1.12)}100%{opacity:0;transform:scale(1.55)}}' +
    '.yw-cine-inner{position:relative;z-index:3;width:100%;max-width:460px;display:flex;flex-direction:column;align-items:center;text-align:center}' +
    '.yw-cine-cap{font-size:15px;font-weight:800;letter-spacing:.4px;color:#fff0b3;text-shadow:0 0 18px rgba(255,213,79,.75);margin:8px 0 0;animation:yw-pulse .9s ease-in-out infinite}' +
    '.yw-cine-box{transition:transform .36s cubic-bezier(.2,1.25,.35,1),opacity .3s ease}' +
    '.yw-cine-box .yw-c3d-stage{width:270px;height:210px;transform:scale(1.16)}' +
    '.yw-cine.is-rev .yw-cine-box{transform:translateY(10px) scale(.62);margin:-28px 0 -36px;opacity:.92}' +
    // thẻ vật phẩm hiện ra với hào quang rarity + gương nhân vật mặc thử + nút Mặc luôn / Cất đi
    '.yw-cine-rev{position:relative;width:100%;max-width:420px;padding:18px 16px 16px;border-radius:26px;overflow:hidden;' +
      'background:linear-gradient(165deg,rgba(45,25,98,.86),rgba(18,10,44,.92));border:2px solid var(--yw-ra,#ffd54f);' +
      'box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 42px var(--yw-rg,rgba(255,213,79,.55)),inset 0 1px 0 rgba(255,255,255,.35);animation:yw-revpop .36s cubic-bezier(.16,1.34,.32,1)}' +
    '@keyframes yw-revpop{from{transform:translateY(38px) scale(.46);opacity:0}}' +
    '.yw-cine-rev:before{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 24%,rgba(255,255,255,.22) 48%,transparent 64%);transform:translateX(-120%);animation:yw-sheen 3.2s ease-in-out .5s infinite}' +
    '@keyframes yw-sheen{0%,55%{transform:translateX(-120%)}100%{transform:translateX(140%)}}' +
    '.yw-rev-badge{display:inline-flex;align-items:center;gap:5px;padding:4px 12px;border-radius:99px;font-size:11.5px;font-weight:900;letter-spacing:.6px;text-transform:uppercase;color:#2b1500;' +
      'background:linear-gradient(135deg,#fff8d6,var(--yw-ra,#ffd54f) 48%,var(--yw-rb,#ff9d2e));box-shadow:0 0 20px var(--yw-rg,rgba(255,213,79,.65))}' +
    '.yw-rev-stars{display:flex;justify-content:center;gap:4px;margin:7px 0 4px;font-size:17px;color:#ffd84d;text-shadow:0 0 12px rgba(255,215,79,.9)}' +
    '.yw-rev-stars span{display:inline-block;opacity:0;animation:yw-stpop .28s cubic-bezier(.2,1.6,.4,1) var(--sd,0s) forwards}' +
    '@keyframes yw-stpop{from{transform:scale(0) rotate(-40deg);opacity:0}to{transform:scale(1) rotate(0deg);opacity:1}}' +
    '.yw-rev-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:center;margin:8px 0 10px}' +
    '.yw-rev-orb{position:relative;width:146px;height:146px;margin:0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center;' +
      'background:radial-gradient(circle,rgba(255,255,255,.36) 0%,var(--yw-rg,rgba(255,213,79,.38)) 48%,rgba(255,255,255,.04) 76%);border:2px solid rgba(255,255,255,.42);box-shadow:0 0 38px var(--yw-rg,rgba(255,213,79,.6)),inset 0 0 22px rgba(255,255,255,.22)}' +
    '.yw-rev-orb:before,.yw-rev-orb:after{content:"";position:absolute;border-radius:50%;pointer-events:none}' +
    '.yw-rev-orb:before{inset:-10px;border:1.5px dashed var(--yw-ra,#ffd54f);opacity:.82;animation:yw-spin 11s linear infinite}' +
    '.yw-rev-orb:after{inset:-17px;border:1px dotted rgba(126,249,255,.6);opacity:.65;animation:yw-spinr 16s linear infinite}' +
    '.yw-rev-orb img{position:relative;z-index:2;max-width:82%;max-height:82%;object-fit:contain;filter:drop-shadow(0 8px 16px rgba(0,0,0,.45)) drop-shadow(0 0 14px var(--yw-rg,rgba(255,213,79,.65)));animation:yw-bob 2.6s ease-in-out infinite}' +
    '@keyframes yw-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}' +
    '.yw-rev-char{position:relative;height:158px;border-radius:20px;background:radial-gradient(circle at 50% 62%,rgba(255,255,255,.18),rgba(20,10,48,.58) 78%);border:1.5px solid rgba(255,255,255,.22);display:flex;align-items:flex-end;justify-content:center;padding:24px 6px 6px;overflow:hidden}' +
    '.yw-rev-char .yw-rev-fig{position:relative;z-index:2;filter:drop-shadow(0 6px 12px rgba(0,0,0,.4))}' +
    '.yw-rev-char small{position:absolute;top:6px;left:0;right:0;font-size:10px;font-weight:800;letter-spacing:.6px;color:rgba(255,240,196,.88);text-transform:uppercase}' +
    '.yw-rev-name{margin:2px 0 12px;font-size:20px;font-weight:900;color:#fff;text-shadow:0 2px 14px var(--yw-rg,rgba(255,213,79,.6))}' +
    '.yw-rev-acts{display:flex;gap:10px;justify-content:center}' +
    '.yw-rev-acts button{position:relative;overflow:hidden;flex:1;border:0;border-radius:16px;padding:12px 12px;font:inherit;font-weight:900;font-size:14.5px;cursor:pointer;transition:transform .15s}' +
    '.yw-rev-acts button:active{transform:scale(.97)}' +
    '.yw-rev-acts .yw-wear{flex:1.25;color:#3b1800;background:linear-gradient(180deg,#fff7bf,#ffd247 52%,#f59e0b);box-shadow:0 6px 22px rgba(255,195,35,.48)}' +
    '.yw-rev-acts .yw-wear:after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,.55) 50%,transparent 75%);transform:translateX(-120%);animation:yw-sheen 2.4s ease-in-out infinite}' +
    '.yw-rev-acts .yw-keep{background:rgba(255,255,255,.14);color:#fff;border:1.5px solid rgba(255,255,255,.26)}' +
    '.yw-rev-acts button .yw-vi{display:block;font-size:11px;font-weight:700;font-style:normal;opacity:.88;margin-top:1px}' +
    '@media(max-width:440px){.yw-rev-grid{gap:8px}.yw-rev-orb{width:124px;height:124px}.yw-rev-char{height:146px;padding:22px 4px 5px}.yw-cine-box .yw-c3d-stage{transform:scale(.98)}}' +
    // thông báo nhận được rương khi vào web
    '.yw-cpop{position:fixed;inset:0;z-index:2147483002;background:rgba(8,5,24,.76);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px;font-family:var(--ya-font,system-ui)}' +
    '.yw-cpop *{box-sizing:border-box}' +
    '.yw-cpop-card{position:relative;overflow:hidden;max-width:370px;width:100%;border-radius:28px;padding:18px 20px 18px;text-align:center;color:#fff;background:radial-gradient(circle at 50% 24%,#5a32b8 0%,#241454 58%,#120a2e 100%);border:2px solid #ffd866;box-shadow:0 24px 64px rgba(0,0,0,.62),0 0 46px rgba(255,213,79,.34),inset 0 1px 0 rgba(255,255,255,.32);animation:yw-pop .34s cubic-bezier(.2,1.45,.45,1)}' +
    '.yw-cpop-card:before{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 28%,rgba(255,255,255,.14) 50%,transparent 68%);transform:translateX(-120%);animation:yw-sheen 4s ease-in-out infinite}' +
    '.yw-cpop-card h3{position:relative;z-index:2;margin:6px 0 6px;font-size:19.5px;line-height:1.25;font-weight:900;color:#ffe98a;text-shadow:0 2px 14px rgba(255,190,40,.55)}' +
    '.yw-cpop-cnt{display:inline-block;margin-left:5px;padding:1px 8px;border-radius:99px;font-size:13px;vertical-align:middle;background:linear-gradient(135deg,#fff5b0,#ffb703);color:#4a2200;box-shadow:0 2px 10px rgba(255,195,35,.5)}' +
    '.yw-cpop-card p{position:relative;z-index:2;margin:0 0 14px;font-size:14.5px;line-height:1.45;opacity:.96}' +
    '.yw-cpop-card .yw-vi{display:block;font-size:13px;opacity:.84;margin-top:4px;font-style:normal;color:#e5d9ff}' +
    '.yw-cpop-card .yw-cpop-acts{position:relative;z-index:2;display:flex;gap:10px;justify-content:center}' +
    '.yw-cpop-card button{position:relative;overflow:hidden;border:0;border-radius:16px;padding:12px 16px;font:inherit;font-weight:800;font-size:15px;cursor:pointer}' +
    '.yw-cpop-card .yw-copen{flex:1.4;color:#4a2400;background:linear-gradient(180deg,#fff5b5,#ffc933 55%,#f59e0b);box-shadow:0 5px 18px rgba(255,195,35,.48)}' +
    '.yw-cpop-card .yw-copen:after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,.55) 50%,transparent 75%);transform:translateX(-120%);animation:yw-sheen 2.5s ease-in-out infinite}' +
    '.yw-cpop-card .yw-clater{flex:.8;background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.2)}' +
    '.yw-cbadge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:99px;background:#ffd54f;color:#4a2400;font-size:11px;font-weight:900;margin-left:2px;box-shadow:0 2px 6px rgba(0,0,0,.25);animation:yw-pulse 1.4s ease-in-out infinite}' +
    '.yw-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:12px;z-index:2147483002;font-weight:700;max-width:90vw;text-align:center}' +
    '.yw-cfm{position:fixed;inset:0;z-index:2147483003;background:rgba(10,8,28,.65);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:18px}' +
    '.yw-cfmb{background:#fff;color:#2b2440;border-radius:20px;max-width:340px;width:100%;padding:20px 18px 16px;text-align:center;box-shadow:0 16px 44px rgba(0,0,0,.38);animation:yw-pop .22s cubic-bezier(.2,1.4,.5,1)}' +
    '.yw-dark .yw-cfmb{background:#241c4a;color:#fff;border:1.5px solid rgba(255,255,255,.18)}' +
    '.yw-cfmb p{margin:0 0 16px;font-size:15.5px;font-weight:700;line-height:1.45}' +
    '.yw-cfmb .yw-cfma{display:flex;gap:10px;justify-content:center}' +
    '.yw-cfmb button{flex:1;border:0;border-radius:14px;padding:11px 12px;font:inherit;font-weight:800;font-size:14px;cursor:pointer}' +
    '.yw-cfmb .yw-no{background:rgba(120,110,160,.18);color:inherit}' +
    '.yw-cfmb .yw-yes{color:#fff;background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6));box-shadow:0 4px 12px rgba(0,0,0,.22)}' +
    '.yav-head{border-radius:50%}' +
    // điện thoại: tab = biểu tượng trên, chữ nhỏ dưới (trước đây chữ bị cắt thành 'Wardro…'); tab Chest rộng → hạ cửa sổ xuống dưới nút Save để không đè nhau
    '@media(max-width:720px){.yw.wide .yw-win{top:56px;right:10px;width:44%}.yw.wide .yw-dec.a{top:26%}}' +
    '@media(max-width:480px){.yw-tabs button{display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1;padding:4px 2px;font-size:16px}.yw-tabs .tl{font-size:10.5px;font-weight:800;overflow:hidden;text-overflow:clip;max-width:100%}}' +
    // máy tính: khung game đứng giữa, cột đồ rộng 2 cột
    '@media(min-width:721px){.yw{--yw-lw:360px;--yw-rw:54px;height:calc(100% - 32px);margin:16px auto;border-radius:24px;box-shadow:0 12px 40px rgba(0,0,0,.35)}.yw.wide{--yw-lw:460px}' +
      '.yw-list .yw-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.yw-it b{font-size:12.5px}.yw-rail button{font-size:9.5px}.yw-rail button i{font-size:21px}.yw-rail.ic button i{font-size:23px}' +
      '.yw-bar{padding:12px 14px 8px}.yw-tabs{flex:0 1 420px}.yw-tabs button{font-size:14.5px;padding:9px 10px}.yw-bar .yw-coin{margin-left:auto}' +
      '.yw-save{font-size:17px;padding:12px 24px;left:16px;top:10px}}';
  function injectCss() { if (document.getElementById('yw-css')) return; var s = document.createElement('style'); s.id = 'yw-css'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------------- máy chủ ---------------- */
  var A = function () { return window.YumiAuth; };
  function api(body) {
    body.token = A().token();
    return fetch(A().url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  // ví (xu, shop, đồ đã có) lần trước lưu trên máy → mở tủ đồ hiện ngay, máy chủ trả lời thì cập nhật
  function wkey(style, g) { var m = A() && A().me(); return 'yumi-wallet-' + (m && m.user) + '-' + style + '-' + (g || ''); }
  function wcached(style, g) { try { var j = JSON.parse(localStorage.getItem(wkey(style, g))); return j && j.ok ? j : null; } catch (_) { return null; } }
  function wkeep(style, g, j) { if (j && j.ok && j.shop) { try { localStorage.setItem(wkey(style, g), JSON.stringify(j)); } catch (_) {} } return j; }
  function wallet(style, g) {
    return fetch(A().url + '?action=wallet&style=' + encodeURIComponent(style) + '&g=' + encodeURIComponent(g || '') + '&token=' + encodeURIComponent(A().token()))
      .then(function (r) { return r.json(); }).then(function (j) { return wkeep(style, g, j); });
  }
  function toast(msg) { var t = document.createElement('div'); t.className = 'yw-toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function errMsg(e, fb) { var m = String(e && e.message || e || ''); return !m || /Failed to fetch|NetworkError|Load failed|JSON/i.test(m) ? (fb || 'Connection error, please try again 😢') : m; }
  function myOutfit(style) { // nhân vật bộ này (mỗi bộ teen / ket lưu riêng)
    var me = A() && A().me(); if (!me) return null;
    var p = me.outfits && me.outfits[style] ? parse(me.outfits[style]) : null;
    if (p && p.style === style) return p.o;
    p = parse(me.avatar);
    return p && p.style === style ? p.o : null;
  }
  function setMyOutfit(str) { if (A() && A().setOutfit) return A().setOutfit(str); // phiên đăng nhập riêng từng link
    try { var a = JSON.parse(localStorage.getItem('yumi-auth')); var p = parse(str);
    if (a && a.me) { a.me.avatar = str; if (p) { a.me.outfits = a.me.outfits || {}; a.me.outfits[p.style] = str; } localStorage.setItem('yumi-auth', JSON.stringify(a)); } } catch (_) {} }

  function twinkleHtml(kind) {
    var pts = kind === 'rev'
      ? [[6,14,20,'#fff9cc',1.8,0],[93,14,22,'#7ef9ff',2.2,.35],[10,80,16,'#f0abfc',2.0,.8],[91,78,18,'#ffd54f',1.7,1.1],[50,3,17,'#ffffff',1.9,.2],[24,6,12,'#7ef9ff',2.4,.65],[78,90,14,'#fff5a8',2.1,1.4],[4,48,15,'#ffd54f',2.3,.5],[96,46,14,'#ffffff',1.6,.95],[34,92,12,'#c084fc',2.5,.3]]
      : kind === 'orb'
      ? [[12,16,16,'#ffffff',1.7,0],[88,18,15,'#fff7b2',2.0,.45],[16,84,13,'#7ef9ff',1.9,.9],[86,82,16,'#ffd54f',1.6,1.25],[50,4,14,'#ffffff',2.1,.25]]
      : [[8,20,19,'#fff8c4',2.0,0],[90,18,22,'#7ef9ff',2.3,.45],[14,76,16,'#e9b8ff',1.8,.85],[87,74,18,'#ffd54f',2.1,1.25],[50,7,20,'#ffffff',1.7,.2],[26,11,13,'#ff9ed2',2.5,.7],[75,13,15,'#fff4a3',1.9,1.05],[5,48,15,'#7ef9ff',2.4,.35],[95,46,16,'#ffffff',1.6,.8],[35,84,12,'#fff8c4',2.2,1.4],[68,82,13,'#7ef9ff',2.0,.6]];
    return '<div class="yw-twks">' + pts.map(function (p) {
      return '<i class="yw-twk" style="--x:' + p[0] + '%;--y:' + p[1] + '%;--s:' + p[2] + 'px;--c:' + p[3] + ';--d:' + p[4] + 's;--dl:' + p[5] + 's"></i>';
    }).join('') + '</div>';
  }
  function keySvg(fill, stroke, hi) {
    return '<svg viewBox="0 0 90 44" aria-hidden="true">' +
      '<path d="M5 19 H51 V25 H5 Q1 22 5 19 Z M10 25 H26 V34 H21 V30 H17 V35 H11 Z" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<rect x="33" y="16" width="4.5" height="12" rx="2.2" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.2"/>' +
      '<rect x="46" y="14.5" width="5.5" height="15" rx="2.6" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.2"/>' +
      '<path d="M69 4 C79 4 87 12 87 22 C87 32 79 40 69 40 C59 40 51 32 51 22 C51 12 59 4 69 4 Z M69 11 C63 11 58 16 58 22 C58 28 63 33 69 33 C75 33 80 28 80 22 C80 16 75 11 69 11 Z" fill="' + fill + '" fill-rule="evenodd" stroke="' + stroke + '" stroke-width="1.5"/>' +
      (hi ? '<path d="M7 20.6 H49" stroke="#fffce0" stroke-width="1.6" stroke-linecap="round"/>' +
        '<path d="M69 13 L77 22 L69 31 L61 22 Z" fill="#38bdf8" stroke="#fff9cc" stroke-width="1.1"/>' +
        '<path d="M69 15.5 L74.2 22 L69 28.5 L63.8 22 Z" fill="#7ef9ff"/>' +
        '<path d="M69 18 L71.2 22 L69 26 L66.8 22 Z" fill="#ffffff"/>' : '') +
      '</svg>';
  }
  function chestHtml(state, mini) {
    var key = mini ? '' : '<div class="yw-c3d-key-wrap"><div class="yw-c3d-turnfx"></div><div class="yw-c3d-key"><div class="yw-c3d-key3d">' +
      '<span class="yw-key-side b">' + keySvg('#9a5204', '#5c2d00', false) + '</span>' +
      '<span class="yw-key-side a">' + keySvg('#f5b025', '#b45309', false) + '</span>' +
      '<span class="yw-key-side c">' + keySvg('#ffe066', '#fff8cc', true) + '</span>' +
      '<span class="yw-key-rib"></span><span class="yw-key-rim"></span></div></div></div>';
    return '<div class="yw-c3d-stage st-' + (state || 'idle') + '"' + (mini ? ' style="transform:scale(.82);margin:-10px auto -16px"' : '') + '>' +
      '<div class="yw-c3d-rays"></div><div class="yw-c3d-beam"></div><div class="yw-c3d-rune"></div><div class="yw-c3d-shadow"></div>' +
      '<div class="yw-c3d">' +
        '<div class="yw-c3d-base"><i class="in"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="f"><span class="yw-c3d-seam"></span><span class="yw-c3d-lock"><span class="yw-c3d-kh"></span></span></i></div>' +
        '<div class="yw-c3d-lid"><i class="lb"></i><i class="ll"></i><i class="lr"></i><i class="lt"></i><i class="lf"></i></div>' +
        key +
      '</div>' + twinkleHtml('chest') + '</div>';
  }
  var CHEST_AC = null;
  function chestAc() {
    var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null;
    if (!CHEST_AC || CHEST_AC.state === 'closed') CHEST_AC = new Ctx();
    if (CHEST_AC.state === 'suspended') CHEST_AC.resume();
    return CHEST_AC;
  }
  function chestSound(phase) {
    try {
      var c = chestAc(); if (!c) return;
      var t = c.currentTime;
      if (phase === 'keyin') {
        // tiếng chìa khóa lướt nhẹ + cạch kim loại khi đút sâu vào ổ khóa (khớp nhịp 0.72s)
        var w = c.createOscillator(), wg = c.createGain();
        w.type = 'sine'; w.frequency.setValueAtTime(480, t + 0.04); w.frequency.exponentialRampToValueAtTime(1020, t + 0.56);
        wg.gain.setValueAtTime(0.001, t + 0.04); wg.gain.exponentialRampToValueAtTime(0.036, t + 0.24); wg.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
        w.connect(wg); wg.connect(c.destination); w.start(t + 0.04); w.stop(t + 0.6);
        [1480, 2217.46].forEach(function (hz, i) {
          var o = c.createOscillator(), g = c.createGain(), st = t + 0.57 + i * 0.034;
          o.type = 'triangle'; o.frequency.setValueAtTime(hz, st);
          g.gain.setValueAtTime(0.001, st); g.gain.exponentialRampToValueAtTime(0.072, st + 0.008); g.gain.exponentialRampToValueAtTime(0.001, st + 0.085);
          o.connect(g); g.connect(c.destination); o.start(st); o.stop(st + 0.1);
        });
        return;
      }
      if (phase === 'keyturn') {
        // tiếng xoay chìa chậm rõ & bật lẫy ổ khóa (tick → tick → clack!) khớp nhịp 0.64s
        [[0.14, 640, 'square', 0.042, 0.045], [0.3, 880, 'square', 0.046, 0.045], [0.44, 1174.66, 'triangle', 0.08, 0.14], [0.47, 1568, 'triangle', 0.088, 0.17]].forEach(function (p) {
          var o = c.createOscillator(), g = c.createGain(), st = t + p[0];
          o.type = p[2]; o.frequency.setValueAtTime(p[1], st);
          g.gain.setValueAtTime(0.001, st); g.gain.exponentialRampToValueAtTime(p[3], st + 0.008); g.gain.exponentialRampToValueAtTime(0.001, st + p[4]);
          o.connect(g); g.connect(c.destination); o.start(st); o.stop(st + p[4] + 0.02);
        });
        var r = c.createOscillator(), rg = c.createGain();
        r.type = 'sine'; r.frequency.setValueAtTime(340, t + 0.12); r.frequency.exponentialRampToValueAtTime(920, t + 0.58);
        rg.gain.setValueAtTime(0.001, t + 0.12); rg.gain.exponentialRampToValueAtTime(0.048, t + 0.44); rg.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
        r.connect(rg); rg.connect(c.destination); r.start(t + 0.12); r.stop(t + 0.64);
        return;
      }
      // fanfare mở rương nhanh, rộn ràng + tiếng chuông sao lấp lánh (fairy-bell twinkle pings)
      [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.5, 1567.98].forEach(function (hz, i) {
        var o = c.createOscillator(), g = c.createGain(), st = t + i * 0.036;
        o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(hz, st);
        g.gain.setValueAtTime(0.001, st); g.gain.exponentialRampToValueAtTime(0.095, st + 0.014); g.gain.exponentialRampToValueAtTime(0.001, st + 0.38);
        o.connect(g); g.connect(c.destination); o.start(st); o.stop(st + 0.4);
      });
      [2093, 2637, 3135.96, 2349.32, 3520].forEach(function (hz, i) {
        var o = c.createOscillator(), g = c.createGain(), st = t + 0.22 + i * 0.06;
        o.type = 'sine'; o.frequency.setValueAtTime(hz, st);
        g.gain.setValueAtTime(0.001, st); g.gain.exponentialRampToValueAtTime(0.042, st + 0.01); g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
        o.connect(g); g.connect(c.destination); o.start(st); o.stop(st + 0.28);
      });
    } catch (_) {}
  }
  /** Động cơ hiệu ứng ánh sáng phép thuật (twinkle / blink / energy wisps / shockwave / fairy dust) chạy 60fps trên Canvas độ nét cao. */
  function createMagicFx(cv) {
    if (!cv || !cv.getContext) return { setMode: function () {}, burst: function () {}, stop: function () {} };
    var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, mode = 'ambient', alive = true, raf = 0, t = 0, flash = 0;
    var palette = ['#ffffff', '#fff7b2', '#ffd54f', '#ff7eb6', '#7ef9ff', '#d8a4ff'];
    var bgStars = [], wisps = [], sparks = [], rings = [], dust = [], orbiters = [];
    function resize() {
      W = cv.offsetWidth || window.innerWidth || 600; H = cv.offsetHeight || window.innerHeight || 600;
      cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);
    for (var i = 0; i < 74; i++) {
      bgStars.push({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 3.8, ph: Math.random() * 6.28, sp: 2.2 + Math.random() * 4.4, c: palette[i % palette.length], star: i % 5 !== 0 });
    }
    for (var j = 0; j < 28; j++) {
      dust.push({ x: Math.random() * W, y: Math.random() * H, r: 1.6 + Math.random() * 3.6, vy: -(0.24 + Math.random() * 0.58), vx: (Math.random() - 0.5) * 0.28, ph: Math.random() * 6.28, c: palette[j % palette.length] });
    }
    for (var ob = 0; ob < 8; ob++) {
      orbiters.push({ ang: (ob / 8) * Math.PI * 2, rx: 105 + (ob % 3) * 26, ry: 46 + (ob % 2) * 20, sp: (ob % 2 ? 1 : -1) * (1.2 + (ob % 3) * 0.35), sz: 2.8 + (ob % 3) * 1.1, c: palette[ob % palette.length], trail: [] });
    }
    function draw4Star(x, y, r, rot, col, a) {
      if (a <= 0.02 || r <= 0.2) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a; ctx.fillStyle = col;
      ctx.shadowColor = col; ctx.shadowBlur = r * 2.2;
      ctx.beginPath();
      for (var k = 0; k < 8; k++) { var rad = k % 2 ? r * 0.24 : r; ctx.lineTo(Math.cos(k * Math.PI / 4) * rad, Math.sin(k * Math.PI / 4) * rad); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    function spawnWisp() {
      var ang = Math.random() * Math.PI * 2, dist = Math.min(W, H) * (0.24 + Math.random() * 0.24);
      wisps.push({ ang: ang, dist: dist, vr: 0.045 + Math.random() * 0.035, pull: 5.4 + Math.random() * 4.2, sz: 2 + Math.random() * 3.2, c: palette[Math.floor(Math.random() * palette.length)], trail: [] });
    }
    function triggerBurst(cols) {
      if (cols && cols.length) palette = cols;
      mode = 'burst'; flash = 1;
      var cx = W / 2, cy = H * 0.5;
      rings.push({ x: cx, y: cy, r: 16, maxR: Math.min(W, H) * 0.52, w: 6, c: '#fff8cc', a: 1 });
      rings.push({ x: cx, y: cy, r: 6, maxR: Math.min(W, H) * 0.44, w: 4, c: palette[2] || '#c084fc', a: 0.95 });
      for (var k = 0; k < 96; k++) {
        var ang = Math.random() * Math.PI * 2, spd = (k < 36 ? 5.2 : 2.2) + Math.random() * 8.6;
        var kind = k % 3 === 0 ? 'star' : k % 3 === 1 ? 'comet' : 'orb';
        sparks.push({ x: cx + (Math.random() - 0.5) * 26, y: cy + (Math.random() - 0.5) * 18, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - (kind === 'orb' ? 1.8 : 2.4),
          sz: kind === 'star' ? (4 + Math.random() * 7) : kind === 'orb' ? (3 + Math.random() * 6) : (2 + Math.random() * 3.5),
          c: palette[k % palette.length], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.14,
          life: 1, dec: kind === 'orb' ? (0.006 + Math.random() * 0.006) : (0.008 + Math.random() * 0.008),
          blink: 7 + Math.random() * 10, ph: Math.random() * 6.28, kind: kind, trail: [] });
      }
    }
    function step() {
      if (!alive || !document.body.contains(cv)) return;
      t += 0.016;
      ctx.clearRect(0, 0, W, H);
      var cx = W / 2, cy = H * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // 1. bầu trời sao 4 cánh lấp lánh nhấp nháy sắc nét (crisp magical twinkle / blink)
      for (var i = 0; i < bgStars.length; i++) {
        var s = bgStars[i], tw = Math.pow(0.5 + 0.5 * Math.sin(t * s.sp + s.ph), 3.4);
        if (s.star) {
          draw4Star(s.x, s.y, s.r * (0.65 + tw * 1.9), t * 0.45 + s.ph, s.c, 0.1 + tw * 0.9);
          if (tw > 0.72) draw4Star(s.x, s.y, s.r * 1.3 * tw, t * 0.45 + s.ph + 0.785, '#ffffff', (tw - 0.72) * 3.1);
        } else {
          var bg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.2);
          bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.4, s.c); bg.addColorStop(1, 'transparent');
          ctx.globalAlpha = 0.1 + tw * 0.78; ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 2.2, 0, 6.28); ctx.fill();
        }
      }
      // 2. bụi tiên bokeh phát sáng bay lên dịu nhẹ
      for (var d = 0; d < dust.length; d++) {
        var p = dust[d]; p.y += p.vy; p.x += p.vx + Math.sin(t * 1.4 + p.ph) * 0.28;
        if (p.y < -12) { p.y = H + 12; p.x = Math.random() * W; }
        var da = 0.16 + 0.64 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.6 + p.ph), 2.2);
        var dg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.1);
        dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.42, p.c); dg.addColorStop(1, 'transparent');
        ctx.globalAlpha = da; ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.1, 0, 6.28); ctx.fill();
      }
      // 2b. 8 đốm sáng tiên xoay quỹ đạo quanh rương/vật phẩm (magical orbiting fairy pearls)
      var oScale = mode === 'reveal' ? 1.45 : mode === 'charge' ? 0.92 : 1.1;
      for (var oi = 0; oi < orbiters.length; oi++) {
        var o = orbiters[oi]; o.ang += o.sp * (mode === 'charge' ? 0.055 : 0.018);
        var ox = cx + Math.cos(o.ang) * o.rx * oScale, oy = cy + Math.sin(o.ang) * o.ry * oScale;
        o.trail.push([ox, oy]); if (o.trail.length > 8) o.trail.shift();
        for (var oti = 1; oti < o.trail.length; oti++) {
          ctx.globalAlpha = (oti / o.trail.length) * 0.52; ctx.strokeStyle = o.c; ctx.lineWidth = o.sz * (oti / o.trail.length) * 0.85;
          ctx.beginPath(); ctx.moveTo(o.trail[oti - 1][0], o.trail[oti - 1][1]); ctx.lineTo(o.trail[oti][0], o.trail[oti][1]); ctx.stroke();
        }
        var obl = 0.45 + 0.55 * Math.abs(Math.sin(t * 6.5 + oi));
        draw4Star(ox, oy, o.sz * (1.2 + obl * 1.1), t * 2 + oi, '#ffffff', 0.9 * obl);
      }
      // 3. pha tụ năng lượng: dải sáng xoắn hút vào ổ khóa rương + tia chớp nháy
      if (mode === 'charge') {
        if (wisps.length < 44) { spawnWisp(); spawnWisp(); }
        for (var w = wisps.length - 1; w >= 0; w--) {
          var wp = wisps[w]; wp.ang += wp.vr; wp.dist -= wp.pull; wp.pull += 0.22;
          var wx = cx + Math.cos(wp.ang) * wp.dist, wy = cy + Math.sin(wp.ang) * wp.dist * 0.78;
          wp.trail.push([wx, wy]); if (wp.trail.length > 9) wp.trail.shift();
          for (var ti = 1; ti < wp.trail.length; ti++) {
            ctx.globalAlpha = (ti / wp.trail.length) * 0.75; ctx.strokeStyle = wp.c; ctx.lineWidth = wp.sz * (ti / wp.trail.length);
            ctx.beginPath(); ctx.moveTo(wp.trail[ti - 1][0], wp.trail[ti - 1][1]); ctx.lineTo(wp.trail[ti][0], wp.trail[ti][1]); ctx.stroke();
          }
          draw4Star(wx, wy, wp.sz * 1.6, t * 4, '#ffffff', 0.9);
          if (wp.dist < 16) wisps.splice(w, 1);
        }
        if (Math.random() < 0.45) {
          var bx = cx + (Math.random() - 0.5) * 165, by = cy + (Math.random() - 0.5) * 120;
          draw4Star(bx, by, 5 + Math.random() * 8, Math.random() * 3, palette[Math.floor(Math.random() * palette.length)], 0.95);
        }
      }
      // 4. sóng xung kích & tia chớp chữ thập anamorphic khi bật nắp
      for (var ri = rings.length - 1; ri >= 0; ri--) {
        var rg = rings[ri]; rg.r += (rg.maxR - rg.r) * 0.17 + 5.5; rg.a -= 0.036;
        if (rg.a <= 0) { rings.splice(ri, 1); continue; }
        ctx.save(); ctx.globalAlpha = rg.a; ctx.strokeStyle = rg.c; ctx.lineWidth = rg.w * rg.a + 1;
        ctx.shadowColor = rg.c; ctx.shadowBlur = 22;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, 6.28); ctx.stroke(); ctx.restore();
      }
      if (flash > 0.02) {
        var fw = Math.min(W, H) * (0.68 * flash + 0.18), fh = 18 * flash + 3;
        ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = flash;
        var g1 = ctx.createLinearGradient(-fw, 0, fw, 0);
        g1.addColorStop(0, 'transparent'); g1.addColorStop(0.5, '#ffffff'); g1.addColorStop(1, 'transparent');
        ctx.fillStyle = g1; ctx.fillRect(-fw, -fh / 2, fw * 2, fh);
        var g2 = ctx.createLinearGradient(0, -fw * 0.72, 0, fw * 0.72);
        g2.addColorStop(0, 'transparent'); g2.addColorStop(0.5, '#fff6b8'); g2.addColorStop(1, 'transparent');
        ctx.fillStyle = g2; ctx.fillRect(-fh / 2, -fw * 0.72, fh, fw * 1.44);
        ctx.restore();
        flash *= 0.86;
      }
      // 5. mưa sao băng, sao 4 cánh nhấp nháy & đom đóm phép thuật
      if (mode === 'reveal' && sparks.length < 34 && Math.random() < 0.32) {
        var rx = cx + (Math.random() - 0.5) * Math.min(W * 0.82, 420), ry = cy + (Math.random() - 0.5) * 320;
        sparks.push({ x: rx, y: ry, vx: (Math.random() - 0.5) * 0.5, vy: -(0.35 + Math.random() * 0.8),
          sz: 4 + Math.random() * 7.5, c: palette[Math.floor(Math.random() * palette.length)], rot: Math.random() * 3, vr: 0.04,
          life: 1, dec: 0.014, blink: 9 + Math.random() * 8, ph: Math.random() * 6.28, kind: 'star', trail: [] });
      }
      for (var si = sparks.length - 1; si >= 0; si--) {
        var sp = sparks[si];
        sp.x += sp.vx; sp.y += sp.vy;
        if (sp.kind === 'comet') { sp.vy += 0.11; sp.vx *= 0.985; sp.trail.push([sp.x, sp.y]); if (sp.trail.length > 7) sp.trail.shift(); }
        else if (sp.kind === 'star') { sp.vx *= 0.965; sp.vy *= 0.965; sp.vy -= 0.015; }
        else { sp.vx *= 0.975; sp.vy *= 0.975; sp.vy -= 0.025; }
        sp.rot += sp.vr; sp.life -= sp.dec;
        if (sp.life <= 0) { sparks.splice(si, 1); continue; }
        var bl = 0.32 + 0.68 * Math.abs(Math.sin(t * sp.blink + sp.ph));
        if (sp.kind === 'star') {
          draw4Star(sp.x, sp.y, sp.sz * (0.55 + bl * 0.65), sp.rot, sp.c, sp.life * bl);
        } else if (sp.kind === 'comet') {
          for (var ci = 1; ci < sp.trail.length; ci++) {
            ctx.globalAlpha = sp.life * (ci / sp.trail.length) * 0.78; ctx.strokeStyle = sp.c; ctx.lineWidth = sp.sz * (ci / sp.trail.length);
            ctx.beginPath(); ctx.moveTo(sp.trail[ci - 1][0], sp.trail[ci - 1][1]); ctx.lineTo(sp.trail[ci][0], sp.trail[ci][1]); ctx.stroke();
          }
          draw4Star(sp.x, sp.y, sp.sz * 1.4, sp.rot, '#ffffff', sp.life);
        } else {
          var grd = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.sz * 2.1);
          grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.35, sp.c); grd.addColorStop(1, 'transparent');
          ctx.globalAlpha = sp.life * bl * 0.9; ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.sz * 2.1, 0, 6.28); ctx.fill();
        }
      }
      ctx.restore();
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return {
      setMode: function (m) { mode = m; },
      burst: triggerBurst,
      stop: function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); }
    };
  }
  function paintChestBadge(n) {
    [].forEach.call(document.querySelectorAll('[data-yw-btn]'), function (b) {
      var old = b.querySelector('.yw-cbadge'); if (old) old.remove();
      if (n > 0) { var sp = document.createElement('span'); sp.className = 'yw-cbadge'; sp.textContent = '🎁' + (n > 1 ? n : ''); b.appendChild(sp); }
    });
  }

  /* ---------------- Tủ đồ / Shop / Rương ---------------- */
  function open(opts) {
    opts = opts || {};
    var style = opts.style || 'teen', creating = !!opts.create;
    injectCss();
    return load(style).then(function (cat) {
      return new Promise(function (resolve) {
        var ov = document.createElement('div'); ov.className = 'yw-ov yw-st-' + (DECOR[style] ? style : 'teen');
        var th = opts.theme || {};
        ['bg', 'text', 'acc', 'acc2', 'font', 'head'].forEach(function (k) { if (th[k]) ov.style.setProperty('--ya-' + k, th[k]); });
        ov.classList.add(th.bg && !th.dark ? 'yw-light' : 'yw-dark'); // trang nền sáng / tối
        document.body.appendChild(ov);
        try { document.documentElement.style.overflow = 'hidden'; } catch (_) {}
        var W = null, tab = creating ? 'wardrobe' : (opts.tab || 'wardrobe'), slot = creating ? 'body' : 'hair', busy = false, got = null, beforeOpen = null, shopCat = '', loadErr = false, reqId = 0, cineEl = null, cineFx = null, cineTimer = 0;
        function closeCine() { if (cineTimer) { clearTimeout(cineTimer); cineTimer = 0; } if (cineFx) { cineFx.stop(); cineFx = null; } if (cineEl) { cineEl.remove(); cineEl = null; } }
        var saved = myOutfit(style) || {}, cur = withDefaults(cat, saved);
        var G = function () { return genderOf(cat, cur); };
        W = creating ? null : wcached(style, G()); // hiện ngay bản lần trước
        // đổi thân (Boy/Girl) → bỏ đồ khác giới, mặc đồ cơ bản của giới mới cho ô trống (lúc tạo: thay hết)
        var applyBody = function (all) {
          var g = G(); Object.keys(cur).forEach(function (s) { var it = cat.items[cur[s]]; if (s !== 'body' && (!it || it.hide || !fitG(it, g))) delete cur[s]; });
          var d = cat.defaults && cat.defaults[cur.body]; if (d) Object.keys(d).forEach(function (k) { if (all || !cur[k]) cur[k] = d[k]; });
          cur = normalize(cur, 'top');
        };
        if (creating || (cur.body && cat.items[cur.body] && cat.items[cur.body].hide)) { if (!cur.body || cat.items[cur.body].hide) cur.body = withDefaults(cat, {}).body; applyBody(true); }
        var items = function (f) { return Object.keys(cat.items).filter(function (id) { return f(cat.items[id], id); }); };
        var hasEv = function (e) { return !!e && items(function (it) { return it.ev === e.id; }).length > 0; }; // bộ này có đồ của sự kiện đó không
        var vis = function (it) { return !it.hide && (it.slot === 'body' || fitG(it, G())); }; // Boy/Girl luôn chọn được
        var owns = function (id) { var it = cat.items[id]; return vis(it) && (it.src === 'free' || (W && W.owned.indexOf(id) >= 0)); };
        var thumb = function (it) { it = variant(it, G()); return '<div class="yw-th"><img loading="lazy" alt="" src="' + esc(BASE + cat.dir + '/' + (it.thumb || it.img)) + '"></div>'; };
        var refetch = function () {
          var id = ++reqId, g0 = G(); loadErr = false;
          return wallet(style, g0).then(function (j) {
            if (id !== reqId) return;
            if (j && j.ok) { W = j; loadErr = false; draw(); }
            else if (j && j.auth) { A().authFailed({}).then(function () { refetch(); }); }
            else { loadErr = true; draw(); }
          }).catch(function () { if (id === reqId) { loadErr = true; draw(); } });
        };
        var base = function () { return withDefaults(cat, saved); };
        var mineNow = function (id) { var it = cat.items[id]; return !!it && !it.hide && (it.slot === 'body' || fitG(it, G())) && (it.src === 'free' || !!(W && W.owned.indexOf(id) >= 0)); };
        var notMine = function () { return Object.keys(cur).filter(function (s) { return cur[s] && !mineNow(cur[s]); }); }; // ô đang mặc thử đồ chưa mua
        // cởi món ở ô này → trả lại món đã lưu hợp giới tính (nếu có), không thì trả đồ mặc định của thân hiện tại
        var CLOTHES = ['top', 'bottom', 'dress', 'set'];
        var takeOff = function (s) {
          var b = base(), d = cat.defaults && cat.defaults[cur.body] || {}, off = cur[s]; delete cur[s];
          if (b[s] && b[s] !== off && mineNow(b[s])) cur[s] = b[s];
          else if (d[s] && d[s] !== off && mineNow(d[s])) cur[s] = d[s];
          if (CLOTHES.indexOf(s) >= 0 && !CLOTHES.some(function (k) { return cur[k]; })) {
            CLOTHES.forEach(function (k) { if (b[k] && mineNow(b[k])) cur[k] = b[k]; });
            if (!CLOTHES.some(function (k) { return cur[k]; })) CLOTHES.forEach(function (k) { if (d[k] && mineNow(d[k])) cur[k] = d[k]; });
          }
          cur = normalize(cur, cur.set ? 'set' : cur.dress ? 'dress' : 'top');
        };
        var lastView = '';
        var view = function () { return tab + '|' + (tab === 'wardrobe' ? slot : tab === 'shop' ? shopCat : ''); };
        // cỡ nhân vật: vừa khít chiều cao hoặc chiều rộng phần căn phòng
        function fit() {
          var z = ov.querySelector('.yw-figwrap'), f = ov.querySelector('.yw-fig'); if (!z || !f) return;
          var b = figBox(cat), w = Math.min(z.clientWidth, z.clientHeight * b.w / b.h); f.style.width = Math.max(80, Math.floor(w)) + 'px';
        }
        function askConfirm(msg, okText) {
          return new Promise(function (res) {
            var old = ov.querySelector('.yw-cfm'); if (old) old.remove();
            var d = document.createElement('div'); d.className = 'yw-cfm'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
            d.innerHTML = '<div class="yw-cfmb"><p>' + esc(msg) + '</p><div class="yw-cfma">' +
              '<button type="button" class="yw-no">Cancel</button>' +
              '<button type="button" class="yw-yes">' + esc(okText || 'OK') + '</button></div></div>';
            var done = function (v) { d.remove(); res(v); };
            d.onclick = function (e) { if (e.target === d) done(false); };
            d.querySelector('.yw-no').onclick = function () { done(false); };
            d.querySelector('.yw-yes').onclick = function () { done(true); };
            ov.appendChild(d);
            d.querySelector('.yw-yes').focus();
          });
        }
        function onKey(e) {
          if (e.key !== 'Escape') return;
          var c = ov.querySelector('.yw-cfm .yw-no'); if (c) { c.click(); return; }
          if (cineEl) { if (!busy) { var kp = cineEl.querySelector('[data-ckeep]'); if (kp) kp.click(); } return; }
          if (!creating && !busy) { var x = ov.querySelector('[data-x]'); if (x) x.click(); }
        }
        window.addEventListener('resize', fit);
        document.addEventListener('keydown', onKey);
        function close(v) { closeCine(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', onKey); ov.remove(); try { document.documentElement.style.overflow = ''; } catch (_) {} resolve(v); }
        function draw() {
          var dirty = JSON.stringify(cur) !== JSON.stringify(base());
          var oldList = ov.querySelector('.yw-list'), oldRail = ov.querySelector('.yw-rail');
          var keepList = oldList && lastView === view() ? oldList.scrollTop : 0, keepRail = oldRail && lastView.split('|')[0] === tab ? oldRail.scrollTop : 0;
          var d = DECOR[style] || DECOR.teen, rail = '', body = '';
          var stars = function (it) { return '<span class="yw-stars">' + new Array((STARS[it.rar] || 1) + 1).join('★') + '</span>'; };
          var chk = function (id) { return cur[cat.items[id].slot] === id ? '<span class="yw-chk">✔</span>' : ''; };
          var dm = function (s) { return esc(s.slice(8) + '/' + s.slice(5, 7)); };
          if (tab === 'wardrobe') {
            var slots = SLOTS.filter(function (s) { return items(function (it, id) { return it.slot === s[0] && (owns(id) || creating && it.src === 'free' && vis(it)); }).length; });
            if (!slots.some(function (s) { return s[0] === slot; }) && slots[0]) slot = slots[0][0];
            rail = slots.map(function (s) { return '<button data-s="' + s[0] + '"' + (s[0] === slot ? ' class="on"' : '') + '><i>' + s[1] + '</i>' + s[2] + '</button>'; }).join('');
            var mine = items(function (it, id) { return it.slot === slot && owns(id); });
            var opt = slot !== 'body' && slot !== 'hair';
            body = (creating ? '<p class="yw-note">Pick your starter look! Do homework to earn 🪙 and buy more.<span class="yw-vi">Chọn đồ cơ bản. Làm bài tập kiếm xu để mua thêm đồ nhé!</span></p>' : '') +
              '<div class="yw-grid">' + (opt ? '<button class="yw-it' + (!cur[slot] ? ' on' : '') + '" data-eq=""><div class="yw-th" style="font-size:34px">' + (slot === 'face' ? '🙂' : '🚫') + '</div><b>' + (slot === 'face' ? 'Default' : 'Take off') + '</b></button>' : '') +
              mine.map(function (id) { var it = cat.items[id];
                return '<button class="yw-it yw-r-' + (it.rar || 'c') + (cur[slot] === id ? ' on' : '') + '" data-eq="' + id + '">' + chk(id) + thumb(it) + '<b>' + esc(it.name) + '</b>' + (slot === 'body' ? '' : stars(it)) + '</button>'; }).join('') + '</div>';
          } else if (tab === 'shop') {
            if (!W) body = loadErr ? '<p class="yw-note">Couldn’t load the shop 😢<br><button type="button" class="yw-retry" data-retry>🔄 Try again</button></p>' : '<p class="yw-note">Loading the shop…</p>';
            else {
              var fresh = W.fresh || [], ev = hasEv(W.event) ? W.event : null;
              var soon = !ev && eventSoon(); if (!hasEv(soon)) soon = null; // bộ nhân vật không có đồ sự kiện (vd A1) → không hiện
              var all = W.shop.filter(function (id) { return cat.items[id] && vis(cat.items[id]); })
                .sort(function (a, b) { var ea = !!cat.items[a].ev, eb = !!cat.items[b].ev; return (eb - ea) || (fresh.indexOf(b) >= 0) - (fresh.indexOf(a) >= 0) || cat.items[a].price - cat.items[b].price; });
              // nhóm lọc (dải dọc): chỉ hiện nhóm có hàng; nhóm có đồ mới tuần này → chữ NEW
              var inCat = function (c, id) { return c[0] === 'new' ? fresh.indexOf(id) >= 0 : c[3].indexOf(cat.items[id].slot) >= 0; };
              var cats = SHOP_CATS.filter(function (c) { return all.some(function (id) { return inCat(c, id); }); });
              if (!cats.some(function (c) { return c[0] === shopCat; })) shopCat = cats[0] ? cats[0][0] : 'new'; // mở Shop: vào nhóm New (nếu có hàng mới), không thì nhóm đầu
              var curCat = cats.filter(function (c) { return c[0] === shopCat; })[0] || SHOP_CATS[0];
              var list = all.filter(function (id) { return inCat(curCat, id); });
              rail = cats.map(function (c) {
                var n = all.filter(function (id) { return inCat(c, id); }).length, nn = all.filter(function (id) { return inCat(c, id) && fresh.indexOf(id) >= 0; }).length;
                return '<button data-c="' + c[0] + '" title="' + c[2] + '" aria-label="' + c[2] + '"' + (c[0] === shopCat ? ' class="on"' : '') + '><i>' + c[1] + '</i>' +
                  (c[0] === 'new' ? '<span class="yw-cn">' + n + '</span>' : nn ? '<span class="yw-cn">NEW</span>' : '') + '</button>'; }).join('');
              if (ev) body += '<div class="yw-ev">' + (evById(ev.id) || { icon: '✨' }).icon + ' ' + esc(ev.name) + '<small>Limited items · ends in ' + daysLeft(ev) + ' day' + (daysLeft(ev) === 1 ? '' : 's') + '!</small></div>';
              else if (soon) body += '<div class="yw-ev">' + soon.icon + ' ' + esc(soon.name) + ' in ' + daysTo(soon) + ' day' + (daysTo(soon) === 1 ? '' : 's') + '!<small>Save your coins! 🪙</small></div>';
              // chạm thẻ = mặc thử ngay (mọi món, kể cả chưa đủ xu); chạm lần nữa = cởi ra
              body += '<div class="yw-grid">' + list.map(function (id) {
                var it = cat.items[id], have = W.owned.indexOf(id) >= 0, can = W.coins >= it.price;
                var foot = have ? '<span class="yw-own">✔ Owned</span>'
                  : can ? '<button class="yw-buy" data-buy="' + id + '" ' + (busy ? 'disabled' : '') + '>🪙 Buy ' + it.price + '</button>'
                  : '<button class="yw-buy" disabled>🔒 ' + it.price + '</button>';
                return '<div class="yw-it yw-r-' + (it.rar || 'c') + (cur[it.slot] === id ? ' on' : '') + '" data-try="' + id + '">' + (fresh.indexOf(id) >= 0 ? '<span class="yw-new">NEW</span>' : '') + chk(id) +
                  thumb(it) + '<b>' + esc(it.name) + '</b>' + stars(it) + (it.ev ? '<small class="yw-ltdt">' + ((evById(it.ev) || {}).ltd || '✨') + ' Limited</small>' : '') + foot + '</div>';
              }).join('') + '</div>' + (list.length ? '' : '<p class="yw-note">Nothing here yet. New items arrive every Monday!</p>');
              if (soon) { // đồ sự kiện sắp mở: xếp cuối danh sách, theo nhóm đang chọn (nhóm New thì không hiện)
                var peek = shopCat === 'new' ? [] : items(function (it) { return it.ev === soon.id && vis(it) && curCat[3].indexOf(it.slot) >= 0; });
                if (peek.length) body += '<p class="yw-sec">' + soon.icon + ' Coming ' + dm(soon.start) + '</p><div class="yw-grid">' + peek.map(function (id) { var it = cat.items[id];
                  return '<div class="yw-it lock yw-r-' + (it.rar || 'c') + '"><span class="yw-soon">SOON</span>' + thumb(it) + '<b>' + esc(it.name) + '</b><small>' + (it.src === 'chest' ? '💎 Chest' : '🪙 ' + it.price) + '</small></div>'; }).join('') + '</div>';
              }
            }
          } else {
            var okSlot = function (it) { return CHEST_SKIP.indexOf(it.slot) < 0 && vis(it) && !(it.rel && it.rel > todayStr()) && !(it.end && it.end < todayStr()); };
            var canDrop = function (id) { return (W && W.tester) || !(W && W.owned.indexOf(id) >= 0); };
            var exqLeft = items(function (it, id) { return it.src === 'chest' && okSlot(it) && canDrop(id); }).length;
            var freeLeft = items(function (it, id) { return (it.src === 'chest' || it.src === 'shop') && okSlot(it) && canDrop(id); }).length;
            if (W && hasEv(W.event)) { var EV = evById(W.event.id) || { icon: '✨', chest: 'Limited items inside!', chestSub: '' };
              body += '<div class="yw-ev">' + EV.icon + ' ' + esc(EV.chest) + '<small>' + esc(EV.chestSub ? EV.chestSub + ' ' : '') + 'until ' + dm(W.event.end) + '</small></div>'; }
            body += '<div class="yw-chest">' + chestHtml('idle') +
              (!W && loadErr ? '<p class="yw-note">Couldn’t load your wallet 😢<br><button type="button" class="yw-retry" data-retry>🔄 Try again</button></p>' : '') +
              '<p class="yw-note">Open a Reward Chest to win a random outfit item you don’t own yet! ' + freeLeft + ' item' + (freeLeft === 1 ? '' : 's') + ' available.<span class="yw-vi">Mở rương để nhận ngẫu nhiên 1 món đồ em chưa có (trang phục, tóc, giày, cánh…).</span></p>' +
              '<div class="yw-btns"><button data-chest="free" ' + (busy || !W || !W.freeChests || !freeLeft ? 'disabled' : '') + '>🎁 Open free chest (' + (W ? W.freeChests : 0) + ')</button>' +
              '<button data-chest="coins" ' + (busy || !W || W.coins < W.chestPrice || !exqLeft ? 'disabled' : '') + '>💎 ' + (W ? W.chestPrice : 600) + ' coins</button></div>' +
              '<p class="yw-note">Free chests: 1 for every 5 lessons, and 1 for every 3 lessons that are 100% right on the first try.<span class="yw-vi">Rương tặng: cứ 5 bài tập → 1 rương, cứ 3 bài đúng hết ngay lần 1 → 1 rương.</span></p>' +
              '</div>';
          }
          var tabs = [['wardrobe', '👕', 'Wardrobe'], ['shop', '🛍️', 'Shop'], ['chest', '💎', 'Chest']].map(function (t) {
            return '<button data-t="' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '<span class="tl"> ' + t[2] + '</span></button>'; }).join('');
          ov.innerHTML = '<div class="yw' + (tab === 'chest' ? ' wide' : '') + (rail ? '' : ' norail') + '"><div class="yw-bar">' +
            (creating ? '<h2 class="yw-title">✨ Create your character</h2>' : '<button class="yw-x" data-x aria-label="Close">✕</button><div class="yw-tabs">' + tabs + '</div><span class="yw-coin">🪙 ' + (W ? W.coins : '…') + '</span>') + '</div>' +
            '<div class="yw-zone"><div class="yw-win">' + d[0] + '</div><span class="yw-dec a">' + d[1] + '</span><span class="yw-dec b">' + d[2] + '</span>' +
            '<div class="yw-figwrap"><div class="yw-rug"></div><div class="yw-fig">' + render(cat, cur, { box: figBox(cat) }) + '</div></div>' +
            (rail ? '<div class="yw-rail' + (tab === 'shop' ? ' ic' : '') + '">' + rail + '</div>' : '') +
            '<button class="yw-save" data-save ' + (dirty || creating ? '' : 'disabled') + '>' + (creating ? 'Done, let’s play! 🚀' : '💾 Save') + '</button></div>' +
            '<div class="yw-list">' + body + '</div></div>';
          fit();
          var nl = ov.querySelector('.yw-list'), nr = ov.querySelector('.yw-rail');
          if (nl) nl.scrollTop = keepList; if (nr) nr.scrollTop = keepRail;
          lastView = view();
          bind();
        }
        function bind() {
          var q = function (s) { return [].slice.call(ov.querySelectorAll(s)); };
          q('[data-retry]').forEach(function (b) { b.onclick = function () { if (busy) return; loadErr = false; draw(); refetch(); }; });
          q('[data-x]').forEach(function (b) { b.onclick = function () {
            if (busy) return;
            if (JSON.stringify(cur) !== JSON.stringify(base())) { askConfirm('You haven’t saved your character. Leave anyway?', 'Leave').then(function (ok) { if (ok) close(); }); return; }
            close();
          }; });
          q('[data-t]').forEach(function (b) { b.onclick = function () { if (busy) return; tab = b.dataset.t; got = null; draw(); }; });
          q('[data-s]').forEach(function (b) { b.onclick = function () { if (busy) return; slot = b.dataset.s; draw(); }; });
          q('[data-c]').forEach(function (b) { b.onclick = function () { if (busy) return; shopCat = b.dataset.c; draw(); }; });
          q('[data-eq]').forEach(function (b) { b.onclick = function () { if (busy) return; var id = b.dataset.eq; if (id) { cur[slot] = id; cur = normalize(cur, slot); } else delete cur[slot];
            // chọn Boy/Girl → bỏ đồ khác giới + đồ cơ bản của giới mới (lúc tạo: thay hết), shop/rương theo giới mới
            if (slot === 'body' && id) { applyBody(creating); if (!creating) { W = wcached(style, G()); refetch(); } }
            draw(); }; });
          q('[data-try]').forEach(function (b) { b.onclick = function (e) {
            if (busy || e.target.closest('[data-buy]')) return;
            var id = b.dataset.try, it = cat.items[id];
            if (cur[it.slot] === id) { takeOff(it.slot); if (it.slot === 'hair' && !cur.hair) cur.hair = id; } // tóc không để trống
            else { cur[it.slot] = id; cur = normalize(cur, it.slot); }
            draw(); }; });
          q('[data-buy]').forEach(function (b) { b.onclick = function (e) {
            e.stopPropagation(); if (busy) return;
            var id = b.dataset.buy, it = cat.items[id], reqG = G();
            askConfirm('Buy "' + it.name + '" for ' + it.price + ' coins?', '🪙 Buy ' + it.price).then(function (ok) {
              if (!ok || busy) return;
              busy = true; draw();
              api({ action: 'buy', style: style, item: id, g: reqG }).then(function (j) {
                if (j.auth) return A().authFailed({}).then(function () { busy = false; draw(); });
                if (!j.ok) throw new Error(j.error); W = wkeep(style, reqG, j); cur[it.slot] = id; cur = normalize(cur, it.slot);
                if (A() && A().clearCache) A().clearCache();
                toast('🎉 You got ' + it.name + '! Don’t forget to tap Save');
              }).catch(function (e) { toast(errMsg(e)); }).then(function () { busy = false; draw(); });
            });
          }; });
          q('[data-chest]').forEach(function (b) { b.onclick = function () {
            if (busy) return;
            var pay = b.dataset.chest, reqG = G();
            var go = function () {
              if (busy) return;
              busy = true; got = null; beforeOpen = Object.assign({}, cur);
              closeCine();
              // Sân khấu mở rương phép thuật toàn màn hình (nhanh hơn + đút chìa khóa 3D vào ổ khóa & xoay mở → bật nắp + mưa sao → hiện vật phẩm)
              cineEl = document.createElement('div'); cineEl.className = 'yw-cine';
              cineEl.setAttribute('role', 'dialog'); cineEl.setAttribute('aria-modal', 'true');
              cineEl.innerHTML = '<div class="yw-cine-aurora"></div><canvas class="yw-cine-cv"></canvas><div class="yw-cine-flash"></div>' +
                '<div class="yw-cine-inner"><div class="yw-cine-box">' + chestHtml('keyin') + '</div>' +
                '<p class="yw-cine-cap">🔑 Unlocking chest…</p><div class="yw-cine-rev-slot"></div></div>';
              document.body.appendChild(cineEl);
              cineFx = createMagicFx(cineEl.querySelector('.yw-cine-cv'));
              cineFx.setMode('charge');
              chestSound('keyin');
              var t0 = Date.now();
              // Hồi 1: đút chìa khóa vào ổ (0–720ms) → chờ máy chủ phản hồi (tối đa 950ms khi chìa đã cắm phát sáng) rồi mới xoay chìa (600ms) để ngay sau tiếng clack là bật nắp luôn, không phải rung chờ lâu
              var keySeated = false, turnStarted = false, turnDoneAt = 0, onKeySeated = null;
              function beginTurn() {
                if (turnStarted || !cineEl) return;
                turnStarted = true;
                if (cineTimer) { clearTimeout(cineTimer); cineTimer = 0; }
                turnDoneAt = Date.now() + 600;
                var stEl = cineEl.querySelector('.yw-c3d-stage'), cap = cineEl.querySelector('.yw-cine-cap');
                if (stEl) { stEl.classList.remove('st-keyin', 'st-keyhold'); stEl.classList.add('st-keyturn'); }
                if (cap) cap.textContent = '✨ Turning the key…';
                chestSound('keyturn');
              }
              cineTimer = setTimeout(function () {
                cineTimer = 0; keySeated = true;
                if (!cineEl) return;
                if (onKeySeated) { beginTurn(); onKeySeated(); return; }
                var stEl = cineEl.querySelector('.yw-c3d-stage');
                if (stEl) { stEl.classList.remove('st-keyin'); stEl.classList.add('st-keyhold'); }
                cineTimer = setTimeout(beginTurn, 950);
              }, 720);
              api({ action: 'chest', style: style, pay: pay, g: reqG }).then(function (j) {
                if (!cineEl) return;
                if (j.auth) { closeCine(); busy = false; return A().authFailed({}).then(function () { draw(); }); }
                if (!j.ok) throw new Error(j.error);
                var it = cat.items[j.got], rt = RAR_THEME[it && it.rar || 'c'] || RAR_THEME.c;
                // Máy chủ trả về xong → xoay chìa (nếu chưa xoay) rồi mở nắp ngay ~150ms sau tiếng clack
                var waitTurn = function () {
                  if (!keySeated) return new Promise(function (r) { onKeySeated = r; }).then(function () {
                    return new Promise(function (r) { setTimeout(r, Math.max(0, turnDoneAt - Date.now())); });
                  });
                  if (!turnStarted) beginTurn();
                  return new Promise(function (r) { setTimeout(r, Math.max(0, turnDoneAt - Date.now())); });
                };
                return waitTurn().then(function () {
                  if (!cineEl) return;
                  var stEl = cineEl.querySelector('.yw-c3d-stage'), cap = cineEl.querySelector('.yw-cine-cap');
                  if (stEl) { stEl.classList.remove('st-keyin', 'st-keyhold', 'st-keyturn', 'st-shake'); stEl.classList.add('st-inhale'); }
                  if (cap) cap.textContent = '✨ Opening…';
                  return new Promise(function (r) { setTimeout(r, 50); });
                }).then(function () {
                  if (!cineEl) return;
                  W = wkeep(style, reqG, j); got = j.got; paintChestBadge(W.freeChests || 0);
                  if (A() && A().clearCache) A().clearCache();
                  cineEl.style.setProperty('--yw-ra', rt.a);
                  cineEl.style.setProperty('--yw-rb', rt.b);
                  cineEl.style.setProperty('--yw-rg', rt.glow);
                  cineEl.style.setProperty('--yw-beam', rt.beam);
                  var stEl = cineEl.querySelector('.yw-c3d-stage'), fl = cineEl.querySelector('.yw-cine-flash'), cap = cineEl.querySelector('.yw-cine-cap');
                  if (stEl) { stEl.classList.remove('st-idle', 'st-keyin', 'st-keyhold', 'st-keyturn', 'st-shake', 'st-inhale'); stEl.classList.add('st-open'); }
                  if (fl) fl.classList.add('boom');
                  if (cap) cap.style.display = 'none';
                  if (cineFx) cineFx.burst(rt.cols);
                  chestSound('burst');
                  return new Promise(function (r) { setTimeout(r, 340); });
                }).then(function () {
                  if (!cineEl) return;
                  if (!it) { closeCine(); busy = false; toast('👑 You won a new item! Reload the page to wear it.'); draw(); return; }
                  cur[it.slot] = j.got; cur = normalize(cur, it.slot);
                  cineEl.classList.add('is-rev');
                  if (cineFx) cineFx.setMode('reveal');
                  var vIt = variant(it, G()), fb = figBox(cat), figW = Math.min(104, Math.floor(114 * fb.w / fb.h));
                  var nSt = STARS[it.rar] || 1, stHtml = '';
                  for (var k = 0; k < nSt; k++) stHtml += '<span style="--sd:' + (0.06 + k * 0.06).toFixed(2) + 's">★</span>';
                  var slotEl = cineEl.querySelector('.yw-cine-rev-slot');
                  slotEl.innerHTML = '<div class="yw-cine-rev">' + twinkleHtml('rev') +
                    '<span class="yw-rev-badge">✦ ' + esc(RAR[it.rar] || 'Reward') + ' ✦</span>' +
                    '<div class="yw-rev-stars">' + stHtml + '</div>' +
                    '<div class="yw-rev-grid">' +
                      '<div class="yw-rev-orb">' + twinkleHtml('orb') + '<img alt="" src="' + esc(BASE + cat.dir + '/' + (vIt.thumb || vIt.img)) + '"></div>' +
                      '<div class="yw-rev-char"><small>Preview</small><div class="yw-rev-fig" style="width:' + figW + 'px">' + render(cat, cur, { box: fb }) + '</div></div>' +
                    '</div>' +
                    '<div class="yw-rev-name">👑 ' + esc(it.name) + '</div>' +
                    '<div class="yw-rev-acts">' +
                      '<button type="button" class="yw-wear" data-cwear>✨ Wear now<span class="yw-vi">Mặc luôn</span></button>' +
                      '<button type="button" class="yw-keep" data-ckeep>🎒 Keep<span class="yw-vi">Cất đi</span></button>' +
                    '</div></div>';
                  busy = false;
                  draw();
                  slotEl.querySelector('[data-cwear]').onclick = function () {
                    if (busy || !got) return;
                    var wb = this; busy = true; wb.disabled = true; wb.innerHTML = '✨ Saving…';
                    api({ action: 'outfit', style: style, outfit: Object.assign({}, cur) }).then(function (oj) {
                      if (oj.auth) { closeCine(); busy = false; return A().authFailed({}).then(function () { draw(); }); }
                      if (!oj.ok) throw new Error(oj.error);
                      saved = parse(oj.outfit).o; cur = withDefaults(cat, saved); setMyOutfit(oj.outfit);
                      if (A() && A().clearCache) A().clearCache();
                      got = null; beforeOpen = null; busy = false; closeCine();
                      toast('✨ Now wearing ' + it.name + '!');
                      draw();
                      if (opts.onSave) opts.onSave(oj.outfit);
                    }).catch(function (e) { busy = false; wb.disabled = false; wb.innerHTML = '✨ Wear now<span class="yw-vi">Mặc luôn</span>'; toast(errMsg(e, 'Couldn’t save, please try again')); });
                  };
                  slotEl.querySelector('[data-ckeep]').onclick = function () {
                    if (busy) return;
                    if (beforeOpen) { cur = beforeOpen; beforeOpen = null; }
                    got = null; closeCine();
                    toast('🎒 Saved to your Wardrobe! (Đã cất vào tủ đồ)');
                    draw();
                  };
                });
              }).catch(function (e) { closeCine(); beforeOpen = null; busy = false; toast(errMsg(e)); draw(); });
            };
            if (pay === 'coins') askConfirm('Open an Exquisite Chest for ' + W.chestPrice + ' coins?', '💎 Open').then(function (ok) { if (ok) go(); });
            else go();
          }; });
          q('[data-save]').forEach(function (b) { b.onclick = function () {
            if (busy) return;
            if (!creating) {
              var nm = notMine();
              if (nm.length) {
                nm.forEach(takeOff); draw();
                if (JSON.stringify(cur) === JSON.stringify(base())) { toast('🛍️ Buy try-on items first to save them!'); return; }
              }
            }
            busy = true;
            var sb = ov.querySelector('[data-save]'); if (sb) { sb.disabled = true; sb.textContent = '…'; }
            var o = Object.assign({}, cur);
            api({ action: 'outfit', style: style, outfit: o }).then(function (j) {
              if (j.auth) return A().authFailed({}).then(function () { busy = false; draw(); });
              if (!j.ok) throw new Error(j.error);
              saved = parse(j.outfit).o; cur = withDefaults(cat, saved); setMyOutfit(j.outfit);
              if (A() && A().clearCache) A().clearCache();
              toast('✅ Character saved!');
              busy = false;
              if (creating) close(j.outfit); else draw();
              if (opts.onSave) opts.onSave(j.outfit);
            }).catch(function (e) { busy = false; toast(errMsg(e, 'Couldn’t save, please try again')); draw(); });
          }; });
        }
        draw();
        if (!creating) refetch();
      });
    });
  }
  /** Kiểm tra rương miễn phí khi học sinh vào web → hiện thông báo & bấm Open nhảy thẳng sang tab Chest. */
  function checkChestNotice(opts) {
    opts = opts || {};
    var style = opts.style || 'teen', me = A() && A().me();
    if (!me || !A().token() || window.IN_ZALO) return Promise.resolve(false);
    injectCss();
    return load(style).then(function (cat) {
      var o = myOutfit(style) || {}, g = genderOf(cat, o);
      return wallet(style, g).then(function (j) {
        if (!j || !j.ok) return false;
        paintChestBadge(j.freeChests || 0);
        if (!j.freeChests || j.tester) return false; // tester (cô): không hiện thông báo rương khi vào web
        var hasPool = Object.keys(cat.items).some(function (id) {
          var it = cat.items[id];
          return !it.hide && (it.src === 'chest' || it.src === 'shop') && CHEST_SKIP.indexOf(it.slot) < 0 && fitG(it, g) &&
            !(it.rel && it.rel > todayStr()) && !(it.end && it.end < todayStr()) && (j.tester || j.owned.indexOf(id) < 0);
        });
        if (!hasPool) return false;
        var sk = 'yw-cnotice-' + me.user;
        try { if (!opts.force && sessionStorage.getItem(sk) === String(j.freeChests)) return false; } catch (_) {}
        if (document.querySelector('.yw-cpop, .yw-ov')) return false;
        return new Promise(function (res) {
          var pop = document.createElement('div'); pop.className = 'yw-cpop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
          var cnt = j.freeChests > 1 ? '<span class="yw-cpop-cnt">×' + j.freeChests + '</span>' : '';
          pop.innerHTML = '<div class="yw-cpop-card">' + twinkleHtml('rev') + chestHtml('idle', true) +
            '<h3>🎉 You got a Reward Chest!' + cnt + '</h3>' +
            '<p>You earned a free chest after completing 5 lessons!<span class="yw-vi">Bạn đã nhận được rương quà sau 5 bài tập!</span></p>' +
            '<div class="yw-cpop-acts"><button type="button" class="yw-clater">Later</button><button type="button" class="yw-copen">🎁 Open</button></div></div>';
          var mark = function () { try { sessionStorage.setItem(sk, String(j.freeChests)); } catch (_) {} };
          pop.querySelector('.yw-clater').onclick = function () { mark(); pop.remove(); res(false); };
          pop.onclick = function (e) { if (e.target === pop) { mark(); pop.remove(); res(false); } };
          pop.querySelector('.yw-copen').onclick = function () {
            mark(); pop.remove();
            open(Object.assign({}, opts, { tab: 'chest' })).then(function () { res(true); }, function () { res(false); });
          };
          document.body.appendChild(pop);
        });
      });
    }).catch(function () { return false; });
  }
  /** Lần đầu: chưa có nhân vật bộ này → bắt tạo (chỉ đồ miễn phí). Đã có → kiểm tra rương quà 5 bài tập. */
  function ensure(opts) {
    opts = opts || {};
    var style = opts.style || 'teen';
    if (!A() || !A().me()) return Promise.resolve(null);
    var o = myOutfit(style);
    if (!o) return open(Object.assign({}, opts, { create: true })).then(function (v) { if (v) checkChestNotice(opts); return v; });
    return load(style).then(function (cat) {
      var b = cat.items[o.body];
      if (!b || b.hide) return open(Object.assign({}, opts, { create: true })).then(function (v) { if (v) checkChestNotice(opts); return v; });
      checkChestNotice(opts);
      return null;
    });
  }
  function button(opts) {
    injectCss();
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ya-trophy'; b.style.background = 'linear-gradient(135deg,#7c4dff,#ff2e88)';
    var ev = opts && opts.style === 'a1' ? null : eventNow(); b.setAttribute('data-yw-btn', '1'); b._ywOpts = opts || {};
    b.innerHTML = (ev ? ev.icon : '👕') + ' <span>' + esc((opts && opts.label) || 'Wardrobe') + '</span>';
    b.onclick = function () { open(opts).catch(function () { toast('Couldn’t open Wardrobe 😢 Check your connection'); }); };
    var rv = function (n) { if (window.YumiReview) window.YumiReview.attachNear(b, opts); else if (n < 40) setTimeout(function () { rv(n + 1); }, 150); };
    rv(0);
    return b;
  }
  /** Mini game xong 1 lượt → +5 xu (máy chủ giới hạn 3 lượt/ngày). */
  function gamePlayed(name) {
    if (!A() || !A().token()) return Promise.resolve(null);
    return api({ action: 'game', game: name || '' }).then(function (j) { if (j && j.added) toast('🪙 +' + j.added + ' coins (mini game)'); return j; }).catch(function () { return null; });
  }
  /** Ảnh sản phẩm của 1 món (cho "nhà bạn"): Promise<{url, name, rar} | null> */
  function itemThumb(style, id, g) {
    return load(style).then(function (cat) { var it = cat.items[id]; if (!it || it.slot === 'body') return null; it = variant(it, g);
      return { url: BASE + cat.dir + '/' + (it.thumb || it.img), name: it.name, rar: it.rar || 'c' }; }).catch(function () { return null; });
  }
  window.YumiAvatar = { itemThumb: itemThumb, register: register, load: load, html: html, render: render, open: open, ensure: ensure, checkChest: checkChestNotice, button: button, gamePlayed: gamePlayed, parse: parse, SLOTS: SLOTS };
})();
