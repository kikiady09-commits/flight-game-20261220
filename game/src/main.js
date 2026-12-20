// main.js — Sundara Patrol game state, flight model, missions and loop.
// Fly the twin-prop seaplane Arunika through eight golden rescue rings over
// the Ember Coast at dusk, then land on the Arunika Isle strip before dark.
import { RINGS, RUNWAY, terrainHeight } from "./world.js";
import { drawScene, projector } from "./render.js";
import { drawHud } from "./hud.js";
import { startAudio, engineSound, chimeRing, hornStall, thumpLanding,
         fanfareHome, silenceEngine } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const titleCard = document.getElementById("titleCard");
const endCard = document.getElementById("endCard");
const toast = document.getElementById("toast");
const params = new URLSearchParams(location.search);
const shot = params.get("shot"); // screenshot staging: cover | title | approach | cockpit

let W = 1280, H = 720;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W; canvas.height = H;
}
window.addEventListener("resize", resize); resize();

const plane = {};
let mode = "title";           // title | flying | paused | ended
let score = 0, timeLeft = 360, elapsed = 0, nextRing = 0, cockpit = false;
let particles = [], toastUntil = 0, hornAt = 0, trailAt = 0;

function resetPlane() {
  Object.assign(plane, {
    x: -90, z: -1550, y: 275, heading: 0.10, pitch: 0.02, roll: 0,
    speed: 57, vy: 0, throttle: 0.62, fuel: 100, hull: 100,
    gear: false, flaps: false, stalled: false, gust: 0,
  });
  RINGS.forEach((r) => { r.taken = false; });
  score = 0; timeLeft = 360; elapsed = 0; nextRing = 0; particles = [];
}
resetPlane();

// Screenshot staging puts the same live game in a photogenic moment.
if (shot === "cover" || shot === "title") {
  Object.assign(plane, { x: -70, z: 400, y: 252, heading: 0.33, roll: -0.15,
                         pitch: 0.03, speed: 63, throttle: 0.68, fuel: 86 });
  score = 1250;
  if (shot === "cover") mode = "flying";
} else if (shot === "approach") {
  RINGS.forEach((r) => { r.taken = true; }); nextRing = RINGS.length;
  Object.assign(plane, { x: 46, z: -1180, y: 168, heading: -0.04, roll: 0.07,
                         pitch: -0.05, speed: 39, throttle: 0.34, fuel: 41,
                         gear: true, flaps: true });
  score = 6850; mode = "flying";
} else if (shot === "cockpit") {
  RINGS.forEach((r, i) => { r.taken = i < 4; }); nextRing = 4;
  Object.assign(plane, { x: 420, z: 3850, y: 360, heading: 0.76, roll: 0.18,
                         pitch: 0.05, speed: 66, throttle: 0.74, fuel: 63 });
  score = 3900; cockpit = true; mode = "flying";
}
if (mode === "flying") titleCard.classList.add("hidden");

// ---- input: keyboard primary, mouse steers when it moves off-centre ----
const keys = new Set();
let mouseSteer = null;
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyG" && mode === "flying") { plane.gear = !plane.gear; showToast(plane.gear ? "GEAR DOWN" : "GEAR UP"); }
  if (e.code === "KeyC") cockpit = !cockpit;
  if (e.code === "KeyP" && (mode === "flying" || mode === "paused")) {
    mode = mode === "flying" ? "paused" : "flying";
    showToast(mode === "paused" ? "PAUSED — P to resume" : "RESUMED");
  }
  if (e.code === "Enter" && mode !== "flying") startSortie();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
canvas.addEventListener("pointermove", (e) => {
  mouseSteer = { x: (e.clientX / W - 0.5) * 2, y: (e.clientY / H - 0.5) * 2 };
});
canvas.addEventListener("pointerleave", () => { mouseSteer = null; });

function showToast(text, seconds = 2.2) {
  toast.textContent = text; toast.classList.remove("hidden");
  toastUntil = performance.now() / 1000 + seconds;
}
function startSortie() {
  resetPlane(); cockpit = false; mode = "flying";
  titleCard.classList.add("hidden"); endCard.classList.add("hidden");
  startAudio(); showToast("RING 1 AHEAD — FOLLOW THE GOLD", 2.6);
}
document.getElementById("startBtn").addEventListener("click", startSortie);
document.getElementById("againBtn").addEventListener("click", startSortie);

function burst(x, y, z, colour, n = 26, spread = 26) {
  for (let i = 0; i < n; i++) particles.push({
    x, y, z, life: 1, size: 2.6 + Math.random() * 3.4, colour,
    vx: (Math.random() - 0.5) * spread, vy: (Math.random() - 0.5) * spread,
    vz: (Math.random() - 0.5) * spread,
  });
}

function endSortie(kind, title, text) {
  mode = "ended"; silenceEngine();
  if (kind === "home") { fanfareHome(); score += Math.round(plane.fuel * 9 + plane.hull * 6 + timeLeft * 4); }
  document.getElementById("endEyebrow").textContent =
    kind === "home" ? "SORTIE COMPLETE" : kind === "ditched" ? "DOWN SAFE" : "SORTIE OVER";
  document.getElementById("endTitle").textContent = title;
  document.getElementById("endText").textContent = text;
  const rings = RINGS.filter((r) => r.taken).length;
  document.getElementById("endStats").innerHTML =
    `<div><b>${score.toLocaleString("en-US")}</b>final score</div>
     <div><b>${rings} / ${RINGS.length}</b>rescue rings</div>
     <div><b>${Math.round(plane.fuel)}%</b>fuel remaining</div>
     <div><b>${Math.round(plane.hull)}%</b>hull remaining</div>`;
  endCard.classList.remove("hidden");
}

/** One physics step. dt in seconds; `demo` flies the title-screen autopilot. */
function fly(dt, t, demo = false) {
  const p = plane;
  // Evening gusts strengthen near Sundara Crown and late in the sortie.
  p.gust = Math.max(0, Math.sin(t * 0.43) * Math.sin(t * 0.171 + 2)) *
           (0.35 + Math.max(0, p.z) / 9000);

  let rollTarget = 0, pitchTarget = 0.02;
  if (demo) {
    const ring = RINGS[nextRing] || { x: RUNWAY.x, z: RUNWAY.z0, y: 150 };
    const want = Math.atan2(ring.x - p.x, ring.z - p.z);
    const err = Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading));
    rollTarget = Math.max(-0.42, Math.min(0.42, err * 1.1));
    pitchTarget = Math.max(-0.14, Math.min(0.16, (ring.y - p.y) / 900));
    p.throttle += ((p.speed < 58 ? 0.72 : 0.55) - p.throttle) * dt;
  } else {
    if (keys.has("KeyA") || keys.has("ArrowLeft")) rollTarget = -0.78;
    if (keys.has("KeyD") || keys.has("ArrowRight")) rollTarget = 0.78;
    if (keys.has("ArrowUp")) pitchTarget = 0.34;       // pull: nose up
    if (keys.has("ArrowDown")) pitchTarget = -0.30;    // push: nose down
    if (mouseSteer && rollTarget === 0 && Math.abs(mouseSteer.x) > 0.14)
      rollTarget = Math.max(-0.8, Math.min(0.8, mouseSteer.x * 0.95));
    if (mouseSteer && pitchTarget === 0.02 && Math.abs(mouseSteer.y) > 0.18)
      pitchTarget = Math.max(-0.32, Math.min(0.34, -mouseSteer.y * 0.42));
    if (keys.has("KeyW")) p.throttle = Math.min(1, p.throttle + dt * 0.55);
    if (keys.has("KeyS")) p.throttle = Math.max(0, p.throttle - dt * 0.55);
    p.flaps = keys.has("Space");
  }
  const authority = Math.min(1, p.speed / 46); // controls answer at every speed, softer slow
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * (2.2 + authority * 2.4));
  p.roll += Math.sin(t * 3.1) * p.gust * dt * 0.55;
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * (1.7 + authority * 1.8));

  p.stalled = p.speed < 27 && p.y > terrainHeight(p.x, p.z) + 24;
  if (p.stalled) {
    p.pitch -= dt * 0.55; // nose drops on its own — recover with power
    if (!demo && t > hornAt) { hornStall(); hornAt = t + 0.85; }
  }
  const boost = !demo && (keys.has("ShiftLeft") || keys.has("ShiftRight")) ? 17 : 0;
  const targetSpeed = 16 + p.throttle * 76 + boost - (p.flaps ? 15 : 0) - (p.gear ? 5 : 0);
  p.speed += (targetSpeed - p.speed) * dt * 0.42;
  p.speed -= Math.sin(p.pitch) * 21 * dt;                    // climb bleeds, dive gains
  p.speed = Math.max(9, Math.min(118, p.speed));
  p.heading += p.roll * dt * (0.62 + authority * 0.35);     // banked turn
  p.vy = Math.sin(p.pitch) * p.speed - (p.stalled ? 13 : 0) + Math.sin(t * 2.3) * p.gust * 5;
  const groundSpeed = p.speed * Math.cos(p.pitch);
  p.x += Math.sin(p.heading) * groundSpeed * dt;
  p.z += Math.cos(p.heading) * groundSpeed * dt;
  p.y += p.vy * dt;
  p.y = Math.min(p.y, 1250);

  if (!demo) {
    elapsed += dt; timeLeft -= dt;
    p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.5 + (boost ? 0.55 : 0)));
    if (p.fuel <= 0) { p.throttle = 0; showToast("TANKS DRY — GLIDE HER HOME", 2.4); }
    if (timeLeft <= 0) return endSortie("dark", "Dark caught you.",
      "The coast lights came on without you. The Arunika turns for home by lantern-light — fly the channel faster next dusk.");
    checkRing(t); checkTouchdown();
  }
  // Wingtip ribbons in a hard bank, spray when skimming the lagoon.
  if (t > trailAt && Math.abs(p.roll) > 0.42) {
    trailAt = t + 0.05;
    for (const side of [-1, 1]) particles.push({
      x: p.x + Math.cos(p.heading) * side * 24, y: p.y - 2,
      z: p.z - Math.sin(p.heading) * side * 24,
      vx: 0, vy: -1.5, vz: 0, life: 0.75, size: 2.2, colour: "#ffffff",
    });
  }
}

function checkRing(t) {
  const ring = RINGS[nextRing];
  if (!ring) return;
  const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
  if (d < ring.r * 0.98) {
    ring.taken = true; nextRing++;
    const centreBonus = Math.round((1 - d / ring.r) * 300);
    score += 500 + centreBonus;
    burst(ring.x, ring.y, ring.z, "#ffd98a", 34, 34);
    chimeRing(nextRing);
    showToast(nextRing >= RINGS.length
      ? "CHANNEL CLEAR — LAND ON THE ISLAND STRIP"
      : `RING ${nextRing} ✓  +${500 + centreBonus} — NEXT GATE AHEAD`, 2.4);
    void t;
  }
}

function checkTouchdown() {
  const p = plane;
  const ground = terrainHeight(p.x, p.z);
  const floor = Math.max(ground, 0);
  if (p.y > floor + 7) return;
  const onStrip = Math.abs(p.x - RUNWAY.x) < RUNWAY.halfWidth + 8 &&
                  p.z > RUNWAY.z0 - 30 && p.z < RUNWAY.z1 + 60;
  const gentle = p.vy > -8.5 && p.speed < 50 && Math.abs(p.roll) < 0.34;
  const ringsDone = nextRing >= RINGS.length;
  thumpLanding(!gentle);
  burst(p.x, floor + 4, p.z, ground < 0 ? "#bfeaff" : "#e8c98a", 30, 30);
  if (!gentle || (!onStrip && ground > 6)) {
    p.hull = Math.max(0, p.hull - (gentle ? 26 : 62));
    if (p.hull <= 0 || !gentle)
      return endSortie("crash", "She won't fly again tonight.",
        "Too fast, too steep, or off the strip — the Arunika sleeps in the shallows. Slow to flap speed, gear down, and flare over the threshold.");
    p.y = floor + 26; p.speed = Math.max(p.speed, 44); p.pitch = 0.16;
    showToast("HARD BOUNCE — HULL DAMAGED, GO AROUND", 2.6);
    return;
  }
  if (onStrip && ringsDone)
    return endSortie("home", "Home before dark. 🏮",
      "Wheels kiss the strip as the village lanterns come on. Every ring threaded, every boat accounted for — the Ember Coast sleeps safe tonight.");
  if (onStrip)
    return endSortie("ditched", "Down safe, channel unfinished.",
      `You landed with ${RINGS.length - nextRing} ring(s) still glowing out there. Refuel, and fly the whole channel next sortie.`);
  return endSortie("ditched", "A seaplane's landing.",
    "Pontoons settle into the lagoon beside a fishing boat. Safe — but the strip, and the score, were waiting on Arunika Isle.");
}

function missionInfo() {
  if (nextRing < RINGS.length) {
    const ring = RINGS[nextRing];
    const d = Math.round(Math.hypot(ring.x - plane.x, ring.z - plane.z));
    return { text: `◎ RING ${nextRing + 1} OF ${RINGS.length}`,
             sub: `golden gate ${d} m ahead · centre it for bonus`, nextRing,
             target: { x: ring.x, y: ring.y, z: ring.z, text: `RING ${nextRing + 1} · ${d} m` } };
  }
  const d = Math.round(Math.hypot(RUNWAY.x - plane.x, RUNWAY.z0 - plane.z));
  return { text: "▦ FINAL APPROACH — ISLAND STRIP",
           sub: `threshold ${d} m · gear down (G), flaps (Space), slow & level`, nextRing,
           target: { x: RUNWAY.x, y: RUNWAY.y + 26, z: RUNWAY.z0, text: `STRIP · ${d} m` } };
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (mode === "title") fly(dt, t, true);
  else if (mode === "flying") fly(dt, t, false);
  if (mode === "flying") engineSound(plane.throttle, plane.speed, plane.stalled);

  for (const p of particles) {
    p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.z += (p.vz || 0) * dt;
    p.life -= dt * 0.85;
  }
  particles = particles.filter((p) => p.life > 0);
  if (t > toastUntil) toast.classList.add("hidden");

  const back = cockpit ? 4 : 58, up = cockpit ? 7 : 21;
  const cam = {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up, z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * (cockpit ? 0.85 : 0.55),
    roll: plane.roll * (cockpit ? 0.9 : 0.42), cockpit,
  };
  drawScene(ctx, W, H, cam, plane, t, nextRing, particles);
  if (mode !== "title") {
    const mission = missionInfo();
    const project = projector(cam, W, H);
    const tp = project(mission.target.x, mission.target.y, mission.target.z);
    const marker = tp ? { x: tp.x, y: tp.y, text: mission.target.text }
      : { x: W / 2 + Math.sign(Math.sin(
            Math.atan2(mission.target.x - plane.x, mission.target.z - plane.z) - plane.heading)) * W * 0.42,
          y: H * 0.42, text: mission.target.text };
    drawHud(ctx, W, H, plane, mission, marker, score, Math.max(0, timeLeft));
    if (mode === "paused") {
      ctx.fillStyle = "rgba(10,14,30,.45)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffd98a"; ctx.font = "800 44px Trebuchet MS, sans-serif";
      ctx.textAlign = "center"; ctx.fillText("PAUSED", W / 2, H / 2);
    }
  }
}
requestAnimationFrame(frame);
