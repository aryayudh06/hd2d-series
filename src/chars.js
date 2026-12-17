// Procedural pixel characters from a writer's sprite spec (bible.json cast[].sprite).
// Each character is drawn pixel by pixel into a 34×50 frame per pose (3/4 view facing right), packed into
// an atlas (+ an emissive atlas for lantern glass) and shown on a lit, shadow-casting billboard.
import * as THREE from 'three';
import { PX, ramp, hex, mixc, texOf, billboard, blob } from './px.js';

export const SPX = 1 / 30;          // sprite pixel → metres
export const FW = 34, FH = 50;

const INK = [26, 16, 22];
const DZ = .22;                      // dither band on sprites (style pitfall: ≈ .22)
const shade = (c, k) => mixc(INK, c, k);
const tintUp = (c, k) => mixc(c, [255, 244, 214], k);
function rampFrom(col) {             // 5-step ramp: shadows lean to ink, highlights to warm white
  const c = hex(col);
  return ramp([shade(c, .35), shade(c, .62), shade(c, .84), c, tintUp(c, .28)], DZ);
}

const DEF = { body: 'adult', hair: '#3a2418', hairStyle: 'short', skin: '#e0a882', outfit: 'coat', outfitColor: '#3a4a7a', accent: '#d8a840', hat: 'none', prop: 'none', beard: false };
const BODY = {
  adult: { hx: 16, hy: 11, hr: 4.6, sh: 18, hip: 37, w0: 5, w1: 7 },
  child: { hx: 16, hy: 22, hr: 4.9, sh: 28, hip: 41, w0: 4, w1: 5 },
  elder: { hx: 18, hy: 14, hr: 4.5, sh: 20, hip: 38, w0: 5, w1: 7, hunch: 2 },
};

// —— Poses: name → drawing parameters (the runtime picks frames from these) ——
export const POSES = {
  idle0: {}, idle1: { bob: 1 }, blink: { blink: 1 },
  talk0: { mouth: 1 }, talk1: { bob: 1, arm: 'fwd' },
  w0: { step: 0, hem: 1 }, w1: { step: 1, bob: -1 }, w2: { step: 2, hem: -1 }, w3: { step: 3, bob: -1 },
  point: { arm: 'out', mouth: 1 }, surprised: { arm: 'up', bob: -1, eyes: 'wide', mouth: 1 },
  sad: { arm: 'hug', look: -1, eyes: 'closed' }, kneel: { kneel: 1, arm: 'hug', look: -1 },
  holdup: { arm: 'up' }, think: { arm: 'chin', look: 1 }, lookup: { look: 1 },
};
const CAT_POSES = { idle0: {}, idle1: { tail: 1 }, blink: { blink: 1 }, talk0: { tail: 1 }, talk1: {}, w0: { step: 0 }, w1: { step: 1 }, w2: { step: 2 }, w3: { step: 3 }, sit: { sit: 1 } };

function lantern(P, E, R, x, y) {   // small hand lamp, hanging from (x+2, y-2)
  const brass = R.brass, glass = R.glass;
  P.set(x + 2, y - 2, brass(.5, 0, 0)); P.set(x + 1, y - 1, brass(.6, 0, 0)); P.set(x + 3, y - 1, brass(.6, 0, 0));
  P.rect(x, y, 5, 1, brass(.85, 0, 0));
  for (let j = 1; j <= 4; j++) for (let i = 0; i < 5; i++) {
    if (i === 0 || i === 4) { P.set(x + i, y + j, brass(i ? .35 : .7, 0, 0)); continue; }
    const f = 1.3 - Math.hypot((i - 2) * 1.1, (j - 2.6) * .8) * .45, c = glass(Math.min(.99, f * .78), x + i, y + j);
    P.set(x + i, y + j, c); E.set(x + i, y + j, c);
  }
  P.rect(x, y + 5, 5, 1, brass(.55, 0, 0));
  return [x + 2.5, y + 3];
}

function drawPerson(P, E, s, p, R) {
  const B = BODY[s.body] || BODY.adult, kn = p.kneel ? 7 : 0, by = (p.bob || 0) + kn, hunch = B.hunch || 0;
  const sh = B.sh + by, hip = B.hip + by, foot = 48;
  const out = R.outfit, trou = R.trousers, skin = R.skin, hair = R.hair, acc = R.accent;
  const meta = { hand: null, prop: null };
  // back arm (a sliver behind the body)
  P.set(10 + hunch, sh + 3, out(.25, 0, 0)); P.set(10 + hunch, sh + 4, out(.2, 0, 0)); P.set(10 + hunch, sh + 8, skin(.3, 0, 0));
  // legs
  if (!p.kneel) {
    const st = p.step ?? -1;
    const legs = st < 0 ? [[13, 0], [18, 0]] : [[[11, 0], [20, -1]], [[14, -1], [17, 0]], [[20, -1], [11, 0]], [[17, 0], [14, -1]]][st];
    legs.forEach(([lx, ly], i) => {
      for (let y = hip; y < foot + ly; y++) for (let x = lx; x < lx + 3; x++) P.set(x, y, trou((i ? .55 : .8) - (x === lx ? .25 : 0), x, y));
      P.rect(lx, foot - 1 + ly, 4, 1, R.boot(.2, 0, 0)); P.rect(lx, foot - 2 + ly, 4, 1, R.boot(.55, 0, 0));
    });
  } else {
    for (let x = 9; x < 24; x++) P.set(x, foot - 1, trou(.4, x, 0));
    P.rect(21, foot - 3, 4, 2, trou(.6, 0, 0)); P.rect(24, foot - 2, 3, 2, R.boot(.4, 0, 0));
  }
  // body by outfit
  const hem = p.hem || 0, o = s.outfit;
  const bottom = p.kneel ? foot - 1 : o === 'dress' ? foot - 3 : o === 'cloak' ? foot - 5 : o === 'coat' ? hip + 6 : o === 'uniform' ? hip + 1 : hip + 3;
  const flare = o === 'dress' ? 4 : o === 'cloak' ? 4 : o === 'coat' ? 2 : 1;
  const L0 = 16 - B.w0 + hunch, R0 = 16 + B.w0 + hunch, L1 = 16 - B.w1 - flare - hem, R1 = 16 + B.w1 + flare + hem;
  P.poly([[L0, sh], [R0, sh], [R1, bottom], [L1, bottom]], (x, y) => {
    const u = (y - sh) / Math.max(1, bottom - sh), l = L0 + (L1 - L0) * u, r = R0 + (R1 - R0) * u, q = (x - l) / Math.max(1, r - l);
    let v = .7 - q * .45 + (1 - u) * .12;
    if (o !== 'uniform' && (x + (y >> 2)) % 5 === 0 && u > .3) v -= .15;   // cloth folds
    if (q < .12) v += .1;
    return out(v, x, y);
  });
  if (o === 'uniform' || o === 'coat') for (let y = sh + 3; y < bottom - 1; y += 4) P.set(R0 - 2, y, acc(.9, 0, 0));   // buttons
  if (o === 'uniform' || o === 'tunic') P.rect(L0 - 1, hip - 2, R0 - L0 + 2, 1, R.boot(.4, 0, 0));                      // belt
  if (o === 'apron') for (let y = sh + 6; y < bottom; y++) for (let x = 16 + hunch; x < R1 - 1; x++) P.set(x, y, R.light(.75 - (y - sh) * .01, x, y));
  if (o === 'dress') P.rect(L0, sh + 7, R0 - L0, 1, acc(.75, 0, 0));
  // scarf / collar
  if (s.hat === 'scarf') { P.rect(L0 + 1, sh - 1, R0 - L0, 2, acc(.6, 0, 0)); P.rect(L0 + 1, sh - 1, R0 - L0, 1, acc(.9, 0, 0)); P.set(L0, sh + 1, acc(.4, 0, 0)); P.set(L0 - 1, sh + 2 + (p.step ?? 0) % 2, acc(.3, 0, 0)); }
  else P.rect(R0 - 4, sh, 3, 1, acc(.8, 0, 0));
  // head
  const hx = B.hx + (p.look ? p.look * .4 : 0) + (p.kneel ? 1 : 0), hy = B.hy + by - (p.look > 0 ? 1 : 0) + (p.look < 0 ? 1 : 0), hr = B.hr;
  if (s.hat === 'hood') P.ellipse(hx - 1.2, hy - .5, hr + 2.6, hr + 2.6, (x, y, dx, dy) => out(.7 - dx * .35 - dy * .25, x, y));
  if (s.hairStyle === 'long') for (let y = Math.floor(hy - 2); y < hy + hr + 7; y++) for (let x = Math.floor(hx - hr - 1); x < hx - 1; x++) P.set(x, y, hair(.45 + (x - hx) * .03, x, y));
  P.ellipse(hx + .8, hy + .4, hr, hr, (x, y, dx, dy) => skin(.62 - dx * .1 - dy * .3 + (dx > .55 ? -.2 : 0), x, y));
  // hair
  if (s.hairStyle !== 'bald' && s.hat !== 'hood') {
    const top = Math.floor(hy - hr), spiky = s.hairStyle === 'spiky';
    for (let x = Math.floor(hx - hr); x <= hx + hr; x++) {
      const d = 1 + ((x * 7) % 3 === 0 ? 1 : 0) + (spiky && x % 2 ? -1 : 0) + (x < hx - 1 ? 2 : 0);
      for (let y = top - (spiky && x % 2 === 0 ? 1 : 0); y < top + d + 1; y++) P.set(x, y, hair(.55 + (x - hx) * .05, x, y));
    }
    for (let y = Math.floor(hy - 2); y < hy + 2; y++) P.set(Math.floor(hx - hr + 1), y, hair(.35, 0, y));
    if (s.hairStyle === 'bun') P.ellipse(hx - hr + .5, hy - hr + 1, 2.3, 2.3, (x, y, dx, dy) => hair(.6 - dy * .2, x, y));
  } else if (s.hairStyle === 'bald' && s.hat !== 'hood') { for (let y = Math.floor(hy - 1); y < hy + 2; y++) P.set(Math.floor(hx - hr + 1), y, R.beard(.6, 0, y)); }
  // eyes, cheeks, nose, mouth
  const ex = Math.round(hx + 2.6), ey = Math.round(hy + .6);
  if (p.blink || p.eyes === 'closed') { P.set(ex, ey, skin(.15, 0, 0)); P.set(ex - 3, ey, skin(.15, 0, 0)); }
  else { const tall = p.eyes === 'wide' ? 2 : 1; for (let k = 0; k < tall + 1; k++) { P.set(ex, ey - k, INK); P.set(ex - 3, ey - k, INK); } P.set(ex, ey - 1, [58, 42, 64]); }
  P.set(ex + 1, ey + 2, [232, 144, 122]); P.set(ex - 4, ey + 2, [232, 144, 122]);
  P.set(Math.round(hx + hr + .6), ey + 1, skin(.4, 0, 0));
  if (p.mouth) P.set(ex - 1, ey + 3, [90, 34, 40]);
  if (s.beard) P.poly([[hx - 2, hy + 1], [hx + hr + 1, hy + 2], [hx + hr, hy + 5], [hx + 2, hy + hr + 4], [hx - 2, hy + hr + 2]], (x, y) => R.beard(.75 - (y - hy) * .04 + ((x + y) % 4 === 0 ? -.15 : 0), x, y));
  // hats
  if (s.hat === 'cap') { P.ellipse(hx + .3, hy - hr + .8, hr + 1.6, 2.6, (x, y, dx, dy) => acc(.55 - dy * .3, x, y)); P.rect(Math.round(hx + 2), Math.round(hy - hr + 2), 5, 1, acc(.25, 0, 0)); }
  if (s.hat === 'wide') { P.rect(Math.round(hx - hr - 3), Math.round(hy - hr + 1), Math.round(hr * 2 + 7), 1, acc(.35, 0, 0)); P.ellipse(hx + .5, hy - hr - .5, hr - .5, 2.4, (x, y, dx, dy) => acc(.6 - dy * .3, x, y)); }
  // front arm + prop
  const arm = p.arm || (s.prop === 'cane' ? 'cane' : 'low');
  const sl = pts => pts.forEach(([x, y]) => { P.set(x, y, out(.6, x, y)); P.set(x, y + 1, out(.32, x, y)); });
  const a0 = R0 - 1, t0 = sh + 1;
  const ARMS = {
    low: [[[a0, t0 + 1], [a0 + 1, t0 + 2], [a0 + 1, t0 + 4], [a0 + 1, t0 + 6], [a0 + 1, t0 + 7]], [a0 + 1, t0 + 9]],
    cane: [[[a0, t0 + 1], [a0 + 1, t0 + 3], [a0 + 2, t0 + 4], [a0 + 3, t0 + 6]], [a0 + 4, t0 + 7]],
    fwd: [[[a0, t0 + 1], [a0 + 1, t0 + 2], [a0 + 2, t0 + 3], [a0 + 3, t0 + 4], [a0 + 4, t0 + 4]], [a0 + 5, t0 + 4]],
    out: [[[a0, t0 + 1], [a0 + 1, t0 + 1], [a0 + 2, t0 + 1], [a0 + 3, t0], [a0 + 4, t0], [a0 + 5, t0]], [a0 + 6, t0 - 1]],
    up: [[[a0, t0], [a0 + 1, t0 - 1], [a0 + 2, t0 - 3], [a0 + 2, t0 - 5], [a0 + 3, t0 - 7]], [a0 + 3, t0 - 9]],
    hug: [[[a0, t0 + 1], [a0, t0 + 3], [a0 - 1, t0 + 4], [a0 - 2, t0 + 5]], [a0 - 3, t0 + 5]],
    chin: [[[a0, t0 + 1], [a0 + 1, t0 + 2], [a0 + 1, t0], [a0 + 1, t0 - 1]], [Math.round(hx + 2), Math.round(hy + hr - .5)]],
  };
  const [pts, hand] = ARMS[arm] || ARMS.low; sl(pts); P.rect(hand[0], hand[1], 2, 2, skin(.6, 0, 0)); meta.hand = hand;
  if (s.prop === 'lantern' && arm !== 'chin') meta.prop = lantern(P, E, R, hand[0] - 1, hand[1] + (arm === 'up' ? -6 : 3));
  if (s.prop === 'cane') { P.line(hand[0] + 1, hand[1] + 1, hand[0] + 2, foot - 1, R.wood(.55, 0, 0)); P.set(hand[0], hand[1], R.wood(.8, 0, 0)); }
  if (s.prop === 'staff') { P.line(hand[0] + 1, hand[1] - 9, hand[0] + 1, foot - 1, R.wood(.55, 0, 0)); P.ellipse(hand[0] + 1.5, hand[1] - 10, 1.6, 1.6, acc(.9, 0, 0)); }
  if (s.prop === 'suitcase' && (arm === 'low' || arm === 'cane')) { P.rect(hand[0] - 2, hand[1] + 2, 7, 5, R.wood(.45, 0, 0)); P.rect(hand[0] - 2, hand[1] + 2, 7, 1, R.wood(.75, 0, 0)); P.set(hand[0] + 1, hand[1] + 1, acc(.8, 0, 0)); }
  if (s.prop === 'book') { P.rect(hand[0] - 2, hand[1] - 2, 4, 5, acc(.5, 0, 0)); P.rect(hand[0] - 2, hand[1] - 2, 1, 5, R.light(.9, 0, 0)); }
  return meta;
}

function drawCat(P, E, s, p, R) {
  const fur = R.outfit, by = p.bob || 0, sit = p.sit;
  const bodyY = sit ? 42 : 43 + by;
  if (!sit) { const st = p.step ?? -1, k = st < 0 ? [0, 0, 0, 0] : [[1, -1, -1, 1], [0, 0, 0, 0], [-1, 1, 1, -1], [0, 0, 0, 0]][st];
    [[10, k[0]], [13, k[1]], [19, k[2]], [22, k[3]]].forEach(([x, d], i) => { for (let y = bodyY + 2; y < 48; y++) P.set(x + d, y, fur(i % 2 ? .35 : .6, 0, y)); }); }
  P.ellipse(16, bodyY, sit ? 5 : 8, sit ? 5 : 3.6, (x, y, dx, dy) => fur(.65 - dy * .3 - dx * .1, x, y));
  const tw = p.tail ? 1 : 0; P.line(8, bodyY, 5, bodyY - 5 - tw, fur(.5, 0, 0)); P.line(7, bodyY, 4 - tw, bodyY - 6, fur(.4, 0, 0));
  const hx = sit ? 19 : 24, hy = sit ? 35 : 39 + by;
  P.ellipse(hx, hy, 3.4, 3, (x, y, dx, dy) => fur(.7 - dy * .3, x, y));
  P.set(hx - 2, hy - 3, fur(.6, 0, 0)); P.set(hx - 2, hy - 4, fur(.4, 0, 0)); P.set(hx + 2, hy - 3, fur(.6, 0, 0)); P.set(hx + 2, hy - 4, fur(.4, 0, 0));
  if (!p.blink) { P.set(hx + 1, hy, R.accent(.9, 0, 0)); P.set(hx - 1, hy, R.accent(.9, 0, 0)); }
  P.set(hx + 3, hy + 1, [232, 144, 122]);
  return { hand: null, prop: null };
}

function atlasFor(spec) {
  const cat = spec.body === 'cat', table = cat ? CAT_POSES : POSES, names = Object.keys(table), n = names.length;
  const R = {
    outfit: rampFrom(spec.outfitColor), trousers: rampFrom(mixc(hex(spec.outfitColor), INK, .45).reduce((s, v) => s + v.toString(16).padStart(2, '0'), '#')),
    skin: rampFrom(spec.skin), hair: rampFrom(spec.hair), accent: rampFrom(spec.accent), beard: ramp(['#6d6a70', '#9c99a0', '#c8c6cc', '#eceaf0'], DZ),
    boot: ramp(['#1a100c', '#2e1d15', '#4a3022'], DZ), brass: ramp(['#3e2a10', '#7a5a24', '#b88c3e', '#e6c26a'], DZ),
    glass: ramp(['#ff8a1c', '#ffc14a', '#ffe79a', '#fffbe6'], DZ), wood: ramp(['#2a180e', '#4a2e18', '#6e4826', '#8c6034'], DZ),
    light: ramp(['#8a8478', '#b8b0a0', '#ddd6c6', '#f4efe2'], DZ),
  };
  const P = new PX(FW * n, FH), E = new PX(FW * n, FH), meta = {};
  names.forEach((k, i) => {
    const p1 = new PX(FW, FH), e1 = new PX(FW, FH);
    meta[k] = (cat ? drawCat : drawPerson)(p1, e1, spec, table[k], R); p1.outline(.3);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const c = p1.get(x, y); if (c) P.set(i * FW + x, y, c); const e = e1.get(x, y); if (e) E.set(i * FW + x, y, e); }
  });
  const tex = texOf(P.done()), em = texOf(E.done());
  for (const t of [tex, em]) t.repeat.set(1 / n, 1);
  return { tex, em, names, n, meta, canvas: P.c };
}

// makeChar(id, spec) → { root, frame(name), face(cam, flip), propPos(), setLit(level), has(name), hasLantern, headY }
export function makeChar(id, specIn = {}) {
  const spec = { ...DEF, ...specIn }; if (!BODY[spec.body] && spec.body !== 'cat') spec.body = 'adult';
  const A = atlasFor(spec);
  const mesh = billboard(A.tex, FW * SPX, FH * SPX, { em: A.em, emCol: '#ffffff', emI: 2.2 });
  const root = new THREE.Group(); root.add(mesh); root.userData.char = id;
  const sh = blob(spec.body === 'cat' ? .3 : .42, .55); sh.position.y = .015; root.add(sh);
  let cur = A.names[0], flip = false;
  const headPx = spec.body === 'cat' ? 38 : (BODY[spec.body] || BODY.adult).hy;
  return {
    id, spec, root, mesh, atlas: A, hasLantern: spec.prop === 'lantern',
    headY: (FH - headPx) * SPX,
    has: name => A.names.includes(name),
    frame(name) { if (!A.names.includes(name)) name = A.names[0]; cur = name; A.tex.offset.x = A.em.offset.x = A.names.indexOf(name) / A.n; },
    face(cam, f = false) { flip = f; root.rotation.y = Math.atan2(cam.position.x - root.position.x, cam.position.z - root.position.z); mesh.scale.x = f ? -1 : 1; },
    setLit(level) { mesh.material.emissiveIntensity = 2.2 * Math.max(0, level); },
    propPos() {   // world position of the held lantern (or the hand)
      const m = A.meta[cur] || {}, k = m.prop || m.hand || [17, 30];
      const v = new THREE.Vector3((k[0] - FW / 2) * SPX * (flip ? -1 : 1), (FH - k[1]) * SPX, .08);
      v.applyAxisAngle(new THREE.Vector3(0, 1, 0), root.rotation.y); return v.add(root.position);
    },
  };
}
