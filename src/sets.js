// Set presets: small lit dioramas built from boxes and cylinders with pixel textures.
// buildSet({ preset, time, weather, name }, palette) → { scene, preset, groups, update(t, cam, levels, post), fogCol, time }
// groups: lamps | window | landmark — each an array of light elements whose level the timeline drives (0..1).
import * as THREE from 'three';
import { PX, ramp, hex, h2, texOf, cobbles, rock, ground, woodPlanks, glow, mulberry } from './px.js';
import { mat, mesh, box, mats, house, crate, barrel, fire, ridge } from './kit.js';
import { sky, stars, particles, rain, beamCard, sea, flick } from './fx.js';
import { MARKS } from './marks.js';

const TIME = {
  night: { top: '#070b1c', mid: '#16254a', hor: '#3a5270', key: '#8fa8e0', keyI: 1.0, hemiS: '#3a4c7a', hemiG: '#0a0a12', hemiI: .9, fog: '#16223a', dens: .026, prac: 1, stars: 1, moon: 1, exp: 1.15 },
  dusk: { top: '#1b1d3e', mid: '#6a3f5e', hor: '#e08a5a', key: '#ffae7a', keyI: 1.5, hemiS: '#7a6a9a', hemiG: '#1a1420', hemiI: 1.0, fog: '#4a3552', dens: .022, prac: .8, stars: .3, moon: .3, exp: 1.1 },
  dawn: { top: '#2a3a64', mid: '#8a8fb0', hor: '#f0c49a', key: '#ffd6b0', keyI: 1.7, hemiS: '#9aa8c8', hemiG: '#2a2430', hemiI: 1.1, fog: '#8a8aa4', dens: .02, prac: .5, stars: 0, moon: 0, exp: 1.05 },
  day: { top: '#3a6ab8', mid: '#7fb0e0', hor: '#d8e8f0', key: '#fff1d8', keyI: 2.6, hemiS: '#bcd4f0', hemiG: '#4a5a3a', hemiI: 1.4, fog: '#a8bcd4', dens: .012, prac: .25, stars: 0, moon: 0, exp: .95 },
};

function glassMat(col, emI = 2.2) {   // emissive pane material, one per light group
  const P = new PX(12, 16), E = new PX(12, 16), F = ramp(['#1a0f0b', '#33200f', '#4d3219']), c = hex(col);
  const G = ramp([[c[0] * .45, c[1] * .3, c[2] * .2].map(Math.round), [c[0] * .8, c[1] * .6, c[2] * .4].map(Math.round), c, [Math.min(255, c[0] + 40), Math.min(255, c[1] + 50), Math.min(255, c[2] + 60)]]);
  P.fill((x, y) => { const fr = x === 0 || x === 11 || y === 0 || y === 15 || x === 5 || x === 6 || y === 7; if (fr) return F(y === 0 || x === 0 ? .9 : .4, x, y); const v = .55 + (1 - y / 16) * .2 + (h2(x, y, 3) - .5) * .25 - (x > 6 && y > 8 ? .3 : 0); const k = G(v, x, y); E.set(x, y, k); return k; });
  const m = new THREE.MeshStandardMaterial({ map: texOf(P.done()), emissiveMap: texOf(E.done()), emissive: new THREE.Color('#ffffff'), emissiveIntensity: emI, roughness: .6 });
  m.userData.baseEm = emI; return m;
}
function signTex(text, w = 128, h = 20) {   // crisp pixel lettering: draw small, threshold alpha
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#1c1410'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a3a'; g.strokeRect(.5, .5, w - 1, h - 1);
  g.font = 'bold 11px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8d29a';
  let s = text.toUpperCase(); while (g.measureText(s).width > w - 8 && s.length > 3) s = s.slice(0, -1);
  g.fillText(s, w / 2, h / 2 + 1);
  const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const on = d.data[i] > 120; if (!on) { d.data[i] = 28; d.data[i + 1] = 20; d.data[i + 2] = 16; } else { d.data[i] = 232; d.data[i + 1] = 210; d.data[i + 2] = 154; } }
  g.putImageData(d, 0, 0); return texOf(c);
}
function sign(text, wM, hM) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), new THREE.MeshStandardMaterial({ map: signTex(text), roughness: .8 })); m.castShadow = false; return m; }

// a lamp post with a glass head, point light and halo; returns a light element
function lampPost(scene, x, z, h, col, o = {}) {
  const iron = new THREE.MeshStandardMaterial({ color: '#1c1a20', roughness: .6, metalness: .4 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(.12, h, .12).translate(0, h / 2, 0), iron); post.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .08).translate(.2, h, 0), iron);
  const gm = glassMat(col, 2.6), head = new THREE.Mesh(new THREE.BoxGeometry(.34, .44, .34).translate(.42, h - .3, 0), gm);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.3, .2, 4).rotateY(Math.PI / 4).translate(.42, h - .02, 0), iron);
  const g = new THREE.Group(); g.add(post, arm, head, cap); g.position.set(x, 0, z); scene.add(g);
  const light = new THREE.PointLight(col, 0, o.range ?? 9, 2); light.position.set(x + .42, h - .3, z + .25); light.castShadow = !!o.shadow;
  if (o.shadow) { light.shadow.mapSize.set(512, 512); light.shadow.bias = -.004; }
  const halo = glow(col, 1.6, 1); halo.position.set(x + .42, h - .3, z + .05); scene.add(light, halo);
  return { light, baseI: o.i ?? 5, halo, haloS: 1.6, mats: [gm], seed: x * 3.1 + z };
}
function pointEl(scene, pos, col, i, o = {}) {
  const light = new THREE.PointLight(col, 0, o.range ?? 10, 2); light.position.copy(pos); light.castShadow = !!o.shadow;
  if (o.shadow) { light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; }
  scene.add(light); let halo = null;
  if (o.halo !== 0) { halo = glow(col, o.halo ?? 2, 1); halo.position.copy(pos); if (o.far) { halo.material.depthTest = false; halo.renderOrder = 5; } scene.add(halo); }
  return { light, baseI: i, halo, haloS: o.halo ?? 2, mats: o.mats || [], fire: o.fire, seed: pos.x * 2.3 + pos.z };
}

function environment(scene, def, pal) {
  const T = TIME[def.time] || TIME.night, fogCol = new THREE.Color(pal.fog || T.fog);
  const dens = T.dens * (def.weather === 'fog' ? 2.1 : def.weather === 'rain' ? 1.3 : 1) * (def.preset === 'forest' ? 1.6 : 1);
  scene.fog = new THREE.FogExp2(fogCol, dens);
  const SK = sky({ top: T.top, mid: T.mid, hor: pal.fog && def.time === 'night' ? new THREE.Color(pal.fog).lerp(new THREE.Color(T.hor), .5) : T.hor, moonI: T.moon });
  scene.add(SK.mesh);
  let st = null; if (T.stars && def.weather !== 'rain' && def.weather !== 'fog') { st = stars(700, 4); st.material.uniforms.k.value = T.stars; scene.add(st); }
  const keyCol = def.time === 'night' && pal.ambient ? pal.ambient : T.key;
  const key = new THREE.DirectionalLight(keyCol, T.keyI * (def.weather === 'clear' ? 1 : .7)); key.position.set(-14, 26, 12); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = sc.bottom = -18; sc.right = sc.top = 18; sc.near = 1; sc.far = 80; key.shadow.bias = -.0015; key.shadow.normalBias = .02;
  const hemi = new THREE.HemisphereLight(pal.ambient && def.time === 'night' ? new THREE.Color(pal.ambient).lerp(new THREE.Color(T.hemiS), .5) : T.hemiS, T.hemiG, T.hemiI);
  scene.add(key, key.target, hemi);
  // weather
  let wx = null;
  if (def.weather === 'rain') { wx = rain(1400, [-16, -1, -12, 16, 14, 10], { opacity: .3 }); scene.add(wx); }
  if (def.weather === 'snow') { wx = particles(900, (i, t, o) => { const a = h2(i, 1, 2), b = h2(i, 2, 2), c = h2(i, 3, 2); o.x = -16 + a * 32 + Math.sin(t * .7 + i) * .4; o.y = 12 - ((t * (.6 + c * .5) + b * 13) % 13); o.z = -12 + c * 22; o.s = .05 + a * .04; o.a = .8; o.r = o.g = o.b = 1; }, { soft: 1 }); scene.add(wx); }
  if (def.weather === 'fog') { wx = particles(70, (i, t, o) => { const a = h2(i, 4, 6), b = h2(i, 5, 6); o.x = -18 + ((a * 36 + t * .25) % 36); o.y = .4 + b * 2.4; o.z = -10 + h2(i, 6, 6) * 14; o.s = 4 + b * 3; o.a = .05; o.r = fogCol.r * 1.6; o.g = fogCol.g * 1.6; o.b = fogCol.b * 1.6; }, { soft: 1, blend: THREE.NormalBlending }); scene.add(wx); }
  if (def.preset !== 'interior' && def.preset !== 'shore') {   // a dark ground far past the set, so a high camera never sees the sky below the horizon
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: fogCol.clone().multiplyScalar(.45), roughness: 1 }));
    gnd.rotation.x = -Math.PI / 2; gnd.position.y = -1.3; gnd.receiveShadow = true; scene.add(gnd);
  }
  return { T, SK, st, key, hemi, wx, fogCol, dens };
}

const SAND = ['#3a3024', '#5a4a36', '#7a664a', '#9a845e', '#b8a074'];
const BARK = ['#120c0a', '#22160f', '#352417', '#4a3320', '#5e4229', '#73533a'];
const LEAF = ['#06100c', '#0c1c14', '#14301c', '#1f4426', '#2d5a30'];

export function buildSet(def, pal = {}) {
  const scene = new THREE.Scene(), MM = mats(), preset = MARKS[def.preset] ? def.preset : 'street';
  const ENV = environment(scene, { ...def, preset }, pal), T = ENV.T;
  const lampCol = pal.practical || '#ffb050', warm = new THREE.Color(lampCol);
  const groups = { lamps: [], window: [], landmark: [] }, updaters = [];
  const winMat = glassMat(lampCol, 2.2); groups.window.push({ mats: [winMat] });
  const winify = h => h.userData.windows.forEach(q => { q.material = winMat; });
  const far = (z, col, seed, w = 160, h = 16) => { const r = ridge(w, h, col, seed); r.position.set(0, -1, z); scene.add(r); };

  if (preset === 'station') {
    scene.add(mesh(new THREE.BoxGeometry(30, .8, 7).translate(0, -.4, -.5), MM.plank));
    const stripe = box(30, .03, .22, new THREE.MeshStandardMaterial({ color: '#a8903a', roughness: .8 }), { cast: false }); stripe.position.set(0, 0, 2.86); scene.add(stripe);
    scene.add(mesh(new THREE.BoxGeometry(44, .3, 7).translate(0, -1.05, 6.4), mat(cobbles(64, 64, { cell: 3, seed: 8, cols: ['#141318', '#24222a', '#34313a', '#46424a', '#58545c'] }))));
    const steel = new THREE.MeshStandardMaterial({ color: '#6a6a74', roughness: .35, metalness: .7 });
    for (const z of [5.4, 6.9]) { const r = new THREE.Mesh(new THREE.BoxGeometry(44, .12, .1), steel); r.position.set(0, -.78, z); r.receiveShadow = true; scene.add(r); }
    for (let x = -21; x <= 21; x += .9) { const s = box(.24, .08, 2.3, MM.plankDark, { cast: false }); s.position.set(x, -.92, 6.15); scene.add(s); }
    const st = house({ x: -1.5, z: -5.6, w: 10, d: 3.8, h: 4.2, wall: 'wall2', roof: 'roof2', door: -.5, chimney: false, windows: [[-3.4, 2.2], [1.6, 2.2], [3.6, 2.2]] }); winify(st); scene.add(st);
    const sg = sign(def.name || 'Station', 3.4, .56); sg.position.set(-1.5, 3.55, -3.66); scene.add(sg);
    const bench = new THREE.Group(); const seat = box(1.7, .1, .5, MM.plank); seat.position.y = .45; bench.add(seat); const back = box(1.7, .5, .08, MM.plank); back.position.set(0, .55, -.22); bench.add(back);
    for (const x of [-.7, .7]) { const l = box(.08, .45, .45, MM.beam); l.position.x = x; bench.add(l); } bench.position.set(2.6, 0, -2.75); scene.add(bench);
    [-5.5, 0, 4.5].forEach((x, i) => groups.lamps.push(lampPost(scene, x, -1.9, 3.3, lampCol, { shadow: i === 1, i: 6 })));
    const tw = box(1.6, 5, 1.6, MM.wall2); tw.position.set(7, 0, -3); scene.add(tw);
    const cab = box(2.4, 1.6, 2.4, MM.wall3); cab.position.set(7, 5, -3); scene.add(cab);
    const roofC = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.1, 4).rotateY(Math.PI / 4).translate(7, 7.15, -3), MM.roof3); roofC.castShadow = true; scene.add(roofC);
    const tm = glassMat('#ffcf7a', 2.4);
    for (const [dx, dz, ry] of [[0, 1.22, 0], [1.22, 0, Math.PI / 2], [-1.22, 0, -Math.PI / 2]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .9), tm); q.position.set(7 + dx, 5.85, -3 + dz); q.rotation.y = ry; scene.add(q); }
    groups.landmark.push(pointEl(scene, new THREE.Vector3(7, 5.9, -1.6), '#ffcf7a', 7, { mats: [tm], halo: 2.4, range: 14 }));
    far(-45, '#0e1424', 3); far(-75, '#18223a', 7, 220, 26);
  }

  if (preset === 'street') {
    scene.add(mesh(new THREE.BoxGeometry(36, .4, 18).translate(0, -.2, -2), mat(cobbles(96, 96))));
    const hs = [house({ x: -7, z: -6.5, w: 6, d: 4.5, h: 4.4, door: .6, windows: [[-1.6, 1.7], [2.0, 1.7]], upper: [[-1.4, 3.6], [1.4, 3.6]] }),
      house({ x: 0, z: -7.2, w: 6, d: 5, h: 5, wall: 'wall3', roof: 'roof3', door: -1.5, windows: [[1.2, 1.7]], upper: [[-1.5, 3.9], [1.5, 3.9]] }),
      house({ x: 7, z: -6.5, w: 6, d: 4.5, h: 4.2, roof: 'roof2', door: 1, windows: [[-1.6, 1.7]], upper: [[0, 3.4]] }),
      house({ x: -14, z: -1, w: 6, d: 5, h: 4.6, wall: 'wall2', ry: Math.PI / 2, windows: [[-1, 1.8], [1.5, 1.8]] }),
      house({ x: 14, z: -1, w: 6, d: 5, h: 4.4, wall: 'wall3', roof: 'roof3', ry: -Math.PI / 2, windows: [[0, 1.8]] })];
    hs.forEach(h => { winify(h); scene.add(h); });
    const sg = sign(def.name || 'Inn', 2.4, .5); sg.position.set(0, 3.0, -4.66); scene.add(sg);
    [-4.2, 4.6].forEach((x, i) => groups.lamps.push(lampPost(scene, x, -2, 3.2, lampCol, { shadow: i === 0, i: 6 })));
    const stone = mat(rock(64, 64, { seed: 9 }));
    const well = mesh(new THREE.CylinderGeometry(.95, 1, .85, 12).translate(0, .42, 0), stone); well.position.set(0, 0, -3.2); scene.add(well);
    for (const x of [-.85, .85]) { const p = box(.14, 2.1, .14, MM.beam); p.position.set(x, 0, -3.2); scene.add(p); }
    const wr = new THREE.Mesh(new THREE.ConeGeometry(1.4, .8, 4).rotateY(Math.PI / 4).translate(0, 2.4, -3.2), MM.roof); wr.castShadow = true; scene.add(wr);
    const lm = glassMat('#ffc070', 2.4), lan = new THREE.Mesh(new THREE.BoxGeometry(.24, .32, .24), lm); lan.position.set(0, 1.75, -3.2); scene.add(lan);
    groups.landmark.push(pointEl(scene, new THREE.Vector3(0, 1.75, -2.9), '#ffc070', 4, { mats: [lm], halo: 1.3, range: 7 }));
    [[-9, -2, .8], [-8.3, -2.7, .7]].forEach(([x, z, s]) => { const c = crate(s); c.position.set(x, 0, z); scene.add(c); });
    [[8.6, -2.3], [9.3, -1.5]].forEach(([x, z]) => { const b = barrel(); b.position.set(x, 0, z); scene.add(b); });
    far(-50, '#0e1424', 5); far(-80, '#18223a', 11, 220, 26);
  }

  if (preset === 'forest') {
    scene.add(mesh(new THREE.BoxGeometry(44, .4, 28).translate(0, -.2, -4), mat(ground(96, 96, { mask: () => 1, seed: 21 }))));
    const path = mesh(new THREE.BoxGeometry(44, .03, 3.6).translate(0, .015, .7), mat(ground(96, 96, { mask: () => 0, seed: 22 })), { cast: false }); scene.add(path);
    const bark = mat(rock(48, 96, { seed: 4, cols: BARK })), leaf = mat(ground(96, 96, { mask: () => 1, seed: 23, grass: LEAF }));
    const R = mulberry(17);
    for (let k = 0, n = 0; n < 34 && k < 400; k++) {
      const x = -18 + R() * 36, z = -15 + R() * 20, s = .7 + R() * .6;
      if (Math.abs(x) < 6 && z > -4.2) continue; if (Math.abs(x) < 2 && z > -6) continue;
      const tr = mesh(new THREE.CylinderGeometry(.22 * s, .34 * s, 2.4 * s, 7).translate(0, 1.2 * s, 0), bark); tr.position.set(x, 0, z); scene.add(tr);
      for (let j = 0; j < 3; j++) { const c = mesh(new THREE.ConeGeometry((2 - j * .5) * s, 2.6 * s, 8).translate(0, (2.6 + j * 1.5) * s, 0), leaf); c.position.set(x, 0, z); c.rotation.y = R() * 3; scene.add(c); }
      n++;
    }
    const stone = mat(rock(64, 64, { seed: 12 }));
    const base = box(1.3, .45, 1.3, stone); base.position.set(0, 0, -3.6); scene.add(base);
    const pil = box(.45, .7, .45, stone); pil.position.set(0, .45, -3.6); scene.add(pil);
    const sm = glassMat('#ffb050', 2.2), lb = new THREE.Mesh(new THREE.BoxGeometry(.8, .6, .8), sm); lb.position.set(0, 1.45, -3.6); scene.add(lb);
    const capS = new THREE.Mesh(new THREE.ConeGeometry(.85, .5, 4).rotateY(Math.PI / 4).translate(0, 2.0, -3.6), stone); capS.castShadow = true; scene.add(capS);
    groups.landmark.push(pointEl(scene, new THREE.Vector3(0, 1.45, -3.1), '#ffb050', 4.5, { mats: [sm], halo: 1.6, range: 8, shadow: true }));
    const ff = particles(70, (i, t, o) => { const a = h2(i, 1, 9), b = h2(i, 2, 9), c = h2(i, 3, 9); o.x = -9 + a * 18 + Math.sin(t * .4 + i) * .8; o.y = .4 + b * 2.2 + Math.sin(t * .9 + i * 2) * .25; o.z = -6 + c * 9; o.s = .05; o.a = (.5 + .5 * Math.sin(t * (1.5 + a) + i * 3)) * (ff.userData.k ?? 1); o.r = 1; o.g = .9; o.b = .45; }, { soft: 1 });
    scene.add(ff); updaters.push(t => ff.userData.update(t));
    groups.lamps.push({ particles: ff });
    far(-40, '#0a1410', 6, 160, 18);
  }

  if (preset === 'interior') {
    scene.background = new THREE.Color('#050407');
    scene.add(mesh(new THREE.BoxGeometry(16, .3, 11).translate(0, -.15, -.5), MM.plank));
    scene.add(mesh(new THREE.BoxGeometry(16, 5.4, .4).translate(0, 2.7, -4.6), MM.wall3));
    scene.add(mesh(new THREE.BoxGeometry(.4, 5.4, 11).translate(-8, 2.7, -.5), MM.wall));
    const door = box(1.1, 2.1, .1, MM.plankDark); door.position.set(5.4, 0, -4.36); scene.add(door);
    const wm = glassMat(pal.ambient || '#8fa8e0', 1.6), win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), wm); win.position.set(1.8, 2.5, -4.38); scene.add(win);
    const mb = beamCard(6, 1.2, 2.6, pal.ambient || '#9fb4e8', { k: .22 }); scene.add(mb);
    const mbDir = new THREE.Vector3(.15, -.55, 1).normalize(), mbO = new THREE.Vector3(1.8, 2.6, -4.3);
    groups.window.push({ mats: [wm], beam: mb, beamK: .22, light: (() => { const l = new THREE.PointLight(pal.ambient || '#9fb4e8', 0, 8, 2); l.position.set(1.8, 2.2, -3.4); scene.add(l); return l; })(), baseI: 3 });
    updaters.push((t, cam) => mb.userData.aim(mbO, mbDir, cam));
    const stone = mat(rock(64, 64, { seed: 14 }));
    const fp = box(2.8, 2.4, 1.1, stone); fp.position.set(-4.3, 0, -4); scene.add(fp);
    const ch = box(1.4, 3.2, .8, stone); ch.position.set(-4.3, 2.4, -4.1); scene.add(ch);
    const hole = box(1.5, 1.1, .1, new THREE.MeshBasicMaterial({ color: '#0a0604' }), { cast: false }); hole.position.set(-4.3, .15, -3.44); scene.add(hole);
    const fl = fire(.9, { seed: 2 }); const fg = new THREE.Group(); fg.position.set(-4.3, .18, -3.38); fg.add(fl); scene.add(fg);
    groups.landmark.push(pointEl(scene, new THREE.Vector3(-4.3, .9, -2.9), '#ff9a40', 9, { halo: 1.8, range: 11, shadow: true, fire: fl }));
    const tbl = new THREE.Group(), top = box(2.1, .1, 1.1, MM.plank); top.position.y = .8; tbl.add(top);
    for (const [x, z] of [[-.9, -.45], [.9, -.45], [-.9, .45], [.9, .45]]) { const l = box(.1, .8, .1, MM.beam); l.position.set(x, 0, z); tbl.add(l); }
    tbl.position.set(2.2, 0, -1.4); scene.add(tbl);
    const cd = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .25, 6).translate(2.2, 1.0, -1.4), new THREE.MeshStandardMaterial({ color: '#e8e0c8' })); scene.add(cd);
    const cf = fire(.22, { seed: 5, i: 2.6 }); const cg = new THREE.Group(); cg.position.set(2.2, 1.12, -1.4); cg.add(cf); scene.add(cg);
    groups.lamps.push(pointEl(scene, new THREE.Vector3(2.2, 1.35, -1.1), lampCol, 3, { halo: .9, range: 6, fire: cf }));
    const shelf = MM.plankDark; for (const y of [1.6, 2.4]) { const s = box(2.6, .08, .4, shelf); s.position.set(-1.2, y, -4.2); scene.add(s); }
    const R = mulberry(5); for (let i = 0; i < 16; i++) { const bk = box(.1 + R() * .06, .3 + R() * .14, .26, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(R(), .35, .25 + R() * .15), roughness: .9 })); bk.position.set(-2.4 + (i % 8) * .3, i < 8 ? 1.68 : 2.48, -4.2); scene.add(bk); }
    const rugP = new PX(48, 32), RR = ramp(['#3a1418', '#5a2024', '#7c3030', '#a04a3a', '#c4783e']); rugP.fill((x, y) => { const e = Math.min(x, y, 47 - x, 31 - y); return RR(e < 2 ? .85 : e < 4 ? .3 : .45 + ((x + y) % 6 < 2 ? .25 : 0), x, y); });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.9), new THREE.MeshStandardMaterial({ map: texOf(rugP.done()), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-1, .012, .3); rug.receiveShadow = true; scene.add(rug);
    ENV.key.intensity *= .35; ENV.hemi.intensity *= .6;
  }

  let SEA = null;
  if (preset === 'shore') {
    scene.add(mesh(new THREE.BoxGeometry(44, .6, 12).translate(0, -.3, -4), mat(ground(96, 96, { mask: () => 0, seed: 31, dirt: SAND }))));
    SEA = sea(600, { ppm: 10 }); SEA.mesh.position.y = -.35; scene.add(SEA.mesh);
    const pier = box(2.4, .2, 11, MM.plank); pier.position.set(3.2, -.05, 6.5); scene.add(pier);
    for (let z = 2; z <= 12; z += 2) for (const x of [2.1, 4.3]) { const p = mesh(new THREE.CylinderGeometry(.1, .1, 1.8, 6).translate(0, -.9, 0), MM.beam); p.position.set(x, 0, z); scene.add(p); }
    const stripeP = new PX(32, 96); stripeP.fill((x, y) => ramp(['#4a2a2a', '#8a3a34', '#c44a3a', '#e8e0d0', '#fffaf0'])(Math.floor(y / 16) % 2 ? .35 + x / 80 : .78 + x / 160, x, y));
    const tower = mesh(new THREE.CylinderGeometry(1.0, 1.4, 9, 14).translate(0, 4.5, 0), mat(stripeP.done())); tower.position.set(-8, 0, -5); scene.add(tower);
    const gm = glassMat('#ffe6a8', 2.8), room = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, 1.1, 10).translate(-8, 9.55, -5), gm); scene.add(room);
    const capL = new THREE.Mesh(new THREE.ConeGeometry(1.1, .9, 10).translate(-8, 10.55, -5), MM.roof); scene.add(capL);
    const ring = box(2.4, .1, 2.4, MM.beam); ring.position.set(-8, 9, -5); scene.add(ring);
    const bm = beamCard(34, .7, 5, '#ffe6a8', { k: .55 }); scene.add(bm);
    const el = pointEl(scene, new THREE.Vector3(-8, 9.55, -4), '#ffe6a8', 9, { mats: [gm], halo: 3.2, range: 18, far: 1 });
    el.beam = bm; el.beamK = .55; groups.landmark.push(el);
    updaters.push((t, cam) => { const a = t * .7; bm.userData.aim(new THREE.Vector3(-8, 9.55, -5), new THREE.Vector3(Math.cos(a), -.05, Math.sin(a)), cam); });
    const cot = house({ x: 6, z: -7, w: 5, d: 4, h: 3.6, wall: 'wall', roof: 'roof2', door: 0, windows: [[-1.5, 1.6], [1.5, 1.6]] }); winify(cot); scene.add(cot);
    [[2.2, 4.2], [4.2, 8.4]].forEach(([x, z]) => groups.lamps.push(lampPost(scene, x, z, 2.6, lampCol, { i: 4, range: 8 })));
    const rk = mat(rock(64, 64, { seed: 3 }));
    [[-3, 1.6, 1.2], [-5, 1.2, .8], [-11, .5, 1.6], [9, .8, 1.3]].forEach(([x, z, s]) => { const b = mesh(new THREE.DodecahedronGeometry(s, 0), rk); b.position.set(x, -.1, z); b.scale.y = .6; scene.add(b); });
    far(-60, '#0e1424', 13, 200, 20);
  }

  // —— per-frame: apply light levels, flicker, weather, post defaults ——
  const tmpV = new THREE.Vector3();
  function applyEl(el, level, t) {
    const k = T.prac * Math.pow(Math.max(0, level), 1.3) * flick(t, el.seed || 1);
    if (el.light) el.light.intensity = (el.baseI || 4) * k;
    if (el.halo) { el.halo.material.opacity = Math.min(1, k); el.halo.visible = k > .01; const s = (el.haloS || 2) * (.85 + .15 * Math.min(1, k)); el.halo.scale.set(s, s, 1); }
    for (const m of el.mats || []) m.emissiveIntensity = (m.userData.baseEm ?? 2.2) * Math.max(.02, level) * (T.prac < .5 ? .7 : 1);
    if (el.fire) el.fire.visible = level > .05;
    if (el.beam) el.beam.material.uniforms.k.value = (el.beamK || .4) * level * (T.prac < .5 ? .4 : 1);
    if (el.particles) el.particles.userData.k = level;
  }
  function update(t, cam, levels, post) {
    for (const g of ['lamps', 'window', 'landmark']) for (const el of groups[g]) applyEl(el, levels[g] ?? 1, t);
    for (const f of updaters) f(t, cam);
    scene.traverse(o => { if (o.userData.update && o.isMesh && o.material && o.material.map && o.parent && o.parent.isGroup && !o.userData.char) o.userData.update(t, cam, 1); });
    if (ENV.st) ENV.st.material.uniforms.t.value = t;
    if (ENV.wx) ENV.wx.userData.update(t, [-5, 0]);
    const flash = levels.flash || 0;
    ENV.hemi.intensity = T.hemiI * (preset === 'interior' ? .6 : 1) * (1 + flash * 5); ENV.SK.u.k.value = 1 + flash * 3;
    if (SEA) { SEA.u.t.value = t; SEA.u.camPos.value.copy(cam.position); SEA.u.fogColor.value.copy(ENV.fogCol); SEA.u.fogDensity.value = ENV.dens;
      const L = []; for (const el of [...groups.landmark, ...groups.lamps]) if (el.light && el.light.intensity > .05) L.push({ p: el.light.position, c: el.light.color, i: Math.min(2, el.light.intensity / 6) }); SEA.setLights(L); }
    if (post) { post.exposure = T.exp; }
  }
  return { scene, preset, def, groups, update, fogCol: ENV.fogCol, time: def.time || 'night', T };
}
