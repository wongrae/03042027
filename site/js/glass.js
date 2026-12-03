// "Liquid glass" for the intro's Enter button: the photos behind it, blurred,
// richer and bent around its rounded edges like a lens.
//
// Browsers can't bend what is behind an element in a way Safari supports, so we
// draw it ourselves. The photo field reports where it has just drawn each photo
// (its onRender callback); we paint the photos that overlap the button, plus a
// margin for the bent and blurred samples, onto a small off-screen 2D canvas,
// upload that as one texture, blur it smoothly in WebGL (across, then down), and a
// last WebGL pass draws the glass into a <canvas> inside the button, under its
// label. Nothing is drawn while the photos are still.
//
// The CSS glass (.intro-enter in base.css) is the base look. GLASS_CLASS is added
// to the button only after the first successful draw, and it switches the CSS
// blur and tint off. If anything fails (no WebGL, a shader error, a lost context),
// or the visitor asks for reduced transparency, or the address has ?glass=css,
// the class is absent and the CSS glass shows instead.

// ---- Tuning (px are CSS pixels) ----
export const RIM_PX = 20; // width of the bending band along the edge
export const BEND_PX = 16; // how far the picture is pulled in at the very edge
export const BLUR_PX = 6; // blur strength (Gaussian sigma)
export const RIM_CLEAR = 0.6; // how much of the unblurred picture shows at the rim, so the bending shows
// The thick edge: a thin band that wraps the colours from further around the button
// along the outline, as on iPhone.
export const WRAP_BAND_PX = 7; // width of the band
export const WRAP_PX = 28; // how far out it reaches for colour
export const SATURATION = 1.9; // 1 = unchanged colour
export const RIM_SATURATION = 2.6; // colour strength in the wrap band
export const BRIGHTNESS = 1.06;
// The heart's colour: a rose tint, pale blush at the top deepening to a candy pink at
// the tip, mixed in by TINT (less toward the rim, so the clear edge and its wrapped
// colours show). Light enough that the photos stay visible through it, like the pill.
export const TINT = 0.42;
export const TINT_COLOR = '#FFD3E1'; // top
export const TINT_DEEP = '#FF86AE'; // tip
export const SHINE = 0.75; // strength of the edge highlights (tinted by the colours at the rim)
export const HEART_ROUND = 0.06; // how much the whole heart is grown outward, softening it
export const HEART_DIP = 0.08; // how round the dip at the top is, like an apple's: its curve's radius (0 = a sharp notch)
export const HEART_TIP = 0.11; // how round the tip at the bottom is: its curve's radius, before HEART_ROUND
export const HEART_DEPTH = 0.03; // how deep the dip is: the lobes sit this much further apart, and smaller by as much (0 = the classic heart's)
export const HEART_FULL = 0.62; // how full the lower half is: how much its sides curve out on the way to the tip (0 = straight)
export const MAX_SCALE = 2; // device-pixel cap for the drawing
// ---- The arrival: the heart appears, beats twice ("lub-dub, lub-dub") and settles ----
export const RIPPLE_MS = 2000; // all at rest by then
export const POP_FROM = 0.25; // size it grows from (1 = resting size)
export const GROW_MS = 260; // time to grow to resting size
// Each beat: when it starts (ms) and how much bigger the heart gets at its peak. In each pair
// the first thump is the strong one.
export const BEATS = [
  { at: 240, size: 0.17 }, { at: 500, size: 0.1 },
  { at: 1100, size: 0.15 }, { at: 1360, size: 0.09 },
];
export const BEAT_ATTACK_MS = 75; // how quickly a beat swells to its peak
export const WOBBLE_PX = 3.5; // how far each strong beat shakes the outline
export const WOBBLE_DECAY_MS = 200;
export const WOBBLE_PERIOD_MS = 330;
export const WAVE_PX = 7; // how far the waves from each strong beat bend the picture
export const WAVE_LENGTH_PX = 30; // from one ring to the next
export const WAVE_PERIOD_MS = 420; // time for a ring to move on to the next one's place
// The two kinds of ripple: how long until at rest, its beats, how strong the beating is
// (scales the swelling, wobble and waves), and whether the heart grows in first.
export const ARRIVAL_RIPPLE = { ms: RIPPLE_MS, beats: BEATS, strength: 1, grow: true };
// While waiting on the intro: one soft "lub-dub" in place (intro.js says how often).
export const IDLE_RIPPLE = { ms: 1200, beats: [{ at: 0, size: 0.17 }, { at: 260, size: 0.1 }], strength: 0.5, grow: false };
// On pressing Enter: a fresh "lub-dub" in place. Where the heart-shaped window can be drawn it
// takes over during the "dub" (intro.js); otherwise the beat plays out over `ms`, then the fade.
export const PRESS_RIPPLE = { ms: 600, beats: IDLE_RIPPLE.beats, strength: IDLE_RIPPLE.strength, grow: false };
// The glass canvas reaches this far past the button on every side, so the wobble isn't cut off.
export const CANVAS_PAD_PX = 14; // matches .intro-enter-glass in base.css
export const RIPPLE_CLASS = 'rippling';
// Room around the button for samples pulled in by the bend or wrap and spread by the blur.
export const PATCH_MARGIN_PX = CANVAS_PAD_PX + BEND_PX + WRAP_PX + 3 * BLUR_PX + 2; // both pull at the very edge

export const GLASS_CLASS = 'glass-live';
const BLUR_TAPS = 12; // each side of the centre, spanning 3 sigma
const FALLBACK_BG = '#F3F3F5';
// Keeps the 2D canvases in ordinary memory, together: Chrome would otherwise put some
// on the graphics chip, and copying between the two kinds stalls every frame.
const SOFTWARE_2D = { willReadFrequently: true };

/** Where to read pixels for the button: its box grown by `margin` on every side. */
export function glassPatch(box, margin = PATCH_MARGIN_PX) {
  const m = Math.max(0, margin || 0);
  return { x: box.x - m, y: box.y - m, w: box.w + 2 * m, h: box.h + 2 * m };
}

/**
 * The reported photos (see initPhotoField's onRender: centre x, y, width w,
 * height h, layer z) that overlap the patch, bottom first (in drawing order).
 */
export function photosUnder(photos, patch) {
  if (!Array.isArray(photos)) return [];
  return photos
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p && p.w > 0 && p.h > 0
      && p.x + p.w / 2 > patch.x && p.x - p.w / 2 < patch.x + patch.w
      && p.y + p.h / 2 > patch.y && p.y - p.h / 2 < patch.y + patch.h)
    .sort((a, b) => (a.p.z || 0) - (b.p.z || 0) || a.i - b.i)
    .map(({ p }) => p);
}

/** Whether to try the bending glass (it can still fail later, falling back to CSS). */
export function wantsGlass({ search = '', reducedTransparency = false } = {}) {
  if (reducedTransparency) return false;
  try {
    return new URLSearchParams(search).get('glass') !== 'css';
  } catch {
    return true;
  }
}

/** Drawing scale for a device pixel ratio, capped at MAX_SCALE. */
export function glassScale(dpr) {
  return Math.min(MAX_SCALE, dpr >= 1 && Number.isFinite(dpr) ? dpr : 1);
}

/**
 * The ripple `t` ms after it starts: the heart's size (1 = resting), how far its outline
 * wobbles and its surface waves bend (px), and their phases (radians). `kind` is
 * ARRIVAL_RIPPLE or IDLE_RIPPLE. If it grows, it does so first; each beat swells quickly,
 * relaxes more slowly and sends a shake through the glass. Exactly at rest from kind.ms.
 */
export function rippleAt(t, kind = ARRIVAL_RIPPLE) {
  const { ms, beats, strength, grow } = kind;
  const rest = { scale: 1, wobble: 0, wobblePhase: 0, wave: 0, wavePhase: 0, done: true };
  if (!(t < ms)) return rest;
  const at = Math.max(0, t);
  // eases everything to exactly nothing over the last 15%
  const x = Math.min(1, Math.max(0, (at / ms - 0.85) / 0.15));
  const fade = strength * (1 - x * x * (3 - 2 * x));
  const turn = (period) => (2 * Math.PI * at) / period;
  const grown = grow ? 1 - (1 - POP_FROM) * (1 - Math.min(1, at / GROW_MS)) ** 3 : 1;
  const strongest = Math.max(...beats.map((b) => b.size));
  let swell = 0;
  let shake = 0;
  for (const beat of beats) {
    const since = at - beat.at;
    if (since <= 0) continue;
    const k = since / BEAT_ATTACK_MS;
    swell += beat.size * (k * Math.exp(1 - k)) ** 2; // 1 × size at its peak
    shake += (beat.size / strongest) ** 2 * Math.min(1, since / 60) * Math.exp(-since / WOBBLE_DECAY_MS);
  }
  return {
    scale: grown * (1 + swell * fade),
    wobble: WOBBLE_PX * Math.min(1, shake) * fade,
    wobblePhase: turn(WOBBLE_PERIOD_MS),
    wave: WAVE_PX * Math.min(1, shake) * fade,
    wavePhase: turn(WAVE_PERIOD_MS),
    done: false,
  };
}

// ---- The heart ----
// In "heart units", y up, the tip at the bottom near (0, 0). Each half of the outline is
// four circular arcs, each running smoothly into the next:
//   - the lobe: centred at (±0.25, 0.75), radius √2/4 + HEART_ROUND (Inigo Quilez's heart),
//     moved out by HEART_DEPTH and made smaller by as much, so they meet lower down, for a
//     deeper dip, while the heart keeps its width;
//   - the side: an arc of a large circle that touches the lobe from outside it and runs
//     down toward the tip. The fuller the heart (HEART_FULL), the smaller that circle and
//     the more the side curves out (0 = straight, as in the classic heart);
//   - the tip: a small circle of radius HEART_TIP + HEART_ROUND inside both sides;
//   - the dip: a small circle of radius HEART_DIP sitting on both lobes, so the dip
//     between them is a round curve, like the top of an apple.
// The distance to the outline is exact: the nearest of the arcs (or of their ends).
const LOBE_X = 0.25;
const LOBE_Y = 0.75;
const LOBE_R = Math.SQRT2 / 4;

/** The heart's arcs for these settings: centres, radii and the points where they meet (right half). */
function heartShape(round, dip, tip, full, depth) {
  const LX = LOBE_X + depth, LR = LOBE_R - depth;
  const R = LR + round;
  // The side's circle passes through the classic heart's tip (0, 0) before growing, and touches
  // the lobe: |C − L| = r − LOBE_R with r = |C|. Its centre is up and to the left, on the 45°
  // line from the tip; a straight side would have it infinitely far.
  const far = 0.6 + 12 * (1 - full) ** 3;
  const cx = -far * Math.SQRT1_2;
  const gap = (cy) => Math.hypot(cx - LX, cy - LOBE_Y) - (Math.hypot(cx, cy) - LR);
  let lo = LOBE_Y, hi = 100;
  for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (gap(m) > 0) lo = m; else hi = m; }
  const cy = (lo + hi) / 2;
  const S = Math.hypot(cx, cy) + round; // grown with the lobe, still touching it
  const toward = (a, b, r) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * r) / d, a[1] + ((b[1] - a[1]) * r) / d]; };
  const T = toward([cx, cy], [LX, LOBE_Y], S); // side meets lobe
  // the tip's circle, on the centre line, inside the side's circle: |C − F| = S − f
  const f = tip + round;
  const fy = cy - Math.sqrt((S - f) ** 2 - cx * cx);
  const P = toward([cx, cy], [0, fy], S); // tip meets side
  // the dip's circle, on the centre line, outside the lobe: |D − L| = R + d
  const dy = LOBE_Y + Math.sqrt((R + dip) ** 2 - LX * LX);
  const Q = toward([LX, LOBE_Y], [0, dy], R); // lobe meets dip
  return { LX, R, side: [cx, cy, S], T, tipC: [0, fy, f], P, dipC: [0, dy, dip], Q, bottom: fy - f, top: LOBE_Y + R, halfW: LX + R };
}

/** Distance from (x, y) to the arc of circle (cx, cy, r) from point A to point B, anticlockwise. */
function arcDistance(x, y, cx, cy, r, A, B) {
  const ang = (px, py) => Math.atan2(py - cy, px - cx);
  const tau = 2 * Math.PI;
  const a0 = ang(A[0], A[1]);
  const span = (((ang(B[0], B[1]) - a0) % tau) + tau) % tau;
  const at = (((ang(x, y) - a0) % tau) + tau) % tau;
  if (at <= span) return Math.abs(Math.hypot(x - cx, y - cy) - r);
  return Math.min(Math.hypot(x - A[0], y - A[1]), Math.hypot(x - B[0], y - B[1]));
}

/** Signed distance (heart units; negative inside) at (x, y), heart units, y up. */
function heartSDF(x, y, h) {
  const px = Math.abs(x);
  const [cx, cy, S] = h.side;
  const [, fy, f] = h.tipC;
  const [, dy, d] = h.dipC;
  const { T, P, Q } = h;
  // nearest arc: tip (P' to P, round the bottom), side (P to T), lobe (T over the top to Q), dip (Q to Q', clockwise)
  const dist = Math.min(
    arcDistance(px, y, 0, fy, f, [-P[0], P[1]], P),
    arcDistance(px, y, cx, cy, S, P, T),
    arcDistance(px, y, h.LX, LOBE_Y, h.R, T, Q),
    arcDistance(px, y, 0, dy, d, [-Q[0], Q[1]], Q) // a clockwise arc is the anticlockwise one the other way
  );
  // inside or out
  let inside;
  if (y < P[1]) inside = Math.hypot(px, y - fy) <= f;
  else if (px <= Q[0] && y >= LOBE_Y) inside = Math.hypot(px, y - dy) >= d && y <= dy;
  else {
    const inLobe = Math.hypot(px - h.LX, y - LOBE_Y) <= h.R || Math.hypot(px + h.LX, y - LOBE_Y) <= h.R;
    // the body: inside the side's circle, on the tip's side of the line from its centre through the lobe's
    const ux = h.LX - cx, uy = LOBE_Y - cy;
    const tipSide = ux * (y - cy) - uy * (px - cx) <= 0;
    inside = inLobe || (tipSide && Math.hypot(px - cx, y - cy) <= S);
  }
  return inside ? -dist : dist;
}

/** The heart's extent (heart units): half width, top and bottom. */
function heartExtent(h) {
  return { halfW: h.halfW, top: h.top, bottom: h.bottom };
}

/** How the heart fits a w × h box (px), 1px in from its edges: px per unit and the box position of the unit origin. */
export function heartFit(w, h, round = HEART_ROUND, dip = HEART_DIP, tip = HEART_TIP, full = HEART_FULL, depth = HEART_DEPTH) {
  const shape = heartShape(round, dip, tip, full, depth);
  const { halfW, top, bottom } = heartExtent(shape);
  const s = Math.max(0, Math.min((w - 2) / (2 * halfW), (h - 2) / (top - bottom)));
  // centred: the unit origin sits this far down the box
  const oy = h / 2 + ((top + bottom) / 2) * s;
  return { s, ox: w / 2, oy, shape };
}

/** Signed distance (px; negative inside) from a point in the box (px, y down) to the heart's outline. */
export function heartDistance(x, y, fit) {
  return heartSDF((x - fit.ox) / fit.s, (fit.oy - y) / fit.s, fit.shape) * fit.s;
}

/** The heart's outline in a w × h box, as an SVG path (px, y down), for CSS clip-path and SVG backgrounds. */
export function heartPath(w, h, round = HEART_ROUND, dip = HEART_DIP, tip = HEART_TIP, full = HEART_FULL, depth = HEART_DEPTH) {
  const fit = heartFit(w, h, round, dip, tip, full, depth);
  // Find the outline along rays from a point inside, densely, clockwise from the top...
  const cx = w / 2, cy = h * 0.45;
  const dense = [];
  for (let i = 0; i < 1440; i++) {
    const t = (i / 1440) * 2 * Math.PI;
    const dx = Math.sin(t), dy = -Math.cos(t);
    let lo = 0, hi = Math.hypot(w, h);
    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;
      if (heartDistance(cx + dx * m, cy + dy * m, fit) < 0) lo = m; else hi = m;
    }
    dense.push([cx + dx * lo, cy + dy * lo]);
  }
  // ...then keep only the points needed to stay within 0.02px of it (Douglas–Peucker).
  const keep = new Uint8Array(dense.length + 1);
  const ring = [...dense, dense[0]];
  keep[0] = keep[ring.length - 1] = 1;
  const simplify = (i0, i1) => {
    const [x0, y0] = ring[i0], [x1, y1] = ring[i1];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    let worst = 0, at = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const e = Math.abs((x1 - x0) * (y0 - ring[i][1]) - (x0 - ring[i][0]) * (y1 - y0)) / len;
      if (e > worst) { worst = e; at = i; }
    }
    if (worst > 0.02) { keep[at] = 1; simplify(i0, at); simplify(at, i1); }
  };
  simplify(0, 720);
  simplify(720, ring.length - 1);
  keep[720] = 1;
  const pts = dense.filter((_, i) => keep[i]);
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('') + 'Z';
}

/** The button's box in px of the section: centre from the screen, size before any press animation. */
export function buttonBox(buttonRect, sectionRect, width, height) {
  const cx = buttonRect.left + buttonRect.width / 2 - sectionRect.left;
  const cy = buttonRect.top + buttonRect.height / 2 - sectionRect.top;
  const w = width > 0 ? width : buttonRect.width;
  const h = height > 0 ? height : buttonRect.height;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

// ---- WebGL ----

// The same precision in both shaders (uniforms they share must match): high where
// the phone supports it, so positions stay sub-pixel exact.
const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif`;

// Blur passes: texture coordinates straight through (rows keep their order).
const BLUR_VERTEX = `${PRECISION}
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

// One direction of a Gaussian blur: 2 × BLUR_TAPS + 1 taps, u_step apart, sigma = BLUR_TAPS / 3 taps.
const BLUR_FRAGMENT = `${PRECISION}
varying vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_step;
void main() {
  vec4 c = vec4(0.0);
  float total = 0.0;
  for (int i = -${BLUR_TAPS}; i <= ${BLUR_TAPS}; i++) {
    float x = float(i) / ${BLUR_TAPS / 3}.0;
    float w = exp(-0.5 * x * x);
    c += texture2D(u_src, v_uv + u_step * float(i)) * w;
    total += w;
  }
  gl_FragColor = c / total;
}`;

const LENS_VERTEX = `${PRECISION}
attribute vec2 a_pos;
uniform vec2 u_size;
uniform float u_pad;
varying vec2 v_pos;
void main() {
  // button px, top-left origin; the canvas reaches u_pad past the button on every side
  v_pos = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5) * (u_size + 2.0 * u_pad) - u_pad;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const LENS_FRAGMENT = `${PRECISION}
varying vec2 v_pos;
uniform sampler2D u_sharp;
uniform sampler2D u_blurred;
uniform vec2 u_size;   // button size
uniform vec2 u_margin; // patch margin around the button
uniform vec2 u_patch;  // patch size
uniform vec3 u_fit; // the heart in the button: px per heart unit, then the unit origin's x, y
uniform vec3 u_pink, u_pinkdeep;
uniform vec3 u_side; // the right side's circle: centre x, y and radius (heart units)
uniform vec3 u_tipc; // the tip's circle
uniform vec3 u_dipc; // the dip's circle
uniform vec2 u_T, u_P, u_Q; // where the side meets the lobe, the tip meets the side, the lobe meets the dip
uniform vec2 u_lobe; // the lobes' centre x and radius
uniform float u_rim, u_bend, u_clear, u_band, u_wrap, u_sat, u_rimsat, u_bright, u_tint, u_shine;
uniform float u_scale; // canvas pixels per CSS px
uniform float u_wobble, u_wobblephase, u_wave, u_wavephase; // the ripple (all 0 at rest)

// Distance to the arc of circle c (centre xy, radius z) from point a to point b, anticlockwise.
float arc(vec2 p, vec3 c, vec2 a, vec2 b) {
  float a0 = atan(a.y - c.y, a.x - c.x);
  float span = mod(atan(b.y - c.y, b.x - c.x) - a0, ${2 * Math.PI});
  float at = mod(atan(p.y - c.y, p.x - c.x) - a0, ${2 * Math.PI});
  if (at <= span) return abs(length(p - c.xy) - c.z);
  return min(length(p - a), length(p - b));
}
// Signed distance (px, negative inside) to the heart's outline: heartDistance() in JS.
float heart(vec2 pos) {
  vec2 p = vec2(abs(pos.x - u_fit.y), u_fit.z - pos.y) / u_fit.x;
  vec3 lobe = vec3(u_lobe.x, ${LOBE_Y}, u_lobe.y);
  vec2 P2 = vec2(-u_P.x, u_P.y), Q2 = vec2(-u_Q.x, u_Q.y);
  float dist = min(min(arc(p, u_tipc, P2, u_P), arc(p, u_side, u_P, u_T)),
                   min(arc(p, lobe, u_T, u_Q), arc(p, u_dipc, Q2, u_Q)));
  bool inside;
  if (p.y < u_P.y) {
    inside = length(p - u_tipc.xy) <= u_tipc.z;
  } else if (p.x <= u_Q.x && p.y >= ${LOBE_Y}) {
    inside = length(p - u_dipc.xy) >= u_dipc.z && p.y <= u_dipc.y;
  } else {
    bool inLobe = length(p - lobe.xy) <= lobe.z || length(p + vec2(lobe.x, -lobe.y)) <= lobe.z;
    vec2 u = lobe.xy - u_side.xy;
    bool tipSide = u.x * (p.y - u_side.y) - u.y * (p.x - u_side.x) <= 0.0;
    inside = inLobe || (tipSide && length(p - u_side.xy) <= u_side.z);
  }
  return (inside ? -dist : dist) * u_fit.x;
}
// The outline moving in and out around the middle while rippling.
float wobbled(vec2 pos) {
  vec2 v = pos - 0.5 * u_size;
  float a = atan(v.x, v.y + 0.0001);
  float bulge = 0.6 * sin(3.0 * a + u_wobblephase) + 0.4 * sin(2.0 * a - 1.3 * u_wobblephase);
  return heart(pos) - u_wobble * bulge;
}
void main() {
  vec2 q = v_pos;
  float d = wobbled(q);
  float cover = clamp(0.5 - d * u_scale, 0.0, 1.0);
  if (cover <= 0.0) discard;
  vec2 e = vec2(0.5, 0.0);
  vec2 n = vec2(wobbled(q + e.xy) - wobbled(q - e.xy), wobbled(q + e.yx) - wobbled(q - e.yx));
  n = length(n) > 0.0001 ? normalize(n) : vec2(0.0);
  // Lens: 0 in the middle, rising to 1 at the edge; the picture is pulled in from outside.
  float t = clamp(1.0 + d / u_rim, 0.0, 1.0);
  // The thick edge: 0 inside the band, 1 at the outline; it reaches much further out.
  float w = clamp(1.0 + d / u_band, 0.0, 1.0);
  w *= w;
  // surface waves: rings moving out from the middle, bending the picture as they go
  vec2 from = v_pos - 0.5 * u_size;
  float r = length(from);
  float ring = sin(r * ${(2 * Math.PI) / WAVE_LENGTH_PX} - u_wavephase);
  vec2 wave = r > 0.001 ? from / r * (u_wave * ring * min(1.0, r / 10.0)) : vec2(0.0);
  vec2 uv = (v_pos + n * (u_bend * t * t + u_wrap * w) + wave + u_margin) / u_patch;
  vec3 blurred = texture2D(u_blurred, uv).rgb;
  // toward the rim some of the sharp picture, so the bending shows; in the band smooth colour
  vec3 c = mix(blurred, texture2D(u_sharp, uv).rgb, u_clear * t * t * (1.0 - w));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(l), c, mix(u_sat, u_rimsat, w)) * u_bright, 0.0, 1.0);
  // rose tint, blush at the top deepening toward the tip; lighter toward the rim, none in the band
  float down = clamp(v_pos.y / u_size.y, 0.0, 1.0);
  c = mix(c, mix(u_pink, u_pinkdeep, down * down), u_tint * (1.0 - 0.45 * t) * (1.0 - w));
  // inner glow and the glint along the edge (top-left and bottom-right brightest),
  // in a lightened version of the colour there rather than plain white
  float edge = exp(d / 5.0);
  float glint = abs(dot(n, vec2(-0.7071, -0.7071)));
  vec3 light = mix(clamp(c * 1.35 + 0.08, 0.0, 1.0), vec3(1.0), 0.35);
  c = mix(c, light, clamp(u_shine * edge * (0.25 + 0.75 * glint * glint), 0.0, 1.0));
  c = clamp(c + ring * u_wave * 0.008 * smoothstep(4.0, 30.0, r), 0.0, 1.0); // crests catch the light
  gl_FragColor = vec4(c * cover, cover);
}`;

/** '#RRGGBB' as [r, g, b] from 0 to 1. */
export function rgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

function compile(gl, type, source) {
  const s = gl.createShader(type);
  if (!s) throw new Error('no shader');
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(s)}`);
  return s;
}

function program(gl, vertex, fragment) {
  const prog = gl.createProgram();
  if (!prog) throw new Error('no program');
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(prog, 0, 'a_pos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`link: ${gl.getProgramInfoLog(prog)}`);
  const at = (name) => gl.getUniformLocation(prog, name);
  return { prog, at };
}

function texture(gl) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

// A texture to draw into, with its framebuffer.
function target(gl) {
  const tex = texture(gl);
  const fb = gl.createFramebuffer();
  return { tex, fb, w: 0, h: 0 };
}

function setupGL(gl) {
  const blur = program(gl, BLUR_VERTEX, BLUR_FRAGMENT);
  const lens = program(gl, LENS_VERTEX, LENS_FRAGMENT);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(blur.prog);
  gl.uniform1i(blur.at('u_src'), 0);
  gl.useProgram(lens.prog);
  gl.uniform1i(lens.at('u_sharp'), 0);
  gl.uniform1i(lens.at('u_blurred'), 1);
  gl.uniform1f(lens.at('u_rim'), RIM_PX);
  gl.uniform1f(lens.at('u_bend'), BEND_PX);
  gl.uniform1f(lens.at('u_clear'), RIM_CLEAR);
  gl.uniform1f(lens.at('u_band'), WRAP_BAND_PX);
  gl.uniform1f(lens.at('u_wrap'), WRAP_PX);
  gl.uniform1f(lens.at('u_rimsat'), RIM_SATURATION);
  gl.uniform1f(lens.at('u_sat'), SATURATION);
  gl.uniform1f(lens.at('u_bright'), BRIGHTNESS);
  gl.uniform1f(lens.at('u_tint'), TINT);
  gl.uniform3f(lens.at('u_pink'), ...rgb(TINT_COLOR));
  gl.uniform3f(lens.at('u_pinkdeep'), ...rgb(TINT_DEEP));
  gl.uniform1f(lens.at('u_shine'), SHINE);
  gl.uniform1f(lens.at('u_pad'), CANVAS_PAD_PX);
  return { blur, lens, sharp: texture(gl), across: target(gl), down: target(gl) };
}

// Sizes a draw-into texture (one texel per CSS px of the patch) and checks it can be drawn into.
function sizeTarget(gl, t, w, h) {
  if (t.w === w && t.h === h) return;
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('cannot draw into a texture');
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  t.w = w;
  t.h = h;
}

/**
 * Starts the glass on `button`, which sits over `section` (the photo field). The canvas
 * goes in the button's parent, behind it, so the button's heart-shaped clip doesn't cut
 * off the wobble. Call update(photos) with each onRender report; ripple(kind) plays a
 * ripple, the arrival one by default (false if the glass isn't showing). hold() stops a
 * running ripple and returns how the heart was just then (a rippleAt() state); show(state)
 * draws it in a given state; destroy() removes it.
 * @param {{ button?: HTMLElement|null, section?: HTMLElement|null, win?: Window }} options
 * @returns {{ active: boolean, update: (photos: object[]) => void, ripple: (kind?: object) => boolean,
 *   hold: () => object, show: (state: object) => void, destroy: () => void }}
 */
export function initGlass({ button, section, win = globalThis.window } = {}) {
  const inactive = { active: false, update() {}, ripple: () => false, hold: () => rippleAt(Infinity), show() {}, destroy() {} };
  const host = button?.parentElement;
  if (!button || !host || !section || !win) return inactive;
  const reducedTransparency = !!win.matchMedia?.('(prefers-reduced-transparency: reduce)')?.matches;
  if (!wantsGlass({ search: win.location?.search || '', reducedTransparency })) return inactive;
  const doc = button.ownerDocument;

  let canvas = null;
  let gl = null;
  let ctx = null;
  let off = null;
  let gpu = null;
  let failed = false;
  let last = null; // the latest report
  let geom = null; // sizes and positions, until the next resize
  let ro = null;
  const waiting = new Set(); // images still loading
  let rip = rippleAt(Infinity); // the ripple as it is now
  let raf = 0;
  let rippleStart = null;
  let playing = ARRIVAL_RIPPLE;
  // Set by each photo report, cleared by each ripple frame. While the photos are moving
  // their reports draw the heart, so the ripple doesn't draw it a second time.
  let reported = false;
  // Each photo shrunk once, in halving steps, to about the size it is drawn at, so that
  // drawing it each frame scales it only a little (shrinking a big photo a lot in one
  // step skips pixels, which flickers as it moves).
  const shrunk = new WeakMap(); // img -> { w, source }
  const sourceFor = (img, w, scale) => {
    const want = Math.max(1, Math.round(w * scale));
    const hit = shrunk.get(img);
    if (hit && hit.w === want) return hit.source;
    let source = img;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    while (sw / 2 >= want) {
      const c = doc.createElement('canvas');
      c.width = Math.max(1, Math.round(sw / 2));
      c.height = Math.max(1, Math.round(sh / 2));
      const g = c.getContext('2d', SOFTWARE_2D);
      if (!g) break;
      g.drawImage(source, 0, 0, c.width, c.height);
      source = c;
      sw = c.width;
      sh = c.height;
    }
    shrunk.set(img, { w: want, source });
    return source;
  };

  const onLost = (e) => { e?.preventDefault?.(); fail(); };
  const onResize = () => { geom = null; redraw(); };

  function endRipple() {
    if (raf) win.cancelAnimationFrame(raf);
    raf = 0;
    rip = rippleAt(Infinity);
    host.classList.remove(RIPPLE_CLASS);
    host.style.transform = '';
  }
  function poseRipple(state) {
    rip = state;
    host.style.transform = `scale(${state.scale.toFixed(4)})`;
  }
  function showRipple(state) {
    poseRipple(state);
    draw(last);
  }
  function step(now) {
    raf = 0;
    if (failed) return;
    rippleStart ??= now; // from the first frame shown, e.g. after a hidden tab
    const state = rippleAt(now - rippleStart, playing);
    if (state.done) {
      endRipple();
      draw(last); // the resting heart
      return;
    }
    // Whichever of the two runs first in a frame, the heart is drawn once; if the photos'
    // report came first, this ripple state shows with their next one, a frame later.
    if (reported) poseRipple(state);
    else showRipple(state);
    reported = false;
    if (!failed) raf = win.requestAnimationFrame(step);
  }

  function teardown() {
    endRipple();
    button.classList.remove(GLASS_CLASS);
    win.removeEventListener?.('resize', onResize);
    ro?.disconnect?.();
    ro = null;
    for (const img of waiting) img.removeEventListener?.('load', redraw);
    waiting.clear();
    if (canvas) {
      canvas.removeEventListener?.('webglcontextlost', onLost);
      canvas.remove?.();
    }
    try { gl?.getExtension?.('WEBGL_lose_context')?.loseContext(); } catch { /* already gone */ }
    canvas = gl = ctx = off = null;
  }
  function fail() {
    failed = true;
    teardown();
  }

  try {
    canvas = doc.createElement('canvas');
    canvas.className = 'intro-enter-glass';
    canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext?.('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
      || canvas.getContext?.('experimental-webgl');
    if (!gl) throw new Error('no WebGL');
    off = doc.createElement('canvas');
    ctx = off.getContext?.('2d', SOFTWARE_2D);
    if (!ctx) throw new Error('no 2D canvas');
    gpu = setupGL(gl);
    canvas.addEventListener('webglcontextlost', onLost);
    host.prepend(canvas);
  } catch {
    fail();
    return inactive;
  }
  win.addEventListener?.('resize', onResize);
  if (typeof win.ResizeObserver === 'function') {
    ro = new win.ResizeObserver(onResize); // e.g. the label's font finishing loading
    ro.observe(button);
  }

  const measure = () => {
    const box = buttonBox(button.getBoundingClientRect(), section.getBoundingClientRect(), button.offsetWidth, button.offsetHeight);
    const scale = glassScale(win.devicePixelRatio);
    const patch = glassPatch(box);
    const cw = Math.max(1, Math.round((box.w + 2 * CANVAS_PAD_PX) * scale));
    const ch = Math.max(1, Math.round((box.h + 2 * CANVAS_PAD_PX) * scale));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    const ow = Math.max(1, Math.round(patch.w * scale));
    const oh = Math.max(1, Math.round(patch.h * scale));
    if (off.width !== ow) off.width = ow;
    if (off.height !== oh) off.height = oh;
    let bg = FALLBACK_BG;
    try {
      for (const el of [section, section.parentElement]) {
        const c = el && win.getComputedStyle?.(el)?.backgroundColor;
        if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) { bg = c; break; }
      }
    } catch { /* keep the fallback */ }
    // The blur runs at one texel per CSS px: plenty for a blurred picture.
    const bw = Math.max(1, Math.round(patch.w));
    const bh = Math.max(1, Math.round(patch.h));
    sizeTarget(gl, gpu.across, bw, bh);
    sizeTarget(gl, gpu.down, bw, bh);
    const { lens } = gpu;
    gl.useProgram(lens.prog);
    gl.uniform2f(lens.at('u_size'), box.w, box.h);
    gl.uniform1f(lens.at('u_scale'), scale);
    gl.uniform2f(lens.at('u_margin'), box.x - patch.x, box.y - patch.y);
    gl.uniform2f(lens.at('u_patch'), ow / scale, oh / scale); // the area the rounded texture covers
    const fit = heartFit(box.w, box.h);
    gl.uniform3f(lens.at('u_fit'), fit.s, fit.ox, fit.oy);
    const hs = fit.shape;
    gl.uniform3f(lens.at('u_side'), ...hs.side);
    gl.uniform3f(lens.at('u_tipc'), ...hs.tipC);
    gl.uniform3f(lens.at('u_dipc'), ...hs.dipC);
    gl.uniform2f(lens.at('u_T'), ...hs.T);
    gl.uniform2f(lens.at('u_P'), ...hs.P);
    gl.uniform2f(lens.at('u_Q'), ...hs.Q);
    gl.uniform2f(lens.at('u_lobe'), hs.LX, hs.R);
    // tap spacing (in texture coordinates) for a Gaussian of sigma BLUR_PX
    const tap = BLUR_PX / (BLUR_TAPS / 3);
    return { box, patch, bg, scale, cw, ch, bw, bh, stepX: tap / (ow / scale), stepY: tap / (oh / scale) };
  };

  function draw(photos) {
    if (failed || !photos) return;
    try {
      if (gl.isContextLost?.()) throw new Error('context lost');
      geom ||= measure();
      const { patch, bg, scale: k } = geom;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, off.width, off.height);
      ctx.setTransform(k, 0, 0, k, -patch.x * k, -patch.y * k);
      for (const p of photosUnder(photos, patch)) {
        if (!p.img?.complete || !(p.img.naturalWidth > 0)) {
          if (p.img && !waiting.has(p.img)) {
            waiting.add(p.img);
            p.img.addEventListener?.('load', redraw, { once: true });
          }
          continue;
        }
        ctx.drawImage(sourceFor(p.img, p.w, k), p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
      }
      const { blur, lens, sharp, across, down } = gpu;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sharp);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
      // 1. blur across, into `across`
      gl.useProgram(blur.prog);
      gl.viewport(0, 0, geom.bw, geom.bh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, across.fb);
      gl.uniform2f(blur.at('u_step'), geom.stepX, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // 2. blur that down, into `down`
      gl.bindTexture(gl.TEXTURE_2D, across.tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, down.fb);
      gl.uniform2f(blur.at('u_step'), 0, geom.stepY);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // 3. the glass, onto the button's canvas
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, geom.cw, geom.ch);
      gl.useProgram(lens.prog);
      gl.uniform1f(lens.at('u_wobble'), rip.wobble);
      gl.uniform1f(lens.at('u_wobblephase'), rip.wobblePhase);
      gl.uniform1f(lens.at('u_wave'), rip.wave);
      gl.uniform1f(lens.at('u_wavephase'), rip.wavePhase);
      gl.bindTexture(gl.TEXTURE_2D, sharp);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, down.tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (gl.getError?.() === gl.CONTEXT_LOST_WEBGL || gl.isContextLost?.()) throw new Error('context lost');
      button.classList.add(GLASS_CLASS);
    } catch {
      fail();
    }
  }
  function redraw() {
    for (const img of waiting) if (img.complete) waiting.delete(img);
    draw(last);
  }

  return {
    active: true,
    update(photos) {
      if (failed) return;
      last = photos;
      reported = true;
      draw(photos);
    },
    ripple(kind = ARRIVAL_RIPPLE) {
      if (failed || !button.classList.contains(GLASS_CLASS)) return false;
      endRipple();
      rippleStart = null;
      reported = false;
      playing = kind;
      // The static rim glint is hidden only for the big arrival wobble; hiding it for
      // each soft beat would make it blink.
      if (kind === ARRIVAL_RIPPLE) host.classList.add(RIPPLE_CLASS);
      showRipple(rippleAt(0, kind));
      if (failed) return false;
      raf = win.requestAnimationFrame(step);
      return true;
    },
    hold() {
      const now = rip;
      if (raf) win.cancelAnimationFrame(raf);
      raf = 0;
      host.classList.remove(RIPPLE_CLASS);
      return now;
    },
    show(state) {
      if (failed || !button.classList.contains(GLASS_CLASS)) return;
      showRipple(state);
    },
    destroy() {
      if (failed) return;
      failed = true;
      last = null;
      teardown();
    },
  };
}
