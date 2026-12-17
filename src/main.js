// Series kit page: renders one episode (work/<id>/episode.json, made by tools/plan.mjs) at 1080×1920.
// Contract: window.DUR, window.render(t) (deterministic), window.READY.  Query: ?content=<path to episode.json>&ss=2&tilt=1
import * as THREE from 'three';
import { makePost } from './post_ts.js';
import { buildSet } from './sets.js';
import { makeChar } from './chars.js';
import { glow } from './px.js';
import { flick } from './fx.js';
import { markPos, LANDMARK_Y } from './marks.js';
import { drawOverlay, overlayReady } from './ui.js';
import { clamp, lerp, seg, ss, eio } from '/core/lib.js';

const Q = new URLSearchParams(location.search);
const W = 1080, H = 1920, SS = +(Q.get('ss') ?? 2), TILT = Q.get('tilt') !== '0';
const EP = await (await fetch(Q.get('content') || 'work/test/episode.json')).json();

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
document.getElementById('stage').appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(44, W / H, .3, 2000);

// —— build the sets this episode uses, and the cast ——
const SETS = {};
for (const id of new Set(EP.shots.map(s => s.set))) {
  const S = buildSet({ ...EP.sets[id] }, EP.palette || {});
  S.fill = new THREE.PointLight('#a8b8e8', 0, 7, 2); S.scene.add(S.fill);   // cool front fill: never skip
  SETS[id] = S;
}
const CAST = {};
for (const [id, c] of Object.entries(EP.cast)) {
  const ch = makeChar(id, c.sprite); CAST[id] = ch;
  if (ch.hasLantern) { ch.lamp = new THREE.PointLight(EP.palette?.practical || '#ffb050', 0, 7, 2); ch.lamp.castShadow = true; ch.lamp.shadow.mapSize.set(512, 512); ch.lamp.shadow.bias = -.004; ch.halo = glow('#ffc070', .9, 1); }
}
const post = makePost(renderer, Object.values(SETS)[0].scene, camera, W, H, { ssaa: SS });
post.bloom.radius = .75; post.bloom.threshold = .85;
const V = post.vig.uniforms;
await overlayReady(EP);

// —— timeline helpers ——
const shotAt = t => EP.shots.find(s => t >= s.a && t < s.b) || EP.shots[EP.shots.length - 1];
const hashS = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0) % 1000 / 1000; };
function levelAt(set, target, t) {
  let lv = EP.lightsStart?.[set]?.[target] ?? 1;
  for (const e of EP.events) {
    if (e.set !== set || (e.target !== target && e.target !== 'all') || e.t > t) continue;
    const dt = t - e.t;
    if (e.to === 'on') lv = dt > .55 ? 1 : (dt < .12 ? .15 : dt < .2 ? .05 : seg(dt, .2, .55)) * (1 + .3 * Math.sin(dt * 60));
    else if (e.to === 'off') lv = dt > .8 ? 0 : lv * (1 - seg(dt, 0, .8)) * (.6 + .4 * Math.sin(dt * 47) * Math.sin(dt * 13));
    else if (e.to === 'flicker') lv = dt > 1.6 ? lv : lv * (.35 + .65 * Math.abs(Math.sin(dt * 31) * Math.sin(dt * 7.3)));
  }
  return clamp(lv, 0, 1.4);
}
const flashAt = t => { let f = 0; for (const ft of EP.flashes || []) { const d = t - ft; if (d >= 0 && d < .5) f = Math.max(f, (d < .06 ? 1 : d < .12 ? .2 : d < .2 ? .8 : 0) * (1 - d * 1.6)); } return f; };

// character state at t within a shot: position, frame, facing target
function charState(shot, id, t) {
  const P = shot.place[id]; if (!P) return null;
  let x = P.x, z = P.z, walking = null;
  for (const w of shot.walks) { if (w.who !== id) continue; if (t >= w.a) { const u = clamp((t - w.a) / (w.b - w.a)); x = lerp(w.from[0], w.to[0], u); z = lerp(w.from[1], w.to[1], u); if (u < 1) walking = w; } }
  const speaking = EP.lines.some(l => l.who === id && t >= l.a && t < l.b - .25);
  let frame, pose = P.pose || 'idle';
  const ph = hashS(id) * 10;
  if (walking) frame = ['w0', 'w1', 'w2', 'w3'][Math.floor(t * 8 + ph) % 4];
  else if (pose === 'idle' || pose === 'talk') {
    if (speaking) frame = ['talk0', 'idle0', 'talk1', 'idle1'][Math.floor(t * 6 + ph) % 4];
    else frame = ((t + ph) % 3.3) < .12 ? 'blink' : (Math.floor((t + ph) * 1.6) % 2 ? 'idle1' : 'idle0');
  } else frame = pose;
  return { x, z, frame, walking, face: P.face };
}
function focusPoint(shot, t, S) {
  const f = shot.focus || [], pts = [];
  for (const id of f) {
    if (id === 'landmark') { const m = markPos(S.preset, 'landmark'); return new THREE.Vector3(m[0], LANDMARK_Y[S.preset] ?? 1.5, m[1]); }
    const st = charState(shot, id, t); if (st) pts.push(new THREE.Vector3(st.x, .85, st.z));
  }
  if (!pts.length) { const m = markPos(S.preset, 'center'); return new THREE.Vector3(m[0], .85, m[1]); }
  return pts.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(pts.length);
}

// —— camera grammar ——
const _v = new THREE.Vector3();
function placeCamera(shot, t, S) {
  const len = shot.b - shot.a, lt = t - shot.a, u = eio(clamp(lt / len)), az0 = (shot.az || 0) * Math.PI / 180;
  const inside = S.preset === 'interior';
  const F0 = focusPoint(shot, shot.a, S), Ft = focusPoint(shot, t, S);
  const F = shot.shot === 'track' ? Ft : F0.clone().lerp(Ft, .35);
  const dir = a => new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
  let pos, look, fov = 44;
  switch (shot.shot) {
    case 'establish': { const d = lerp(inside ? 13 : 17, inside ? 11 : 14, u), h = lerp(inside ? 8.5 : 10.5, inside ? 7.5 : 8.5, u); pos = F.clone().addScaledVector(dir(az0 + u * .05), d).setY(h); look = F.clone().setY(F.y - .3); fov = 46; break; }
    case 'two_shot': { const d = lerp(10.5, 9.6, u); pos = F.clone().addScaledVector(dir(az0 + u * .06), d).setY(5.4 - u * .4); look = F.clone().setY(.75); fov = 42; break; }
    case 'close': { const d = lerp(5.4, 4.5, u); pos = F.clone().addScaledVector(dir(az0), d).setY(lerp(2.5, 2.1, u)); look = F.clone().setY(.95); fov = 40; break; }
    case 'track': { const w = shot.walks[0]; const sx = w ? Math.sign(w.to[0] - w.from[0]) || 1 : 1; pos = F.clone().addScaledVector(dir(az0 * .3), 9).setY(4.3); look = F.clone().setY(.8).add(new THREE.Vector3(sx * .9, 0, 0)); fov = 42; break; }
    case 'reveal': {
      const L = focusPoint({ ...shot, focus: ['landmark'] }, t, S), C = F0;
      const p0 = C.clone().addScaledVector(dir(az0), 5).setY(2.2), p1 = C.clone().lerp(L, .5).addScaledVector(dir(az0 * .5), inside ? 12 : 17).setY(inside ? 7.5 : 9.5);
      pos = p0.lerp(p1, u); look = C.clone().setY(.95).lerp(L, ss(seg(lt / len, .1, .8))); fov = 42; break; }
    case 'orbit': { const a = az0 + lerp(-.6, .6, u), d = inside ? 9 : 11; pos = F.clone().addScaledVector(dir(a), d).setY(F.y + 5.5); look = F.clone(); fov = 42; break; }
    case 'overhead': { pos = F.clone().add(new THREE.Vector3(Math.sin(u * .3) * .5, lerp(18, 16, u), .9)); look = F.clone(); fov = 40; break; }
    default: { pos = F.clone().addScaledVector(dir(az0), 10).setY(5); look = F.clone(); }
  }
  if (inside) { pos.z = Math.max(pos.z, -2.5); pos.x = clamp(pos.x, -7.2, 9); }
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look);
  return look;
}

window.DUR = EP.dur;
window.EV = EP.sfx;
window.TEXTS = t => EP.lines.filter(l => t >= l.a && t < l.b).map(l => l.text);
window.render = t => {
  const shot = shotAt(t), S = SETS[shot.set];
  post.dof.scene = S.scene; if (post.dof.ao) post.dof.ao.scene = S.scene;
  // characters: move into this set's scene, place, pose, face
  let lead = null;
  for (const [id, ch] of Object.entries(CAST)) {
    const st = charState(shot, id, t);
    if (!st) { ch.root.visible = false; if (ch.lamp) ch.lamp.visible = ch.halo.visible = false; continue; }
    if (ch.root.parent !== S.scene) S.scene.add(ch.root);
    ch.root.visible = true; ch.root.position.set(st.x, 0, st.z); ch.frame(st.frame);
    if (!lead && (shot.focus || []).includes(id)) lead = ch;
  }
  const look = placeCamera(shot, t, S);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  for (const [id, ch] of Object.entries(CAST)) {
    if (!ch.root.visible) continue;
    const st = charState(shot, id, t); let flip = false;
    if (st.walking) flip = right.dot(new THREE.Vector3(st.walking.to[0] - st.walking.from[0], 0, st.walking.to[1] - st.walking.from[1])) < 0;
    else if (st.face === 'left') flip = true; else if (st.face === 'right') flip = false;
    else { const other = CAST[st.face] && CAST[st.face].root.visible ? CAST[st.face] : null;
      if (other) flip = right.dot(other.root.position.clone().sub(ch.root.position)) < 0; else flip = right.dot(ch.root.position.clone().sub(look)) > .5; }
    ch.face(camera, flip);
    if (ch.lamp) {
      const lv = levelAt(shot.set, 'lantern', t), lp = ch.propPos(), toCam = camera.position.clone().sub(lp).setY(0).normalize();
      if (ch.lamp.parent !== S.scene) S.scene.add(ch.lamp, ch.halo);
      ch.lamp.visible = ch.halo.visible = true;
      ch.lamp.position.copy(lp).addScaledVector(toCam, .45); ch.lamp.intensity = 2.8 * Math.pow(lv, 1.3) * flick(t, 3);
      ch.halo.position.copy(lp); ch.halo.material.opacity = Math.min(1, lv); ch.setLit(lv);
      ch.mesh.material.userData.cap = true;
    }
  }
  // lights, fill, post
  const levels = { lamps: levelAt(shot.set, 'lamps', t), window: levelAt(shot.set, 'window', t), landmark: levelAt(shot.set, 'landmark', t), flash: flashAt(t) };
  S.update(t, camera, levels, post);
  const fp = focusPoint(shot, t, S), toCam = camera.position.clone().sub(fp).setY(0).normalize();
  S.fill.position.copy(fp).addScaledVector(toCam, 2).setY(1.7); S.fill.intensity = (S.time === 'day' ? .4 : 1.6);
  renderer.toneMappingExposure = S.T.exp;
  post.bloom.strength = S.time === 'day' ? .3 : .55;
  V.amt.value = .6; V.warm.value = .1; V.sat.value = 1.05; V.contrast.value = .2; V.fade.value = 1;
  post.dof.focus = camera.position.distanceTo(fp); post.dof.aper = 220; post.dof.maxCoc = 16;
  if (TILT) {
    camera.updateMatrixWorld(); _v.copy(fp); _v.y += .2; _v.project(camera);
    const wide = shot.shot === 'establish' || shot.shot === 'overhead';
    post.dof.tiltAmt = wide ? 14 : 10; post.dof.tiltC = clamp(_v.y * .5 + .5, .25, .75); post.dof.tiltW = wide ? .05 : .09; post.dof.tiltF = .22;
    post.dof.maxCoc = Math.max(post.dof.maxCoc, 18); V.sat.value *= 1.12; V.contrast.value = .26;
  }
  post.composer.render();
  drawOverlay(t, shot);
};
window.READY = true;
