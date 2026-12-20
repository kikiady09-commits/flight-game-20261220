// world.js — the Ember Coast: island heightfield, rescue rings, runway, props.
// Pure data + maths, no drawing. Coordinates: x east, z north, y up (metres).

export const ISLANDS = [
  { x: 0,     z: 0,     r: 980,  h: 150, name: "Arunika Isle" },   // home island + runway
  { x: -1500, z: 1700,  r: 760,  h: 210, name: "Karang Peak" },
  { x: 1450,  z: 2100,  r: 860,  h: 165, name: "Turtle Cay" },
  { x: -400,  z: 3400,  r: 1050, h: 260, name: "Ember Mountain" },
  { x: 1900,  z: 3900,  r: 700,  h: 140, name: "Sailor's Rest" },
  { x: -2100, z: 4700,  r: 820,  h: 190, name: "Gull Rock" },
  { x: 500,   z: 5600,  r: 1150, h: 300, name: "Sundara Crown" },
  { x: -1700, z: -1500, r: 680,  h: 120, name: "Lantern Shoal" },
  { x: 1800,  z: -1300, r: 780,  h: 175, name: "Coral Tooth" },
  { x: 2600,  z: 900,   r: 560,  h: 105, name: "Driftwood Key" },
  { x: -2700, z: 600,   r: 620,  h: 130, name: "Mango Isle" },
];

// Eight golden rings thread a channel north, then home. Each faces the next leg.
export const RINGS = [
  { x: 120,   z: 950,  y: 240, r: 62 },
  { x: -620,  z: 1850, y: 310, r: 58 },
  { x: 520,   z: 2650, y: 270, r: 58 },
  { x: -180,  z: 3600, y: 380, r: 55 },
  { x: 1050,  z: 4400, y: 300, r: 55 },
  { x: -650,  z: 5100, y: 350, r: 52 },
  { x: 350,   z: 5900, y: 430, r: 52 },
  { x: 60,    z: 4700, y: 330, r: 50 }, // turn for home is the pilot's problem
].map((ring, i, all) => {
  // Each gate faces the pilot flying in from the previous gate (or the start),
  // so it reads as a round golden hoop on approach, not a sliver.
  const prev = all[i - 1] || { x: -90, z: -1550 };
  return { ...ring, heading: Math.atan2(ring.x - prev.x, ring.z - prev.z), taken: false };
});

// Island strip on Arunika Isle, pointing north, threshold at z = -420.
export const RUNWAY = { x: 0, z0: -430, z1: 330, halfWidth: 34, y: 46 };
export const LIGHTHOUSE = { x: -560, z: 520 };
export const VILLAGE = { x: 330, z: -120 };

const fract = (v) => v - Math.floor(v);
// Deterministic hash so every pilot flies the same coast.
export function hash2(a, b) { return fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453); }

/** Terrain height (metres above sea) at any point. Smooth, cheap, endless. */
export function terrainHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d2 = (dx * dx + dz * dz) / (isle.r * isle.r);
    if (d2 < 2.6) h += isle.h * Math.exp(-d2 * 1.55);
  }
  // Rolling detail, stronger on land so beaches stay gentle.
  const land = Math.max(0, Math.min(1, h / 60));
  h += land * (Math.sin(x * 0.004 + z * 0.0027) * 13 + Math.sin(x * 0.011 - z * 0.007) * 6);
  // Flatten the home plateau so the strip and village sit level.
  const flat = Math.exp(-((x / 620) ** 2 + ((z + 40) / 760) ** 2));
  return h * (1 - flat * 0.72) + RUNWAY.y * flat * 0.72;
}

/** Colour ramp for a terrain quad: reef, sand, jungle, rock, ember summit. */
export function terrainColour(h, slope, sparkle) {
  if (h < -14) return sparkle ? "#14607e" : "#0f5474";        // deep channel
  if (h < -3)  return sparkle ? "#1d87a3" : "#177b96";        // lagoon
  if (h < 4)   return "#e8c98a";                              // sand
  if (h < 42)  return slope > 0.55 ? "#4d8f57" : "#5da463";   // meadow
  if (h < 105) return slope > 0.6 ? "#2f6b46" : "#3c7d4e";    // jungle
  if (h < 180) return slope > 0.5 ? "#7a6a58" : "#5d7a4a";    // crags
  if (h < 255) return "#8d7c68";                              // bare rock
  return "#c96f4a";                                           // ember summit
}

// Scattered props, generated once: palms on beaches, houses in the village.
export const PALMS = [];
export const HOUSES = [];
for (const isle of ISLANDS) {
  for (let i = 0; i < 46; i++) {
    const a = hash2(isle.x + i, isle.z) * Math.PI * 2;
    const d = isle.r * (0.34 + hash2(i, isle.x) * 0.5);
    const x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d;
    const h = terrainHeight(x, z);
    if (h > 3 && h < 95) PALMS.push({ x, z, y: h, lean: hash2(x, z) - 0.5, s: 0.8 + hash2(z, x) * 0.7 });
  }
}
// Jungle canopy cones on the higher ground.
export const TREES = [];
for (const isle of ISLANDS) {
  for (let i = 0; i < 90; i++) {
    const a = hash2(isle.z + i * 3, isle.x) * Math.PI * 2;
    const d = isle.r * Math.sqrt(hash2(i * 7, isle.z)) * 0.72;
    const x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d;
    const h = terrainHeight(x, z);
    if (h > 16 && h < 190 && Math.abs(x - RUNWAY.x) > 90)
      TREES.push({ x, z, y: h, s: 0.75 + hash2(x * 2, z) * 0.9 });
  }
}
for (let i = 0; i < 26; i++) {
  const x = VILLAGE.x + (hash2(i, 7) - 0.5) * 430;
  const z = VILLAGE.z + (hash2(9, i) - 0.5) * 520;
  HOUSES.push({ x, z, y: terrainHeight(x, z), rot: hash2(i, i) * Math.PI,
    wall: ["#f4e3c2", "#e8b48c", "#cfe0d8", "#f2c9c0"][i % 4],
    roof: ["#b3541e", "#8c4a3a", "#c96f4a", "#6b7f5e"][i % 4], s: 15 + hash2(i, 3) * 12 });
}

// Fishing boats working the channel, each on a slow circuit.
export const BOATS = [
  { cx: -900, cz: 1200, r: 420, speed: 0.016, phase: 0.4, hue: "#e4572e" },
  { cx: 1100, cz: 3000, r: 520, speed: -0.012, phase: 2.2, hue: "#f2a541" },
  { cx: -300, cz: 4600, r: 460, speed: 0.014, phase: 4.1, hue: "#2a9d8f" },
  { cx: 700,  cz: -900, r: 380, speed: -0.018, phase: 1.3, hue: "#e9c46a" },
];
export function boatAt(boat, t) {
  const a = boat.phase + t * boat.speed;
  return { x: boat.cx + Math.cos(a) * boat.r, z: boat.cz + Math.sin(a) * boat.r,
           heading: a + (boat.speed > 0 ? Math.PI / 2 : -Math.PI / 2), hue: boat.hue };
}

// Puffball dusk clouds drifting east.
export const CLOUDS = Array.from({ length: 34 }, (_, i) => ({
  x: (hash2(i, 21) - 0.5) * 9000, z: hash2(22, i) * 9000 - 1800,
  y: 620 + hash2(i, 23) * 420, s: 130 + hash2(i, 24) * 260,
}));
