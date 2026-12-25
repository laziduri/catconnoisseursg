/* Cat Connoisseur — revamp demo
   Preloaders (3 variants), Koko cursor-follow, hotel scroll tour, reveals, nav. */
(function () {
  "use strict";
  var doc = document, body = doc.body;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var pad3 = function (n) { return ("00" + n).slice(-3); };

  /* ------------------------------------------------------------------
     Preloaders
     1 = Koko paws the camera · 2 = cat jumps through the square
     3 = Koko looks left and right · 0 = off
     Each page has a default (data-pre on <body>); ?pre=N overrides.
  ------------------------------------------------------------------ */
  var PRE = {
    1: { cls: "pre--paw", src: "assets/video/pre-paw.mp4?v=2", exitAt: 2.3, light: true, rate: 1.5 },
    2: { cls: "pre--portal", src: "assets/video/pre-portal.mp4", exitAt: 4.2, origin: [0.484, 0.617] },
    3: { cls: "pre--koko", src: "assets/video/pre-koko.mp4", exitAt: 5.9, word: true },
    4: { logo: true }
  };
  var params = new URLSearchParams(location.search);
  var preId = params.has("pre") ? parseInt(params.get("pre"), 10) : parseInt(body.dataset.pre || "1", 10);
  // The intro plays when a page is opened fresh or refreshed, never when the visitor
  // arrives from another page of this site or uses back / forward.
  var cameFromSite = false;
  try { cameFromSite = sessionStorage.getItem("cc-nav") === "1"; sessionStorage.removeItem("cc-nav"); } catch (e) {}
  var navEntry = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  var navType = navEntry ? navEntry.type : "navigate";
  var freshLoad = navType === "reload" || (navType === "navigate" && !cameFromSite);
  if (reduce || (!freshLoad && !params.has("pre"))) preId = 0;
  if (cameFromSite && !reduce) body.classList.add("is-entering");

  function ready() {
    body.classList.remove("is-loading");
    body.classList.add("is-ready");
    doc.dispatchEvent(new Event("cc:ready"));
    // links like index.html#match land behind the intro; jump to the section once the page is unlocked
    if (location.hash.length > 1) {
      var target = doc.getElementById(location.hash.slice(1));
      if (target) requestAnimationFrame(function () { target.scrollIntoView({ behavior: "instant" }); });
    }
  }

  function runPreloader(id) {
    var cfg = PRE[id];
    if (!cfg) { ready(); return; }
    if (cfg.logo) { // the house preloader: small logo only, about a second
      var lg = doc.createElement("div");
      lg.className = "pre pre--logo";
      lg.innerHTML = '<img src="assets/img/logo.svg" alt="" width="56" height="56">';
      body.appendChild(lg);
      setTimeout(function () { ready(); lg.classList.add("out"); }, 900);
      setTimeout(function () { lg.remove(); }, 1500);
      return;
    }
    var el = doc.createElement("div");
    el.className = "pre " + cfg.cls + (cfg.light ? " light-ui" : "");
    el.innerHTML =
      '<video muted playsinline preload="auto" src="' + cfg.src + '"></video>';
    body.appendChild(el);
    var video = $("video", el), done = false, raf;
    if (cfg.rate) { video.defaultPlaybackRate = cfg.rate; video.playbackRate = cfg.rate; }

    function finish() {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      if (id === 2) {
        // dive through the square: zoom the frame into the opening, then dissolve into the page
        setOrigin();
        el.classList.add("zoom");
        setTimeout(function () { ready(); el.classList.add("out"); }, 900);
        setTimeout(function () { el.remove(); }, 1800);
      } else {
        ready();
        el.classList.add("out");
        setTimeout(function () { el.remove(); }, 1400);
      }
    }
    // the square sits at a fixed point in the 16:9 frame; map it through object-fit: cover
    function setOrigin() {
      if (!cfg.origin) return;
      var vw = el.clientWidth, vh = el.clientHeight, ar = 16 / 9;
      var w = Math.max(vw, vh * ar), h = w / ar;
      var x = (vw - w) / 2 + cfg.origin[0] * w, y = (vh - h) / 2 + cfg.origin[1] * h;
      video.style.transformOrigin = x + "px " + y + "px";
    }
    function tick() {
      var d = cfg.exitAt, t = video.currentTime || 0;
      if (t >= d) { finish(); return; }
      raf = requestAnimationFrame(tick);
    }
    video.addEventListener("ended", finish);
    video.addEventListener("error", finish);
    var p = video.play();
    if (p && p.catch) p.catch(function () { setTimeout(finish, 600); });
    raf = requestAnimationFrame(tick);
    setTimeout(finish, 9000); // never trap a visitor behind the intro
  }

  /* demo switcher so each intro can be reviewed on any page */
  function buildSwitcher() {
    var el = doc.createElement("div");
    el.className = "demo-switch";
    var html = "<span>Preloader</span>";
    [[1, "Paw"], [2, "Portal"], [3, "Koko"], [0, "Off"]].forEach(function (o) {
      html += '<a href="?demo&pre=' + o[0] + '"' + (o[0] === preId ? ' class="on"' : "") + ">" + o[1] + "</a>";
    });
    el.innerHTML = html;
    body.appendChild(el);
  }

  /* ------------------------------------------------------------------
     Frame sequence helper (canvas)
  ------------------------------------------------------------------ */
  function Sequence(canvas, spec, fit) {
    var ctx = canvas.getContext("2d"), imgs = [], self = this;
    this.n = spec.n; this.loaded = 0; this.pos = -1;
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      var p = self.pos; self.pos = -1; self.draw(p < 0 ? 0 : p);
    }
    function nearest(i) { // closest frame that has finished loading
      for (var d = 0; d < self.n; d++) {
        if (imgs[i - d] && imgs[i - d].ok) return imgs[i - d];
        if (imgs[i + d] && imgs[i + d].ok) return imgs[i + d];
      }
      return null;
    }
    function put(img, alpha) {
      var cw = canvas.width, ch = canvas.height, iw = img.naturalWidth, ih = img.naturalHeight;
      var s = fit === "cover" ? Math.max(cw / iw, ch / ih) : Math.min(cw / iw, ch / ih);
      var w = iw * s, h = ih * s;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (cw - w) / 2, fit === "cover" ? (ch - h) / 2 : ch - h, w, h);
    }
    // pos is fractional: neighbouring frames are cross-blended for sub-frame smoothness
    this.draw = function (pos) {
      pos = clamp(pos, 0, self.n - 1);
      if (Math.abs(pos - self.pos) < 0.004) return;
      var i = Math.floor(pos), f = pos - i, a = nearest(i);
      if (!a) return;
      self.pos = pos;
      ctx.globalAlpha = 1; ctx.clearRect(0, 0, canvas.width, canvas.height);
      put(a, 1);
      if (f > 0.02 && i + 1 < self.n) { var b = nearest(i + 1); if (b && b !== a) put(b, f); }
      ctx.globalAlpha = 1;
    };
    this.load = function (first) {
      var order = [first];
      for (var d = 1; d < self.n; d++) { if (first - d >= 0) order.push(first - d); if (first + d < self.n) order.push(first + d); }
      order.forEach(function (i) {
        var im = new Image();
        im.decoding = "async";
        im.onload = function () { im.ok = true; self.loaded++; if (i === first || self.pos < 0) { self.pos = -1; self.draw(self.want != null ? self.want : first); } };
        im.src = spec.path + pad3(i) + ".jpg";
        imgs[i] = im;
      });
    };
    window.addEventListener("resize", size);
    size();
  }

  /* ------------------------------------------------------------------
     Koko follows the cursor
  ------------------------------------------------------------------ */
  function initKoko() { // every canvas[data-seq] is a kitten that turns its head toward the cursor
    if (!window.CC_SEQ) return;
    var cats = $$("canvas[data-seq]").map(function (canvas, i) {
      var spec = window.CC_SEQ[canvas.dataset.seq]; if (!spec) return null;
      var seq = new Sequence(canvas, spec, canvas.dataset.fit || "cover"), mid = (spec.n - 1) * (spec.center == null ? 0.5 : spec.center);
      seq.want = mid; seq.load(Math.round(mid));
      return { canvas: canvas, spec: spec, seq: seq, mid: mid, cur: mid, target: mid, phase: i * 0.9 };
    }).filter(Boolean);
    if (!cats.length) return;
    var lastMove = 0, hasPointer = false;
    function aim(clientX) {
      cats.forEach(function (c) {
        // each kitten looks from where it sits toward the cursor
        var r = c.canvas.getBoundingClientRect(), cx = r.left + r.width / 2;
        var x = clamp(0.5 + (clientX - cx) / (window.innerWidth * 0.8), 0, 1);
        c.target = x * (c.spec.n - 1);
      });
      lastMove = performance.now(); hasPointer = true;
    }
    window.addEventListener("pointermove", function (e) { aim(e.clientX); }, { passive: true });
    window.addEventListener("touchmove", function (e) { if (e.touches[0]) aim(e.touches[0].clientX); }, { passive: true });
    doc.addEventListener("mouseleave", function () { cats.forEach(function (c) { c.target = c.mid; }); });
    (function loop(now) {
      var idle = !hasPointer || now - lastMove > 6000; // touch devices, or nobody moving: they look around on their own
      cats.forEach(function (c) {
        if (idle) c.target = c.mid + Math.sin(now / 1700 + c.phase) * (c.spec.n - 1) * 0.42;
        c.cur += (c.target - c.cur) * 0.085;
        c.seq.want = c.cur; c.seq.draw(c.cur);
      });
      requestAnimationFrame(loop);
    })(performance.now());
  }

  /* ------------------------------------------------------------------
     KoKo walks along the bottom of the home hero after the mouse:
     walks when the cursor is near, runs when it is far, stands when she
     arrives, and pounces when you click.
  ------------------------------------------------------------------ */
  function initRunner() {
    var canvas = $("#runner"), spec = window.CC_SEQ && window.CC_SEQ.runner; if (!canvas || !spec) return;
    var way = canvas.parentNode, ctx = canvas.getContext("2d");
    canvas.width = spec.w; canvas.height = spec.h;
    var clips = {};
    ["walk", "run", "pounce"].forEach(function (name) {
      var c = spec[name], frames = [];
      for (var i = 0; i < c.n; i++) { var im = new Image(); im.decoding = "async"; im.src = c.path + pad3(i) + "." + (spec.ext || "jpg"); frames.push(im); }
      clips[name] = { frames: frames, fps: c.fps, speed: c.speed };
    });
    var x = null, target = null, dir = 1, state = "idle", f = 0, last = performance.now(), lastMove = 0, hasPointer = false, wanderAt = 0;
    function width() { return canvas.getBoundingClientRect().width || 1; }
    function bounds() { var w = width(), W = way.clientWidth; return [w * 0.5, Math.max(w * 0.5, W - w * 0.5)]; }
    function aim(clientX) {
      var r = way.getBoundingClientRect(), b = bounds();
      target = clamp(clientX - r.left, b[0], b[1]); lastMove = performance.now(); hasPointer = true;
    }
    function draw(im) { if (im && im.complete && im.naturalWidth) { ctx.clearRect(0, 0, spec.w, spec.h); ctx.drawImage(im, 0, 0, spec.w, spec.h); } }
    window.addEventListener("pointermove", function (e) { if (e.pointerType !== "touch") aim(e.clientX); }, { passive: true });
    var hero = way.closest("section");
    hero.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a, button")) return;
      aim(e.clientX);
      if (!reduce && state !== "pounce" && Math.abs(target - x) < width() * 1.2) { dir = target >= x ? 1 : -1; state = "pounce"; f = 0; }
    });
    (function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var b = bounds(), w = width(), scale = w / spec.w;
      if (x === null) { x = b[0] + (b[1] - b[0]) * 0.5; target = x; }
      // nobody steering (phones, or the mouse has been still): she wanders by herself
      if (!reduce && (!hasPointer || now - lastMove > 7000) && now > wanderAt && state === "idle") {
        target = b[0] + Math.random() * (b[1] - b[0]); wanderAt = now + 3500 + Math.random() * 4000;
      }
      x = clamp(x, b[0], b[1]);
      if (state === "pounce") {
        var p = clips.pounce; f += p.fps * dt;
        if (f >= p.frames.length - 1) { state = "idle"; f = 0; }
        else draw(p.frames[Math.floor(f)]);
      }
      if (state !== "pounce") {
        var dist = target - x, far = Math.abs(dist);
        if (reduce || far < 6) { state = "idle"; draw(clips.pounce.frames[0]); }
        else {
          var want = far > w * 1.6 ? "run" : (state === "run" && far > w * 0.9 ? "run" : "walk");
          if (want !== state) { state = want; f = 0; }
          var c = clips[state]; dir = dist > 0 ? 1 : -1;
          var step = Math.min(far, c.speed * scale * dt);
          x += dir * step;
          f = (f + c.fps * dt) % c.frames.length;
          draw(c.frames[Math.floor(f)]);
        }
      }
      canvas.style.transform = "translateX(" + (x - w / 2) + "px) scaleX(" + dir + ")";
      requestAnimationFrame(loop);
    })(last);
  }

  /* ------------------------------------------------------------------
     KoKo plays with the mouse in the home hero. Sitting is her home pose:
     every clip starts and ends there, so they chain without a jump.
     Left alone she sits, rests or grooms; when the mouse comes near she
     swats at it, stands up to bat at it, or pounces on a click.
  ------------------------------------------------------------------ */
  /* The cursor becomes a feather wand toy while it is over the home hero */
  function initWand() {
    var hero = $(".hero-white"); if (!hero || reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    var w = doc.createElement("div"); w.className = "wand"; w.setAttribute("aria-hidden", "true");
    // our own arrow cursor with a real feather toy tied to its tail, moved as one piece
    w.innerHTML = '<img class="wand-f" src="assets/img/feather.webp" alt="" width="46" height="89">' +
      '<svg viewBox="0 0 22 32" width="19" height="27"><path d="M2 2 L2 25 L8 19.5 L12.2 29.5 L16 27.9 L11.8 18 L20 18 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    body.appendChild(w);
    var x = 0, y = 0, tx = 0, ty = 0, rot = 0, on = false, lastX = 0;
    hero.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { on = true; w.classList.add("on"); x = tx = e.clientX; y = ty = e.clientY; } });
    hero.addEventListener("pointerleave", function () { on = false; w.classList.remove("on"); });
    hero.addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() {
      if (on) {
        x += (tx - x) * 0.5; y += (ty - y) * 0.5;
        var sway = clamp((x - lastX) * 1.6, -28, 28); lastX = x; rot += (sway - rot) * 0.12;
        w.style.transform = "translate(" + (tx - 1.5) + "px," + (ty - 1.5) + "px)"; // the arrow tip sits exactly on the pointer
        w.querySelector(".wand-f").style.transform = "rotate(" + (-rot) + "deg)";
      }
      requestAnimationFrame(loop);
    })();
  }
  function initPlay() {
    var stage = $("#play"); if (!stage) return;
    var names = ["idle", "rest", "groom", "chase-left", "chase-right", "reach"], vids = {}, cur = null, curName = "";
    if (reduce || !stage.dataset.clips) return; // the still sitting photo stays
    names.forEach(function (n) {
      var v = doc.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = n === "idle" ? "auto" : "metadata"; v.src = "assets/video/play-" + n + ".mp4?v=" + stage.dataset.clips;
      v.setAttribute("aria-hidden", "true");
      v.addEventListener("ended", function () { if (v === cur) next(); });
      stage.appendChild(v); vids[n] = v;
    });
    var pending = null, lastMove = 0, lastAction = 0, travelled = 0, px = null, py = null, hasPointer = false, turns = 0, warmed = false;
    function show(name) {
      var v = vids[name], prev = cur;
      v.playbackRate = 1;
      try { v.currentTime = 0; } catch (e) {}
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      v.classList.add("on"); cur = v; curName = name;
      if (prev && prev !== v) { prev.classList.remove("on"); setTimeout(function () { if (prev !== cur) prev.pause(); }, 320); }
      if (name !== "idle" && name !== "rest" && name !== "groom") lastAction = performance.now();
      if (!warmed) { warmed = true; names.forEach(function (n) { vids[n].preload = "auto"; }); }
    }
    function pick() { // where is the feather, compared with where she sits?
      if (px === null) return null;
      var r = stage.getBoundingClientRect(), nx = (px - (r.left + r.width / 2)) / r.width, ny = (py - r.top) / r.height;
      if (ny < 0.45 && Math.abs(nx) < 0.12) return "reach";
      return nx < 0 ? "chase-left" : "chase-right";
    }
    function next() {
      var now = performance.now();
      if (pending) { var a = pending; pending = null; show(a); return; }
      turns++;
      if (!hasPointer) { // phones: her own little routine
        var routine = ["idle", "groom", "idle", "chase-right", "idle", "rest", "idle", "reach", "idle", "chase-left"];
        show(routine[turns % routine.length]); return;
      }
      // left to herself she sits, and now and then rests or grooms
      if (now - lastMove > 6000) { show(turns % 4 === 1 ? "rest" : turns % 4 === 3 ? "groom" : "idle"); return; }
      // the feather is about: sometimes she goes for it at the end of a sit, sometimes she just watches
      if (now - lastAction > 5000 && Math.random() < 0.5) { show(pick() || "idle"); return; }
      show("idle");
    }
    function act(a, sure) {
      if (!a) return;
      if (curName === "idle") { if (sure || Math.random() < 0.45) show(a); else lastAction = performance.now() - 2600; } // not every time
      else if (curName === "rest" || curName === "groom") { if (sure) { pending = a; cur.playbackRate = 2.2; } }
      else if (sure) pending = a;
    }
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      if (px !== null) travelled += Math.abs(e.clientX - px) + Math.abs(e.clientY - py);
      px = e.clientX; py = e.clientY; lastMove = performance.now(); hasPointer = true;
      var r = stage.getBoundingClientRect();
      if (py < r.top - 80 || py > r.bottom + 40) return;
      if (travelled > 260 && lastMove - lastAction > 3500 && !pending) { travelled = 0; act(pick(), false); }
    }, { passive: true });
    stage.closest("section").addEventListener("pointerdown", function (e) { // a click always sends her after the feather
      if (e.target.closest("a, button")) return;
      px = e.clientX; py = e.clientY; lastMove = performance.now(); hasPointer = true;
      act(pick(), true);
    });
    doc.addEventListener("cc:ready", function () { show("idle"); }, { once: true });
    if (body.classList.contains("is-ready")) show("idle");
  }

  /* ------------------------------------------------------------------
     Hotel tour — scroll drives the push-in
  ------------------------------------------------------------------ */
  function initTour() {
    var tour = $(".tour"); if (!tour || !window.CC_SEQ) return;
    var spec = window.CC_SEQ.hotel, seq = new Sequence($("canvas", tour), spec, "cover");
    var title = $(".tour-title", tour), bar = $(".tour-progress i", tour), end = $(".tour-end", tour);
    var cur = 0, target = 0;
    seq.want = 0; seq.load(0);
    function onScroll() {
      var r = tour.getBoundingClientRect(), total = r.height - window.innerHeight;
      target = clamp(-r.top / total, 0, 1);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    (function loop() {
      cur += (target - cur) * 0.12;
      if (Math.abs(target - cur) < 0.0004) cur = target;
      var travel = clamp(cur / 0.9, 0, 1); // last 10% of the scroll holds on the final frame
      seq.want = travel * (spec.n - 1); seq.draw(seq.want);
      if (title) { var o = clamp(1 - cur / 0.14, 0, 1); title.style.opacity = o; title.style.transform = "translateY(" + (1 - o) * -30 + "px)"; title.style.pointerEvents = o < 0.2 ? "none" : ""; }
      if (bar) bar.style.transform = "scaleX(" + cur + ")";
      if (end) { var eo = clamp((cur - 0.84) / 0.12, 0, 1); end.style.opacity = eo; end.style.pointerEvents = eo > 0.6 ? "auto" : "none"; }
      requestAnimationFrame(loop);
    })();
  }

  /* ------------------------------------------------------------------
     Page furniture
  ------------------------------------------------------------------ */
  /* Animation queue. Every [data-q] block plays in reading order:
     heading words one by one, then the sub line words, then each [data-item]
     fading in while moving down into place. */
  function splitWords(el) {
    var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [], n, words = [];
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (t) {
      if (!t.nodeValue.trim()) return;
      var frag = doc.createDocumentFragment();
      t.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(" ")); return; }
        var s = doc.createElement("span"); s.className = "w"; s.textContent = part;
        frag.appendChild(s); words.push(s);
      });
      t.parentNode.replaceChild(frag, t);
    });
    return words;
  }
  function prepQueues() {
    if (reduce || !("IntersectionObserver" in window)) { body.classList.add("no-anim"); return; }
    $$("[data-q]").forEach(function (q) {
      var t = 0;
      $$("[data-words], [data-item]", q).forEach(function (el) {
        if (el.closest("[data-q]") !== q) return;
        if (el.hasAttribute("data-words")) { // headings and sub lines fade in as one piece, not word by word
          el.setAttribute("data-item", "");
          el.style.setProperty("--d", t.toFixed(3) + "s"); t += 0.12;
        } else {
          el.style.setProperty("--d", t.toFixed(3) + "s"); t += 0.15;
        }
      });
      q._total = t;
    });
  }
  function playQueues() {
    if (body.classList.contains("no-anim")) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var q = e.target; io.unobserve(q); q.classList.add("q-in");
        // once the queue has played, drop the delays so hover effects answer at once
        setTimeout(function () { $$("[data-item]", q).forEach(function (el) { el.style.removeProperty("--d"); }); }, (q._total + 1) * 1000);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$("[data-q]").forEach(function (q) { io.observe(q); });
  }

  /* Buttons: the label is stacked twice and rolls up one line on hover */
  function initButtons() {
    $$(".btn, .chip").forEach(function (b) {
      if ($(".roll", b)) return;
      var label = b.textContent.trim(), roll = doc.createElement("span");
      roll.className = "roll";
      var a = doc.createElement("span"), c = doc.createElement("span");
      a.textContent = label; c.textContent = label; c.setAttribute("aria-hidden", "true");
      roll.appendChild(a); roll.appendChild(c);
      b.textContent = ""; b.appendChild(roll);
    });
  }

  /* Page transitions: the old page fades out, the new one settles in from the top */
  function initTransitions() {
    doc.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      var url; try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page (anchor link)
      try { sessionStorage.setItem("cc-nav", "1"); } catch (err) {}
      if (reduce) return;
      e.preventDefault();
      body.classList.add("is-leaving");
      setTimeout(function () { location.href = url.href; }, 200);
    });
    window.addEventListener("pageshow", function (e) { if (e.persisted) body.classList.remove("is-leaving"); });
  }
  /* Menu: a card slides in from the right, the page steps back behind it,
     and a kitten leans out from behind the card's left edge. Each menu item
     has its own kitten; Kittens opens a small breed dropdown. */
  var PEEK = { blh: "assets/img/peek-blh.webp", bsh: "assets/img/peek-bsh.webp", rag: "assets/img/peek-rag.webp" };
  var ITEM_CAT = { "index.html": "blh", "cats.html": "bsh", "hotel.html": "rag", "purrfect-match.html": "blh", "about.html": "bsh", "testimonials.html": "rag", "cat.html": "blh", "blog.html": "rag", "faq.html": "blh", "contact.html": "bsh" };
  var BREEDS = [["cats.html", "All kittens", "blh"], ["cats.html?breed=bsh", "British Shorthair", "bsh"], ["cats.html?breed=blh", "British Longhair", "blh"], ["cats.html?breed=rag", "Ragdoll", "rag"]];
  var CABINS = [["hotel.html", "Cat hotel overview", "rag"], ["premium-suite.html", "Premium Suite", "blh"], ["deluxe-suite.html", "Deluxe Suite", "bsh"],
    ["single-suite.html", "Single Suite", "rag"], ["kitten-cabin.html", "Kitten Cabin", "blh"], ["deluxe-cabin.html", "Deluxe Cabin", "bsh"], ["double-deluxe-cabin.html", "Double Deluxe Cabin", "rag"]];
  var DROPS = { "cats.html": BREEDS, "hotel.html": CABINS }; // menu items that open a smaller list
  var ITEM_NOTE = {
    "index.html": "KoKo, our cat families, Google reviews and the kittens available now.",
    "cats.html": "Available kittens by breed, with what is covered for each one.",
    "hotel.html": "Cat-only boarding: suites, cabins and nightly rates.",
    "purrfect-match.html": "Our personality quiz that suggests three kittens for your home.",
    "about.html": "Our story, our mission and the cat associations we work with.",
    "testimonials.html": "Stories, photos and video reviews from our cat families.",
    "blog.html": "Cat care guides for British Shorthair, British Longhair and Ragdoll owners.",
    "faq.html": "Answers about viewings, health checks, prices and what is included.",
    "premium-suite.html": "Our most spacious suite, for 4 to 5 cats.", "deluxe-suite.html": "A spacious suite for 2 to 3 cats.",
    "single-suite.html": "A private suite for 1 to 2 cats.", "kitten-cabin.html": "A cosy private cabin for one kitten.",
    "deluxe-cabin.html": "A roomier private cabin for one cat.", "double-deluxe-cabin.html": "Our longest private cabin, for one cat.",
    "contact.html": "Our Joo Chiat address, WhatsApp, phone and map.",
    "cats.html?breed=bsh": "Round faces and calm temperaments.",
    "cats.html?breed=blh": "Fluffy coats, gentle and affectionate.",
    "cats.html?breed=rag": "Blue eyes, soft and relaxed in your arms."
  };
  function rollLabel(t) { return '<span class="roll"><span>' + t + '</span><span aria-hidden="true">' + t + "</span></span>"; }
  function initNav() {
    var btn = $(".menu-btn"), src = $(".mobile-menu"); if (!btn || !src) return;
    var links = $$("a", src);
    var card = doc.createElement("nav");
    card.className = "drawer"; card.id = "drawer"; card.setAttribute("aria-label", "Menu"); card.inert = true;
    card.innerHTML =
      '<div class="drawer-top"><button class="drawer-x" type="button">Close</button>' +
      '<a class="btn solid" href="book.html">Book a viewing</a></div>' +
      '<ul class="drawer-links">' + links.map(function (a, i) {
        var href = a.getAttribute("href"), cur = a.getAttribute("aria-current") ? ' aria-current="page"' : "", k = ITEM_CAT[href] || "blh";
        if (DROPS[href]) { // Kittens and Cat Hotel open a smaller list instead of leaving the page
          var id = "drawer-sub-" + i;
          return '<li style="--i:' + i + '"><button class="drawer-drop" type="button" aria-expanded="false" aria-controls="' + id + '" data-cat="' + k + '" data-key="' + href + '"' + cur + ">" + rollLabel(a.textContent) + '<i aria-hidden="true"></i></button>' +
            '<div class="drawer-sub" id="' + id + '"><ul>' + DROPS[href].map(function (b) {
              return '<li><a href="' + b[0] + '" data-cat="' + b[2] + '">' + rollLabel(b[1]) + "</a></li>";
            }).join("") + "</ul></div></li>";
        }
        return '<li style="--i:' + i + '"><a href="' + href + '"' + cur + ' data-cat="' + k + '">' + rollLabel(a.textContent) + "</a></li>";
      }).join("") + "</ul>" +
      '<p class="drawer-note" aria-live="polite"></p>' +
      '<div class="drawer-foot icons">' +
      '<a href="https://www.instagram.com/catconnoisseursg/" target="_blank" rel="noopener" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg></a>' +
      '<a href="https://www.facebook.com/people/Cat-Connoisseur/61555374961053/" target="_blank" rel="noopener" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.2h2.4l.4-2.9h-2.8V9.1c0-.8.3-1.4 1.500-1.400h1.400V5.100c-.3 0-1.100-.100-2.100-.100-2.100 0-3.500 1.300-3.500 3.600v2.300H8.300v2.900h2.500V21z"/></svg></a>' +
      '<a href="https://www.youtube.com/channel/UCyeJJmItsgWaRyg7cTQgFHQ" target="_blank" rel="noopener" aria-label="YouTube" title="YouTube"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2a2.500 2.500 0 0 0-1.800-1.800C18.200 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 0 0 2.400 7.200C2 8.800 2 12 2 12s0 3.200.4 4.800a2.500 2.500 0 0 0 1.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 0 0 1.800-1.800c.4-1.600.4-4.800.4-4.800s0-3.200-.4-4.800zM10 15V9l5.200 3z"/></svg></a>' +
      '<a href="https://wa.me/6585119589" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.200a9.700 9.700 0 0 0-8.300 14.800L2.300 21.800l4.900-1.300A9.700 9.700 0 1 0 12 2.200zm0 1.800a7.900 7.900 0 1 1-4 14.700l-.3-.2-2.900.8.8-2.800-.2-.3A7.900 7.900 0 0 1 12 4zm-3.300 3.900c-.2 0-.5.100-.7.400-.300.300-1 1-1 2.300s1 2.700 1.100 2.900c.100.200 2 3.100 4.900 4.300 2.400.9 2.900.8 3.400.7.500 0 1.700-.700 1.900-1.300.200-.700.200-1.200.200-1.300-.100-.100-.300-.200-.600-.400l-2-.9c-.300-.100-.500-.200-.700.100l-.9 1.200c-.200.200-.300.200-.600.100-.300-.200-1.200-.500-2.300-1.400-.900-.800-1.400-1.700-1.600-2-.200-.300 0-.5.100-.600l.4-.5c.200-.200.200-.300.300-.500.100-.200 0-.400 0-.500l-.9-2.200c-.200-.500-.400-.500-.600-.500z"/></svg></a>' + '</div>';
    var cats = {}, catBox = doc.createElement("div");
    catBox.className = "drawer-cats"; catBox.setAttribute("aria-hidden", "true");
    body.appendChild(catBox); // moves together with the card, so a hidden cat can never show outside its edge
    Object.keys(PEEK).forEach(function (k) {
      var im = doc.createElement("img");
      im.className = "drawer-cat"; im.src = PEEK[k]; im.alt = ""; im.setAttribute("aria-hidden", "true"); im.decoding = "async";
      cats[k] = im; catBox.appendChild(im);
    });
    var veil = doc.createElement("div"); veil.className = "drawer-veil";
    body.appendChild(veil); body.appendChild(card);
    src.remove();
    btn.setAttribute("aria-controls", "drawer");

    // one kitten out at a time: the old one slips back behind the card, then the new one leans out
    var shown = null;
    function showCat(k) {
      if (!cats[k] || k === shown) return;
      if (shown) cats[shown].classList.remove("out");
      shown = k; cats[k].classList.add("out");
    }
    var note = $(".drawer-note", card), noteTimer;
    function setNote(key) {
      var t = ITEM_NOTE[key] || ""; if (note.dataset.key === key) return;
      note.dataset.key = key; note.classList.remove("in");
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { note.textContent = t; if (t) note.classList.add("in"); }, 160);
    }
    $$("[data-cat]", card).forEach(function (el) {
      var key = el.getAttribute("href") || el.dataset.key || "cats.html";
      function hot() { if (!isOpen) return; showCat(el.dataset.cat); setNote(key); }
      el.addEventListener("pointerenter", hot);
      el.addEventListener("focus", hot);
    });

    var drops = $$(".drawer-drop", card);
    drops.forEach(function (drop) {
      drop.addEventListener("click", function () {
        var on = drop.getAttribute("aria-expanded") !== "true";
        drops.forEach(function (d) { if (d !== drop) { d.setAttribute("aria-expanded", "false"); d.parentNode.classList.remove("open"); } }); // one list open at a time
        drop.setAttribute("aria-expanded", on); drop.parentNode.classList.toggle("open", on);
        showCat(drop.dataset.cat);
      });
    });

    // the page parts that step back together, all scaled around the same point on screen
    var parts = function () { return $$(".ticker, .site-header, main, .cta, .site-footer, .wa"); };
    var isOpen = false, picked = null;
    function open(viaKeyboard) {
      if (isOpen) return; isOpen = true;
      var W = window.innerWidth, H = window.innerHeight, ox = W * 0.3, oy = H * 0.5;
      parts().forEach(function (el) {
        var r = el.getBoundingClientRect();
        el.style.transformOrigin = (ox - r.left) + "px " + (oy - r.top) + "px";
      });
      var s = W < 720 ? 0.92 : 0.9, dx = W * (W < 720 ? -0.04 : -0.03);
      veil.style.setProperty("--l", (ox - ox * s + dx) + "px"); veil.style.setProperty("--t", (oy - oy * s) + "px");
      veil.style.setProperty("--w", (W * s) + "px"); veil.style.setProperty("--h", (H * s) + "px");
      body.style.setProperty("--sb", (W - doc.documentElement.clientWidth) + "px");
      body.classList.add("menu-open", "drawer-first"); card.inert = false;
      setTimeout(function () { body.classList.remove("drawer-first"); }, 2600);
      var here = $("[aria-current=page][data-cat]", card);
      showCat(here ? here.dataset.cat : "blh");
      btn.setAttribute("aria-expanded", "true");
      if (viaKeyboard) setTimeout(function () { $(".drawer-links a, .drawer-links button", card).focus({ preventScroll: true }); }, 450);
    }
    function close(refocus) {
      if (!isOpen) return; isOpen = false;
      body.classList.remove("menu-open"); card.inert = true; btn.setAttribute("aria-expanded", "false");
      if (picked) { picked.classList.remove("picked"); picked = null; }
      if (shown) cats[shown].classList.remove("out"); shown = null;
      if (refocus) btn.focus({ preventScroll: true });
    }
    btn.addEventListener("click", function (e) { isOpen ? close() : open(e.detail === 0); });
    // the words in the header (Cats, Cat Hotel, About, Contact) open the same side menu, already on that item
    $$(".head-words [data-open]").forEach(function (w) {
      w.setAttribute("aria-controls", "drawer");
      w.addEventListener("click", function (e) {
        if (isOpen) return close();
        var key = w.dataset.open, item = $$(".drawer-links [data-cat]", card).filter(function (el) { return (el.dataset.key || el.getAttribute("href")) === key; })[0];
        open(false); if (!item) return;
        picked = item.parentNode; picked.classList.add("picked");
        if (item.classList.contains("drawer-drop")) { if (item.getAttribute("aria-expanded") !== "true") item.click(); }
        else drops.forEach(function (d) { d.setAttribute("aria-expanded", "false"); d.parentNode.classList.remove("open"); });
        showCat(item.dataset.cat); setNote(key);
        if (e.detail === 0) setTimeout(function () { item.focus({ preventScroll: true }); }, 450);
      });
    });
    $(".drawer-x", card).addEventListener("click", function () { close(true); });
    veil.addEventListener("click", function () { close(); });
    addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen) close(true); });
    $$("a", card).forEach(function (a) {
      a.addEventListener("click", function () {
        var u = new URL(a.href, location.href);
        if (u.pathname === location.pathname && u.search === location.search) close(); // same page link: just close
      });
    });
  }
  function initTicker() { // top strip: one line at a time, each fading down as the next drops in
    var items = $$(".ticker li"); if (items.length < 2 || reduce) return;
    var i = 0;
    setInterval(function () {
      var cur = items[i]; i = (i + 1) % items.length; var next = items[i];
      cur.classList.remove("on"); cur.classList.add("off");
      next.classList.remove("off"); next.classList.add("on");
      setTimeout(function () { cur.classList.remove("off"); }, 700);
    }, 3200);
  }
  function initCounters() { // stats count up from zero the first time they scroll into view
    var els = $$("[data-count]"); if (!els.length || reduce || !("IntersectionObserver" in window)) return;
    els.forEach(function (el) { el.textContent = (0).toFixed(+el.dataset.decimals || 0); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        var el = e.target, end = parseFloat(el.dataset.count), dec = +el.dataset.decimals || 0, t0 = null, dur = 1400;
        requestAnimationFrame(function step(t) {
          if (t0 === null) t0 = t;
          var p = Math.min(1, (t - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
          el.textContent = (end * eased).toFixed(dec);
          if (p < 1) requestAnimationFrame(step); else el.textContent = end.toFixed(dec);
        });
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) { io.observe(el); });
  }
  /* Cabin listing: two-month calendar, booking card, share and photo gallery */
  function initStay() {
    var stay = $(".stay"); if (!stay) return;
    var data = JSON.parse(stay.dataset.stay), cal = $(".cal", stay), form = $(".book-card", stay);
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var view = new Date(today.getFullYear(), today.getMonth(), 1), start = null, end = null;
    var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var fmt = function (d) { return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear(); };
    var nights = function () { return start && end ? Math.round((end - start) / 864e5) : 0; };
    var arrow = function (dir) { return '<svg viewBox="0 0 16 16"><path d="' + (dir < 0 ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5") + '"/></svg>'; };
    function month(y, m, first, last) {
      var d1 = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = (d1.getDay() + 6) % 7, h = "";
      ["M", "T", "W", "T", "F", "S", "S"].forEach(function (x) { h += '<span class="dow">' + x + "</span>"; });
      for (var i = 0; i < lead; i++) h += "<span></span>";
      for (var d = 1; d <= days; d++) {
        var dt = new Date(y, m, d), t = dt.getTime(), cls = [];
        if (start && t === start.getTime()) cls.push("start");
        if (end && t === end.getTime()) cls.push("end");
        if (start && end && t > start && t < end) cls.push("in-range");
        h += '<button type="button" data-t="' + t + '"' + (dt < today ? " disabled" : "") + (cls.length ? ' class="' + cls.join(" ") + '"' : "") +
          ' aria-label="' + fmt(dt) + '">' + d + "</button>";
      }
      return '<div class="cal-month"><h3>' + (first ? '<button type="button" class="cal-nav prev" aria-label="Previous month"' + (view <= new Date(today.getFullYear(), today.getMonth(), 1) ? " disabled" : "") + ">" + arrow(-1) + "</button>" : "") +
        MONTHS[m] + " " + y + (last ? '<button type="button" class="cal-nav next" aria-label="Next month">' + arrow(1) + "</button>" : "") + '</h3><div class="cal-grid">' + h + "</div></div>";
    }
    function render() {
      var n = new Date(view.getFullYear(), view.getMonth() + 1, 1);
      cal.innerHTML = month(view.getFullYear(), view.getMonth(), true, false) + month(n.getFullYear(), n.getMonth(), false, true);
      if (window.innerWidth <= 760) { var m1 = $(".cal-month", cal); $(".cal-month h3", cal).insertAdjacentHTML("beforeend", '<button type="button" class="cal-nav next" aria-label="Next month">' + arrow(1) + "</button>"); }
      var sum = $(".cal-sum", stay);
      sum.textContent = start && end ? nights() + (nights() === 1 ? " night" : " nights") + ": " + fmt(start) + " to " + fmt(end)
        : start ? "Check-in " + fmt(start) + ". Now pick a check-out date." : "Pick a check-in date, then a check-out date.";
      $$(".date-btn", form).forEach(function (b) { var d = b.dataset.which === "in" ? start : end; b.textContent = d ? fmt(d) : "Add date"; });
      var rate = form.querySelector('input[name="rate"]:checked'), per = rate && rate.value === "public" ? data.public : data.member, tot = $(".total", form);
      if (nights()) { tot.hidden = false; $(".tl", tot).textContent = "$" + per + " × " + nights() + (nights() === 1 ? " night" : " nights"); $(".tv", tot).textContent = "$" + per * nights(); }
      else tot.hidden = true;
    }
    cal.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("prev")) { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); return render(); }
      if (b.classList.contains("next")) { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); return render(); }
      var d = new Date(+b.dataset.t);
      if (!start || end || d <= start) { start = d; end = null; } else end = d;
      $$(".field", form).forEach(function (f) { f.classList.remove("invalid"); });
      render();
    });
    $(".cal-clear", stay).addEventListener("click", function () { start = end = null; render(); });
    $$(".date-btn", form).forEach(function (b) { b.addEventListener("click", function () { $("#dates").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }); }); });
    $$('input[name="rate"]', form).forEach(function (r) { r.addEventListener("change", render); });
    function fail(name, msg) {
      var f = form.querySelector('[data-field="' + name + '"]'); f.classList.add("invalid"); $(".err", f).textContent = msg;
      f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); return f;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      $$(".field", form).forEach(function (f) { f.classList.remove("invalid"); });
      var bad = null;
      if (!start) bad = fail("in", "Please choose a check-in date.");
      else if (!end) bad = fail("out", "Please choose a check-out date.");
      if (bad) { $(".date-btn", bad).focus(); return; }
      var rate = form.querySelector('input[name="rate"]:checked'), isPub = rate && rate.value === "public", per = isPub ? data.public : data.member;
      var msg = ["Hello Cat Connoisseur Hotel, I would like to book the " + data.name + ".", "",
        "Check-in: " + fmt(start), "Check-out: " + fmt(end), "Nights: " + nights(), "Cats staying: " + form.elements.cats.value,
        (rate ? "Rate: " + (isPub ? "Public" : "CC member") + ", $" + per + " a night" : "Rate: $" + per + " a night"), "Estimated total: $" + per * nights()].join("\n");
      window.open("https://wa.me/6585119589?text=" + encodeURIComponent(msg), "_blank", "noopener");
    });
    var share = $("[data-share]", stay);
    if (share) share.addEventListener("click", function () {
      if (navigator.share) { navigator.share({ title: document.title, url: location.href }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { $$(".roll > span", share).forEach(function (x) { x.textContent = "Link copied"; }); });
    });
    var lb = $(".lightbox");
    $$("[data-photo]").forEach(function (b) {
      b.addEventListener("click", function () {
        lb.hidden = false; body.classList.add("lb-open");
        var f = $$(".lb-grid figure", lb)[+b.dataset.photo]; if (f) f.scrollIntoView({ block: "start" });
        $("[data-close]", lb).focus();
      });
    });
    function closeLb() { lb.hidden = true; body.classList.remove("lb-open"); }
    $("[data-close]", lb).addEventListener("click", closeLb);
    addEventListener("keydown", function (e) { if (e.key === "Escape" && !lb.hidden) closeLb(); });
    if (location.hash === "#dates") setTimeout(function () { $("#dates").scrollIntoView({ block: "center" }); }, 300);
    window.addEventListener("resize", render);
    render();
  }

  /* FAQ: answers slide open and closed */
  function initMatch() { // Purrfect Match quiz: four steps, then kittens in the chosen breeds and a WhatsApp hand-off
    var form = $(".qz"); if (!form) return;
    var steps = $$(".qz-step", form), labels = $$(".qz-steps li", form), bar = $(".qz-bar span", form), done = $(".qz-done", form), cur = 0;
    var CODES = { "British Shorthair": "bsh", "British Longhair": "blh", "Ragdoll": "rag" };
    function vals(name) { return $$('[name="' + name + '"]:checked', form).map(function (i) { return i.value; }); }
    function show(n) {
      cur = n;
      steps.forEach(function (s, i) { s.classList.toggle("on", i === n); });
      labels.forEach(function (l, i) { l.classList.toggle("on", i === n); l.classList.toggle("done", i < n); });
      bar.style.width = ((n + 1) / steps.length * 100) + "%";
      var top = form.getBoundingClientRect().top + scrollY - 110; if (scrollY > top) scrollTo({ top: top, behavior: "smooth" });
    }
    function check(step) {
      var bad = [];
      $$("[data-need]", step).forEach(function (f) {
        var key = f.dataset.need, input = $("input", f), ok = input.type === "checkbox" || input.type === "radio" ? vals(key).length > 0 : input.value.trim().length > 1;
        f.classList.toggle("invalid", !ok);
        if (!ok) { bad.push(f); f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); }
      });
      if (bad.length) { var b = bad[0].querySelector("input"); if (b) b.focus({ preventScroll: true }); bad[0].scrollIntoView({ block: "center", behavior: "smooth" }); }
      return !bad.length;
    }
    $$("[data-need] input", form).forEach(function (i) { i.addEventListener("input", function () { i.closest("[data-need]").classList.remove("invalid"); }); i.addEventListener("change", function () { i.closest("[data-need]").classList.remove("invalid"); }); });
    $$("[data-next]", form).forEach(function (b) { b.addEventListener("click", function () { if (check(steps[cur])) show(cur + 1); }); });
    $$("[data-back]", form).forEach(function (b) { b.addEventListener("click", function () { show(cur - 1); }); });
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!check(steps[cur])) return;
      var name = $('[name="name"]', form).value.trim(), breeds = vals("breed"), any = !breeds.length || breeds.indexOf("No preference") > -1;
      var codes = breeds.map(function (b) { return CODES[b]; }).filter(Boolean);
      var kits = (window.CC_KITTENS || []).filter(function (k) { return k.status !== "homed" && (any || codes.indexOf(k.code) > -1); });
      $(".qz-kits", form).innerHTML = kits.map(function (k) {
        return '<a class="qz-kit" href="book.html?kitten=' + k.id + '"><img src="' + k.img + '" alt="' + k.name + '"><b>' + k.name + "</b><span>" + [k.colour, k.breed].filter(Boolean).join(" ") + "</span></a>";
      }).join("");
      $(".qz-none", form).hidden = kits.length > 0;
      $("[data-name]", form).textContent = name;
      var sl = function (n, a, b) { var v = +$('[name="' + n + '"]', form).value; return v === 3 ? "In between" : (v < 3 ? a : b) + (v === 1 || v === 5 ? " (strongly)" : ""); };
      var msg = ["Hi Cat Connoisseur, here are my Purrfect Match answers.", "Name: " + name, "Mobile: " + $('[name="mobile"]', form).value.trim(), "",
        "Energy: " + sl("energy", "Chill and cuddle", "Play and run"), "Curiosity: " + sl("curiosity", "Gentle observer", "Tiny investigator"),
        "Social: " + sl("social", "Introvert", "Social butterfly"), "Affection: " + sl("affection", "Don't-touch-me gremlin", "Bestie in training"), "",
        "Lives with: " + vals("lives_with").join(", "), "Time away: " + vals("time_away").join(""), "Home: " + vals("home_type").join(""), "",
        "Breed: " + breeds.join(", "), "Sex: " + vals("sex").join("")].join("\n");
      $("[data-wa]", form).href = "https://wa.me/6585119589?text=" + encodeURIComponent(msg);
      steps.forEach(function (s) { s.classList.remove("on"); }); $(".qz-steps", form).hidden = true; $(".qz-bar", form).hidden = true; done.hidden = false;
      done.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    $("[data-restart]", form).addEventListener("click", function () { done.hidden = true; $(".qz-steps", form).hidden = false; $(".qz-bar", form).hidden = false; show(0); });
    show(0);
  }
  function initFaq() {
    $$(".qa-q").forEach(function (q) {
      q.addEventListener("click", function () {
        var item = q.parentNode, on = !item.classList.contains("open");
        item.classList.toggle("open", on); q.setAttribute("aria-expanded", on);
      });
    });
  }
  /* ---- kittens: cards, each cat's own page, and the browser (search + breed + status) ---- */
  var KLABEL = { available: "Available", reserved: "Reserved", homed: "Found a loving home" };
  function esc(t) { var d = doc.createElement("div"); d.textContent = t == null ? "" : t; return d.innerHTML.replace(/"/g, "&quot;"); }
  function catUrl(k) { return "cat.html?id=" + encodeURIComponent(k.id); }
  function catLine(k) { return [k.breed, k.colour].filter(Boolean).join(" \u00b7 "); }
  function catWa(k) { return "https://wa.me/6585119589?text=" + encodeURIComponent("Hi Cat Connoisseur, I would like to ask about " + k.name + " (" + catLine(k) + ")."); }
  function catPromise() { return (window.CC_KITTEN_PROMISE || []).map(function (t) { return "<b>" + esc(t) + "</b>"; }).join(""); }
  function catCovered(k) { return (k.covered || window.CC_KITTEN_COVERED || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join(""); }
  function catCta(k) { return '<div class="kc-cta"><a class="btn solid" href="book.html?kitten=' + esc(k.id) + '">Book a visit</a></div>'; }
  function catBadge(k) { // every listed kitten is available, so only the exceptions get a tag
    return k.status === "reserved" || k.status === "homed" ? '<span class="kc-status ' + k.status + '">' + KLABEL[k.status] + "</span>" : "";
  }
  // the same four scales as the Purrfect Match quiz, so a visitor can compare a kitten with their own answers
  var TRAITS = [["energy", "Energy", "Chill and cuddle", "Play and run"], ["curiosity", "Curiosity", "Gentle observer", "Tiny investigator"],
    ["social", "Social confidence", "Introvert", "Social butterfly"], ["affection", "Affection", "Don\u2019t-touch-me gremlin", "Bestie in training"]];
  /* What each breed is generally like, from our own cat care guides. Used on a cat's page, and for the sliders until that cat has its own scores. */
  var BREEDS = {
    "British Longhair": { traits: { energy: 2, curiosity: 3, social: 4, affection: 4 }, coat: "Semi-long and plush", build: "Medium to large",
      intro: "The British Longhair is the fluffier cousin of the British Shorthair: the same sturdy build and round face, under a soft, flowing coat.",
      care: [["temper", "Calm by nature", "Gentle and laid-back. Playful as kittens, but composed with it."], ["brush", "Regular brushing", "The longer coat needs regular grooming to keep tangles and mats away."],
        ["family", "Good with family", "Typically good with children and other pets, in a home with somewhere peaceful to rest."], ["clock", "Fine for a few hours", "Affectionate, and independent enough to be left alone for a few hours."]], guide: "blog-british-longhair-cat-breed-size-characteristics-traits.html" },
    "British Shorthair": { traits: { energy: 2, curiosity: 3, social: 3, affection: 4 }, coat: "Short, dense and plush", build: "Medium to large",
      intro: "The British Shorthair is the classic teddy bear cat: a broad head, full cheeks and a dense, plush coat.",
      care: [["temper", "Calm and loyal", "Affectionate without being overly demanding."], ["brush", "Weekly brushing", "Once a week is generally enough, a little more when shedding."],
        ["family", "Easy to live with", "Friendly and adaptable, with families, single owners and other pets."], ["clock", "Happy with alone time", "Enjoys company and copes well when the house is empty."]], guide: "blog-british-shorthair-a-guide-to-cat-breed-characteristics-and-c.html" },
    "Ragdoll": { traits: { energy: 2, curiosity: 3, social: 5, affection: 5 }, coat: "Semi-long and silky", build: "Large",
      intro: "Ragdolls are known for blue eyes, silky fur and a habit of going limp when picked up.",
      care: [["temper", "Docile and trusting", "Famously gentle, with a relaxed, easygoing nature."], ["brush", "Brush 2 to 3 times a week", "Keeps the silky coat smooth and cuts down on shedding."],
        ["family", "Good with everyone", "Suits families, including those with children or other pets."], ["clock", "Loves company", "Often called puppy-like. Does best with plenty of attention and playtime."]], guide: "blog-ragdoll-cat-singapore-size-prices-and-characteristics.html" }
  };
  var CIC = { // line icons
    temper: '<path d="M4 10 5.500 4l4 3h5l4-3L20 10v4a8 6.500 0 0 1-16 0z"/><path d="M9 12v.6M15 12v.6M10.500 16c.9.700 2.100.700 3 0"/>',
    brush: '<rect x="3" y="4" width="18" height="6" rx="3"/><path d="M6 10v4M9 10v4M12 10v4M15 10v4M18 10v4"/><path d="M8 20h8"/>',
    family: '<path d="M3 11 12 4l9 7"/><path d="M5.500 9.500V20h13V9.500"/><path d="M12 16.800s-2.800-1.700-2.800-3.600a1.500 1.500 0 0 1 2.800-.9 1.500 1.500 0 0 1 2.800.9c0 1.900-2.800 3.600-2.800 3.600z"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'
  };
  function catTraits(k) {
    var own = k.traits || {}, set = TRAITS.some(function (x) { return +own[x[0]] > 0; }), b = BREEDS[k.breed], t = set ? own : b ? b.traits : null;
    if (!t) return "";
    return '<div class="cp-traits"><h3 class="display d-md">Personality</h3><p class="cp-traits-note">' +
      (set ? "How our team would describe " + esc(k.name) + "." : "Typical of the " + esc(k.breed) + " breed." + (k.status !== "homed" ? " Meet " + esc(k.name) + " to see the real thing." : "")) + "</p>" +
      TRAITS.filter(function (x) { return +t[x[0]] > 0; }).map(function (x) {
      var n = Math.max(1, Math.min(5, Math.round(+t[x[0]]))), pc = (n - 1) * 25;
      return '<div class="ptrait"><span class="ptrait-name">' + x[1] + '</span><span class="ptrait-track" role="img" aria-label="' + x[1] + ": " + n + " out of 5, from " + x[2] + " to " + x[3] + '"><i style="--to:' + pc + '%"></i><b style="--to:' + pc + '%"></b></span>' +
        '<span class="ptrait-ends"><span>' + x[2] + "</span><span>" + x[3] + "</span></span></div>";
    }).join("") + '<a class="ptrait-quiz" href="purrfect-match.html">Take the Purrfect Match quiz to compare</a></div>';
  }
  /* Likes: a heart on each cat's page. The shared count needs the database; until then a like is remembered in this browser only. */
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.700c0 5.600-7.500 10.200-7.500 10.200z"/></svg>';
  function likedSet() { try { return JSON.parse(localStorage.getItem("cc-liked") || "[]"); } catch (e) { return []; } }
  function likeCount(k) { return Math.max(0, +k.likes || 0) + (!(window.CC_CONFIG || {}).supabaseUrl && likedSet().indexOf(k.id) > -1 ? 1 : 0); }
  function likeWords(n) { return n + (n === 1 ? " like" : " likes"); }
  function likeHtml(k) {
    var on = likedSet().indexOf(k.id) > -1;
    return '<button class="cp-like' + (on ? " on" : "") + '" type="button" data-like="' + esc(k.id) + '" aria-pressed="' + on + '" aria-label="Like ' + esc(k.name) + '">' + HEART + '<span data-like-n aria-live="polite">' + likeWords(likeCount(k)) + "</span></button>";
  }
  function initLike(box, k) {
    var b = $("[data-like]", box); if (!b) return;
    b.addEventListener("click", function () {
      var set = likedSet(), i = set.indexOf(k.id), on = i < 0, cfg = window.CC_CONFIG || {}, nEl = $("[data-like-n]", b);
      if (on) set.push(k.id); else set.splice(i, 1);
      try { localStorage.setItem("cc-liked", JSON.stringify(set)); } catch (e) {}
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
      if (!cfg.supabaseUrl) { nEl.textContent = likeWords(likeCount(k)); return; }
      k.likes = Math.max(0, (+k.likes || 0) + (on ? 1 : -1)); nEl.textContent = likeWords(k.likes);
      fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/like_cat", { method: "POST", headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify({ cat_id: k.id, delta: on ? 1 : -1 }) })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (n) { if (typeof n === "number") { k.likes = n; nEl.textContent = likeWords(n); } }).catch(function () {});
    });
  }
  function kittenCard(k) {
    var open = k.status !== "homed", line = catLine(k), url = catUrl(k);
    var pills = [k.sex, k.born ? "Born " + k.born : ""].filter(Boolean).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("");
    return '<article class="kitten kcard" data-breed="' + esc(k.code) + '" data-status="' + esc(k.status === "homed" || k.status === "reserved" ? k.status : "available") + '" data-find="' + esc([k.name, k.breed, k.colour, k.sex, KLABEL[k.status] || ""].join(" ").toLowerCase()) + '" data-item>' +
      '<a class="ph" href="' + url + '" aria-label="See ' + esc(k.name) + '"><img src="' + esc(k.img) + '" alt="' + esc(k.name + ", " + line) + '" loading="lazy">' + catBadge(k) + "</a>" +
      '<div class="kc-body">' +
        '<div class="kc-top"><h3 class="display d-md"><a href="' + url + '">' + esc(k.name) + "</a></h3>" + (pills ? '<div class="kc-pills">' + pills + "</div>" : "") + "</div>" +
        '<p class="kc-line">' + esc(line) + "</p>" +
        (k.quote ? '<p class="kc-quote">\u201c' + esc(k.quote) + "\u201d</p>" : "") +
        '<div class="kc-promise">' + catPromise() + "</div>" +
        '<ul class="covered">' + catCovered(k) + "</ul>" +
        '<a class="kc-more" href="' + url + '">View ' + esc(k.name) + "\u2019s page</a>" +
        (open ? catCta(k) : "") +
      "</div></article>";
  }
  function initKittens() { // kitten cards are drawn from the cats list (the website editor, or js/kittens.js)
    var box = $("[data-kittens]"), list = window.CC_KITTENS || []; if (!box) return;
    if (box.dataset.kittens === "open") list = list.filter(function (k) { return k.status !== "homed"; });
    box.insertAdjacentHTML("afterbegin", list.map(kittenCard).join(""));
  }
  function catText(k) { // the editor's write-up, or a plain one from the breed when there is none yet
    var b = BREEDS[k.breed];
    return k.about || (b ? k.name + " is a " + [k.colour.toLowerCase(), k.breed].filter(Boolean).join(" ") + " kitten at our Joo Chiat cattery.\n" + b.intro : "");
  }
  function catMore(k) { // everything under the photo
    var b = BREEDS[k.breed], open = k.status !== "homed", name = esc(k.name), out = "";
    var loves = String(k.loves || "").split(/[,\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var paras = catText(k).split(/\n+/).filter(Boolean);
    if (!k.quote && paras.length > 1) paras = paras.slice(1); // the first one is already beside the photo
    var text = paras.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
    out += '<section class="cp-meet"><span class="cp-ghost" aria-hidden="true" style="--fit:' + Math.min(19, 76 / Math.max(1, k.name.length)).toFixed(1) + 'vw">' + name + '</span><div class="wrap cp-meet-in">' +
      '<div class="cp-about"><h2 class="display d-lg">' + (open ? "Meet " : "About ") + name + "</h2>" + text +
        (loves.length ? '<div class="cp-loves"><h3 class="display d-md">' + name + ' loves</h3><ul>' + loves.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") + "</div>" +
      '<div class="cp-cut' + (k.cut ? "" : " framed") + '"><img src="' + esc(k.cut || k.img) + '" alt="' + name + '" loading="lazy"></div>' + catTraits(k) + "</div></section>";
    if (b) out += '<section class="section"><div class="wrap"><div class="head"><h2 class="display d-lg">Living with a ' + esc(k.breed) + '</h2><p class="lede">' + esc(b.intro) + "</p></div>" +
      '<div class="cp-care">' + b.care.map(function (c) { return '<div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CIC[c[0]] + '</svg><h3 class="display">' + c[1] + "</h3><p>" + c[2] + "</p></div>"; }).join("") + "</div>" +
      '<p class="cp-guide"><a href="' + b.guide + '">Read our full ' + esc(k.breed) + " guide</a></p></div></section>";
    if (open) out += '<section class="section cp-home"><div class="wrap cp-home-in"><div><h2 class="display d-lg">What comes home with ' + name + '</h2><ul class="cp-list">' +
        ["2 vaccinations", "Health check", "Internal and external deworming", "Microchip", "Pedigree certificate", "Litter box trained", "Scratch board trained", "Basic grooming before collection", "Starter pack with food, toys and necessities", "Lifetime support"].map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>" +
      '<div><h2 class="display d-lg">How a visit works</h2><ol class="cp-steps">' +
        "<li><b>Book a time</b><span>Choose a day and tell us you would like to meet " + name + ".</span></li>" +
        "<li><b>Spend 45 to 60 minutes together</b><span>Cuddle, play and ask us anything. It is $30 per person, waived if you take a cat home after the session.</span></li>" +
        "<li><b>See if you suit each other</b><span>We talk through temperament, energy and your home before you decide.</span></li></ol>" +
        '<a class="btn solid" href="book.html?kitten=' + esc(k.id) + '">Book a visit</a></div></div></section>';
    return out;
  }
  function initReveal(root) { // sliders fill and the cat rises when they scroll into view
    var els = $$(".cp-traits, .cp-cut", root);
    if (!("IntersectionObserver" in window)) return els.forEach(function (e) { e.classList.add("in"); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: 0.2 });
    els.forEach(function (e) { io.observe(e); });
    var im = $(".cp-cut:not(.framed) img", root), fit = function () { im.parentNode.classList.toggle("wide", im.naturalWidth > im.naturalHeight); }; // a cat lying long gets more room
    if (im) { if (im.complete) fit(); else im.addEventListener("load", fit); }
  }
  function initCat() { // cat.html?id=koko : one cat's own page, then more cats to look at
    var box = $("[data-catpage]"); if (!box) return;
    var list = window.CC_KITTENS || [], id = params.get("id"), k = list.filter(function (x) { return x.id === id; })[0];
    if (!k) {
      box.innerHTML = '<div class="wrap cp-gone"><h1 class="display d-lg">This kitten is no longer listed</h1><p class="lede">It may have found its home. Have a look at the kittens we have now.</p><div class="btn-row"><a class="btn solid" href="cats.html#kittens">See all kittens</a></div></div>';
    } else {
      var open = k.status !== "homed", line = catLine(k), photos = [k.img].concat(k.photos || []).filter(Boolean);
      var br = BREEDS[k.breed] || {}, facts = [["Breed", k.breed], ["Colour", k.colour], ["Sex", k.sex], ["Born", k.born], ["Coat", br.coat], ["Adult size", br.build]].filter(function (f) { return f[1]; });
      doc.title = k.name + ", " + line + " kitten | Cat Connoisseur";
      var md = $('meta[name="description"]'); if (md) md.setAttribute("content", k.name + " is a " + line + " kitten at Cat Connoisseur, Joo Chiat, Singapore. Book a visit to meet " + k.name + ".");
      box.innerHTML = '<div class="wrap"><a class="small back" href="cats.html#kittens">All kittens</a><div class="cp">' +
        '<div class="cp-gallery"><div class="cp-main"><img src="' + esc(photos[0] || "") + '" alt="' + esc(k.name + ", " + line) + '"></div>' +
          (photos.length > 1 ? '<div class="cp-thumbs">' + photos.map(function (p, i) { return '<button type="button" class="' + (i ? "" : "on") + '" data-src="' + esc(p) + '" aria-label="Photo ' + (i + 1) + " of " + esc(k.name) + '"><img src="' + esc(p) + '" alt="" loading="lazy"></button>'; }).join("") + "</div>" : "") + "</div>" +
        '<div class="cp-info">' + catBadge(k) +
          '<div class="cp-title"><h1 class="display d-xl">' + esc(k.name) + "</h1>" + likeHtml(k) + "</div>" +
          '<p class="kc-line">' + esc(line) + "</p>" +
          (k.quote ? '<p class="kc-quote">\u201c' + esc(k.quote) + "\u201d</p>" : '<p class="cp-short">' + esc(catText(k).split(/\n+/)[0]) + "</p>") +
          '<dl class="cp-facts">' + facts.map(function (f) { return "<div><dt>" + f[0] + "</dt><dd>" + esc(f[1]) + "</dd></div>"; }).join("") + "</dl>" +
          '<div class="kc-promise">' + catPromise() + "</div>" +
          '<ul class="covered">' + catCovered(k) + "</ul>" +
          (open ? catCta(k) : '<div class="kc-cta"><a class="btn solid" href="cats.html#kittens">See available kittens</a></div>') +
        "</div></div></div>";
      var extra = $("[data-cat-extra]"); if (extra) { extra.innerHTML = catMore(k); initReveal(extra); }
      initLike(box, k);
      box.addEventListener("click", function (e) {
        var b = e.target.closest(".cp-thumbs button"); if (!b) return;
        $(".cp-main img", box).src = b.dataset.src;
        $$(".cp-thumbs button", box).forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    }
    var more = $("[data-cat-more]"); if (!more) return;
    var rest = list.filter(function (x) { return x.id !== id && x.status !== "homed"; });
    if (k) rest.sort(function (a, b) { return (b.breed === k.breed) - (a.breed === k.breed); });
    rest = rest.slice(0, 3);
    if (!rest.length) return;
    $(".kittens", more).innerHTML = rest.map(kittenCard).join("");
    more.hidden = false;
  }
  function initVideoReviews() { // tap a video review to play it, with sound, in a simple overlay
    var modal = $(".vmodal"); if (!modal) return; var v = $("video", modal);
    body.appendChild(modal); // on top of everything, so no moving section can clip or hide it
    // clear skip buttons under the video, as well as the player's own bar
    var ctl = doc.createElement("div"); ctl.className = "vmodal-ctl";
    ctl.innerHTML = '<button type="button" data-skip="-10">Back 10s</button><button type="button" data-play>Pause</button><button type="button" data-skip="10">Forward 10s</button>';
    var boxv = doc.createElement("div"); boxv.className = "vmodal-box"; v.parentNode.insertBefore(boxv, v); boxv.appendChild(v); boxv.appendChild(ctl);
    function close() { v.pause(); v.removeAttribute("src"); v.load(); modal.hidden = true; body.classList.remove("vmodal-open"); }
    doc.addEventListener("click", function (e) {
      var b = e.target.closest(".vrev"); if (!b) return;
      v.src = b.dataset.video; modal.hidden = false; body.classList.add("vmodal-open"); var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
    ctl.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.skip) { var t = (v.currentTime || 0) + parseFloat(b.dataset.skip); v.currentTime = Math.max(0, Math.min(isFinite(v.duration) ? v.duration - 0.2 : t, t)); }
      else if (v.paused) v.play(); else v.pause();
    });
    v.addEventListener("play", function () { $("[data-play]", ctl).textContent = "Pause"; });
    v.addEventListener("pause", function () { $("[data-play]", ctl).textContent = "Play"; });
    $(".vmodal-x", modal).addEventListener("click", close);
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    doc.addEventListener("keydown", function (e) {
      if (modal.hidden) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") v.currentTime = Math.min((v.duration || 1e9) - 0.2, v.currentTime + 10);
      if (e.key === "ArrowLeft") v.currentTime = Math.max(0, v.currentTime - 10);
    });
  }
  function initTestimonials() { // "Read the full story" opens the rest of a testimonial
    $$(".tc-toggle").forEach(function (b) {
      b.addEventListener("click", function () {
        var card = b.closest(".tcard"), open = card.classList.toggle("open");
        b.setAttribute("aria-expanded", open); b.textContent = open ? "Show less" : "Read the full story";
      });
    });
  }
  function initChips() { // the kitten browser: a search box, and breed and status lists with counts
    var kb = $("[data-kb]"); if (!kb) return;
    var rows = $$(".kb-row", kb), input = $(".kb-search input", kb), count = $(".kb-count", kb), empty = $(".kittens-empty", kb), cards = $$(".kitten[data-breed]", kb);
    var state = { breed: "all", status: "all", q: "" };
    rows.forEach(function (r) { // how many cats each row holds
      var g = r.parentNode.dataset.group, f = r.dataset.filter;
      var n = cards.filter(function (k) { return f === "all" || k.dataset[g] === f; }).length;
      var b = doc.createElement("span"); b.className = "n"; b.textContent = n; r.appendChild(b);
    });
    function apply() {
      var shown = 0, words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      cards.forEach(function (k) {
        var ok = (state.breed === "all" || k.dataset.breed === state.breed) && (state.status === "all" || k.dataset.status === state.status) &&
          words.every(function (w) { return (k.dataset.find || "").indexOf(w) > -1; });
        k.classList.toggle("hide", !ok); if (ok) shown++;
      });
      rows.forEach(function (x) { var on = state[x.parentNode.dataset.group] === x.dataset.filter; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
      if (count) count.textContent = shown + (shown === 1 ? " kitten" : " kittens");
      if (empty) empty.hidden = shown > 0;
    }
    rows.forEach(function (r) { r.addEventListener("click", function () { state[r.parentNode.dataset.group] = r.dataset.filter; apply(); }); });
    if (input) input.addEventListener("input", function () { state.q = input.value.trim(); apply(); });
    var clear = $(".kb-clear", kb);
    if (clear) clear.addEventListener("click", function () { state = { breed: "all", status: "all", q: "" }; if (input) input.value = ""; apply(); });
    var want = params.get("breed");
    if (want && rows.some(function (c) { return c.parentNode.dataset.group === "breed" && c.dataset.filter === want; })) state.breed = want;
    apply();
  }

  /* Viewing booking: checks every field, then hands the request to WhatsApp */
  function initBooking() {
    var form = $("#book-form"); if (!form) return;
    var btn = $("button[type=submit]", form), done = $(".form-done", form), pick = $(".pick", form);
    var kitten = null, date = form.elements.date;
    var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    date.min = today.toISOString().slice(0, 10);

    var id = params.get("kitten"), list = window.CC_KITTENS || [];
    kitten = list.filter(function (k) { return k.id === id; })[0] || null;
    if (kitten && pick) {
      $("img", pick).src = kitten.img; $("img", pick).alt = kitten.name;
      $("b", pick).textContent = kitten.name; $("div span:last-child", pick).textContent = [kitten.colour, kitten.breed].filter(Boolean).join(" ");
      pick.hidden = false;
      var box = form.querySelector('input[name="breed"][data-code="' + kitten.code + '"]'); if (box) box.checked = true;
      $("button", pick).addEventListener("click", function () { kitten = null; pick.hidden = true; });
    }

    function label(text) { $$(".roll > span", btn).forEach(function (s) { s.textContent = text; }); if (!$(".roll", btn)) btn.textContent = text; }
    function fail(field, msg) {
      field.classList.add("invalid"); $(".err", field).textContent = msg;
      field.classList.remove("shake"); void field.offsetWidth; field.classList.add("shake");
      var input = $("input, select", field); if (input) input.setAttribute("aria-invalid", "true");
      return field;
    }
    function clear(field) { field.classList.remove("invalid", "shake"); $$("input, select", field).forEach(function (i) { i.removeAttribute("aria-invalid"); }); }
    $$(".field", form).forEach(function (f) {
      f.addEventListener("input", function () { clear(f); }); f.addEventListener("change", function () { clear(f); });
    });
    function val(name) { return (form.elements[name].value || "").trim(); }
    function checked(name) { return $$('input[name="' + name + '"]:checked', form).map(function (i) { return i.value; }); }
    function F(name) { return form.querySelector('[data-field="' + name + '"]'); }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = [];
      $$(".field", form).forEach(clear);
      if (!val("pax")) bad.push(fail(F("pax"), "Please choose how many people are coming."));
      if (!val("date")) bad.push(fail(F("date"), "Please choose a date."));
      else if (val("date") < date.min) bad.push(fail(F("date"), "Please choose today or a later date."));
      if (!val("time")) bad.push(fail(F("time"), "Please choose a time of day."));
      if (val("name").length < 2) bad.push(fail(F("name"), "Please enter your full name."));
      if (val("phone").replace(/\D/g, "").length < 8) bad.push(fail(F("phone"), "Please enter a phone number with at least 8 digits."));
      if (val("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("email"))) bad.push(fail(F("email"), "Please enter a valid email address, or leave it empty."));
      if (!checked("kids").length) bad.push(fail(F("kids"), "Please tell us if any children are coming."));
      if (!checked("breed").length) bad.push(fail(F("breed"), "Please choose at least one breed."));
      if (!form.elements.agree.checked) bad.push(fail(F("agree"), "Please tick this box to continue."));
      if (bad.length) { var first = $("input, select", bad[0]); if (first) first.focus(); return; }

      var when = new Date(val("date") + "T12:00:00").toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
      var lines = ["Hello Cat Connoisseur, I would like to book a private kitten viewing.", "",
        "Name: " + val("name"), "Phone: " + val("phone")];
      if (val("email")) lines.push("Email: " + val("email"));
      lines.push("Visitors: " + val("pax"), "Children coming: " + checked("kids")[0], "Preferred date: " + when, "Preferred time: " + val("time"),
        "Breed: " + checked("breed").join(", "), "Gender preference: " + (checked("gender")[0] || "No preference"));
      if (kitten) lines.push("Kitten: " + kitten.name + " (" + kitten.breed + ")");
      var url = "https://wa.me/6585119589?text=" + encodeURIComponent(lines.join("\n"));

      btn.disabled = true; label("Opening WhatsApp");
      var win = window.open(url, "_blank", "noopener");
      $("a.link", done).href = url;
      $("p", done).textContent = win === null && !/Mobi|Android/i.test(navigator.userAgent)
        ? "WhatsApp did not open. Your details are still here. Use the link below to send your request."
        : "Your request is ready in WhatsApp. Press send there and it reaches us. We will reply on WhatsApp to confirm your slot.";
      done.hidden = false; done.scrollIntoView({ block: "nearest" });
      setTimeout(function () { btn.disabled = false; label("Send request on WhatsApp"); }, 4000);
    });
  }
  function initVideos() { // only play looping videos while they are on screen
    var vids = $$("video[data-loop]"); if (!vids.length) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { if (e.target.dataset.userPaused) return; var p = e.target.play(); if (p && p.catch) p.catch(function () {}); } else e.target.pause(); });
    }, { threshold: 0.15 });
    vids.forEach(function (v) { io.observe(v); });
  }

  function initTourToggles() { // click (or Enter / Space) on an inline room tour video pauses and plays it
    $$("video[data-toggle]").forEach(function (v) {
      function toggle() {
        if (v.paused) { v.dataset.userPaused = ""; v.play(); } else { v.dataset.userPaused = "1"; v.pause(); }
      }
      v.addEventListener("click", toggle);
      v.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    });
  }

  /* ------------------------------------------------------------------
     The three cats from the logo play along the footer line: they run in
     from the left, stop in the middle in their logo poses, play a little,
     then chase each other off the right end, and it starts again.
     Only moves while the footer is on screen.
  ------------------------------------------------------------------ */
  function initFootCats() {
    var bar = $(".foot-bottom"); if (!bar) return;
    // logo drawing units: where each cat stands, its size, and how long after the leader it starts
    var CATS = [{ x: 0, w: 159, h: 126, d: 0.75 }, { x: 170, w: 116, h: 138, d: 0.4 }, { x: 319, w: 210, h: 153, d: 0 }];
    var RUN_W = 180, RUN_H = 116, FRAMES = 22, ALL = 529;
    var way = doc.createElement("div"); way.className = "foot-cats"; way.setAttribute("aria-hidden", "true");
    CATS.forEach(function (c, i) {
      c.el = doc.createElement("div"); c.el.className = "fc fc-" + (i + 1);
      c.el.innerHTML = '<i class="fc-run"></i><img class="fc-pose" src="assets/img/foot-cat-' + (i + 1) + '.png" alt="" decoding="async">';
      c.run = c.el.firstChild; way.appendChild(c.el);
    });
    bar.insertBefore(way, bar.firstChild); bar.classList.add("has-cats");
    var W, S, V, SLOW, start, HOLD = 4.2, GAP = 1.1;
    function size() {
      W = way.clientWidth; S = W < 600 ? 0.27 : 0.36; V = W < 600 ? 210 : 340; SLOW = W < 600 ? 60 : 110;
      start = (W - ALL * S) / 2;
      CATS.forEach(function (c) {
        c.el.style.width = c.w * S + "px"; c.el.style.height = c.h * S + "px";
        c.run.style.width = RUN_W * S + "px"; c.run.style.height = RUN_H * S + "px"; c.run.style.left = (c.w - RUN_W) / 2 * S + "px";
        c.stop = start + c.x * S; c.in = c.stop + RUN_W * S; c.out = W - c.stop + RUN_W * S;
        c.tin = (c.in - SLOW) / V + 2 * SLOW / V; c.tout = (c.out - SLOW) / V + 2 * SLOW / V;
      });
    }
    function put(c, x, dist, running) {
      c.el.style.transform = "translateX(" + x.toFixed(1) + "px)";
      if (running) c.run.style.backgroundPosition = (Math.floor(dist / (W < 600 ? 62 : 92) * FRAMES) % FRAMES) / (FRAMES - 1) * 100 + "% 0";
      if (c.on !== running) { c.on = running; c.el.classList.toggle("running", running); }
    }
    function frame(t) {
      var here = Math.max.apply(0, CATS.map(function (c) { return c.d + c.tin; })), go = here + HOLD, end = 0;
      CATS.forEach(function (c) {
        var a = t - c.d, z = t - go - c.d, D;
        if (a < c.tin) { // full speed, then slow down into place
          a = Math.max(0, a); var t1 = (c.in - SLOW) / V, r = a - t1;
          D = r < 0 ? V * a : c.in - SLOW + V * r - V * V * r * r / (4 * SLOW);
          put(c, c.stop - c.in + D, D, c.tin - a > 0.12);
        } else if (z < 0) put(c, c.stop, 0, false);
        else { // push off, then full speed to the end of the line
          var up = 2 * SLOW / V; D = z < up ? V * V * z * z / (4 * SLOW) : SLOW + V * (z - up);
          put(c, c.stop + Math.min(D, c.out), D, true);
        }
        end = Math.max(end, go + c.d + c.tout);
      });
      return end + GAP;
    }
    size();
    if (reduce || !window.IntersectionObserver) { CATS.forEach(function (c) { put(c, c.stop, 0, false); }); window.addEventListener("resize", function () { size(); CATS.forEach(function (c) { put(c, c.stop, 0, false); }); }); return; }
    var clock = 0, last = 0, raf = 0;
    function tick(now) { clock += Math.min(0.05, (now - last) / 1000); last = now; if (clock > frame(clock)) clock = 0; raf = requestAnimationFrame(tick); }
    frame(0);
    window.addEventListener("resize", function () { if (way.clientWidth !== W) { size(); frame(clock); } });
    new IntersectionObserver(function (es) {
      var on = es[es.length - 1].isIntersecting;
      if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
      else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    }).observe(way);
  }

  function initMarquee() { // clone each track once so the -50% loop is seamless; speed scales with width
    $$(".marquee-row").forEach(function (row) {
      var track = $(".marquee-track", row), copy = track.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      $$("a, button", copy).forEach(function (el) { el.tabIndex = -1; });
      row.appendChild(copy);
      row.style.setProperty("--mq-dur", Math.max(40, track.scrollWidth / 38) + "s");
    });
  }

  initMarquee();
  initVideoReviews(); // first and on its own: a tap plays the video even while the rest of the page is still loading
  initFootCats();
  if (params.has("demo")) buildSwitcher(); // internal only: add ?demo to the URL to compare preloaders
  initTourToggles();
  /* The cats come from the website editor (/admin/): the "cats" table in Supabase once js/config.js has the two
     values, or, before that, the draft list the editor keeps in this browser. If neither answers, js/kittens.js is used. */
  function loadCats(done) {
    var cfg = window.CC_CONFIG || {}, CODE = { "British Shorthair": "bsh", "British Longhair": "blh", "Ragdoll": "rag" }, over = false;
    function use(rows) {
      if (over) return; over = true;
      var was = {}; (window.CC_KITTENS || []).forEach(function (x) { was[x.id] = x; });
      if (rows) window.CC_KITTENS = rows.map(function (r) { return { cut: r.cut || (was[r.id] || {}).cut || "", id: r.id, name: r.name, breed: r.breed, code: CODE[r.breed] || r.code || "", colour: r.colour || "", sex: r.sex || "", born: r.born || "", status: r.status || "available", quote: r.quote || "", img: r.img || "", photos: Array.isArray(r.photos) ? r.photos : [], about: r.about || "", traits: r.traits && typeof r.traits === "object" ? r.traits : {}, loves: r.loves || "", likes: +r.likes || 0 }; });
      done();
    }
    if (!$("[data-kittens], [data-catpage], #book-form, .qz")) return use(null);          // this page shows no cats
    if (cfg.supabaseUrl && cfg.supabaseAnonKey && window.fetch) {
      setTimeout(function () { use(null); }, 3500);                        // never hold the page for a slow connection
      fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/cats?select=*&order=sort.asc,created_at.asc", { headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey } })
        .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (rows) { use(Array.isArray(rows) ? rows : null); }).catch(function () { use(null); });
      return;
    }
    var draft = null;
    try { draft = JSON.parse(localStorage.getItem("cc-cats-draft") || "null"); } catch (e) {}
    use(Array.isArray(draft) ? draft.slice().sort(function (x, y) { return (x.sort || 0) - (y.sort || 0); }) : null);
  }
  loadCats(function () {
    initNav(); initTicker(); initCounters(); initKittens(); initCat(); initTestimonials(); initChips(); initStay(); initFaq(); initMatch(); initKoko(); initRunner(); initPlay(); initWand(); initTour(); initVideos();
    initButtons(); initTransitions(); prepQueues(); initBooking();
    doc.addEventListener("cc:ready", playQueues, { once: true });
    runPreloader(preId);
  });
})();
