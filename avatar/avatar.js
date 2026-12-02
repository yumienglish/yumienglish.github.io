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
  var CHEST_SKIP = ['pet', 'petacc', 'hand']; // rương không rơi thú cưng, đệm ngồi, đồ cầm tay
  // Sự kiện (khớp AV_EVENTS trong Code.gs): đồ giới hạn thời gian
  var EVENTS = [{ id: 'xmas', icon: '🎄', name: 'Christmas Event', start: '2026-12-01', end: '2026-12-31' }];
  var todayStr = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var eventNow = function () { var t = todayStr(); return EVENTS.filter(function (e) { return e.start <= t && e.end >= t; })[0] || null; };
  var eventSoon = function () { var t = new Date(), lim = new Date(t.getTime() + 10 * 86400000); return EVENTS.filter(function (e) { return new Date(e.start + 'T00:00:00') > t && new Date(e.start + 'T00:00:00') <= lim; })[0] || null; };
  var daysTo = function (e) { return Math.max(1, Math.ceil((new Date(e.start + 'T00:00:00') - new Date()) / 86400000)); };
  var daysLeft = function (e) { return Math.max(0, Math.round((new Date(e.end + 'T23:59:59') - new Date()) / 86400000)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function register(style, cat) { CATS[style] = cat; }
  function load(style) {
    if (CATS[style]) return Promise.resolve(CATS[style]);
    if (LOADING[style]) return LOADING[style];
    LOADING[style] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = BASE + style + '/catalog.js?v=' + (window.YUMI_AV_V || 3);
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
    var setIt = o.set && cat.items[o.set], order = Z;
    if (setIt && setIt.shoesOver) { order = Z.filter(function (s) { return s !== 'shoes'; }); order.splice(order.indexOf('set') + 1, 0, 'shoes'); }
    return order.map(function (slot) { var it = o[slot] && cat.items[o[slot]];
      if (slot === 'shoes' && setIt && setIt.ownShoes) return null;
      if (it && slot === 'body' && held && held.nohand && it.nohand) it = Object.assign({}, it, { img: it.nohand });
      // đệm / bệ ngồi (seat) → nâng thú cưng lên để chân đặt trên mặt đệm (~45% chiều cao đệm tính từ trên)
      var acc = o.petacc && cat.items[o.petacc];
      if (it && slot === 'pet' && acc && acc.seat) { var lift = (it.y + it.h) - (acc.y + acc.h * 0.45); if (lift > 0) it = Object.assign({}, it, { y: it.y - lift }); }
      return it ? variant(it, g) : null; }).filter(Boolean);
  }
  function render(cat, o, opts) {
    opts = opts || {};
    var W = cat.w, H = cat.h, box = opts.box || (opts.crop === 'head' ? headBox(cat) : { x: 0, y: 0, w: W, h: H });
    var layers = layersOf(cat, o).map(function (it) {
      return '<img alt="" draggable="false" src="' + esc(BASE + cat.dir + '/' + it.img) + '" style="position:absolute;left:' + ((it.x - box.x) / box.w * 100) + '%;top:' +
        ((it.y - box.y) / box.h * 100) + '%;width:' + (it.w / box.w * 100) + '%;height:' + (it.h / box.h * 100) + '%">';
    }).join('');
    return '<div class="yav' + (opts.crop === 'head' ? ' yav-head' : '') + '" style="position:relative;overflow:' + (opts.box ? 'visible' : 'hidden') + ';aspect-ratio:' + box.w + '/' + box.h + ';' + (opts.size ? 'width:' + opts.size + 'px;' : 'width:100%;') + '">' + layers + '</div>';
  }
  /** HTML nhân vật từ chuỗi outfit (bảng xếp hạng). Danh mục chưa nạp → chỗ trống, nạp xong tự vẽ lại. */
  /* Đầu nhân vật (bảng xếp hạng, trang chủ): ghép các lớp thành 1 ảnh nhỏ 128px rồi nhớ lại → mỗi bạn 1 ảnh nhỏ thay vì 5–8 lớp ảnh lớn. */
  var HEAD_PX = 128, HEAD_VER = 'h5', HKEY = 'yumi-heads', HMAX = 60, HMEM = {}, HPEND = {}, IMGS = {};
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
    // rương 3D + hiệu ứng mở rương + thẻ nhận quà (Mặc luôn / Cất đi) + thông báo nhận rương khi vào web
    '.yw-chest{text-align:center;padding:4px 2px;position:relative}' +
    '.yw-c3d-stage{position:relative;width:210px;height:166px;margin:0 auto 4px;perspective:680px;overflow:visible}' +
    '.yw-c3d-rays{position:absolute;left:50%;top:48%;width:220px;height:220px;margin:-110px 0 0 -110px;border-radius:50%;pointer-events:none;opacity:0;transition:opacity .45s ease;' +
      'background:repeating-conic-gradient(from 0deg,rgba(255,224,102,.48) 0 12deg,transparent 12deg 24deg);-webkit-mask-image:radial-gradient(circle,#000 18%,transparent 70%);mask-image:radial-gradient(circle,#000 18%,transparent 70%)}' +
    '.yw-c3d-stage.st-shake .yw-c3d-rays{opacity:.45;animation:yw-spin 9s linear infinite}' +
    '.yw-c3d-stage.st-open .yw-c3d-rays,.yw-c3d-stage.st-reveal .yw-c3d-rays{opacity:1;animation:yw-spin 7s linear infinite}' +
    '@keyframes yw-spin{to{transform:rotate(360deg)}}' +
    '.yw-c3d-shadow{position:absolute;left:50%;bottom:10px;width:136px;height:26px;margin-left:-68px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.46),transparent 70%);transition:transform .3s}' +
    '.yw-c3d-stage.st-idle .yw-c3d-shadow{animation:yw-csh 2.8s ease-in-out infinite}' +
    '@keyframes yw-csh{50%{transform:scale(.88);opacity:.65}}' +
    '.yw-c3d{position:absolute;left:50%;top:58%;width:136px;height:92px;margin:-46px 0 0 -68px;transform-style:preserve-3d;transform:rotateX(-14deg) rotateY(-22deg)}' +
    '.yw-c3d-stage.st-idle .yw-c3d{animation:yw-cfloat 2.8s ease-in-out infinite}' +
    '@keyframes yw-cfloat{0%,100%{transform:translateY(0) rotateX(-14deg) rotateY(-22deg)}50%{transform:translateY(-8px) rotateX(-11deg) rotateY(-13deg)}}' +
    '.yw-c3d-stage.st-shake .yw-c3d{animation:yw-cshake .42s ease-in-out infinite}' +
    '@keyframes yw-cshake{0%,100%{transform:translateY(3px) scale(1.03,.96) rotateX(-14deg) rotateY(-20deg) rotateZ(0)}20%{transform:translateY(-2px) scale(.98,1.04) rotateX(-12deg) rotateY(-28deg) rotateZ(-7deg)}45%{transform:translateY(4px) scale(1.05,.94) rotateX(-16deg) rotateY(-12deg) rotateZ(7deg)}70%{transform:translateY(-4px) scale(.97,1.05) rotateX(-12deg) rotateY(-26deg) rotateZ(-6deg)}85%{transform:translateY(2px) scale(1.04,.95) rotateX(-15deg) rotateY(-14deg) rotateZ(5deg)}}' +
    '.yw-c3d-stage.st-open .yw-c3d,.yw-c3d-stage.st-reveal .yw-c3d{transform:translateY(14px) scale(.9) rotateX(-16deg) rotateY(-18deg);transition:transform .55s cubic-bezier(.2,1.3,.4,1)}' +
    // thân rương 3D
    '.yw-c3d-base{position:absolute;left:0;bottom:0;width:136px;height:56px;transform-style:preserve-3d}' +
    '.yw-c3d-base>i,.yw-c3d-lid>i{position:absolute;display:block;font-style:normal;backface-visibility:visible}' +
    '.yw-c3d-base .f{width:136px;height:56px;transform:translateZ(38px);border-radius:0 0 8px 8px;border:3px solid #f7c948;box-sizing:border-box;' +
      'background:linear-gradient(90deg,transparent 14px,#f7c948 14px,#ffe89e 20px,#d48a0c 26px,transparent 26px,transparent 104px,#f7c948 104px,#ffe89e 110px,#d48a0c 116px,transparent 116px),' +
      'repeating-linear-gradient(180deg,#8b4a1e 0 16px,#723914 16px 18px,#9e5624 18px 34px,#6b3310 34px 36px);box-shadow:inset 0 -8px 14px rgba(0,0,0,.35)}' +
    '.yw-c3d-base .b{width:136px;height:56px;transform:rotateY(180deg) translateZ(38px);background:#4a240c;border:3px solid #c98a18;border-radius:0 0 8px 8px}' +
    '.yw-c3d-base .r{width:76px;height:56px;left:30px;transform:rotateY(90deg) translateZ(68px);border:3px solid #d99b1e;border-radius:0 0 6px 6px;' +
      'background:radial-gradient(circle at 50% 54%,transparent 9px,#f7c948 10px 14px,transparent 15px),repeating-linear-gradient(180deg,#6e3714 0 16px,#54270c 16px 18px)}' +
    '.yw-c3d-base .l{width:76px;height:56px;left:30px;transform:rotateY(-90deg) translateZ(68px);border:3px solid #d99b1e;border-radius:0 0 6px 6px;background:repeating-linear-gradient(180deg,#7a3f18 0 16px,#5c2c0e 16px 18px)}' +
    '.yw-c3d-base .in{width:128px;height:68px;left:4px;top:-34px;transform:rotateX(90deg) translateZ(0px);background:radial-gradient(circle,#fffef0 12%,#ffd54f 48%,#ff8f00 84%,#4d2200 100%);box-shadow:0 0 28px rgba(255,213,79,.85)}' +
    '.yw-c3d-lock{position:absolute;left:50%;top:-11px;width:28px;height:28px;margin-left:-14px;border-radius:8px;background:linear-gradient(145deg,#fff0a8,#f5a623 55%,#b86b00);border:2px solid #fff7d1;box-shadow:0 3px 8px rgba(0,0,0,.35),0 0 12px rgba(255,213,79,.6);display:flex;align-items:center;justify-content:center}' +
    '.yw-c3d-lock:after{content:"";width:11px;height:11px;transform:rotate(45deg);border-radius:2px;background:linear-gradient(135deg,#7ef9ff,#22d3ee 55%,#0284c7);box-shadow:0 0 10px #5ce1e6}' +
    '.yw-c3d-stage.st-shake .yw-c3d-lock{box-shadow:0 0 22px #fff2a6,0 0 36px #ffcf3f}' +
    // nắp rương 3D có bản lề thật phía sau
    '.yw-c3d-lid{position:absolute;left:0;top:0;width:136px;height:36px;transform-style:preserve-3d;transform-origin:50% 36px -38px;transition:transform .72s cubic-bezier(.18,1.32,.38,1)}' +
    '.yw-c3d-stage.st-open .yw-c3d-lid,.yw-c3d-stage.st-reveal .yw-c3d-lid{transform:rotateX(114deg)}' +
    '.yw-c3d-lid .lf{width:136px;height:36px;transform:translateZ(38px);border-radius:14px 14px 0 0;border:3px solid #f7c948;border-bottom:3px solid #ffe89e;box-sizing:border-box;' +
      'background:linear-gradient(90deg,transparent 14px,#f7c948 14px,#fff0b3 20px,#d48a0c 26px,transparent 26px,transparent 104px,#f7c948 104px,#fff0b3 110px,#d48a0c 116px,transparent 116px),' +
      'linear-gradient(180deg,#b86932,#8a481c 65%,#6d3512)}' +
    '.yw-c3d-lid .lb{width:136px;height:36px;transform:rotateY(180deg) translateZ(38px);background:#592b0e;border:3px solid #c98a18;border-radius:14px 14px 0 0}' +
    '.yw-c3d-lid .lt{width:136px;height:76px;top:-38px;transform:rotateX(90deg) translateZ(0px);border:3px solid #f7c948;border-radius:10px;box-sizing:border-box;' +
      'background:linear-gradient(90deg,transparent 14px,#f7c948 14px,#fff2ba 20px,#d48a0c 26px,transparent 26px,transparent 104px,#f7c948 104px,#fff2ba 110px,#d48a0c 116px,transparent 116px),' +
      'linear-gradient(180deg,#c9783e,#9c5323 50%,#7d3f18)}' +
    '.yw-c3d-lid .lr{width:76px;height:36px;left:30px;transform:rotateY(90deg) translateZ(68px);border:3px solid #d99b1e;border-radius:12px 12px 0 0;background:linear-gradient(180deg,#8c491d,#5f2d0f)}' +
    '.yw-c3d-lid .ll{width:76px;height:36px;left:30px;transform:rotateY(-90deg) translateZ(68px);border:3px solid #d99b1e;border-radius:12px 12px 0 0;background:linear-gradient(180deg,#995122,#6b3412)}' +
    // cột sáng vàng phóng lên từ lòng rương khi mở nắp
    '.yw-c3d-beam{position:absolute;left:50%;bottom:44px;width:150px;height:145px;margin-left:-75px;pointer-events:none;opacity:0;transform:scaleY(.2);transform-origin:50% 100%;transition:opacity .35s,transform .55s cubic-bezier(.2,1.2,.4,1);' +
      'background:linear-gradient(180deg,transparent 0%,rgba(255,235,130,.35) 40%,rgba(255,248,196,.92) 100%);clip-path:polygon(12% 0,88% 0,68% 100%,32% 100%)}' +
    '.yw-c3d-stage.st-open .yw-c3d-beam,.yw-c3d-stage.st-reveal .yw-c3d-beam{opacity:1;transform:scaleY(1)}' +
    '.yw-c3d-fx{position:absolute;inset:-24px;width:calc(100% + 48px);height:calc(100% + 48px);pointer-events:none;z-index:4}' +
    // vật phẩm nổi lên từ rương + 2 nút Mặc luôn / Cất đi
    '.yw-reveal{position:relative;z-index:3;margin:4px auto 6px;max-width:240px;padding:10px 10px 12px;border-radius:18px;background:rgba(255,255,255,.12);border:2px solid #ffd54f;box-shadow:0 8px 26px rgba(255,213,79,.28);animation:yw-rise .55s cubic-bezier(.18,1.4,.35,1)}' +
    '.yw-light .yw-reveal{background:rgba(255,250,235,.95)}' +
    '@keyframes yw-rise{from{transform:translateY(34px) scale(.35);opacity:0}}' +
    '.yw-reveal .yw-th{width:118px;height:118px;margin:0 auto;display:flex;align-items:center;justify-content:center}' +
    '.yw-reveal .yw-th img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 6px 12px rgba(0,0,0,.28))}' +
    '.yw-reveal b{display:block;font-size:15px;margin-top:4px}' +
    '.yw-reveal .yw-rar-tag{display:inline-block;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:99px;margin:3px 0 2px;background:linear-gradient(135deg,#ffcf3f,#ff9f1c);color:#4a2900}' +
    '.yw-chest .yw-note{font-size:12px}' +
    '.yw-chest .yw-btns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0}' +
    '.yw-chest .yw-btns button{border:0;border-radius:14px;padding:10px 14px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6));box-shadow:0 4px 12px rgba(0,0,0,.22)}' +
    '.yw-chest .yw-btns button.yw-keep{background:rgba(140,130,185,.25);color:inherit;box-shadow:none}' +
    '.yw-chest .yw-btns button[disabled]{opacity:.45;cursor:default;box-shadow:none}' +
    // thông báo nhận được rương khi vào web
    '.yw-cpop{position:fixed;inset:0;z-index:2147483002;background:rgba(10,8,28,.7);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:18px;font-family:var(--ya-font,system-ui)}' +
    '.yw-cpop *{box-sizing:border-box}' +
    '.yw-cpop-card{position:relative;max-width:360px;width:100%;border-radius:26px;padding:20px 20px 18px;text-align:center;color:#fff;background:radial-gradient(circle at 50% 18%,#4b2f94,#1d1442 75%);border:2px solid #ffd54f;box-shadow:0 20px 56px rgba(0,0,0,.55),0 0 40px rgba(255,213,79,.28);animation:yw-pop .32s cubic-bezier(.2,1.45,.45,1)}' +
    '.yw-cpop-card h3{margin:2px 0 6px;font-size:21px;font-weight:900;color:#ffe680;text-shadow:0 2px 10px rgba(255,190,40,.45)}' +
    '.yw-cpop-card p{margin:0 0 14px;font-size:14.5px;line-height:1.45;opacity:.95}' +
    '.yw-cpop-card .yw-vi{display:block;font-size:13px;opacity:.82;margin-top:4px;font-style:normal;color:#e5d9ff}' +
    '.yw-cpop-card .yw-cpop-acts{display:flex;gap:10px;justify-content:center}' +
    '.yw-cpop-card button{border:0;border-radius:16px;padding:12px 16px;font:inherit;font-weight:800;font-size:15px;cursor:pointer}' +
    '.yw-cpop-card .yw-copen{flex:1.4;color:#4a2400;background:linear-gradient(180deg,#fff2a6,#ffc933 55%,#f59e0b);box-shadow:0 5px 16px rgba(255,195,35,.45)}' +
    '.yw-cpop-card .yw-clater{flex:.8;background:rgba(255,255,255,.14);color:#fff}' +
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

  function chestHtml(state, mini) {
    return '<div class="yw-c3d-stage st-' + (state || 'idle') + '"' + (mini ? ' style="transform:scale(.82);margin:-8px auto -12px"' : '') + '>' +
      '<div class="yw-c3d-rays"></div><div class="yw-c3d-beam"></div><div class="yw-c3d-shadow"></div>' +
      '<div class="yw-c3d">' +
        '<div class="yw-c3d-base"><i class="in"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="f"><span class="yw-c3d-lock"></span></i></div>' +
        '<div class="yw-c3d-lid"><i class="lb"></i><i class="ll"></i><i class="lr"></i><i class="lt"></i><i class="lf"></i></div>' +
      '</div>' + (mini ? '' : '<canvas class="yw-c3d-fx"></canvas>') + '</div>';
  }
  function chestChime() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      var c = new Ctx(), t = c.currentTime;
      [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach(function (hz, i) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(hz, t + i * 0.065);
        g.gain.setValueAtTime(0.001, t + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.11, t + i * 0.065 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.42);
        o.connect(g); g.connect(c.destination); o.start(t + i * 0.065); o.stop(t + i * 0.065 + 0.44);
      });
      setTimeout(function () { try { c.close(); } catch (_) {} }, 1200);
    } catch (_) {}
  }
  function burstParticles(cv) {
    if (!cv || !cv.getContext) return;
    var w = cv.width = cv.offsetWidth || 258, h = cv.height = cv.offsetHeight || 214;
    var ctx = cv.getContext('2d'), cols = ['#fff6a1', '#ffd54f', '#ff6fa5', '#7ef9ff', '#b388ff', '#ffffff'];
    var ps = [];
    for (var i = 0; i < 64; i++) {
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.1, spd = 2.6 + Math.random() * 5.8;
      ps.push({ x: w / 2 + (Math.random() - 0.5) * 34, y: h * 0.56, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.2,
        sz: 3 + Math.random() * 5, c: cols[i % cols.length], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.25, life: 1, star: i % 3 === 0 });
    }
    var n = 0;
    function step() {
      ctx.clearRect(0, 0, w, h);
      var alive = false;
      ps.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.14; p.vx *= 0.985; p.rot += p.vr; p.life -= 0.017;
        if (p.life <= 0) return;
        alive = true; ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
        if (p.star) {
          ctx.beginPath();
          for (var j = 0; j < 8; j++) { var r = j % 2 ? p.sz * 0.42 : p.sz; ctx.lineTo(Math.cos(j * Math.PI / 4) * r, Math.sin(j * Math.PI / 4) * r); }
          ctx.closePath(); ctx.fill();
        } else ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.72);
        ctx.restore();
      });
      if (alive && ++n < 75 && document.body.contains(cv)) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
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
        var W = null, tab = creating ? 'wardrobe' : (opts.tab || 'wardrobe'), slot = creating ? 'body' : 'hair', busy = false, got = null, chestSt = 'idle', beforeOpen = null, shopCat = '', loadErr = false, reqId = 0;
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
          if (!creating && !busy) { var x = ov.querySelector('[data-x]'); if (x) x.click(); }
        }
        window.addEventListener('resize', fit);
        document.addEventListener('keydown', onKey);
        function close(v) { window.removeEventListener('resize', fit); document.removeEventListener('keydown', onKey); ov.remove(); try { document.documentElement.style.overflow = ''; } catch (_) {} resolve(v); }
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
              if (ev) body += '<div class="yw-ev">🎄 ' + esc(ev.name) + '<small>Limited items · ends in ' + daysLeft(ev) + ' day' + (daysLeft(ev) === 1 ? '' : 's') + '!</small></div>';
              else if (soon) body += '<div class="yw-ev">' + soon.icon + ' ' + esc(soon.name) + ' in ' + daysTo(soon) + ' day' + (daysTo(soon) === 1 ? '' : 's') + '!<small>Save your coins! 🪙</small></div>';
              // chạm thẻ = mặc thử ngay (mọi món, kể cả chưa đủ xu); chạm lần nữa = cởi ra
              body += '<div class="yw-grid">' + list.map(function (id) {
                var it = cat.items[id], have = W.owned.indexOf(id) >= 0, can = W.coins >= it.price;
                var foot = have ? '<span class="yw-own">✔ Owned</span>'
                  : can ? '<button class="yw-buy" data-buy="' + id + '" ' + (busy ? 'disabled' : '') + '>🪙 Buy ' + it.price + '</button>'
                  : '<button class="yw-buy" disabled>🔒 ' + it.price + '</button>';
                return '<div class="yw-it yw-r-' + (it.rar || 'c') + (cur[it.slot] === id ? ' on' : '') + '" data-try="' + id + '">' + (fresh.indexOf(id) >= 0 ? '<span class="yw-new">NEW</span>' : '') + chk(id) +
                  thumb(it) + '<b>' + esc(it.name) + '</b>' + stars(it) + (it.ev ? '<small class="yw-ltdt">❄️ Limited</small>' : '') + foot + '</div>';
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
            if (W && hasEv(W.event)) body += '<div class="yw-ev">🎄 Christmas items inside!<small>Snow Queen, Ice Prince, snowflake wings… until ' + dm(W.event.end) + '</small></div>';
            var gotIt = got && cat.items[got];
            var st3d = gotIt && chestSt === 'reveal' ? 'reveal' : chestSt;
            body += '<div class="yw-chest">' + chestHtml(st3d) +
              (gotIt && chestSt === 'reveal'
                ? '<div class="yw-reveal">' + thumb(gotIt) + '<span class="yw-rar-tag">' + esc(RAR[gotIt.rar] || 'Reward') + '</span>' + stars(gotIt) + '<b>👑 ' + esc(gotIt.name) + '</b>' +
                  '<div class="yw-btns"><button type="button" data-wear>✨ Wear now<span class="yw-vi" style="color:#fff;opacity:.92;margin:0">Mặc luôn</span></button>' +
                  '<button type="button" class="yw-keep" data-keep>🎒 Keep<span class="yw-vi" style="margin:0">Cất đi</span></button></div></div>'
                : (!W && loadErr ? '<p class="yw-note">Couldn’t load your wallet 😢<br><button type="button" class="yw-retry" data-retry>🔄 Try again</button></p>' : '') +
                  '<p class="yw-note">Open a Reward Chest to win a random outfit item you don’t own yet! ' + freeLeft + ' item' + (freeLeft === 1 ? '' : 's') + ' available.<span class="yw-vi">Mở rương để nhận ngẫu nhiên 1 món đồ em chưa có (trang phục, tóc, giày, cánh…).</span></p>' +
                  '<div class="yw-btns"><button data-chest="free" ' + (busy || !W || !W.freeChests || !freeLeft ? 'disabled' : '') + '>🎁 Open free chest (' + (W ? W.freeChests : 0) + ')</button>' +
                  '<button data-chest="coins" ' + (busy || !W || W.coins < W.chestPrice || !exqLeft ? 'disabled' : '') + '>💎 ' + (W ? W.chestPrice : 600) + ' coins</button></div>' +
                  '<p class="yw-note">Free chests: 1 for every 5 lessons, and 1 for every 3 lessons that are 100% right on the first try.<span class="yw-vi">Rương tặng: cứ 5 bài tập → 1 rương, cứ 3 bài đúng hết ngay lần 1 → 1 rương.</span></p>') +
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
          q('[data-t]').forEach(function (b) { b.onclick = function () { if (busy) return; if (chestSt === 'reveal' && beforeOpen) { cur = beforeOpen; beforeOpen = null; } tab = b.dataset.t; got = null; chestSt = 'idle'; draw(); }; });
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
              busy = true; got = null; chestSt = 'shake'; beforeOpen = Object.assign({}, cur); draw();
              var t0 = Date.now();
              api({ action: 'chest', style: style, pay: pay, g: reqG }).then(function (j) {
                if (j.auth) return A().authFailed({}).then(function () { busy = false; chestSt = 'idle'; draw(); });
                if (!j.ok) throw new Error(j.error);
                // Pha 1: rung nạp năng lượng tối thiểu 0.9s → Pha 2: bật nắp 3D + cột sáng + pháo sao + nhạc → Pha 3: hiện vật phẩm + Mặc luôn / Cất đi
                return new Promise(function (r) { setTimeout(r, Math.max(0, 900 - (Date.now() - t0))); }).then(function () {
                  W = wkeep(style, reqG, j); got = j.got; paintChestBadge(W.freeChests || 0);
                  if (A() && A().clearCache) A().clearCache();
                  chestSt = 'open';
                  var stEl = ov.querySelector('.yw-c3d-stage');
                  if (stEl) { stEl.classList.remove('st-idle', 'st-shake'); stEl.classList.add('st-open'); }
                  burstParticles(ov.querySelector('.yw-c3d-fx'));
                  chestChime();
                  return new Promise(function (r) { setTimeout(r, 720); });
                }).then(function () {
                  var it = cat.items[j.got];
                  if (it) { cur[it.slot] = j.got; cur = normalize(cur, it.slot); chestSt = 'reveal'; }
                  else { chestSt = 'idle'; toast('👑 You won a new item! Reload the page to wear it.'); }
                });
              }).catch(function (e) { chestSt = 'idle'; beforeOpen = null; toast(errMsg(e)); }).then(function () { busy = false; draw(); if (chestSt === 'reveal') burstParticles(ov.querySelector('.yw-c3d-fx')); });
            };
            if (pay === 'coins') askConfirm('Open an Exquisite Chest for ' + W.chestPrice + ' coins?', '💎 Open').then(function (ok) { if (ok) go(); });
            else go();
          }; });
          q('[data-wear]').forEach(function (b) { b.onclick = function () {
            if (busy || !got) return;
            var it = cat.items[got];
            if (it) { cur[it.slot] = got; cur = normalize(cur, it.slot); }
            busy = true; b.disabled = true; b.textContent = '…';
            api({ action: 'outfit', style: style, outfit: Object.assign({}, cur) }).then(function (j) {
              if (j.auth) return A().authFailed({}).then(function () { busy = false; draw(); });
              if (!j.ok) throw new Error(j.error);
              saved = parse(j.outfit).o; cur = withDefaults(cat, saved); setMyOutfit(j.outfit);
              if (A() && A().clearCache) A().clearCache();
              toast('✨ Now wearing ' + (it ? it.name : 'your new item') + '!');
              got = null; chestSt = 'idle'; beforeOpen = null; busy = false; draw();
              if (opts.onSave) opts.onSave(j.outfit);
            }).catch(function (e) { busy = false; toast(errMsg(e, 'Couldn’t save, please try again')); draw(); });
          }; });
          q('[data-keep]').forEach(function (b) { b.onclick = function () {
            if (busy) return;
            if (beforeOpen) { cur = beforeOpen; beforeOpen = null; }
            got = null; chestSt = 'idle';
            toast('🎒 Saved to your Wardrobe! (Đã cất vào tủ đồ)');
            draw();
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
        if (!j.freeChests) return false;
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
          var cnt = j.freeChests > 1 ? ' ×' + j.freeChests : '';
          pop.innerHTML = '<div class="yw-cpop-card">' + chestHtml('idle', true) +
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
