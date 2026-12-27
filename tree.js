"use strict";
// Draws the whole page: scenery, tree, photos, presents, snow and confetti.
//
// Reads two globals that are set before this file loads:
//   TREE_CONFIG  heading, message and sizes (config.js)
//   TREE_IMAGES  the list of photo names (images.js)
//
// Sections: helpers, ornaments, layout, scenery, canvases, start.

(() => {
  const cfg = window.TREE_CONFIG || {};
  const names = window.TREE_IMAGES || [];
  // The hosted copy sets TREE_PHOTO to decrypt photos (see unlock.js).
  const photoURL = window.TREE_PHOTO || (async (name) => "images/" + encodeURIComponent(name));

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  // True when the visitor has asked their device for less animation.
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // Colours for baubles and photo frames, then for the light bulbs.
  const COLORS = ["#e23b46", "#f6b92b", "#2f8fe0", "#c94fb4", "#f47b2a", "#38c2b4"];
  const LIGHTS = ["#ff5a5f", "#ffe14d", "#6fd6ff", "#ff9df0", "#ffffff"];

  // Random number from 0 to 1. Seeded, so the tree looks the same on every load and resize.
  let seed = 1;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Random number from a to b; random item from a list.
  const between = (a, b) => a + rnd() * (b - a);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  // Short numbers, to keep the SVG small.
  const f = (n) => n.toFixed(1);

  // Gradients shared by every drawing: the branches, and one shiny ball per colour.
  $("defs").innerHTML =
    `
      <linearGradient id="leaf" x2="0" y2="1">
        <stop offset=".25" class="leaf1"/>
        <stop offset=".62" class="leaf2"/>
        <stop offset="1" class="leaf3"/>
      </linearGradient>
    ` +
    COLORS.map(
      (c, i) =>
        `
          <radialGradient id="ball${i}" cx=".35" cy=".3" r=".8">
            <stop offset="0" stop-color="#fff" stop-opacity=".75"/>
            <stop offset=".25" stop-color="${c}"/>
            <stop offset="1" stop-color="${c}"/>
          </radialGradient>
        `,
    ).join("");

  // ---------- ornaments ----------
  // The gold cap and string at the top of a bauble.
  const CAP = `
    <rect x="-5" y="-29" width="10" height="8" rx="2" fill="#f5d67a"/>
    <path d="M0 -29 V-40" stroke="#f5d67a" stroke-width="2.5"/>
  `;
  // One random ornament at (x, y), drawn at scale s.
  function ornament(x, y, s) {
    const c = Math.floor(rnd() * COLORS.length);
    const kind = rnd();
    let art;
    // 45% plain ball, 25% zigzag ball, 15% teardrop, 15% candy cane.
    if (kind < 0.45) {
      art = `${CAP}<circle r="22" fill="url(#ball${c})"/>`;
    } else if (kind < 0.7) {
      art = `
        ${CAP}
        <circle r="22" fill="url(#ball${c})"/>
        <path d="M-21 -5 L-12 4 L-4 -5 L4 4 L12 -5 L21 4" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      `;
    } else if (kind < 0.85) {
      art = `${CAP}<path d="M0 -23 C18 -8 20 8 0 34 C-20 8 -18 -8 0 -23Z" fill="url(#ball${c})"/>`;
    } else {
      const cane = `d="M-9 28 V-10 A11 11 0 0 1 13 -10 V-4" fill="none" stroke-linecap="round"`;
      art = `
        <path ${cane} stroke="#fff" stroke-width="11"/>
        <path ${cane} stroke="#e23b46" stroke-width="11" stroke-dasharray="6 14"/>
      `;
    }
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${art}</g>`;
  }

  // One layer of branches, w wide. x runs from the centre, y from the layer's top.
  // step is the distance to the next layer; layers are taller than that, so they overlap.
  // isClear(x, y) says whether a bauble there would stay clear of the photos.
  function tierSVG(w, step, isClear) {
    const h = step * 1.45;
    const half = w / 2;
    // How far the outer tips hang down, how many scallops the bottom edge has,
    // how deep they are, and how big the lights and baubles are.
    const droop = Math.min(w * 0.09, 62);
    const n = Math.max(3, Math.round(w / 95));
    const depth = Math.min(34, w * 0.09);
    const size = Math.min(1.15, 0.45 + w / 900);
    // Height of the bottom edge at x, and the points where the scallops meet.
    const edge = (x) => h - droop * (x / half) ** 2;
    const pts = Array.from({ length: n + 1 }, (_, i) => -half + (w * i) / n);

    // Outline of the branches, with a strip of snow along each scallop.
    let leaf = `M${f(-w * 0.26)} 0 H${f(w * 0.26)} Q${f(w * 0.34)} ${f(h * 0.6)} ${f(half)} ${f(edge(half))}`;
    let snow = "";
    for (let i = n; i > 0; i--) {
      const a = pts[i],
        b = pts[i - 1],
        m = (a + b) / 2;
      const low = Math.max(edge(a), edge(b)) + depth * 1.5;
      leaf += ` Q${f(m)} ${f(low)} ${f(b)} ${f(edge(b))}`;
      snow += `M${f(a)} ${f(edge(a))} Q${f(m)} ${f(low)} ${f(b)} ${f(edge(b))} Q${f(m)} ${f(low - depth * 0.85)} ${f(a)} ${f(edge(a))}Z`;
    }
    leaf += ` Q${f(-w * 0.34)} ${f(h * 0.6)} ${f(-w * 0.26)} 0Z`;

    // Small V marks that suggest pine needles.
    let needles = "";
    for (let i = 0; i < w / 45; i++) {
      const x = between(-w * 0.36, w * 0.36),
        y = between(h * 0.45, h * 0.88);
      needles += `M${f(x - 9)} ${f(y - 6)} L${f(x)} ${f(y + 3)} L${f(x + 9)} ${f(y - 6)}`;
    }

    // String of lights
    const gx = w * 0.36,
      gy = h * 0.5,
      sag = w * 0.13;
    let lights = `
      <path d="M${f(-gx)} ${f(gy)} Q0 ${f(gy + sag * 2)} ${f(gx)} ${f(gy)}" fill="none" stroke="#0a3f28" stroke-width="3"/>
    `;
    const bulbs = Math.max(3, Math.round(w / 62));
    for (let i = 0; i <= bulbs; i++) {
      const t = i / bulbs,
        x = -gx + 2 * gx * t,
        y = gy + sag * 4 * t * (1 - t) + 6;
      const c = pick(LIGHTS);
      lights += `
        <g transform="translate(${f(x)} ${f(y)}) scale(${f(size)})">
          <g class="bulb g${i % 4}">
            <circle r="17" fill="${c}" opacity=".3"/>
            <circle r="10" fill="${c}" opacity=".45"/>
          </g>
          <ellipse rx="5.5" ry="8" fill="${c}"/>
        </g>
      `;
    }

    // Baubles, hanging from the branch tips and dotted about in between
    let baubles = "";
    const hung = [];
    // Skip a bauble that would touch a photo or another bauble.
    const hang = (x, y) => {
      if (!isClear(x, y) || hung.some((o) => Math.hypot(o[0] - x, o[1] - y) < 62 * size)) return;
      hung.push([x, y]);
      baubles += ornament(x, y, size);
    };
    for (let i = 1; i < n; i++) if (rnd() < 0.55) hang(pts[i], edge(pts[i]) + 30 * size);
    for (let i = 0; i < w / 260; i++) hang(between(-w * 0.3, w * 0.3), between(h * 0.72, h * 0.84));

    return `
      <svg width="1" height="1">
        <path d="${leaf}" fill="url(#leaf)"/>
        <path d="${needles}" fill="none" stroke="#0f5a3a" stroke-width="3" stroke-linecap="round" opacity=".55"/>
        <path d="${snow}" class="frost"/>
        ${lights}
        ${baubles}
      </svg>
    `;
  }

  // ---------- layout ----------
  // Only layers near the screen are drawn (.tier.on in style.css), which keeps scrolling smooth.
  const watch = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)),
    { rootMargin: "500px 0px" },
  );
  // The presents under the tree, back row first.
  const PRESENTS = [
    // x from the centre, distance from the bottom, width, height, box, ribbon
    [-300, 96, 150, 128, "#2f8fe0", "#ffe14d"],
    [-120, 104, 118, 168, "#c94fb4", "#ffffff"],
    [70, 104, 160, 118, "#f6b92b", "#d32f3c"],
    [270, 96, 128, 160, "#1f9a63", "#ffffff"],
    [-215, 22, 140, 104, "#e23b46", "#ffffff"],
    [-20, 8, 172, 126, "#1f9a63", "#ffe14d"],
    [185, 18, 134, 112, "#e23b46", "#ffe14d"],
  ];

  // Work out all sizes and positions, then draw the tree. Runs again when the width changes.
  function build() {
    seed = 20261225;
    watch.disconnect();
    // Window size, and the widest the tree may get.
    const W = document.documentElement.clientWidth;
    const V = innerHeight;
    const maxW = Math.min(W * (W < 700 ? 0.86 : 0.97), 880);
    // With no photos, show three empty frames.
    const shown = names.length ? names : [null, null, null];

    // Heights, from the top of the page down.
    const starTop = V * (cfg.heading ? 0.2 : 0.1);
    const treeTop = starTop + 140;
    const spacing = Math.max(700, cfg.photoSpacing || 1200);
    const lead = 1000; // tree before the first photo and after the last
    const target = Math.max(cfg.minTreeHeight || 0, 4000, lead * 2 + (shown.length - 1) * spacing);

    // Widen fast near the star, then hardly at all.
    const widthAt = (y) => Math.min(maxW, 120 + y * 0.62) * (0.86 + 0.14 * Math.min(1, y / target));
    // Stack layers of branches until the tree is tall enough.
    const tiers = [];
    let y = 0;
    while (y < target) {
      const w = widthAt(y + 60);
      const step = Math.max(70, Math.min(215, w * 0.4));
      tiers.push({ y, w, step });
      y += step;
    }
    const last = tiers[tiers.length - 1];
    const treeEnd = last.y + last.step * 1.45;

    // Photos: radius, spacing, and positions that alternate left and right.
    const r = Math.min(W * 0.3, 190);
    const gap = shown.length > 1 ? (treeEnd - lead * 2) / (shown.length - 1) : 0;
    const photos = shown.map((name, i) => ({
      name,
      i,
      x: (i % 2 ? 1 : -1) * Math.min(maxW * 0.13, 115),
      y: shown.length > 1 ? lead + gap * i : treeEnd / 2,
    }));

    // Draw the layers. Higher ones overlap the ones below, and photos go on top.
    const tree = $("tree");
    tree.style.top = treeTop + "px";
    tree.replaceChildren();
    tiers.forEach((t, i) => {
      const el = document.createElement("div");
      el.className = "tier";
      el.setAttribute("aria-hidden", "true");
      el.style.cssText = `top:${t.y}px;height:${t.step * 1.45}px;width:1px;z-index:${tiers.length - i}`;
      const near = photos.filter((p) => Math.abs(p.y - t.y) < 900);
      el.innerHTML = tierSVG(t.w, t.step, (x, dy) =>
        near.every((p) => Math.hypot(p.x - x, p.y - t.y - dy) > r + 45),
      );
      tree.append(el);
      watch.observe(el);
    });
    photos.forEach((p) => tree.append(photoOrnament(p, r, tiers.length + 1)));

    // Ground, trunk and presents
    // s shrinks everything here on narrow screens.
    const s = Math.max(0.46, Math.min(1, W / 840));
    const trunkH = 130 * s + 40;
    const groundH = 330 * s + 60;
    const world = treeTop + treeEnd + trunkH + groundH - 70 * s;
    $("world").style.height = world + "px";
    $("star").style.top = starTop + "px";
    $("base").style.height = groundH + trunkH + "px";
    $("ground").style.height = groundH + "px";
    Object.assign($("trunk").style, {
      width: 170 * s + "px",
      height: trunkH + 90 + "px",
      bottom: groundH - 75 * s + "px",
    });
    const box = $("presents");
    box.style.bottom = 70 * s + "px";
    box.replaceChildren(...PRESENTS.map((p, i) => present(p, s, i)));
  }

  // A photo in a round frame. Clicking it opens the large view.
  function photoOrnament(p, r, z) {
    const el = document.createElement(p.name ? "button" : "div");
    el.className = "photo" + (p.name ? "" : " empty");
    el.style.cssText = `left:${p.x - r}px;top:${p.y - r}px;width:${r * 2}px;height:${r * 2}px;z-index:${z};--c:${COLORS[p.i % COLORS.length]};animation-delay:${-p.i * 1.3}s`;
    el.innerHTML = `
      <svg class="cap" viewBox="0 0 100 78">
        <circle cx="50" cy="24" r="18" fill="none" stroke="#e0ae3a" stroke-width="8"/>
        <rect x="14" y="40" width="72" height="38" rx="8" fill="#f5cf62"/>
        <path d="M32 42 V78 M50 42 V78 M68 42 V78" stroke="#e0ae3a" stroke-width="5"/>
      </svg>
      <span class="ball"></span>
    `;
    const ball = el.querySelector(".ball");
    if (!p.name) {
      ball.textContent = "Add photos to the images folder";
      return el;
    }
    const img = new Image();
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = `Photo ${p.i + 1} of ${names.length}`;
    img.onerror = () => {
      console.warn("Could not load", p.name);
      el.remove();
    };
    photoURL(p.name).then((src) => {
      img.src = src;
    }, img.onerror);
    ball.append(img);
    el.type = "button";
    el.onclick = () => {
      if (!img.src) return; // still downloading
      $("viewerImg").src = img.src;
      $("viewerImg").alt = img.alt;
      $("viewer").showModal();
    };
    return el;
  }

  // A wrapped present, described by one row of PRESENTS. Clicking it opens the message.
  function present([x, bottom, w, h, c, ribbon], s, i) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "present";
    el.setAttribute("aria-label", `Open present ${i + 1}`);
    el.style.cssText = `left:${(x - w / 2) * s}px;bottom:${bottom * s}px;width:${w * s}px;height:${(h + 34) * s}px`;
    // Middle of the box, ribbon width, and space above the box for the bow.
    const m = w / 2,
      rw = w * 0.16,
      lid = 34;
    el.innerHTML = `
      <svg viewBox="0 0 ${w} ${h + 34}" width="100%" height="100%">
        <ellipse cx="${m}" cy="${h + 32}" rx="${m * 1.08}" ry="9" fill="#b9d9ea"/>
        <rect x="6" y="${lid + 20}" width="${w - 12}" height="${h - 20}" rx="7" fill="${c}"/>
        <rect x="${w * 0.68}" y="${lid + 20}" width="${w * 0.32 - 6}" height="${h - 20}" rx="7" fill="#000" opacity=".1"/>
        <rect x="${m - rw / 2}" y="${lid + 20}" width="${rw}" height="${h - 20}" fill="${ribbon}"/>
        <rect x="6" y="${lid + 26}" width="${w - 12}" height="9" fill="#000" opacity=".16"/>
        <g class="lid">
          <rect y="${lid}" width="${w}" height="30" rx="7" fill="${c}"/>
          <rect y="${lid}" width="${w}" height="30" rx="7" fill="#fff" opacity=".16"/>
          <rect x="${m - rw / 2}" y="${lid}" width="${rw}" height="30" fill="${ribbon}"/>
          <g fill="${ribbon}" stroke="#00000026" stroke-width="3">
            <path d="M${m} ${lid} C${m - 14} -6 ${m - 52} -4 ${m - 42} 18 C${m - 36} 32 ${m - 14} 34 ${m} ${lid}Z"/>
            <path d="M${m} ${lid} C${m + 14} -6 ${m + 52} -4 ${m + 42} 18 C${m + 36} 32 ${m + 14} 34 ${m} ${lid}Z"/>
            <circle cx="${m}" cy="${lid - 4}" r="9"/>
          </g>
        </g>
      </svg>
    `;
    el.onclick = () => celebrate(el);
    return el;
  }

  // ---------- scenery ----------
  // Small background pine trees at random places along a hill.
  function pines(count, base, spread) {
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = between(20, 1580),
        s = between(0.7, 1.3);
      out += `
        <g transform="translate(${f(x)} ${f(base + between(0, spread))}) scale(${f(s)})">
          <rect x="-4" y="-6" width="8" height="14" fill="#7a4d2c"/>
          <path d="M0 -78 L24 -40 H13 L32 -4 H-32 L-13 -40 H-24Z" fill="#4f9f86" stroke="#4f9f86" stroke-width="5" stroke-linejoin="round"/>
          <path d="M0 -78 L13 -57 Q6 -52 0 -58 Q-6 -52 -13 -57Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
        </g>
      `;
    }
    return out;
  }
  // Chimney, walls, snowy roof, lit window and door.
  const CABIN = `
    <path d="M88 -30 V-62 H106 V-20Z" fill="#a4553c"/>
    <rect x="84" y="-68" width="26" height="9" rx="4" fill="#fff"/>
    <rect x="10" y="0" width="120" height="66" fill="#b5693f"/>
    <path d="M10 22 H130 M10 44 H130" stroke="#96532f" stroke-width="3"/>
    <path d="M-6 6 L70 -48 L146 6Z" fill="#fff" stroke="#fff" stroke-width="12" stroke-linejoin="round"/>
    <rect x="26" y="20" width="28" height="26" rx="3" fill="#ffe27a" stroke="#7c4224" stroke-width="4"/>
    <rect x="82" y="20" width="28" height="46" rx="3" fill="#7c2f2a"/>
  `;
  // Each cloud: its element, starting place, and speed relative to scrolling.
  const clouds = [];
  // Fill in the hills, night sky and clouds. Called once.
  function scenery() {
    seed = 7;
    $("midTrees").innerHTML = pines(14, 215, 30);
    $("nearTrees").innerHTML = pines(9, 320, 60);
    $("cabinA").innerHTML = $("cabinB").innerHTML = CABIN;
    let stars = "";
    for (let i = 0; i < 110; i++) {
      stars += `<circle cx="${f(between(0, 100))}%" cy="${f(between(0, 75))}%" r="${f(between(0.8, 2.4))}" fill="#fff"${i % 4 ? "" : ` class="bulb g${(i / 4) % 4}"`}/>`;
    }
    $("night").innerHTML = `<svg>${stars}</svg>`;
    for (let i = 0; i < 8; i++) {
      const el = document.createElement("div");
      const w = between(150, 320);
      el.className = "cloud";
      el.style.width = w + "px";
      el.style.left = (i % 2 ? between(58, 92) : between(-6, 28)) + "%";
      el.innerHTML = `
        <svg viewBox="0 0 200 100">
          <path d="M40 90 A28 28 0 0 1 38 36 A40 40 0 0 1 112 26 A30 30 0 0 1 160 48 A22 22 0 0 1 162 90Z" fill="#fff"/>
          <path d="M40 90 A28 28 0 0 1 16 74 Q90 88 182 72 A22 22 0 0 1 162 90Z" fill="#d5ecf8"/>
        </svg>
      `;
      $("clouds").append(el);
      clouds.push({ el, at: i / 8 + between(-0.03, 0.03), speed: between(0.12, 0.22) });
    }
  }

  // Let the scenery's colours fade to night blue, except the lit cabin windows.
  function tintable() {
    for (const el of document.querySelectorAll(".hills [fill], .hills [stroke], #clouds [fill]")) {
      const fill = el.getAttribute("fill"),
        line = el.getAttribute("stroke");
      if (fill === "#ffe27a") continue;
      if (fill && fill !== "none") {
        el.style.setProperty("--fill", fill);
        el.classList.add("tintFill");
      }
      if (line) {
        el.style.setProperty("--line", line);
        el.classList.add("tintLine");
      }
    }
  }

  // Time of day, from how far down the tree we are (p: 0 at the star, 1 at the presents).
  // ease: goes smoothly from 0 to 1 as p goes from a to b.
  // Night falls about a third of the way down, and day returns near the bottom.
  const ease = (a, b, p) => {
    const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  let shownNight = -1;
  function daylight(p, V) {
    const night = ease(0.27, 0.4, p) * (1 - ease(0.66, 0.79, p));
    const dusk = ease(0.16, 0.27, p) * (1 - ease(0.79, 0.9, p));
    const sunDown = ease(0.12, 0.34, p) * (1 - ease(0.72, 0.92, p));
    const moonUp = ease(0.32, 0.46, p) * (1 - ease(0.6, 0.74, p));
    $("night").style.opacity = night;
    $("dusk").style.opacity = dusk;
    $("sun").style.transform = `translateY(${sunDown * 1.05 * V}px)`;
    $("moon").style.transform = `translateY(${(1 - moonUp) * 1.05 * V}px)`;
    // Recolouring the tree means repainting it, so do that in small steps.
    const step = Math.round(night * 25) / 25;
    if (step !== shownNight)
      document.documentElement.style.setProperty("--night", (shownNight = step));
  }

  // Update everything that depends on the scroll position.
  function onScroll() {
    const V = innerHeight;
    const y = scrollY;
    const p = Math.min(1, y / Math.max(1, document.documentElement.scrollHeight - V));
    daylight(p, V);
    // Clouds drift up as you scroll, and come round again from the bottom.
    const span = V + 400;
    for (const c of clouds) {
      const pos = (((c.at * span - y * c.speed) % span) + span) % span;
      c.el.style.transform = `translate3d(0, ${pos - 200}px, 0)`;
    }
    // Hills rise as you go down, near ones the most.
    $("far").style.transform = `translateY(${(1 - p) * 0.12 * V}px)`;
    $("mid").style.transform = `translateY(${(1 - p) * 0.2 * V}px)`;
    $("near").style.transform = `translateY(${(1 - p) * 0.3 * V}px)`;
    $("hint").classList.toggle("gone", y > 200);
  }

  // ---------- canvases ----------
  // Size a canvas to the window, sharp on high-density screens.
  function fit(canvas) {
    const d = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * d;
    canvas.height = innerHeight * d;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return ctx;
  }

  // Falling snow. Each flake has a position, a radius (r) and a sway angle (a).
  let snowCtx,
    flakes = [],
    lastY = 0,
    lastT = 0;
  function resetSnow() {
    snowCtx = fit($("snow"));
    flakes = Array.from({ length: Math.min(130, Math.round(innerWidth / 9)) }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: 1.5 + Math.random() * 4,
      a: Math.random() * 6.3,
    }));
    lastY = scrollY;
  }
  function drawSnow(now) {
    // Seconds since the last frame, capped so a pause does not make the flakes jump.
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0);
    lastT = now;
    const moved = scrollY - lastY;
    lastY = scrollY;
    const H = innerHeight + 20,
      W = innerWidth + 20;
    snowCtx.clearRect(0, 0, W, H);
    snowCtx.fillStyle = "#fff";
    snowCtx.beginPath();
    for (const k of flakes) {
      k.a += dt;
      k.x += Math.sin(k.a) * 18 * dt;
      k.y += (22 + k.r * 16) * dt - moved * k.r * 0.09; // big flakes are closer
      // A flake that leaves one side comes back on the other.
      k.x = ((k.x % W) + W) % W;
      k.y = ((k.y % H) + H) % H;
      snowCtx.moveTo(k.x - 10 + k.r, k.y - 10);
      snowCtx.arc(k.x - 10, k.y - 10, k.r, 0, 6.3);
    }
    snowCtx.fill();
    if (!calm.matches) requestAnimationFrame(drawSnow);
  }

  // Opening a present: show the message and fire confetti.
  // partyRun goes up on every open and close, which stops any older animation.
  let partyRun = 0;
  function celebrate(el) {
    const msg = cfg.message || {};
    $("msgTitle").textContent = msg.title || "Merry Christmas!";
    $("msgBody").textContent = msg.body || "";
    $("msgSign").textContent = msg.signoff || "";
    el.classList.add("open");
    const from = el.getBoundingClientRect();
    $("party").showModal();
    $("party").addEventListener(
      "close",
      () => {
        el.classList.remove("open");
        partyRun++;
      },
      { once: true },
    );
    if (!calm.matches) confetti(from.left + from.width / 2, from.top + from.height / 3);
  }

  // Paper confetti from the present at (x, y), then fireworks for about 7 seconds.
  function confetti(x, y) {
    const run = ++partyRun;
    const ctx = fit($("confetti"));
    const bits = [];
    // Add one explosion. up: paper shot upwards; otherwise sparks in every direction.
    const burst = (bx, by, count, speed, up) => {
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      for (let i = 0; i < count; i++) {
        const a = up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.5 : Math.random() * 6.3;
        const v = speed * (0.35 + Math.random() * 0.75);
        bits.push({
          x: bx,
          y: by,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          spin: Math.random() * 6,
          turn: 4 + Math.random() * 8,
          size: up ? 7 + Math.random() * 7 : 4 + Math.random() * 3,
          life: up ? 5 : 1.6,
          age: 0,
          spark: !up,
          color: up ? COLORS[i % COLORS.length] : Math.random() < 0.3 ? "#fff" : color,
        });
      }
    };
    burst(x, y, 170, Math.min(1250, 500 + innerHeight * 0.9), true);
    const start = performance.now();
    let last = start,
      nextBang = 0.5;
    // Draw one frame: maybe start a firework, then move and draw every piece.
    const frame = (now) => {
      if (run !== partyRun) return;
      const dt = Math.min(0.04, (now - last) / 1000);
      const t = (now - start) / 1000;
      last = now;
      if (t > nextBang && t < 7) {
        burst(
          innerWidth * (0.1 + Math.random() * 0.8),
          innerHeight * (0.1 + Math.random() * 0.4),
          60,
          420,
          false,
        );
        nextBang = t + 0.35 + Math.random() * 0.4;
      }
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.age += dt;
        if (b.age > b.life || b.y > innerHeight + 30) {
          bits.splice(i, 1);
          continue;
        }
        // Slow down through the air, and fall.
        const drag = Math.exp(-(b.spark ? 2.2 : 1.3) * dt);
        b.vx *= drag;
        b.vy = b.vy * drag + (b.spark ? 160 : 620) * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.spin += b.turn * dt;
        ctx.globalAlpha = Math.min(1, (b.life - b.age) * 1.5);
        ctx.fillStyle = b.color;
        if (b.spark) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, 6.3);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.spin);
          // Squash the paper as it turns, so that it seems to tumble.
          ctx.scale(1, Math.cos(b.spin * 1.7));
          ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 1.5);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      if (bits.length || t < 7) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // ---------- start ----------
  // Close a dialog from its button, or by clicking outside its contents.
  document.querySelectorAll("dialog").forEach((d) => {
    d.addEventListener("click", (e) => {
      if (e.target === d || e.target.closest("[data-close]")) d.close();
    });
  });
  $("heading").textContent = cfg.heading || "";
  scenery();
  tintable();
  build();
  resetSnow();
  onScroll();
  requestAnimationFrame(drawSnow);
  addEventListener("scroll", onScroll, { passive: true });

  // Phones fire resize when the address bar hides; only a new width needs a new tree.
  let width = innerWidth,
    timer;
  addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (innerWidth !== width) {
        width = innerWidth;
        // Stay at the same place on the tree.
        const at = scrollY / document.documentElement.scrollHeight;
        build();
        scrollTo(0, at * document.documentElement.scrollHeight);
      }
      resetSnow();
      if (calm.matches) drawSnow(0);
      onScroll();
    }, 150);
  });
})();
