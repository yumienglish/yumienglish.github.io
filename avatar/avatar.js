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
    // rương
    '.yw-chest{text-align:center;padding:6px 2px}' +
    '.yw-chest .yw-box{font-size:80px;line-height:1;display:inline-block;filter:drop-shadow(0 0 18px rgba(255,213,79,.7))}' +
    '.yw-chest .yw-box.shake{animation:yw-sh .6s infinite}@keyframes yw-sh{25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}' +
    '.yw-chest .yw-got{max-width:200px;margin:8px auto;animation:yw-pop .5s cubic-bezier(.2,1.5,.5,1)}@keyframes yw-pop{from{transform:scale(.3);opacity:0}}' +
    '.yw-chest .yw-note{font-size:12px}' +
    '.yw-chest .yw-btns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0}' +
    '.yw-chest .yw-btns button{border:0;border-radius:14px;padding:10px 14px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--ya-acc,#ff2e88),var(--ya-acc2,#8f6cf6))}' +
    '.yw-chest .yw-btns button[disabled]{opacity:.45;cursor:default}' +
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
        var W = null, tab = creating ? 'wardrobe' : (opts.tab || 'wardrobe'), slot = creating ? 'body' : 'hair', busy = false, got = null, shopCat = '', loadErr = false, reqId = 0;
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
            var left = items(function (it, id) { return it.src === 'chest' && vis(it) && !(it.rel && it.rel > todayStr()) && !(it.end && it.end < todayStr()) && !(W && W.owned.indexOf(id) >= 0); }).length;
            if (W && hasEv(W.event)) body += '<div class="yw-ev">🎄 Christmas items inside!<small>Snow Queen, Ice Prince, snowflake wings… until ' + dm(W.event.end) + '</small></div>';
            var gotIt = got && cat.items[got];
            body += '<div class="yw-chest">' + (gotIt ? '<div class="yw-got">' + thumb(gotIt) + '<b>👑 ' + esc(gotIt.name) + '</b></div>' : '<div class="yw-box' + (busy ? ' shake' : '') + '">💎</div>') +
              (!W && loadErr ? '<p class="yw-note">Couldn’t load your wallet 😢<br><button type="button" class="yw-retry" data-retry>🔄 Try again</button></p>' : '') +
              '<p class="yw-note">The Exquisite Chest holds <b>exclusive</b> items you can’t buy in the shop, and it never gives you something you already have. ' + left + ' item' + (left === 1 ? '' : 's') + ' left to find.<span class="yw-vi">Rương Exquisite chứa đồ độc quyền không bán ở shop, và luôn ra món em chưa có.</span></p>' +
              '<div class="yw-btns"><button data-chest="free" ' + (busy || !W || !W.freeChests || !left ? 'disabled' : '') + '>🎁 Open free chest (' + (W ? W.freeChests : 0) + ')</button>' +
              '<button data-chest="coins" ' + (busy || !W || W.coins < W.chestPrice || !left ? 'disabled' : '') + '>🪙 ' + (W ? W.chestPrice : 600) + ' coins</button></div>' +
              '<p class="yw-note">Free chests: 1 for every 5 lessons, and 1 for every 3 lessons that are 100% right on the first try.<span class="yw-vi">Rương tặng: cứ 5 bài tập → 1 rương, cứ 3 bài đúng hết ngay lần 1 → 1 rương.</span></p></div>';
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
              busy = true; got = null; draw();
              var t0 = Date.now();
              api({ action: 'chest', style: style, pay: pay, g: reqG }).then(function (j) {
                if (j.auth) return A().authFailed({}).then(function () { busy = false; draw(); });
                if (!j.ok) throw new Error(j.error);
                return new Promise(function (r) { setTimeout(r, Math.max(0, 1400 - (Date.now() - t0))); }).then(function () {
                  W = wkeep(style, reqG, j); got = j.got;
                  var it = cat.items[j.got];
                  if (it) { cur[it.slot] = j.got; cur = normalize(cur, it.slot); toast('👑 You got ' + it.name + '! Don’t forget to tap Save'); }
                  else toast('👑 You won a new item! Reload the page to wear it.');
                  if (A() && A().clearCache) A().clearCache();
                });
              }).catch(function (e) { toast(errMsg(e)); }).then(function () { busy = false; draw(); });
            };
            if (pay === 'coins') askConfirm('Open a chest for ' + W.chestPrice + ' coins?', '💎 Open').then(function (ok) { if (ok) go(); });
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
  /** Lần đầu: chưa có nhân vật bộ này → bắt tạo (chỉ đồ miễn phí). */
  function ensure(opts) {
    opts = opts || {};
    var style = opts.style || 'teen';
    if (!A() || !A().me()) return Promise.resolve(null);
    var o = myOutfit(style);
    if (!o) return open(Object.assign({}, opts, { create: true }));
    return load(style).then(function (cat) {
      var b = cat.items[o.body];
      if (!b || b.hide) return open(Object.assign({}, opts, { create: true }));
      return null; // đã có nhân vật → vào thẳng (bỏ hướng dẫn tân thủ 26/11)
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
  window.YumiAvatar = { itemThumb: itemThumb, register: register, load: load, html: html, render: render, open: open, ensure: ensure, button: button, gamePlayed: gamePlayed, parse: parse, SLOTS: SLOTS };
})();
