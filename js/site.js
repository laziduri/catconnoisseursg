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
    1: { cls: "pre--paw", src: "assets/video/pre-paw.mp4", exitAt: 4.75, light: true },
    2: { cls: "pre--portal", src: "assets/video/pre-portal.mp4", exitAt: 4.2, origin: [0.484, 0.617] },
    3: { cls: "pre--koko", src: "assets/video/pre-koko.mp4", exitAt: 5.9, word: true }
  };
  var params = new URLSearchParams(location.search);
  var preId = params.has("pre") ? parseInt(params.get("pre"), 10) : parseInt(body.dataset.pre || "1", 10);
  if (reduce) preId = 0;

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
    var el = doc.createElement("div");
    el.className = "pre " + cfg.cls + (cfg.light ? " light-ui" : "");
    el.innerHTML =
      '<video muted playsinline preload="auto" src="' + cfg.src + '"></video>' +
      (cfg.word ? '<div class="pre-word"><span class="eyebrow">Cat Connoisseur · Joo Chiat, Singapore</span></div>' : "") +
      '<div class="pre-ui"><span></span><button class="pre-skip" type="button">Skip intro</button></div>';
    body.appendChild(el);
    var video = $("video", el), done = false, raf;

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
    $(".pre-skip", el).addEventListener("click", finish);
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
  function initKoko() {
    var canvas = $("#koko"); if (!canvas || !window.CC_SEQ) return;
    var spec = window.CC_SEQ.koko, seq = new Sequence(canvas, spec, "contain");
    var mid = (spec.n - 1) * spec.center, cur = mid, target = mid, lastMove = 0, hasPointer = false;
    seq.want = mid; seq.load(Math.round(mid));
    function aim(clientX) {
      var x = clamp(clientX / window.innerWidth, 0, 1);
      // ease the edges a little so she commits to a full look near the sides
      var e = x < 0.5 ? 0.5 * Math.pow(x * 2, 0.85) : 1 - 0.5 * Math.pow((1 - x) * 2, 0.85);
      target = e * (spec.n - 1); lastMove = performance.now(); hasPointer = true;
    }
    window.addEventListener("pointermove", function (e) { aim(e.clientX); }, { passive: true });
    window.addEventListener("touchmove", function (e) { if (e.touches[0]) aim(e.touches[0].clientX); }, { passive: true });
    doc.addEventListener("mouseleave", function () { target = mid; });
    (function loop(now) {
      // no pointer (touch devices) or idle for a while: she looks around on her own
      if (!hasPointer || now - lastMove > 6000) {
        target = mid + Math.sin(now / 1700) * (spec.n - 1) * 0.42;
      }
      cur += (target - cur) * 0.085;
      seq.want = cur; seq.draw(cur);
      requestAnimationFrame(loop);
    })(performance.now());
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
  function initReveals() {
    var items = $$(".reveal, .lines");
    if (!("IntersectionObserver" in window) || reduce) { items.forEach(function (el) { el.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });
    items.forEach(function (el) { io.observe(el); });
  }
  function initNav() {
    var btn = $(".menu-btn");
    if (btn) btn.addEventListener("click", function () {
      var open = body.classList.toggle("menu-open"); btn.setAttribute("aria-expanded", open);
    });
    $$(".mobile-menu a").forEach(function (a) { a.addEventListener("click", function () { body.classList.remove("menu-open"); }); });
  }
  function initChips() {
    var chips = $$(".chip[data-filter]"); if (!chips.length) return;
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        chips.forEach(function (x) { x.classList.toggle("on", x === c); });
        var f = c.dataset.filter;
        $$(".kitten[data-breed]").forEach(function (k) { k.classList.toggle("hide", f !== "all" && k.dataset.breed !== f); });
      });
    });
  }
  function initVideos() { // only play looping videos while they are on screen
    var vids = $$("video[data-loop]"); if (!vids.length) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { if (e.target.dataset.userPaused) return; var p = e.target.play(); if (p && p.catch) p.catch(function () {}); } else e.target.pause(); });
    }, { threshold: 0.15 });
    vids.forEach(function (v) { io.observe(v); });
  }

  function initTourToggles() { // pause / play for inline room-tour videos
    $$(".tour-toggle").forEach(function (b) {
      var v = $("video", b.parentNode);
      b.addEventListener("click", function () {
        if (v.paused) { v.dataset.userPaused = ""; v.play(); } else { v.dataset.userPaused = "1"; v.pause(); }
      });
      v.addEventListener("play", function () { b.textContent = "Pause"; b.setAttribute("aria-label", "Pause room tour"); });
      v.addEventListener("pause", function () { b.textContent = "Play"; b.setAttribute("aria-label", "Play room tour"); });
    });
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
  if (params.has("demo")) buildSwitcher(); // internal only: add ?demo to the URL to compare preloaders
  initTourToggles();
  initNav(); initChips(); initKoko(); initTour(); initVideos();
  doc.addEventListener("cc:ready", initReveals, { once: true });
  runPreloader(preId);
})();
