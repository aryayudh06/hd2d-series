// Episode planner: bible.json + epN.json (+ voice durations) → episode.json (absolute timeline for the page and the mix),
// lines.json (for the voice tool) and subtitles.srt.
//   node tools/plan.mjs <bible.json> <epN.json> <outDir> [--dur <voices/dur.json>] [--parts N] [--voice 0|1]
// Exits 1 with a readable message when the story data cannot be rendered.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const M = await import('file://' + path.join(HERE, '..', 'src', 'marks.js').replace(/\\/g, '/'));

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const durFile = opt('--dur', null), partsArg = opt('--parts', null), voiceArg = opt('--voice', null);
const [bibleF, epF, outDir] = args;
if (!bibleF || !epF || !outDir) { console.error('usage: node tools/plan.mjs bible.json epN.json outDir [--dur dur.json] [--parts N] [--voice 0|1]'); process.exit(2); }
const die = m => { console.error('plan: ' + m); process.exit(1); };
const warn = m => console.error('plan: warning: ' + m);
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (e) { die(`cannot read ${f}: ${e.message}`); } };
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
const HEX = /^#[0-9a-f]{6}$/i;

const B = read(bibleF), E = read(epF);
const DUR = durFile && fs.existsSync(durFile) ? read(durFile) : {};
const lang = (B.language || 'id').toLowerCase().startsWith('en') ? 'en' : 'id';
const voiceOn = voiceArg != null ? voiceArg === '1' : B.voice !== false && B.voice !== 'off';
const n = +E.n || +(path.basename(epF).match(/\d+/) || [1])[0];
const N = +partsArg || +B.parts || (Array.isArray(B.arc) ? B.arc.length : 5) || 5;

// —— cast ——
const cast = {}, byName = {};
for (const c of B.cast || []) {
  const id = c.id ? slug(c.id) : slug(c.name), sp = { ...(c.sprite || {}) };
  for (const k of ['hair', 'skin', 'outfitColor', 'accent']) if (sp[k] && !HEX.test(sp[k])) { warn(`cast ${id}: sprite.${k} "${sp[k]}" is not #rrggbb, using the default`); delete sp[k]; }
  cast[id] = { name: c.name || id, sprite: sp, voice: c.voice || 'female' };
  byName[slug(c.name)] = id; byName[id] = id;
}
if (!Object.keys(cast).length) die('bible.json has no cast');
const who = s => { const k = slug(s); return k === 'narrator' || k === 'narator' || k === 'narasi' ? 'narrator' : byName[k] || null; };
// —— sets ——
const sets = {};
for (const s of B.sets || []) {
  const id = s.id ? slug(s.id) : slug(s.name);
  const preset = M.PRESETS.includes(s.preset) ? s.preset : (warn(`set ${id}: unknown preset "${s.preset}", using street`), 'street');
  sets[id] = { preset, time: M.TIMES.includes(s.time) ? s.time : 'night', weather: M.WEATHER.includes(s.weather) ? s.weather : 'clear', name: s.name || id };
}
if (!Object.keys(sets).length) die('bible.json has no sets');
const setId = s => { const k = slug(s); if (sets[k]) return k; const f = Object.entries(sets).find(([, v]) => slug(v.name) === k); return f ? f[0] : Object.keys(sets)[0]; };

if (!E.hook) die(`${path.basename(epF)}: "hook" is required`);
const beats = Array.isArray(E.beats) ? E.beats : [];
if (!beats.length) die(`${path.basename(epF)}: no beats`);

// —— timing ——
const SHOTMIN = { establish: 2.8, two_shot: 2.6, close: 2.2, track: 3, reveal: 3.4, orbit: 3.4, overhead: 2.4 };
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const T = { hookA: .15, hookB: 3.0, cardA: .5, cardB: 3.5, recapA: 0, recapB: 0, endA: 0 };
let cursor = 3.2;
if (n >= 2 && E.recap) { T.recapA = 3.3; T.recapB = 3.3 + Math.max(2.6, words(E.recap) / 2.6 + 1); cursor = T.recapB + .1; }

const shots = [], lines = [], events = [], flashes = [], sfx = [];
const lightsStart = {};
const ls = E.lights_start || E.lightsStart || {};
for (const id of Object.keys(sets)) { lightsStart[id] = {}; for (const k of ['lamps', 'window', 'landmark', 'lantern']) lightsStart[id][k] = ls[k] === 'off' ? 0 : 1; }
const placeBySet = {};
const lineDur = text => Math.max(1.2, String(text).length / 15);
let li = 0, sign = 1;

function placement(b, set, prev) {
  const P = {}, preset = sets[set].preset;
  if (Array.isArray(b.cast) && b.cast.length) {
    for (const c of b.cast) { const id = who(c.who || c.id || c.name); if (!id || id === 'narrator') { warn(`beat cast "${c.who}" is not in the bible cast`); continue; }
      const old = prev?.[id], m = c.mark ? M.markPos(preset, c.mark) : old ? [old.x, old.z] : M.markPos(preset, 'center');
      P[id] = { x: m[0], z: m[1], pose: M.POSE_NAMES.includes(c.pose) ? c.pose : 'idle', face: c.face || 'auto' }; }
  } else if (prev) for (const [k, v] of Object.entries(prev)) P[k] = { ...v };
  return P;
}
function addShot(b, a, set, P, isIntro) {
  const shot = M.SHOTS.includes(b.shot) ? b.shot : 'two_shot';
  let focus = b.focus == null ? [] : Array.isArray(b.focus) ? b.focus : [b.focus];
  focus = focus.map(f => slug(f) === 'landmark' ? 'landmark' : who(f)).filter(f => f && f !== 'narrator' && (f === 'landmark' || P[f]));
  if (!focus.length) focus = Object.keys(P).slice(0, shot === 'two_shot' ? 2 : 1);
  if (shot === 'reveal' && !focus.length) focus = ['landmark'];
  const AZ = { establish: 18, two_shot: 12, close: 22, track: 0, reveal: 15, orbit: 0, overhead: 0 };
  sign = -sign;
  const s = { a, b: a, set, shot: isIntro ? 'establish' : shot, focus: isIntro ? (focus.length ? focus : []) : focus, az: (isIntro ? AZ.establish : AZ[shot]) * sign, place: P, walks: [] };
  shots.push(s); return s;
}

// intro shot (hook, card, recap) on the first beat's set
{
  const b0 = beats[0], set = setId(b0.set), P = placement(b0, set, null);
  const s = addShot({ ...b0, shot: 'establish' }, 0, set, P, true); s.b = cursor;
}
beats.forEach((b, bi) => {
  const set = setId(b.set || beats[bi - 1]?.set), a = cursor;
  const P = placement(b, set, placeBySet[set]);
  const s = addShot(b, a, set, P, false);
  let walkEnd = a;
  for (const w of [].concat(b.walk || [])) {
    const id = who(w.who); if (!id || !P[id]) { warn(`beat ${bi + 1}: walk by "${w.who}" who is not placed in the beat`); continue; }
    const to = M.markPos(sets[set].preset, w.to), from = [P[id].x, P[id].z], d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const wa = a + .3, wb = wa + Math.max(.8, d / 1.5);
    s.walks.push({ who: id, a: wa, b: wb, from, to }); walkEnd = Math.max(walkEnd, wb);
    for (let ts = wa; ts < wb; ts += .48) sfx.push({ t: +ts.toFixed(3), kind: 'step', set });
  }
  let lt = a + .5;
  const lights = [].concat(b.light || []), early = lights.filter(l => l.at === 'start'), late = lights.filter(l => l.at !== 'start');
  const pushLight = (l, te) => { const tg = M.LIGHT_TARGETS.includes(l.target) ? l.target : 'lamps', to = M.LIGHT_TO.includes(l.to) ? l.to : 'off';
    events.push({ t: +te.toFixed(3), set: setId(l.set || set), target: tg, to }); sfx.push({ t: +te.toFixed(3), kind: 'light_' + to, set }); };
  if (early.length || (b.lightning && b.lightning_at === 'start')) {
    const te = a + .8; early.forEach(l => pushLight(l, te));
    if (b.lightning && b.lightning_at === 'start') { flashes.push(+te.toFixed(3)); sfx.push({ t: +(te + 1.1).toFixed(3), kind: 'thunder', set }); }
    sfx.push({ t: +te.toFixed(3), kind: 'event', set }); lt = te + 1.3;
  }
  for (const L of [].concat(b.lines || [])) {
    if (!L || !L.text) continue;
    const sp = who(L.speaker || 'narrator') || 'narrator';
    if (sp !== 'narrator' && !P[sp]) warn(`beat ${bi + 1}: "${L.speaker}" speaks but is not on screen`);
    if (words(L.text) > 14) warn(`beat ${bi + 1}: line has ${words(L.text)} words (keep ≤ 12): "${L.text}"`);
    const id = 'L' + String(++li).padStart(2, '0'), vd = voiceOn ? (DUR[id] ?? lineDur(L.text) * .8) : lineDur(L.text);
    const hold = voiceOn ? Math.max(1.8, vd + .6) : Math.max(1.8, vd + 1.0);
    lines.push({ id, who: sp, name: sp === 'narrator' ? '' : cast[sp].name, text: String(L.text).trim(), say: L.say, a: +lt.toFixed(3), b: +(lt + hold).toFixed(3), d: +vd.toFixed(3) });
    if (!voiceOn && sp !== 'narrator') sfx.push({ t: +lt.toFixed(3), kind: 'chime', set });
    lt += hold + .2;
  }
  const linesEnd = lt - .2;
  let end = Math.max(a + (SHOTMIN[s.shot] || 2.6), linesEnd + .3, walkEnd + .4, a + (+b.hold || 0));
  for (const name of [].concat(b.sfx || [])) if (M.SFX.includes(name)) sfx.push({ t: +(a + .25).toFixed(3), kind: name, set });
  if (late.length || (b.lightning && b.lightning_at !== 'start')) {
    const te = Math.max(linesEnd, walkEnd) + .7;
    late.forEach(l => pushLight(l, te));
    if (b.lightning && b.lightning_at !== 'start') { flashes.push(+te.toFixed(3)); sfx.push({ t: +(te + 1.1).toFixed(3), kind: 'thunder', set }); }
    sfx.push({ t: +te.toFixed(3), kind: 'event', set });
    end = Math.max(end, te + 2.4);
  }
  s.b = +end.toFixed(3); cursor = s.b;
  // carry positions (after walks) for the next beat on this set
  const after = {}; for (const [k, v] of Object.entries(P)) after[k] = { ...v };
  for (const w of s.walks) { after[w.who].x = w.to[0]; after[w.who].z = w.to[1]; }
  for (const k of Object.keys(after)) if (after[k].pose === 'kneel' || after[k].pose === 'sit') after[k].pose = 'idle';
  placeBySet[set] = after;
});
T.endA = +cursor.toFixed(3);
const dur = +(cursor + 4.4).toFixed(3);
shots[shots.length - 1].b = dur;
sfx.push({ t: 0, kind: 'hook' }, { t: T.cardA + .3, kind: 'card' }, { t: T.endA + .9, kind: 'end' });
sfx.sort((p, q) => p.t - q.t);

// next part's title, if the pack already has it
let nextTitle = '';
const nf = path.join(path.dirname(epF), `ep${n + 1}.json`); if (fs.existsSync(nf)) { try { nextTitle = read(nf).title || ''; } catch {} }
const pal = {}; for (const k of ['ambient', 'practical', 'fog', 'hero']) if (B.palette?.[k] && HEX.test(B.palette[k])) pal[k] = B.palette[k];

const out = {
  lang, voice: voiceOn, title: B.title || 'Series', n, N, epTitle: E.title || `${n}`, hook: E.hook, recap: n >= 2 ? (E.recap || '') : '',
  cliffhanger: E.cliffhanger || '', nextTitle, final: n >= N, mood: B.mood || 'mysterious', palette: pal,
  cast: Object.fromEntries(Object.entries(cast).map(([k, v]) => [k, { name: v.name, sprite: v.sprite }])), sets, lightsStart,
  dur, T, shots, lines, events, flashes, sfx,
};
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'episode.json'), JSON.stringify(out, null, 1));

// voice lines (edge-tts): one voice per cast "voice" kind
const VOICES = {
  id: { female: ['id-ID-GadisNeural', '+0%', '+0Hz'], male: ['id-ID-ArdiNeural', '+0%', '+0Hz'], child: ['id-ID-GadisNeural', '+6%', '+30Hz'], elder_male: ['id-ID-ArdiNeural', '-10%', '-14Hz'], elder_female: ['id-ID-GadisNeural', '-8%', '-18Hz'], narrator: ['id-ID-ArdiNeural', '-10%', '-4Hz'] },
  en: { female: ['en-US-AriaNeural', '+0%', '+0Hz'], male: ['en-US-GuyNeural', '+0%', '+0Hz'], child: ['en-US-AnaNeural', '+0%', '+0Hz'], elder_male: ['en-GB-RyanNeural', '-10%', '-10Hz'], elder_female: ['en-GB-SoniaNeural', '-8%', '-12Hz'], narrator: ['en-GB-RyanNeural', '-10%', '+0Hz'] },
};
const VL = VOICES[lang];
const lj = lines.map(l => { const kind = l.who === 'narrator' ? (B.narrator_voice || 'narrator') : cast[l.who].voice; const [voice, rate, pitch] = VL[kind] || VL.female;
  const o = { id: l.id, text: l.text, voice, rate, pitch }; if (l.say) o.say = l.say; return o; });
fs.writeFileSync(path.join(outDir, 'lines.json'), JSON.stringify(lj, null, 1));

// subtitles
const ts = x => { const ms = Math.round(x * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const subs = [{ a: T.hookA, b: T.hookB, text: E.hook }, ...(out.recap ? [{ a: T.recapA, b: T.recapB, text: out.recap }] : []), ...lines.map(l => ({ a: l.a, b: l.b, text: l.name ? `${l.name}: ${l.text}` : l.text })), ...(out.cliffhanger ? [{ a: T.endA, b: dur - .3, text: out.cliffhanger }] : [])];
fs.writeFileSync(path.join(outDir, 'subtitles.srt'), subs.map((s, i) => `${i + 1}\n${ts(s.a)} --> ${ts(s.b)}\n${s.text}\n`).join('\n'));
console.log(`plan: part ${n}/${N} · ${dur.toFixed(1)} s · ${shots.length} shots · ${lines.length} lines · voice ${voiceOn ? 'on' : 'off'}`);
if (dur > 90) warn(`part runs ${dur.toFixed(1)} s (Reels/Shorts limit is 90 s): cut lines or beats`);
process.exit(0);
