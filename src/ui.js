// 2D overlay for a 1080×1920 part: hook, chapter card, recap, dialogue box / narration band, end card, fades.
// Layout respects Reels/Shorts safe areas: nothing important above y≈220 or below y≈1560.
const cv = document.getElementById('ov'), g = cv.getContext('2d');
const W = 1080, H = 1920;
let EP = null, L = null;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const WORDS = {
  id: { part: 'BAGIAN', prev: 'Sebelumnya…', cont: 'BERSAMBUNG', end: 'TAMAT', next: 'Bagian' },
  en: { part: 'PART', prev: 'Previously…', cont: 'TO BE CONTINUED', end: 'THE END', next: 'Part' },
};
const GOLD = '#e2c989', CREAM = '#f4efe4';

export async function overlayReady(ep) {
  EP = ep; L = WORDS[ep.lang] || WORDS.en;
  await Promise.all(['500 40px Cinzel', '700 40px Cinzel', 'italic 500 40px "Cormorant Garamond"', '600 40px "Cormorant Garamond"', '500 40px "Cormorant Garamond"'].map(f => document.fonts.load(f).catch(() => null)));
}
function spaced(text, x, y, sp) {
  const ws = [...text].map(c => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
  let cx = x - tot / 2; [...text].forEach((c, i) => { g.fillText(c, cx + ws[i] / 2, y); cx += ws[i] + sp; });
}
function ornament(cx, y, w, a) {
  g.save(); g.globalAlpha = a; g.fillStyle = GOLD; g.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    const gr = g.createLinearGradient(cx, 0, cx + s * w, 0); gr.addColorStop(0, 'rgba(226,201,137,1)'); gr.addColorStop(1, 'rgba(226,201,137,0)');
    g.strokeStyle = gr; g.beginPath(); g.moveTo(cx + s * 16, y); g.lineTo(cx + s * w, y); g.stroke(); g.beginPath(); g.arc(cx + s * 26, y, 2.5, 0, 7); g.fill();
  }
  g.strokeStyle = GOLD; g.beginPath(); g.moveTo(cx, y - 8); g.lineTo(cx + 8, y); g.lineTo(cx, y + 8); g.lineTo(cx - 8, y); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(cx, y - 3.5); g.lineTo(cx + 3.5, y); g.lineTo(cx, y + 3.5); g.lineTo(cx - 3.5, y); g.closePath(); g.fill();
  g.restore();
}
function wrap(text, maxW) { const words = text.split(/\s+/), out = []; let cur = ''; for (const w of words) { const n = cur ? cur + ' ' + w : w; if (g.measureText(n).width > maxW && cur) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out; }
function shadowText(s, x, y, blur = 14) { g.save(); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = blur; g.shadowOffsetY = 2; g.fillText(s, x, y); g.restore(); }

// hook: big italic line, words arriving one by one
function hook(t) {
  const T = EP.T, a = ss(seg(t, T.hookA, T.hookA + .3)) * (1 - ss(seg(t, T.hookB - .35, T.hookB)));
  if (a <= 0 || !EP.hook) return;
  g.save(); g.globalAlpha = a; g.font = 'italic 600 70px "Cormorant Garamond"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = wrap(EP.hook, 900), words = EP.hook.split(/\s+/).length, span = Math.max(.6, (T.hookB - T.hookA) * .55);
  let k = 0; const shown = Math.ceil(words * seg(t, T.hookA + .1, T.hookA + .1 + span));
  const y0 = 700 - (lines.length - 1) * 42;
  const band = g.createLinearGradient(0, y0 - 140, 0, y0 + lines.length * 84 + 60); band.addColorStop(0, 'rgba(4,5,12,0)'); band.addColorStop(.5, 'rgba(4,5,12,.5)'); band.addColorStop(1, 'rgba(4,5,12,0)');
  g.fillStyle = band; g.fillRect(0, y0 - 140, W, lines.length * 84 + 200);
  lines.forEach((line, i) => {
    const ws = line.split(' '), vis = ws.filter(() => k++ < shown).join(' '), full = g.measureText(line).width, x0 = W / 2 - full / 2;
    g.textAlign = 'left'; g.fillStyle = CREAM; shadowText(vis, x0, y0 + i * 84, 22);
  });
  g.restore();
}
function chapter(t) {
  const T = EP.T, a = ss(seg(t, T.cardA, T.cardA + .6)) * (1 - ss(seg(t, T.cardB - .5, T.cardB)));
  if (a <= 0) return;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  const bg = g.createLinearGradient(0, 180, 0, 470); bg.addColorStop(0, 'rgba(4,5,12,.0)'); bg.addColorStop(.35, 'rgba(4,5,12,.55)'); bg.addColorStop(1, 'rgba(4,5,12,0)');
  g.globalAlpha = a; g.fillStyle = bg; g.fillRect(0, 180, W, 290);
  g.fillStyle = '#d8c28e'; g.font = '500 26px Cinzel'; spaced(EP.title.toUpperCase(), W / 2, 248, 6);
  g.font = '700 34px Cinzel'; g.fillStyle = GOLD; spaced(`${L.part} ${EP.n}/${EP.N}`, W / 2, 302, 10);
  ornament(W / 2, 340, 200 * (.4 + .6 * a), a);
  g.font = 'italic 500 54px "Cormorant Garamond"'; g.fillStyle = CREAM; shadowText(EP.epTitle, W / 2, 398 - (1 - a) * 8, 18);
  g.restore();
}
function recap(t) {
  const T = EP.T; if (!EP.recap || T.recapB <= T.recapA) return;
  const a = ss(seg(t, T.recapA, T.recapA + .35)) * (1 - ss(seg(t, T.recapB - .35, T.recapB)));
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 500 44px "Cormorant Garamond"';
  const lines = wrap(EP.recap, 880), y = 1330;
  const sh = g.createLinearGradient(0, y - 110, 0, y + lines.length * 56 + 40); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.5, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.fillRect(0, y - 110, W, lines.length * 56 + 150);
  g.font = '500 24px Cinzel'; g.fillStyle = GOLD; spaced(L.prev.toUpperCase(), W / 2, y - 52, 6);
  g.font = 'italic 500 44px "Cormorant Garamond"'; g.fillStyle = CREAM; lines.forEach((s, i) => shadowText(s, W / 2, y + i * 56));
  g.restore();
}
function dialog(t, v) {
  const a = ss(seg(t, v.a, v.a + .25)) * (1 - ss(seg(t, v.b - .3, v.b)));
  if (a <= 0) return;
  const bw = 960, x = (W - bw) / 2;
  g.save(); g.font = '500 46px "Cormorant Garamond"';
  const lines = wrap(v.text, bw - 130), bh = Math.max(190, 96 + lines.length * 58), y = 1540 - bh + (1 - a) * 14;
  g.globalAlpha = a;
  const bgr = g.createLinearGradient(0, y, 0, y + bh); bgr.addColorStop(0, 'rgba(14,18,34,.88)'); bgr.addColorStop(1, 'rgba(6,8,18,.92)');
  g.fillStyle = bgr; g.fillRect(x, y, bw, bh);
  g.strokeStyle = 'rgba(214,190,130,.9)'; g.lineWidth = 2; g.strokeRect(x + .5, y + .5, bw - 1, bh - 1);
  g.strokeStyle = 'rgba(214,190,130,.35)'; g.lineWidth = 1; g.strokeRect(x + 7.5, y + 7.5, bw - 15, bh - 15);
  for (const [cx, cy] of [[x, y], [x + bw, y], [x, y + bh], [x + bw, y + bh]]) { g.fillStyle = GOLD; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 7, cy); g.fill(); }
  g.font = '600 34px "Cormorant Garamond"'; const nw = g.measureText(v.name).width + 56;
  g.fillStyle = 'rgba(10,12,24,.96)'; g.fillRect(x + 34, y - 26, nw, 50); g.strokeStyle = 'rgba(214,190,130,.9)'; g.lineWidth = 1.5; g.strokeRect(x + 34.5, y - 25.5, nw - 1, 49);
  g.fillStyle = '#e8d5a4'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(v.name, x + 62, y - 1);
  g.font = '500 46px "Cormorant Garamond"'; g.fillStyle = CREAM;
  const n = v.text.length, shown = Math.floor(n * clamp((t - v.a + .05) / (v.d * .9)));
  let k = shown; lines.forEach((s, i) => { g.fillText(s.slice(0, Math.max(0, k)), x + 64, y + 72 + i * 58); k -= s.length + 1; });
  if (shown >= n && Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = GOLD; const tx = x + bw - 50, ty = y + bh - 34; g.beginPath(); g.moveTo(tx - 9, ty - 5); g.lineTo(tx + 9, ty - 5); g.lineTo(tx, ty + 6); g.fill(); }
  g.restore();
}
function narration(t, v) {
  const a = ss(seg(t, v.a - .1, v.a + .25)) * (1 - ss(seg(t, v.b - .35, v.b)));
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 500 52px "Cormorant Garamond"';
  const lines = wrap(v.text, 900), y = 1440 - (lines.length - 1) * 64;
  const sh = g.createLinearGradient(0, y - 90, 0, y + lines.length * 64 + 30); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.5, 'rgba(0,0,0,.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.fillRect(0, y - 90, W, lines.length * 64 + 120);
  g.fillStyle = '#f6f0e2'; lines.forEach((s, i) => shadowText(s, W / 2, y + i * 64, 10));
  g.restore();
}
function endCard(t) {
  const T = EP.T, a = ss(seg(t, T.endA, T.endA + .8));
  if (a <= 0) return;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = `rgba(3,4,10,${.62 * a})`; g.fillRect(0, 0, W, H);
  g.globalAlpha = a; g.font = 'italic 500 56px "Cormorant Garamond"'; g.fillStyle = CREAM;
  const lines = wrap(EP.cliffhanger || '', 900); lines.forEach((s, i) => shadowText(s, W / 2, 700 + i * 70 - (lines.length - 1) * 35));
  const b = ss(seg(t, T.endA + .9, T.endA + 1.7)); g.globalAlpha = b;
  g.font = '700 60px Cinzel';
  const gr = g.createLinearGradient(0, 880, 0, 960); gr.addColorStop(0, '#fff3cf'); gr.addColorStop(.55, '#e2c27c'); gr.addColorStop(1, '#a8803e');
  g.fillStyle = gr; g.save(); g.shadowColor = 'rgba(255,200,120,.45)'; g.shadowBlur = 30; spaced(EP.final ? L.end : L.cont, W / 2, 920, 10); g.restore();
  ornament(W / 2, 990, 260 * (.3 + .7 * b), b);
  if (!EP.final && EP.nextTitle) { g.globalAlpha = ss(seg(t, T.endA + 1.6, T.endA + 2.3)); g.font = 'italic 500 44px "Cormorant Garamond"'; g.fillStyle = '#e8dcc0'; g.fillText(`${L.next} ${EP.n + 1} · ${EP.nextTitle}`, W / 2, 1060); }
  g.restore();
}
function fades(t, shot) {
  let a = 1 - ss(seg(t, 0, .45));
  a = Math.max(a, ss(seg(t, EP.dur - .7, EP.dur)));
  for (let i = 1; i < EP.shots.length; i++) { const p = EP.shots[i - 1], s = EP.shots[i]; if (p.set === s.set) continue; const c = s.a; if (t > c - .3 && t < c) a = Math.max(a, ss((t - (c - .3)) / .3)); if (t >= c && t < c + .35) a = Math.max(a, 1 - ss((t - c) / .35)); }
  if (a > 0) { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, W, H); }
}
export function drawOverlay(t, shot) {
  g.clearRect(0, 0, W, H);
  hook(t); chapter(t); recap(t);
  for (const v of EP.lines) { if (t < v.a - .2 || t > v.b + .1) continue; if (v.who === 'narrator') narration(t, v); else dialog(t, v); }
  endCard(t);
  fades(t, shot);
}
