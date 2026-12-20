// hud.js — instruments a pilot actually reads: speed/altitude tapes, compass
// ribbon, throttle/fuel/hull bars, mission banner, minimap, target marker.
import { ISLANDS, RINGS, RUNWAY } from "./world.js";

const INK = "#fff7e8", GOLD = "#ffd98a", TEAL = "#8fe3d4", RED = "#ff6b5e";

function plate(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = "rgba(13,20,40,.72)";
  ctx.strokeStyle = "rgba(255,201,110,.55)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 12, colour = TEAL, align = "center") {
  ctx.fillStyle = colour; ctx.font = `800 ${size}px Trebuchet MS, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(text, x, y);
}

/** Vertical tape: current value boxed, neighbours scrolling past. */
function tape(ctx, x, y, h, value, step, title, unit, warn) {
  plate(ctx, x, y, 86, h);
  label(ctx, title, x + 43, y + 15, 11.5);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 26, 80, h - 32); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    const yy = y + h / 2 - (v - value) * (h / (step * 7));
    if (v < 0) continue;
    ctx.fillStyle = "rgba(255,247,232,.85)";
    ctx.fillRect(x + 8, yy, i === 0 ? 18 : 11, 2);
    label(ctx, String(Math.round(v)), x + 58, yy, 13, "rgba(255,247,232,.9)");
  }
  ctx.restore();
  ctx.fillStyle = warn ? RED : "#ffb347";
  ctx.beginPath(); ctx.roundRect(x + 16, y + h / 2 - 17, 54, 34, 7); ctx.fill();
  label(ctx, String(Math.round(value)), x + 43, y + h / 2 - 3, 19, "#2c1804");
  label(ctx, unit, x + 43, y + h / 2 + 11, 9.5, "#5a3410");
}

function compass(ctx, W, headingDeg) {
  const w = 380, x = W / 2 - w / 2, y = 14;
  plate(ctx, x, y, w, 44);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 3, w - 8, 38); ctx.clip();
  const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const xx = W / 2 + (deg - headingDeg + ((headingDeg - deg + 540) % 360) - 180 + 180 - 180) * 0
      + d * 2.55 - ((headingDeg % 5) * 2.55);
    ctx.fillStyle = "rgba(255,247,232,.8)";
    ctx.fillRect(xx, y + 30, 2, deg % 45 === 0 ? 9 : 5);
    if (names[deg]) label(ctx, names[deg], xx, y + 17, deg % 90 === 0 ? 17 : 12.5,
                          deg === 0 ? GOLD : INK);
    else if (deg % 30 === 0) label(ctx, String(deg / 10), xx, y + 17, 11, "rgba(255,247,232,.65)");
  }
  ctx.restore();
  ctx.fillStyle = "#ffb347"; ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y + 2); ctx.lineTo(W / 2 + 8, y + 2); ctx.lineTo(W / 2, y + 13);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(headingDeg)).padStart(3, "0")}°`, W / 2, y + 56, 14, GOLD);
}

function bar(ctx, x, y, w, frac, colour, title, text) {
  label(ctx, title, x, y - 1, 11, TEAL, "left");
  ctx.fillStyle = "rgba(255,255,255,.16)";
  ctx.beginPath(); ctx.roundRect(x + 52, y - 7, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 52, y - 7, Math.max(0, Math.min(1, frac)) * w, 13, 6); ctx.fill();
  label(ctx, text, x + 60 + w, y - 1, 12, INK, "left");
}

function minimap(ctx, W, H, plane, nextRing) {
  const size = 172, x = W - size - 18, y = H - size - 18;
  plate(ctx, x, y, size, size, 16);
  const px = (wx) => x + size / 2 + wx * 0.0125;
  const pz = (wz) => y + size * 0.72 - wz * 0.0125;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 14); ctx.clip();
  ctx.fillStyle = "#114b63"; ctx.fillRect(x, y, size, size);
  for (const isle of ISLANDS) {
    ctx.fillStyle = "#4d8f57"; ctx.beginPath();
    ctx.ellipse(px(isle.x), pz(isle.z), isle.r * 0.0125, isle.r * 0.0105, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#e8c98a"; ctx.beginPath();
    ctx.ellipse(px(isle.x), pz(isle.z), isle.r * 0.008, isle.r * 0.0068, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "#f5f0dc"; ctx.lineWidth = 3; // runway
  ctx.beginPath(); ctx.moveTo(px(RUNWAY.x), pz(RUNWAY.z0)); ctx.lineTo(px(RUNWAY.x), pz(RUNWAY.z1)); ctx.stroke();
  RINGS.forEach((ring, i) => {
    ctx.strokeStyle = ring.taken ? "#7ee2ae" : i === nextRing ? "#ffd98a" : "rgba(255,179,71,.75)";
    ctx.lineWidth = i === nextRing ? 3 : 2;
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), i === nextRing ? 7 : 5, 0, 7); ctx.stroke();
  });
  ctx.save(); ctx.translate(px(plane.x), pz(plane.z)); ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffffff"; ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.restore();
  label(ctx, "EMBER COAST", x + size / 2, y + 15, 10.5, GOLD);
  label(ctx, "N ↑", x + size - 24, y + 15, 10.5, TEAL);
}

/** Full HUD for one frame. `mission` = {text, sub}; `target` = screen marker or null. */
export function drawHud(ctx, W, H, plane, mission, target, score, timeLeft) {
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  compass(ctx, W, headingDeg);
  tape(ctx, 18, H * 0.30, 250, plane.speed * 1.94, 20, "SPEED", "KT", plane.stalled);
  tape(ctx, W - 104, H * 0.30, 250, Math.max(0, plane.y * 3.28), 200, "ALTITUDE", "FT", false);

  // Mission banner, top-left.
  plate(ctx, 18, 14, 330, 64);
  label(ctx, mission.text, 34, 36, 16.5, GOLD, "left");
  label(ctx, mission.sub, 34, 58, 12.5, "rgba(255,247,232,.88)", "left");

  // Score + clock, top-right.
  plate(ctx, W - 218, 14, 200, 64);
  label(ctx, `SCORE ${score.toLocaleString("en-US")}`, W - 118, 36, 17, GOLD);
  const mm = Math.floor(timeLeft / 60), ss = String(Math.floor(timeLeft % 60)).padStart(2, "0");
  label(ctx, `☀ dusk in ${mm}:${ss}`, W - 118, 58, 12.5, timeLeft < 45 ? RED : INK);

  // Engine / fuel / hull, bottom-left.
  plate(ctx, 18, H - 118, 300, 100);
  bar(ctx, 34, H - 92, 150, plane.throttle, "#ffb347", "THR", `${Math.round(plane.throttle * 100)}%`);
  bar(ctx, 34, H - 62, 150, plane.fuel / 100, plane.fuel < 22 ? RED : "#7ee2ae", "FUEL", `${Math.round(plane.fuel)}%`);
  bar(ctx, 34, H - 32, 150, plane.hull / 100, plane.hull < 35 ? RED : "#8fe3d4", "HULL", `${Math.round(plane.hull)}%`);

  // Attitude ladder + boresight at centre.
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-plane.roll);
  ctx.strokeStyle = "rgba(255,247,232,.75)"; ctx.lineWidth = 2.4;
  for (const dy of [-46, 46]) {
    ctx.beginPath(); ctx.moveTo(-64, dy); ctx.lineTo(-24, dy); ctx.lineTo(-14, dy + Math.sign(dy) * 7);
    ctx.moveTo(64, dy); ctx.lineTo(24, dy); ctx.lineTo(14, dy + Math.sign(dy) * 7); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 13, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 34, H / 2); ctx.lineTo(W / 2 - 17, H / 2);
  ctx.moveTo(W / 2 + 17, H / 2); ctx.lineTo(W / 2 + 34, H / 2);
  ctx.moveTo(W / 2, H / 2 - 30); ctx.lineTo(W / 2, H / 2 - 17); ctx.stroke();

  // Vertical-speed + gear/flap state, right of the boresight.
  const vs = Math.round(plane.vy * 197);
  label(ctx, `${vs >= 0 ? "▲" : "▼"} ${Math.abs(vs)} fpm`, W / 2 + 118, H / 2 - 8, 13, INK);
  label(ctx, plane.gear ? "GEAR ▼ DOWN" : "GEAR ▲ UP", W / 2 + 118, H / 2 + 16, 12,
        plane.gear ? "#7ee2ae" : "rgba(255,247,232,.7)");
  if (plane.flaps) label(ctx, "FLAPS", W / 2 + 118, H / 2 + 38, 12, GOLD);
  if (plane.stalled) label(ctx, "⚠ STALL — nose down, add power", W / 2, H * 0.30, 19, RED);
  else if (plane.gust > 0.55) label(ctx, "≋ gust off the Crown — hold her steady", W / 2, H * 0.30, 14.5, GOLD);

  // Off-screen / on-screen target marker for the next ring or the strip.
  if (target) {
    const x = Math.max(56, Math.min(W - 56, target.x));
    const y = Math.max(96, Math.min(H - 90, target.y));
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "rgba(255,179,71,.92)"; ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = "#fff3c4"; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();
    label(ctx, target.text, x, y + 30, 13, GOLD);
  }
  minimap(ctx, W, H, plane, mission.nextRing);
}
