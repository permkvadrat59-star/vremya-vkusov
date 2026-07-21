/* ВРЕМЯ ВКУСОВ — interactions. Vanilla, no external deps (offline-safe). */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav: solid on scroll, flips to dark chrome over the ink zone ---------- */
  var nav = document.getElementById("nav");
  var inkZoneStart = null;
  var bookingEl = document.getElementById("booking");
  if (bookingEl) inkZoneStart = bookingEl;
  function onScroll() {
    if (!nav) return;
    nav.classList.toggle("is-scrolled", window.scrollY > 40);
    if (inkZoneStart) {
      var navH = nav.getBoundingClientRect().height || 72;
      nav.classList.toggle("is-dark", inkZoneStart.getBoundingClientRect().top <= navH);
    }
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  /* ---------- Mobile menu ---------- */
  var burger = document.getElementById("burger");
  var menu = document.getElementById("navMenu");
  function closeMenu() {
    document.body.classList.remove("menu-open");
    if (burger) burger.setAttribute("aria-expanded", "false");
  }
  if (burger) {
    burger.addEventListener("click", function () {
      var open = document.body.classList.toggle("menu-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  if (menu) {
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", closeMenu);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu();
  });

  /* ---------- Scroll reveal (content visible by default; JS opts in) ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  function revealAll() { reveals.forEach(function (el) { el.classList.add("is-in"); }); }
  function revealInView() {
    reveals.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.96) el.classList.add("is-in");
    });
  }
  if (reduce || !("IntersectionObserver" in window)) {
    revealAll();
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
    revealInView(); // above-the-fold shows immediately
    // Failsafe: never let anything ship blank in a fast/headless render.
    window.addEventListener("load", function () { setTimeout(revealAll, 1500); });
  }

  /* ---------- Count-up for facts ---------- */
  var counters = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (reduce || isNaN(target)) { el.textContent = target || el.textContent; return; }
    var start = null, dur = 1100;
    function tick(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(eased * target);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if (counters.length && "IntersectionObserver" in window && !reduce) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { animateCount(entry.target); cio.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---------- Hero reel: pinned wordmark + scroll-scrubbed video zoom (Society Studios mechanic) ----------
     The section pins for one viewport height's worth of extra scroll; the media panel
     scales from a small inset frame (~0.55x) up to full-bleed (1x) as that scroll happens.
     Falls back to a normal static block (no pin, no scale) under reduced-motion or narrow support. */
  (function () {
    var section = document.getElementById("heroReel");
    var media = section && section.querySelector(".hero-reel__media");
    var video = document.getElementById("heroReelVideo");
    var toggle = document.getElementById("heroReelToggle");
    if (!section || !media) return;

    var enabled = false, panDistance = 0, ticking = false;
    var START_SCALE = 0.55;

    function canPin() { return !reduce && "IntersectionObserver" in window; }
    function update() {
      ticking = false;
      if (!enabled) return;
      var top = -section.getBoundingClientRect().top;
      var p = panDistance ? Math.min(Math.max(top / panDistance, 0), 1) : 0;
      var scale = START_SCALE + (1 - START_SCALE) * p;
      media.style.setProperty("--reel-scale", scale.toFixed(4));
      media.style.boxShadow = "0 40px 90px -30px color-mix(in oklab, var(--ink) " + Math.round(45 * (1 - p)) + "%, transparent)";
    }
    function onScroll() { if (enabled && !ticking) { ticking = true; requestAnimationFrame(update); } }
    function layout() {
      if (canPin()) {
        enabled = true;
        section.classList.add("is-pinned");
        panDistance = Math.round(window.innerHeight * 1.1);
        section.style.height = (window.innerHeight + panDistance) + "px";
        update();
      } else {
        enabled = false;
        section.classList.remove("is-pinned");
        section.style.height = "";
        media.style.removeProperty("--reel-scale");
        media.style.boxShadow = "";
      }
    }
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(layout, 160); });
    window.addEventListener("scroll", onScroll, { passive: true });
    setTimeout(layout, 400);   // re-measure after fonts/poster settle
    layout();

    // Play/pause control — real, functional, and defaults to playing.
    if (video && toggle) {
      function setPressed(playing) { toggle.setAttribute("aria-pressed", playing ? "true" : "false"); toggle.setAttribute("aria-label", playing ? "Поставить видео на паузу" : "Включить видео"); }
      toggle.addEventListener("click", function () {
        if (video.paused) { video.play().catch(function () {}); setPressed(true); }
        else { video.pause(); setPressed(false); }
      });
      video.addEventListener("play", function () { setPressed(true); });
      video.addEventListener("pause", function () { setPressed(false); });
      if (reduce) { video.pause(); setPressed(false); }
      else { video.play().catch(function () { setPressed(false); }); }
    }
  })();

  /* ---------- Atmosphere: play video tiles on hover if a source exists ---------- */
  document.querySelectorAll(".gtile--video video").forEach(function (v) {
    var tile = v.closest(".gtile--video");
    var ok = false;
    v.addEventListener("loadeddata", function () { ok = v.readyState >= 2; });
    try { v.load(); } catch (e) {}
    if (tile && !reduce) {
      tile.addEventListener("mouseenter", function () { if (ok) { v.play().catch(function () {}); } });
      tile.addEventListener("mouseleave", function () { if (ok) { v.pause(); } });
    }
  });

  /* ---------- Smooth anchor scroll with nav offset ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href");
      if (id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      closeMenu();
      var y = target.getBoundingClientRect().top + window.scrollY - 74;
      window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
      history.replaceState(null, "", id);
    });
  });

  /* ---------- Booking form ---------- */
  var form = document.getElementById("bookingForm");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.querySelector("#f-name");
      var phone = form.querySelector("#f-phone");
      if (!name.value.trim() || !phone.value.trim()) {
        (!name.value.trim() ? name : phone).focus();
        return;
      }
      // Compose a message and open the guest's mail client (works on a static host).
      var data = new FormData(form);
      var body = [
        "Заявка с сайта «Время Вкусов»",
        "",
        "Имя: " + (data.get("name") || ""),
        "Телефон: " + (data.get("phone") || ""),
        "Дата: " + (data.get("date") || ""),
        "Формат: " + (data.get("format") || ""),
        "Гостей: " + (data.get("seats") || "")
      ].join("\n");
      var mail = "mailto:delicioustimeperm@gmail.com?subject=" +
        encodeURIComponent("Заявка на бронирование") + "&body=" + encodeURIComponent(body);
      form.classList.add("is-sent");
      try { window.location.href = mail; } catch (err) {}
    });
  }

  /* ---------- Fluid motion pass (apple-design): interruptible springs, live values ---------- */
  var fine = window.matchMedia("(pointer: fine)").matches;

  if (!reduce && fine) {
    // Magnetic, press-responsive CTAs. Transform is driven per-frame from the current
    // on-screen value, so a re-target mid-flight stays continuous (interruptible).
    document.querySelectorAll(".btn--primary, .nav__cta").forEach(function (btn) {
      btn.classList.add("js-magnetic");
      var cx = 0, cy = 0, cs = 1;       // current (presentation) values
      var tx = 0, ty = 0, ts = 1;       // targets
      var raf = null;
      function frame() {
        cx += (tx - cx) * 0.18;         // ~critically damped follow
        cy += (ty - cy) * 0.18;
        cs += (ts - cs) * 0.22;
        btn.style.transform = "translate(" + cx.toFixed(2) + "px," + cy.toFixed(2) + "px) scale(" + cs.toFixed(3) + ")";
        var settled = Math.abs(tx - cx) < 0.1 && Math.abs(ty - cy) < 0.1 && Math.abs(ts - cs) < 0.002;
        if (!settled) { raf = requestAnimationFrame(frame); }
        else { raf = null; if (tx === 0 && ty === 0 && ts === 1) btn.style.transform = ""; }
      }
      function run() { if (!raf) raf = requestAnimationFrame(frame); }
      function clamp(v, m) { return v < -m ? -m : v > m ? m : v; }
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        tx = clamp((e.clientX - (r.left + r.width / 2)) * 0.25, 12);   // subtle, capped magnetic pull
        ty = clamp((e.clientY - (r.top + r.height / 2)) * 0.4, 9);
        run();
      });
      btn.addEventListener("pointerleave", function () { tx = 0; ty = 0; ts = 1; run(); });
      btn.addEventListener("pointerdown", function () { ts = 0.96; run(); });   // respond on press
      window.addEventListener("pointerup", function () { ts = 1; run(); });
    });
  }

  /* ---------- Scroll-velocity reactive marquee (subtle skew + speed) ---------- */
  (function () {
    var marquee = document.querySelector(".marquee");
    var strip = document.querySelector(".marquee__track");
    if (!marquee || !strip || reduce) return;
    var lastY = window.scrollY, vel = 0, raf = null;
    function tick() {
      vel *= 0.9;
      marquee.style.transform = "skewX(" + (vel * 0.03).toFixed(2) + "deg)";
      strip.style.animationDuration = (40 / (1 + Math.min(Math.abs(vel) / 40, 2.2))).toFixed(1) + "s";
      if (Math.abs(vel) > 0.3) { raf = requestAnimationFrame(tick); }
      else { raf = null; marquee.style.transform = ""; strip.style.animationDuration = ""; }
    }
    window.addEventListener("scroll", function () {
      var y = window.scrollY; vel = y - lastY; lastY = y;
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
  })();

  /* ---------- Footer year ---------- */
  var y = new Date().getFullYear();
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = y; });
})();
