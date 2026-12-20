// R43 Fault lines: GitLab.com's real change-caused incidents of 2023-24 as a replay you can turn and zoom. Each service
// is a plate on the ground; each incident lands on its plate as a block (blue when an incident review was already on
// file for that service, red when not) with a shock ring, and a blue arc reaches back to the beacon of the review it
// could have used. A review is a beacon: a thin light standing on the plate from the day it was written.
//
// Drawn in 3D with plain Canvas 2D (our own projection and painter's sort), not WebGL: it runs in any browser and any
// Forge iframe, costs no 3D library, and the same frame can be checked in a headless browser. FaultLines.jsx owns the
// DOM, the controls and the words.

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const PLATE = 0.9; // plate radius
const HEX = [...Array(6)].map((_, i) => [Math.cos((i * Math.PI) / 3 + Math.PI / 6), Math.sin((i * Math.PI) / 3 + Math.PI / 6)]);

/** Plate positions: a sunflower spiral, the busiest services in the middle. */
export function layout(services) {
  return services.map((s, i) => {
    const r = 1.25 * Math.sqrt(i + 0.6);
    const a = i * GOLDEN;
    return { ...s, x: r * Math.cos(a), z: r * Math.sin(a) };
  });
}

/** What is on screen at day `d`: counts for the overlay, from the same data the scene draws. */
export function stateAt(data, d) {
  const seen = data.incidents.filter((i) => i.d <= d);
  return { day: d, total: seen.length, warned: seen.filter((i) => i.rv).length, reviews: data.reviews.filter((r) => r.d <= d).length };
}

/** Which level of its plate each incident's block stands on, in incident order. */
export function stacks(data) {
  const level = new Map();
  return data.incidents.map((inc) => {
    const n = level.get(inc.s) ?? 0;
    level.set(inc.s, n + 1);
    return n;
  });
}

// ---- colour helpers -------------------------------------------------------------------------------------------------

export function parseColor(c, fallback) {
  const s = String(c || '').trim();
  let m = s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
  m = s.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16));
  m = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return fallback ? parseColor(fallback) : [128, 128, 128];
}
const shade = ([r, g, b], k, a = 1) => `rgba(${Math.round(Math.min(255, r * k))},${Math.round(Math.min(255, g * k))},${Math.round(Math.min(255, b * k))},${a})`;

export function createScene(host, data, { onPick = () => {}, onFrame = () => {}, reducedMotion = false, fill = 1 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas in this browser');
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const plates = layout(data.services);
  const byId = new Map(plates.map((p) => [p.id, p]));
  const level = stacks(data);
  const blocks = data.incidents.map((inc, i) => ({ inc, p: byId.get(inc.s), level: level[i] }));
  const heightOf = new Map();
  for (const b of blocks) heightOf.set(b.inc.s, (heightOf.get(b.inc.s) ?? 0) + 1);
  // one incident's height: the tallest stack stays about as high as the field is wide
  const BLOCK = Math.min(0.34, 8 / Math.max(1, ...heightOf.values()));
  const beacons = new Map();
  for (const r of data.reviews) if (!beacons.has(r.s) && byId.has(r.s)) beacons.set(r.s, { from: r.d, a: 0 });

  const css = (name, fb) => parseColor(getComputedStyle(host).getPropertyValue(name), fb);
  let colors;
  const retheme = () => {
    colors = {
      warned: css('--fb-warned', '#1d7afc'),
      missed: css('--fb-missed', '#e2483d'),
      plate: css('--fb-plate', '#dcdfe4'),
      beacon: css('--fb-beacon', '#0c66e4'),
      ground: css('--fb-ground', '#dcdfe4'),
    };
  };
  retheme();

  // camera: yaw around the vertical axis, pitch down from the horizon, zoom in pixels per unit
  const cam = { yaw: -0.7, pitch: 0.55, zoom: 0, target: { x: 0, y: 2.2, z: 0 }, auto: !reducedMotion };
  let W = 0;
  let H = 0;
  let dpr = 1;
  let baseZoom = 1;
  const resize = () => {
    W = host.clientWidth || 640;
    H = host.clientHeight || 420;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    const z = (fill * Math.min(W * 0.8, H * 1.15)) / 23;
    cam.zoom = cam.zoom ? (cam.zoom / baseZoom) * z : z;
    baseZoom = z;
  };
  resize();

  function project(x, y, z) {
    const dx = x - cam.target.x;
    const dy = y - cam.target.y;
    const dz = z - cam.target.z;
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    const rx = dx * cy - dz * sy;
    const rz = dx * sy + dz * cy;
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const ry = dy * cp - rz * sp;
    const depth = dy * sp + rz * cp; // larger = nearer the viewer
    const persp = 1 + depth * 0.018;
    return { x: W / 2 + rx * cam.zoom * persp, y: H * 0.56 - ry * cam.zoom * persp, d: depth };
  }

  // ---- time ----
  let day = 0;
  let shown = 0;
  let playing = false;
  let speed = 60; // days per second
  const grow = new Float32Array(blocks.length);
  const effects = [];

  function setDay(d, { animate = true } = {}) {
    const target = Math.max(0, Math.min(data.days, d));
    let upto = blocks.findIndex((b) => b.inc.d > target);
    if (upto === -1) upto = blocks.length;
    for (let i = shown; i < upto; i++) {
      grow[i] = animate && !reducedMotion ? 0.001 : 1;
      if (animate && !reducedMotion && upto - shown < 12) {
        effects.push({ kind: 'ring', b: blocks[i], age: 0, life: 1.1 });
        if (blocks[i].inc.rv && beacons.has(blocks[i].inc.s)) effects.push({ kind: 'arc', b: blocks[i], age: 0, life: 1.8 });
      }
    }
    for (let i = upto; i < shown; i++) grow[i] = 0;
    shown = upto;
    day = target;
  }
  const standing = (id) => {
    let n = 0;
    for (let i = 0; i < shown; i++) if (blocks[i].inc.s === id) n++;
    return n;
  };

  // ---- drawing ----
  const poly = (pts) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  };

  function boxFaces(cx, cz, y0, y1, half) {
    const c = [
      [cx - half, cz - half],
      [cx + half, cz - half],
      [cx + half, cz + half],
      [cx - half, cz + half],
    ];
    const faces = [];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = c[i];
      const [bx, bz] = c[(i + 1) % 4];
      const pts = [project(ax, y0, az), project(bx, y0, bz), project(bx, y1, bz), project(ax, y1, az)];
      // keep only the sides that face the viewer (screen-space winding)
      const cross = (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y) - (pts[1].y - pts[0].y) * (pts[2].x - pts[0].x);
      if (cross > 0) faces.push({ pts, light: i % 2 ? 0.7 : 0.85 });
    }
    faces.push({ pts: c.map(([x, z]) => project(x, y1, z)), light: 1.1 });
    return faces;
  }

  let hover = null;
  let selected = null;

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // ground rings
    ctx.lineWidth = 1;
    ctx.strokeStyle = shade(colors.ground, 1, 0.9);
    for (let r = 3; r <= 14; r += 2.75) {
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const p = project(r * Math.cos(a), 0, r * Math.sin(a));
        k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      ctx.stroke();
    }

    const items = [];
    for (const p of plates) {
      const top = HEX.map(([hx, hz]) => project(p.x + hx * PLATE, 0.12, p.z + hz * PLATE));
      const d = project(p.x, 0, p.z).d;
      items.push({
        d: d - 0.6,
        draw: () => {
          poly(top);
          ctx.fillStyle = shade(colors.plate, p.id === selected ? 0.88 : p.id === hover ? 0.94 : 1);
          ctx.fill();
          if (p.id === selected || p.id === hover) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = shade(colors.beacon, 1, p.id === selected ? 1 : 0.55);
            ctx.stroke();
          }
        },
      });
    }
    for (let i = 0; i < blocks.length; i++) {
      let g = grow[i];
      if (g <= 0) continue;
      if (g < 1) grow[i] = g = Math.min(1, g + dt * 4.5);
      const e = 1 - Math.pow(1 - g, 3);
      const b = blocks[i];
      const y0 = 0.12 + BLOCK * b.level + (1 - e) * 2.2;
      const y1 = y0 + BLOCK * 0.9;
      const col = b.inc.rv ? colors.warned : colors.missed;
      const faces = boxFaces(b.p.x, b.p.z, y0, y1, 0.47);
      const d = project(b.p.x, 0, b.p.z).d + b.level * 0.002;
      const alpha = 0.35 + 0.65 * e;
      items.push({
        d,
        draw: () => {
          for (const f of faces) {
            poly(f.pts);
            ctx.fillStyle = shade(col, f.light, alpha);
            ctx.fill();
          }
        },
      });
    }
    for (const [id, bc] of beacons) {
      bc.a += ((bc.from <= day ? 1 : 0) - bc.a) * Math.min(1, dt * 6);
      if (bc.a < 0.02) continue;
      const p = byId.get(id);
      const h = 0.12 + BLOCK * ((heightOf.get(id) ?? 0) + 2.5);
      const a = project(p.x + PLATE * 0.62, 0.12, p.z);
      const t = project(p.x + PLATE * 0.62, h, p.z);
      items.push({
        d: project(p.x, 0, p.z).d + 0.05,
        draw: () => {
          const grad = ctx.createLinearGradient(a.x, a.y, t.x, t.y);
          grad.addColorStop(0, shade(colors.beacon, 1, 0.9 * bc.a));
          grad.addColorStop(1, shade(colors.beacon, 1, 0));
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3;
          ctx.shadowColor = shade(colors.beacon, 1, 0.7 * bc.a);
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(t.x, t.y);
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = shade(colors.beacon, 1.1, 0.95 * bc.a);
          ctx.beginPath();
          ctx.arc(a.x, a.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.draw();

    // effects, on top
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.age += dt;
      const k = fx.age / fx.life;
      if (k >= 1) {
        effects.splice(i, 1);
        continue;
      }
      const { b } = fx;
      const col = b.inc.rv ? colors.warned : colors.missed;
      if (fx.kind === 'ring') {
        const r = PLATE * (1 + k * 2.4);
        ctx.strokeStyle = shade(col, 1, 0.85 * (1 - k));
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let s = 0; s <= 40; s++) {
          const a = (s / 40) * Math.PI * 2;
          const p = project(b.p.x + r * Math.cos(a), 0.14, b.p.z + r * Math.sin(a));
          s ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
        }
        ctx.stroke();
      } else {
        const h = 0.12 + BLOCK * ((heightOf.get(b.inc.s) ?? 0) + 2.5);
        const A = { x: b.p.x + PLATE * 0.62, y: h, z: b.p.z };
        const C = { x: b.p.x, y: 0.12 + BLOCK * (b.level + 0.5), z: b.p.z };
        const M = { x: (A.x + C.x) / 2 + 0.7, y: Math.max(A.y, C.y) + 1.4, z: (A.z + C.z) / 2 };
        const n = Math.max(2, Math.round(24 * Math.min(1, k * 2.2)));
        ctx.strokeStyle = shade(colors.warned, 1.05, 0.95 * (1 - Math.max(0, k - 0.45) / 0.55));
        ctx.lineWidth = 2.5;
        ctx.shadowColor = shade(colors.warned, 1, 0.6);
        ctx.shadowBlur = 8;
        ctx.beginPath();
        for (let s = 0; s <= n; s++) {
          const t = s / 24;
          const u = 1 - t;
          const p = project(u * u * A.x + 2 * u * t * M.x + t * t * C.x, u * u * A.y + 2 * u * t * M.y + t * t * C.y, u * u * A.z + 2 * u * t * M.z + t * t * C.z);
          s ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
  }

  // ---- loop ----
  let raf = 0;
  let last = performance.now();
  let dragging = null;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(Math.max(0, (now - last) / 1000), 0.05);
    last = now;
    if (playing) {
      setDay(day + speed * dt);
      if (day >= data.days) playing = false;
      onFrame(stateAt(data, Math.floor(day)), playing);
    }
    if (cam.auto && !dragging) cam.yaw += dt * 0.06;
    draw(dt);
  }

  // ---- input ----
  function plateAt(ev) {
    const r = canvas.getBoundingClientRect();
    const mx = ev.clientX - r.left;
    const my = ev.clientY - r.top;
    let best = null;
    let bestD = -Infinity;
    for (const p of plates) {
      const base = project(p.x, 0.12, p.z);
      const top = project(p.x, 0.12 + BLOCK * standing(p.id), p.z);
      const rad = PLATE * cam.zoom * 0.95;
      if (Math.abs(mx - base.x) > rad) continue;
      if (my > base.y + rad * 0.6 || my < top.y - rad * 0.4) continue;
      if (base.d > bestD) {
        bestD = base.d; // the nearest plate under the pointer wins
        best = p;
      }
    }
    return best;
  }
  const onDown = (e) => {
    dragging = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, moved: false };
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (dragging) {
      const dx = e.clientX - dragging.x;
      const dy = e.clientY - dragging.y;
      if (Math.hypot(dx, dy) > 4) dragging.moved = true;
      if (!dragging.moved) return;
      cam.yaw = dragging.yaw - dx * 0.008;
      cam.pitch = Math.max(0.18, Math.min(1.35, dragging.pitch + dy * 0.006));
      cam.auto = false;
    } else {
      const p = plateAt(e);
      hover = p?.id ?? null;
      canvas.style.cursor = p ? 'pointer' : 'grab';
    }
  };
  const onUp = (e) => {
    if (dragging && !dragging.moved) select(plateAt(e)?.id ?? null, true);
    dragging = null;
  };
  const onWheel = (e) => {
    e.preventDefault();
    cam.zoom = Math.max(baseZoom * 0.6, Math.min(baseZoom * 3.2, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
    cam.auto = false;
  };
  const onLeave = () => (hover = null);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function select(id, fromScene = false) {
    const p = id ? byId.get(id) : null;
    selected = p?.id ?? null;
    if (p) {
      cam.auto = false;
      cam.target = { x: p.x * 0.6, y: 2.2, z: p.z * 0.6 };
    } else cam.target = { x: 0, y: 2.2, z: 0 };
    onPick(p ?? null, fromScene);
  }

  /** Screen position above a service's stack, for HTML labels (null when off screen). */
  function screenOf(id) {
    const p = byId.get(id);
    if (!p) return null;
    const s = project(p.x, 0.12 + BLOCK * standing(id) + 0.35, p.z);
    if (s.x < 0 || s.x > W || s.y < 0 || s.y > H) return null;
    return { x: s.x, y: s.y };
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(host);

  setDay(reducedMotion ? data.days : 0, { animate: false });
  raf = requestAnimationFrame(frame);

  return {
    play(from) {
      if (from != null) setDay(from, { animate: false });
      else if (day >= data.days) setDay(0, { animate: false });
      playing = true;
    },
    pause() {
      playing = false;
    },
    seek(d) {
      playing = false;
      setDay(d, { animate: false });
      onFrame(stateAt(data, Math.floor(day)), false);
    },
    setSpeed(v) {
      speed = v;
    },
    select,
    screenOf,
    retheme,
    setAutoRotate(on) {
      cam.auto = on && !reducedMotion;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.remove();
    },
  };
}
