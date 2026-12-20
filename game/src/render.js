// render.js — painter's-algorithm 3D on a 2D canvas: dusk sky, island
// heightfield, props, golden rings, and the twin-prop Arunika in chase view.
import { RINGS, RUNWAY, LIGHTHOUSE, PALMS, TREES, HOUSES, BOATS, boatAt, CLOUDS,
         terrainHeight, terrainColour } from "./world.js";

const FOG = [246, 169, 112];
const rgbCache = new Map();
function rgb(hex) {
  if (!rgbCache.has(hex)) rgbCache.set(hex,
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  return rgbCache.get(hex);
}
function fogged(hex, depth, shade = 1) {
  const c = rgb(hex), k = Math.min(0.82, Math.max(0, (depth - 700) / 2400));
  return `rgb(${c.map((v, i) => Math.round(Math.min(255, v * shade) + (FOG[i] - Math.min(255, v * shade)) * k)).join(",")})`;
}

/** Project a world point. Returns {x, y, depth, scale} or null behind camera. */
export function projector(cam, W, H) {
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
  const sinR = Math.sin(cam.roll), cosR = Math.cos(cam.roll);
  const focal = H * 0.98;
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const fwd = dx * sinH + dz * cosH;
    const right0 = dx * cosH - dz * sinH;
    const depth = fwd * cosP + dy * sinP;
    if (depth < 14) return null;
    const up0 = dy * cosP - fwd * sinP;
    const right = right0 * cosR - up0 * sinR;
    const up = right0 * sinR + up0 * cosR;
    return { x: W / 2 + (right / depth) * focal, y: H / 2 - (up / depth) * focal,
             depth, scale: focal / depth };
  };
}

function drawSky(ctx, W, H, cam, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#2b3a6e"); g.addColorStop(0.34, "#7a4a7e");
  g.addColorStop(0.52, "#e2703a"); g.addColorStop(0.62, "#f6a970");
  g.addColorStop(0.66, "#f9c784"); g.addColorStop(1, "#14586e");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun low in the west-northwest; slides across the sky as you turn.
  const rel = Math.atan2(Math.sin(-0.34 - cam.heading), Math.cos(-0.34 - cam.heading));
  const sx = W / 2 + rel * W * 0.62, sy = H * 0.585 - cam.pitch * H * 0.7;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, H * 0.52);
  glow.addColorStop(0, "rgba(255,224,150,.95)"); glow.addColorStop(0.16, "rgba(255,166,88,.55)");
  glow.addColorStop(1, "rgba(255,140,70,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffe9b0"; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
  // Early stars up top.
  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173.3 - cam.heading * 260) % W + W) % W;
    const y = (i * 97.7) % (H * 0.3);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawTerrain(ctx, cam, project, t) {
  const STEP = 64, RANGE = 2048;
  const gx = Math.round(cam.x / STEP) * STEP, gz = Math.round(cam.z / STEP) * STEP;
  const quads = [];
  for (let ix = -RANGE; ix < RANGE; ix += STEP) {
    for (let iz = -RANGE; iz < RANGE; iz += STEP) {
      const x = gx + ix, z = gz + iz;
      const h00 = terrainHeight(x, z), h10 = terrainHeight(x + STEP, z);
      const h11 = terrainHeight(x + STEP, z + STEP), h01 = terrainHeight(x, z + STEP);
      const pts = [project(x, Math.max(h00, -2), z), project(x + STEP, Math.max(h10, -2), z),
                   project(x + STEP, Math.max(h11, -2), z + STEP), project(x, Math.max(h01, -2), z + STEP)];
      if (pts.some((p) => !p)) continue;
      const depth = (pts[0].depth + pts[2].depth) / 2;
      if (depth > 2900) continue;
      const h = (h00 + h10 + h11 + h01) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / STEP;
      const sparkle = ((ix / STEP + iz / STEP + Math.floor(t * 1.6)) & 7) === 0;
      // Sun-shading: west-facing slopes catch the dusk, east slopes fall dark,
      // plus a whisper of per-quad variation so fields read as ground, not tiles.
      const shade = h < 0 ? 1 + (((ix * 31 + iz * 17) % 13) / 13 - 0.5) * 0.05
        : 1 + Math.max(-0.34, Math.min(0.3, ((h00 + h01) - (h10 + h11)) / STEP * 0.55))
          + (((ix * 31 + iz * 17) % 13) / 13 - 0.5) * 0.07;
      quads.push({ pts, depth, colour: terrainColour(h, slope, sparkle), shade });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    ctx.fillStyle = fogged(q.colour, q.depth, q.shade);
    ctx.beginPath();
    ctx.moveTo(q.pts[0].x, q.pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(q.pts[i].x, q.pts[i].y);
    ctx.closePath(); ctx.fill();
  }
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}

function drawRunway(ctx, project, t) {
  const { x, z0, z1, halfWidth, y } = RUNWAY;
  poly(ctx, [project(x - halfWidth, y + 1, z0), project(x + halfWidth, y + 1, z0),
             project(x + halfWidth, y + 1, z1), project(x - halfWidth, y + 1, z1)], "#3d4450");
  for (let z = z0 + 26; z < z1 - 10; z += 62) // centreline dashes
    poly(ctx, [project(x - 2.4, y + 2, z), project(x + 2.4, y + 2, z),
               project(x + 2.4, y + 2, z + 30), project(x - 2.4, y + 2, z + 30)], "#f5f0dc");
  for (let i = -2; i <= 2; i++) // threshold piano keys
    poly(ctx, [project(x + i * 13 - 3.4, y + 2, z0 + 6), project(x + i * 13 + 3.4, y + 2, z0 + 6),
               project(x + i * 13 + 3.4, y + 2, z0 + 44), project(x + i * 13 - 3.4, y + 2, z0 + 44)], "#ffffff");
  for (let z = z0; z <= z1; z += 76) for (const side of [-1, 1]) { // edge lights
    const p = project(x + side * (halfWidth + 5), y + 4, z);
    if (!p) continue;
    ctx.fillStyle = Math.floor(t * 2 + z) % 2 ? "#ffd98a" : "#fff3c4";
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 1.7), 0, 7); ctx.fill();
  }
}

function drawRing(ctx, project, ring, index, isNext, t) {
  const pts = [];
  const rightX = Math.cos(ring.heading), rightZ = -Math.sin(ring.heading);
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    pts.push(project(ring.x + rightX * Math.cos(a) * ring.r,
                     ring.y + Math.sin(a) * ring.r,
                     ring.z + rightZ * Math.cos(a) * ring.r));
  }
  if (pts.some((p) => !p)) return;
  const pulse = isNext ? 1 + Math.sin(t * 5) * 0.14 : 1;
  ctx.lineJoin = "round";
  for (const [width, style] of [[13 * pulse, "rgba(255,150,40,.35)"],
                                [7 * pulse, ring.taken ? "rgba(140,230,190,.75)" : "#ffb347"],
                                [3, ring.taken ? "#d8ffe9" : "#ffe9b0"]]) {
    ctx.strokeStyle = style; ctx.lineWidth = Math.max(1.4, width * pts[0].scale * 1.6);
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  const c = project(ring.x, ring.y, ring.z);
  if (c && c.depth < 1600) {
    ctx.fillStyle = ring.taken ? "#b8ffd8" : "#fff3c4";
    ctx.font = `800 ${Math.max(13, c.scale * 30)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(ring.taken ? "✓" : String(index + 1), c.x, c.y);
  }
  if (isNext) { // light pillar so the next gate reads from far off
    const top = project(ring.x, ring.y + 260, ring.z), bot = project(ring.x, ring.y - ring.r, ring.z);
    if (top && bot) {
      const g = ctx.createLinearGradient(0, top.y, 0, bot.y);
      g.addColorStop(0, "rgba(255,201,94,0)"); g.addColorStop(1, "rgba(255,201,94,.4)");
      ctx.fillStyle = g;
      const w = Math.max(3, bot.scale * 16);
      ctx.fillRect(bot.x - w / 2, top.y, w, bot.y - top.y);
    }
  }
}

function drawProps(ctx, cam, project, t) {
  const items = [];
  const near = (x, z, range) => Math.hypot(x - cam.x, z - cam.z) < range;
  for (const p of PALMS) if (near(p.x, p.z, 1500)) items.push({ d: Math.hypot(p.x - cam.x, p.z - cam.z), kind: "palm", o: p });
  for (const p of TREES) if (near(p.x, p.z, 1400)) items.push({ d: Math.hypot(p.x - cam.x, p.z - cam.z), kind: "tree", o: p });
  for (const h of HOUSES) if (near(h.x, h.z, 1700)) items.push({ d: Math.hypot(h.x - cam.x, h.z - cam.z), kind: "house", o: h });
  for (const b of BOATS) { const at = boatAt(b, t); items.push({ d: Math.hypot(at.x - cam.x, at.z - cam.z), kind: "boat", o: at }); }
  items.push({ d: Math.hypot(LIGHTHOUSE.x - cam.x, LIGHTHOUSE.z - cam.z), kind: "lighthouse", o: LIGHTHOUSE });
  items.sort((a, b) => b.d - a.d);

  for (const { kind, o } of items) {
    if (kind === "palm") {
      const base = project(o.x, o.y, o.z), top = project(o.x + o.lean * 9, o.y + 26 * o.s, o.z);
      if (!base || !top || base.depth > 1500) continue;
      ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = Math.max(1.4, base.scale * 3.2);
      ctx.beginPath(); ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + o.lean * 14 * base.scale, (base.y + top.y) / 2, top.x, top.y); ctx.stroke();
      ctx.strokeStyle = "#2e7d4f"; ctx.lineWidth = Math.max(1.2, base.scale * 2.4);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + o.lean * 3, len = 17 * o.s * base.scale;
        ctx.beginPath(); ctx.moveTo(top.x, top.y);
        ctx.quadraticCurveTo(top.x + Math.cos(a) * len, top.y - len * 0.42,
                             top.x + Math.cos(a) * len * 1.25, top.y + len * 0.3);
        ctx.stroke();
      }
    } else if (kind === "tree") {
      const p = project(o.x, o.y, o.z);
      if (!p || p.depth > 1400) continue;
      const w = 15 * o.s * p.scale, h = 34 * o.s * p.scale;
      ctx.fillStyle = "#5a4632"; ctx.fillRect(p.x - w * 0.08, p.y - h * 0.3, w * 0.16, h * 0.3);
      ctx.fillStyle = fogged("#2f6b46", p.depth); ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.y - h * 0.24); ctx.lineTo(p.x, p.y - h);
      ctx.lineTo(p.x + w / 2, p.y - h * 0.24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = fogged("#3c7d4e", p.depth); ctx.beginPath();
      ctx.moveTo(p.x - w * 0.36, p.y - h * 0.52); ctx.lineTo(p.x, p.y - h * 1.08);
      ctx.lineTo(p.x + w * 0.36, p.y - h * 0.52); ctx.closePath(); ctx.fill();
    } else if (kind === "house") {
      const p = project(o.x, o.y, o.z);
      if (!p || p.depth > 1700) continue;
      const w = o.s * p.scale * 2.1, h = o.s * p.scale * 1.35;
      ctx.fillStyle = fogged(o.wall.startsWith("#") ? o.wall : "#f4e3c2", p.depth);
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = o.roof; ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h * 1.62);
      ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,214,120,.95)"; // lit windows at dusk
      ctx.fillRect(p.x - w * 0.3, p.y - h * 0.62, w * 0.16, h * 0.24);
      ctx.fillRect(p.x + w * 0.14, p.y - h * 0.62, w * 0.16, h * 0.24);
    } else if (kind === "boat") {
      const p = project(o.x, 2, o.z);
      if (!p || p.depth > 2600) continue;
      const w = 34 * p.scale, h = 30 * p.scale;
      ctx.fillStyle = o.hue; ctx.beginPath();
      ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x + w, p.y);
      ctx.lineTo(p.x + w * 0.62, p.y + h * 0.34); ctx.lineTo(p.x - w * 0.62, p.y + h * 0.34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#4a3220"; ctx.lineWidth = Math.max(1.2, p.scale * 2);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h * 1.7); ctx.stroke();
      ctx.fillStyle = "#fff7e8"; ctx.beginPath();
      ctx.moveTo(p.x, p.y - h * 1.7); ctx.lineTo(p.x, p.y - h * 0.16);
      ctx.lineTo(p.x + w * 0.85, p.y - h * 0.16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.6; // wake
      ctx.beginPath(); ctx.moveTo(p.x - w * 0.4, p.y + h * 0.4);
      ctx.lineTo(p.x - w * 2.1, p.y + h * 0.75); ctx.stroke();
    } else { // lighthouse with sweeping beam
      const baseY = terrainHeight(o.x, o.z);
      const base = project(o.x, baseY, o.z), top = project(o.x, baseY + 88, o.z);
      if (!base || !top) continue;
      const w = Math.max(3, base.scale * 17);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#e4572e" : "#fff7e8";
        const y0 = base.y + (top.y - base.y) * (i / 4), y1 = base.y + (top.y - base.y) * ((i + 1) / 4);
        ctx.fillRect(base.x - w / 2 + i * w * 0.05, y1, w - i * w * 0.1, y0 - y1);
      }
      const beamA = t * 0.55;
      const tip = project(o.x + Math.sin(beamA) * 620, baseY + 66, o.z + Math.cos(beamA) * 620);
      if (tip) {
        ctx.fillStyle = "rgba(255,238,170,.20)"; ctx.beginPath();
        ctx.moveTo(top.x, top.y); ctx.lineTo(tip.x, tip.y - 26 * tip.scale * 8);
        ctx.lineTo(tip.x, tip.y + 26 * tip.scale * 8); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#ffeeb0"; ctx.beginPath();
      ctx.arc(top.x, top.y, Math.max(2.4, base.scale * 6), 0, 7); ctx.fill();
    }
  }
}

function drawClouds(ctx, project, t) {
  for (const c of CLOUDS) {
    const x = c.x + ((t * 14) % 9000);
    const p = project(x > 4500 ? x - 9000 : x, c.y, c.z);
    if (!p || p.depth > 4200) continue;
    const w = c.s * p.scale, h = w * 0.30;
    ctx.fillStyle = "rgba(255,196,170,.42)";
    for (const [ox, oy, s] of [[0, 0, 1], [-0.42, 0.16, 0.66], [0.44, 0.14, 0.72],
                               [-0.18, -0.30, 0.58], [0.22, -0.34, 0.64], [0.02, -0.52, 0.46]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * w, p.y + oy * h, w * 0.40 * s, h * 0.92 * s, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,234,210,.5)";
    ctx.beginPath(); ctx.ellipse(p.x - w * 0.06, p.y - h * 0.34, w * 0.30, h * 0.55, 0, 0, 7); ctx.fill();
  }
}

/** The Arunika herself: big in frame, banking, props blurred, lights lit. */
export function drawPlane(ctx, W, H, plane, t) {
  const cx = W / 2 + plane.roll * W * 0.05;
  const cy = H * 0.795 + Math.sin(t * 2.1) * 3 - plane.pitch * H * 0.05;
  const s = H / 720;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.roll * 0.82); ctx.scale(s, s);

  // Wing, swept, cream over ember-orange underside.
  const wing = ctx.createLinearGradient(0, -26, 0, 34);
  wing.addColorStop(0, "#fff3da"); wing.addColorStop(0.55, "#f2c184"); wing.addColorStop(1, "#d97b36");
  ctx.fillStyle = wing; ctx.beginPath();
  ctx.moveTo(-252, 26); ctx.quadraticCurveTo(-150, -20, -38, -14);
  ctx.lineTo(38, -14); ctx.quadraticCurveTo(150, -20, 252, 26);
  ctx.quadraticCurveTo(150, 30, 40, 22); ctx.lineTo(-40, 22);
  ctx.quadraticCurveTo(-150, 30, -252, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b3541e"; // wingtip stripes
  ctx.fillRect(-252, 16, 34, 9); ctx.fillRect(218, 16, 34, 9);

  // Twin engine nacelles + blurred prop discs.
  for (const side of [-1, 1]) {
    const ex = side * 118;
    ctx.fillStyle = "rgba(40,36,44,.20)";
    ctx.beginPath(); ctx.ellipse(ex, -2, 15, 58, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(30,28,36,.55)"; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const a = t * (26 + plane.throttle * 30) + (i * Math.PI * 2) / 3;
      ctx.beginPath(); ctx.moveTo(ex, -2);
      ctx.lineTo(ex + Math.sin(a) * 13, -2 - Math.cos(a) * 54); ctx.stroke();
    }
    const nac = ctx.createLinearGradient(ex - 17, 0, ex + 17, 0);
    nac.addColorStop(0, "#c96f4a"); nac.addColorStop(0.5, "#ffe9c9"); nac.addColorStop(1, "#a8542a");
    ctx.fillStyle = nac; ctx.beginPath(); ctx.ellipse(ex, 4, 18, 30, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#31405e"; ctx.beginPath(); ctx.ellipse(ex, -18, 10, 12, 0, 0, 7); ctx.fill();
  }

  // Fuselage: rounded hull, sunset cheatline, glass canopy.
  const hull = ctx.createLinearGradient(-46, 0, 46, 0);
  hull.addColorStop(0, "#d98d54"); hull.addColorStop(0.38, "#fff6e2");
  hull.addColorStop(0.62, "#ffe3ba"); hull.addColorStop(1, "#b96a38");
  ctx.fillStyle = hull; ctx.beginPath(); ctx.ellipse(0, 6, 47, 74, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#e4572e"; ctx.beginPath(); ctx.ellipse(0, 34, 45, 17, 0, 0, Math.PI); ctx.fill();
  const glass = ctx.createLinearGradient(0, -72, 0, -18);
  glass.addColorStop(0, "#bfeaff"); glass.addColorStop(0.55, "#3d7ea6"); glass.addColorStop(1, "#1d3f5e");
  ctx.fillStyle = glass; ctx.beginPath(); ctx.ellipse(0, -42, 31, 34, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.65)"; ctx.beginPath(); ctx.ellipse(-11, -56, 9, 15, -0.4, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(49,64,94,.8)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -74); ctx.lineTo(0, -12); ctx.stroke();

  // Tail fin + stabilisers behind the hull.
  ctx.fillStyle = "#e4572e"; ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(0, 8); ctx.lineTo(9, 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3da"; ctx.beginPath();
  ctx.moveTo(-86, 66); ctx.quadraticCurveTo(0, 50, 86, 66);
  ctx.quadraticCurveTo(0, 76, -86, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#31405e"; ctx.font = "800 13px Trebuchet MS, sans-serif";
  ctx.textAlign = "center"; ctx.fillText("ARUNIKA", 0, 26);

  // Pontoons on struts (she is a seaplane), gear state moves them.
  const drop = plane.gear ? 26 : 8;
  ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 30, 52); ctx.lineTo(side * 62, 74 + drop); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 108, 24); ctx.lineTo(side * 66, 72 + drop); ctx.stroke();
    const pon = ctx.createLinearGradient(0, 66 + drop, 0, 92 + drop);
    pon.addColorStop(0, "#ffe9c9"); pon.addColorStop(1, "#c96f4a");
    ctx.fillStyle = pon; ctx.beginPath(); ctx.ellipse(side * 64, 80 + drop, 15, 27, 0, 0, 7); ctx.fill();
  }
  // Navigation lights: port red, starboard green, strobe white.
  const blink = Math.floor(t * 2.4) % 2 === 0;
  ctx.fillStyle = "#ff4d4d"; ctx.beginPath(); ctx.arc(-250, 22, 5, 0, 7); ctx.fill();
  ctx.fillStyle = "#3dff8e"; ctx.beginPath(); ctx.arc(250, 22, 5, 0, 7); ctx.fill();
  if (blink) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, 76, 4.5, 0, 7); ctx.fill(); }
  ctx.restore();
}

/** Cockpit alternative (C): glareshield, lit gauges, nose over the coast. */
export function drawCockpit(ctx, W, H, plane, t) {
  const s = H / 720;
  ctx.fillStyle = "#1c2438";
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.86);
  ctx.quadraticCurveTo(W / 2, H * 0.74, W, H * 0.86); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e4572e"; ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.845, 120 * s, 34 * s, 0, Math.PI, 0); ctx.fill();
  const gauges = [["SPD", plane.speed / 3.2], ["ALT", plane.y / 9], ["HDG", ((plane.heading * 180 / Math.PI) % 360 + 360) % 360 / 3.6],
                  ["FUEL", plane.fuel], ["RPM", plane.throttle * 100]];
  gauges.forEach(([label, v], i) => {
    const x = W / 2 + (i - 2) * 128 * s, y = H * 0.93, r = 44 * s;
    ctx.fillStyle = "#0d1322"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 2.4; ctx.stroke();
    const a = Math.PI * 0.75 + Math.min(1, Math.max(0, v / 100)) * Math.PI * 1.5;
    ctx.strokeStyle = "#ff8c42"; ctx.lineWidth = 3.4; ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.stroke();
    ctx.fillStyle = "#ffe9c9"; ctx.font = `800 ${13 * s}px Trebuchet MS, sans-serif`;
    ctx.textAlign = "center"; ctx.fillText(label, x, y + r * 0.62);
  });
  void t;
}

/** Whole scene for one frame. */
export function drawScene(ctx, W, H, cam, plane, t, nextRing, particles) {
  drawSky(ctx, W, H, cam, t);
  const project = projector(cam, W, H);
  drawClouds(ctx, project, t);
  drawTerrain(ctx, cam, project, t);
  drawRunway(ctx, project, t);
  // Plane shadow on ground/water below.
  const gy = Math.max(terrainHeight(plane.x, plane.z), 0);
  const sh = project(plane.x + 26, gy + 2, plane.z + 18);
  if (sh && plane.y - gy < 420) {
    ctx.fillStyle = `rgba(20,30,50,${0.34 * (1 - (plane.y - gy) / 420)})`;
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 46 * sh.scale, 13 * sh.scale, 0, 0, 7); ctx.fill();
  }
  drawProps(ctx, cam, project, t);
  RINGS.forEach((ring, i) => drawRing(ctx, project, ring, i, i === nextRing, t));
  for (const p of particles) {
    const s = project(p.x, p.y, p.z);
    if (!s) continue;
    ctx.fillStyle = p.colour; ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1.4, p.size * s.scale), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (cam.cockpit) drawCockpit(ctx, W, H, plane, t);
  else drawPlane(ctx, W, H, plane, t);
}
