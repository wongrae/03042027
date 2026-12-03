// THROWAWAY prototype: the Enter heart as a glass lens that carries the hero in and grows over
// the screen, after the reference recording. Takes over the Enter press; not production code
// (no fallbacks, reduced motion or resize handling).
import { rippleAt, IDLE_RIPPLE, heartFit, heartDistance, SHINE, WRAP_BAND_PX, WRAP_PX, RIM_SATURATION } from '/js/glass.js';
import { windowEndScale } from '/js/intro.js';

const query = new URLSearchParams(location.search);
const slow = Math.max(1, Number(query.get('slow')) || 1);
// how strongly the lens bends the home page: 1 = as set here; try ?warp=0.5 (gentler) or ?warp=0 (none)
const warp = Math.max(0, Number(query.get('warp') ?? 1) || 0);

// ---- timeline, ms from the press ----
// 1. the idle heartbeat's "lub-dub"; 2. from the top of the "dub", one smooth squeeze to smaller
// than it rests; 3. from there it only grows, until it covers the screen.
let PEAK = 260; // the top of the "dub"
for (let t = 261; t < 500; t++) if (rippleAt(t, IDLE_RIPPLE).scale > rippleAt(PEAK, IDLE_RIPPLE).scale) PEAK = t;
// how small the squeeze gets (1 = resting size); try ?squeeze=0.5 or ?squeeze=0.66 (earlier depths)
const SMALLEST = Math.min(1, Math.max(0.2, Number(new URLSearchParams(location.search).get('squeeze')) || 0.2));
const SQUEEZE_MS = 500; // longer than version A's 270: it has to push through something thick
const RESIST = 6; // how hard it resists: higher = more of the squeeze early, then a longer creep
const LOW = PEAK + SQUEEZE_MS; // the bottom of the squeeze
/**
 * How far through the squeeze (0..1) at fraction x of its time: it gathers way gently, then
 * is slowed more and more, as if pressing into a dense liquid (a heavily damped push).
 */
const viscous = (x) => (1 - (1 + RESIST * x) * Math.exp(-RESIST * x)) / (1 - (1 + RESIST) * Math.exp(-RESIST));
const GROW = [[150, 1.3], [300, 2.7], [500, 7], [660, null]]; // [ms after LOW, size]; null = past the corners
const after = (ms) => LOW + ms;
const T = {
  glassIn: [after(0), after(130)], // the lens (with the hero in it) fades in over the button, as it opens
  tint: [after(0), after(370)], // the rose clears
  focus: [after(70), after(460)], // the hero comes into focus
  zoom: [[after(0), 1.3], [after(510), 1.12], [after(850), 1]], // the hero inside, magnified, settling
  edge: [[after(410), 0], [after(610), 1], [after(850), 0]], // distortion sliding off the screen's edges
  rim: [after(610), after(800)], // the edge and shadow go
  out: [after(850), after(1000)], // the canvas gives way to the real page
};

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const ramp = (t, [a, b]) => smooth((t - a) / (b - a));

/** A smooth curve through [t, value] points that never overshoots (monotone cubic). */
function curve(points) {
  const n = points.length;
  const d = points.slice(1).map(([t, v], i) => (v - points[i][1]) / (t - points[i][0]));
  const m = points.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    if (t >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (t > points[i + 1][0]) i++;
    const [t0, v0] = points[i];
    const [t1, v1] = points[i + 1];
    const h = t1 - t0;
    const x = (t - t0) / h;
    return v0 * (1 + 2 * x) * (1 - x) ** 2 + m[i] * h * x * (1 - x) ** 2 + v1 * x * x * (3 - 2 * x) + m[i + 1] * h * x * x * (x - 1);
  };
}

// ---- the heart's distance field, as a texture (button px; R,G exact, B,A smoothed for normals) ----
const N = 256;
const HALF = 90; // the field covers ±HALF button px around the box's middle
const RANGE = 64;
let field = null;
function distanceField(w, h) {
  return field ||= makeField(w, h);
}
function makeField(w, h) {
  const fit = heartFit(w, h);
  const exact = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 * HALF - HALF;
      const y = ((j + 0.5) / N) * 2 * HALF - HALF;
      exact[j * N + i] = heartDistance(w / 2 + x, h / 2 + y, fit);
    }
  }
  let soft = Float32Array.from(exact);
  for (let pass = 0; pass < 10; pass++) {
    const next = new Float32Array(N * N);
    const [dx, dy] = pass % 2 ? [0, 1] : [1, 0];
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        let sum = 0;
        for (let k = -11; k <= 11; k++) sum += soft[Math.min(N - 1, Math.max(0, j + k * dy)) * N + Math.min(N - 1, Math.max(0, i + k * dx))];
        next[j * N + i] = sum / 23;
      }
    }
    soft = next;
  }
  const out = new Uint8Array(N * N * 4);
  const put = (at, v) => {
    const u = Math.round(clamp((v + RANGE) / (2 * RANGE)) * 65535);
    out[at] = u >> 8;
    out[at + 1] = u & 255;
  };
  for (let i = 0; i < N * N; i++) { put(i * 4, exact[i]); put(i * 4 + 2, soft[i]); }
  return out;
}

const VERTEX = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;
const FRAGMENT = `
precision highp float;
uniform sampler2D u_sharp, u_blur, u_field;
uniform vec2 u_screen, u_centre, u_size; // CSS px; u_size = the heart's size
uniform float u_dpr, u_presence, u_tint, u_focus, u_zoom, u_edge, u_rimfade, u_warp;

vec2 texel(vec2 i) {
  vec4 c = texture2D(u_field, (clamp(i, 0.0, ${N - 1}.0) + 0.5) / ${N}.0) * 255.0;
  return vec2(c.r * 256.0 + c.g, c.b * 256.0 + c.a) / 65535.0 * ${2 * RANGE}.0 - ${RANGE}.0;
}
vec2 field(vec2 q) { // (exact, smoothed) distance at q button px from the middle
  vec2 g = (q + ${HALF}.0) / ${2 * HALF}.0 * ${N}.0 - 0.5;
  vec2 i = floor(g), f = g - i;
  vec2 d = mix(mix(texel(i), texel(i + vec2(1, 0)), f.x), mix(texel(i + vec2(0, 1)), texel(i + vec2(1, 1)), f.x), f.y);
  return d + max(0.0, length(q) - ${HALF - 4}.0);
}
vec2 inside(vec2 p) { return 1.0 - abs(1.0 - mod(p / u_screen, 2.0)); } // mirrored past the edges, not smeared
vec3 scene(vec2 p) { return texture2D(u_sharp, inside(p)).rgb; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, u_screen.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 q = (p - u_centre) / u_size;
  float grow = 0.5 * (u_size.x + u_size.y);
  float d = field(q).x * grow;
  if (d > 1.0) { // outside: the idle heart's soft rose shadow, a little below
    float below = field((p - vec2(0.0, 8.0) - u_centre) / u_size).x * grow;
    float a = 0.26 * u_presence * u_rimfade * (1.0 - smoothstep(-10.0, 12.0, below));
    gl_FragColor = vec4(vec3(0.66, 0.21, 0.39) * a, a);
    return;
  }
  vec2 e = vec2(2.5, 0.0);
  vec2 n = vec2(field(q + e.xy).y - field(q - e.xy).y, field(q + e.yx).y - field(q - e.yx).y);
  n = length(n) > 0.0001 ? normalize(n) : vec2(0.0);
  float rimW = min(170.0, 26.0 * pow(grow, 0.8)); // the thick edge of the lens
  float t = clamp(1.0 + d / rimW, 0.0, 1.0);
  // the lens: a wide band, deeper than the outline's own, where the page is strongly bent
  float lensW = min(0.55 * min(u_screen.x, u_screen.y), 44.0 * pow(grow, 0.85));
  float b = clamp(1.0 + d / lensW, 0.0, 1.0);
  // pulled from further in, so the page stretches toward the edge; past 0.4 of the band it
  // would fold over and double what it shows
  vec2 off = -n * lensW * min(0.4, 0.36 * u_warp) * pow(b, 2.4);
  // left on the screen's edges once the heart has gone past them
  vec2 v = p / u_screen * 2.0 - 1.0;
  vec2 border = v * v * v * v * v;
  off -= border * u_edge * min(u_screen.x, u_screen.y) * 0.08;
  // the idle heart's thin band along the outline, wrapping in colours from just outside it
  float w = clamp(1.0 + d / ${WRAP_BAND_PX}.0, 0.0, 1.0);
  w *= w * u_rimfade;
  off += n * ${WRAP_PX}.0 * w;
  // and the whole drop bulges, magnifying the middle, until the screen is covered
  float dome = clamp(-d / (45.0 * grow), 0.0, 1.0);
  float bulge = 1.0 + 0.18 * u_warp * u_rimfade * dome * dome;
  vec2 at = u_centre + (p - u_centre) / (u_zoom * bulge);
  float spread = min(0.12, 6.0 / max(1.0, length(off))); // colour fringes a few px wide at most
  vec3 sharp = vec3(scene(at + off * (1.0 + spread)).r, scene(at + off).g, scene(at + off * (1.0 - spread)).b);
  vec3 blurred = vec3(texture2D(u_blur, inside(at + off * (1.0 + spread))).r,
                      texture2D(u_blur, inside(at + off)).g,
                      texture2D(u_blur, inside(at + off * (1.0 - spread))).b);
  vec3 c = mix(sharp, blurred, max(1.0 - u_focus, 0.4 * t * t * t * t * u_rimfade));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(l), c, mix(1.0, ${RIM_SATURATION}, w)), 0.0, 1.0);
  float down = clamp(q.y / 100.0 + 0.5, 0.0, 1.0);
  c = mix(c, mix(vec3(1.0, 0.83, 0.88), vec3(1.0, 0.53, 0.68), down), u_tint * (1.0 - 0.4 * t) * (1.0 - w));
  // the edge highlight, as on the idle heart (glass.js): thin, and a lightened version of the
  // colour there rather than plain white; it stays about as thin however big the heart gets
  float edge = exp(d / (5.0 * clamp(sqrt(grow), 1.0, 1.4)));
  float glint = abs(dot(n, vec2(-0.7071, -0.7071)));
  vec3 light = mix(clamp(c * 1.35 + 0.08, 0.0, 1.0), vec3(1.0), 0.35);
  light = mix(light, vec3(1.0, 0.75, 0.83), 0.25); // a trace of rose, to show on plain backgrounds
  c = mix(c, light, clamp(u_rimfade * ${SHINE} * edge * (0.25 + 0.75 * glint * glint), 0.0, 1.0));
  // and its fine glint line (.intro-enter::before in base.css): brightest top-left and
  // bottom-right, the same width at every size
  float along = clamp(0.5 + (q.x / 116.0 + q.y / 108.0) * 0.5, 0.0, 1.0);
  float gleam = along < 0.35 ? mix(0.95, 0.15, along / 0.35) : along < 0.65 ? mix(0.15, 0.1, (along - 0.35) / 0.3) : mix(0.1, 0.8, (along - 0.65) / 0.35);
  c = mix(c, vec3(1.0), 0.55 * gleam * u_rimfade * clamp((d + 1.6) * u_dpr, 0.0, 1.0));
  float a = clamp(0.5 - d * u_dpr, 0.0, 1.0) * u_presence;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

/** The home page's first screen, drawn as it will look: the hero's video (or still) in place. */
function drawScene(W, H, dpr) {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(W * dpr), height: Math.round(H * dpr) });
  const g = canvas.getContext('2d');
  g.fillStyle = getComputedStyle(document.body).backgroundColor;
  g.fillRect(0, 0, canvas.width, canvas.height);
  const video = document.querySelector('.hero-stage > .scrub-video');
  const still = document.getElementById('hero-still');
  const el = video?.readyState >= 2 ? video : still || video;
  const box = el.getBoundingClientRect();
  const sw = el.videoWidth || el.naturalWidth;
  const sh = el.videoHeight || el.naturalHeight;
  const k = Math.max(box.width / sw, box.height / sh); // object-fit: cover
  const [cw, ch] = [box.width / k, box.height / k];
  const [px, py] = getComputedStyle(el).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
  g.drawImage(el, (sw - cw) * px, (sh - ch) * py, cw, ch, box.left * dpr, (box.top + scrollY) * dpr, box.width * dpr, box.height * dpr);
  return canvas;
}

/** A soft copy: shrunk by halves, then grown back by doubles. */
function blurred(source) {
  const step = (from, w, h) => {
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, 0, 0, c.width, c.height);
    return c;
  };
  let c = source;
  const sizes = [];
  for (let i = 0; i < 5; i++) { sizes.push([c.width, c.height]); c = step(c, c.width >> 1, c.height >> 1); }
  for (let i = 4; i >= 1; i--) c = step(c, ...sizes[i]);
  return c;
}

function setup(W, H, dpr) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.cssText = `position:fixed; left:0; top:0; width:${W}px; height:${H}px; z-index:200; pointer-events:none;`;
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true });
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (unit, name, filter, upload) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    upload();
    gl.uniform1i(gl.getUniformLocation(prog, name), unit);
  };
  const at = (name) => gl.getUniformLocation(prog, name);
  return { canvas, gl, texture, at };
}

function run() {
  const pressedAt = performance.now();
  dispatchEvent(new Event('proto-press')); // no more of the real intro's beats
  const intro = document.getElementById('intro');
  const heart = intro.querySelector('.intro-heart');
  const button = intro.querySelector('.intro-enter');
  const W = intro.clientWidth;
  const H = intro.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  scrollTo(0, 0);
  const rect = button.getBoundingClientRect();
  const [cx, cy] = [rect.left + rect.width / 2, rect.top + rect.height / 2];
  const [w, h] = [button.offsetWidth, button.offsetHeight];

  const { canvas, gl, texture, at } = setup(W, H, dpr);
  const sharp = drawScene(W, H, dpr);
  const image = (c) => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  texture(0, 'u_sharp', gl.LINEAR, image(sharp));
  texture(1, 'u_blur', gl.LINEAR, image(blurred(sharp)));
  texture(2, 'u_field', gl.NEAREST, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, distanceField(w, h)));
  gl.uniform2f(at('u_screen'), W, H);
  gl.uniform2f(at('u_centre'), cx, cy);
  gl.uniform1f(at('u_dpr'), dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  document.body.append(canvas);

  const end = windowEndScale({ w, h, cx, cy, W, H }) * 1.2;
  const peak = rippleAt(PEAK, IDLE_RIPPLE);
  const size = curve([[PEAK, peak.scale], [LOW, SMALLEST], ...GROW.map(([t, s]) => [after(t), s])].map(([t, s]) => [t, Math.log(s ?? end)]));
  /** The button's glass: the idle beat exactly, then its shaking dies away in the squeeze. */
  const beat = (t, s) => {
    if (t <= PEAK) return rippleAt(t, IDLE_RIPPLE);
    const calm = 1 - ramp(t, [PEAK, LOW]);
    return { ...peak, scale: s, wobble: peak.wobble * calm, wave: peak.wave * calm };
  };
  const zoom = curve(T.zoom);
  const edge = curve(T.edge);
  const pause = Math.round(performance.now() - pressedAt); // setting up, before anything moves
  let first = null;
  let previous = null;
  let worst = 0;
  const frame = (now) => {
    first ??= now;
    const t = (now - first) / slow;
    if (previous !== null) worst = Math.max(worst, now - previous);
    previous = now;
    const s = t <= PEAK ? rippleAt(t, IDLE_RIPPLE).scale
      : t < LOW ? peak.scale + (SMALLEST - peak.scale) * viscous((t - PEAK) / SQUEEZE_MS)
        : Math.exp(size(t));
    const presence = ramp(t, T.glassIn);
    const out = ramp(t, T.out);
    if (t <= after(130) && heart.isConnected) window.protoGlass?.show(beat(t, s));
    heart.style.transform = `scale(${s.toFixed(4)})`;
    heart.style.opacity = presence < 1 ? '1' : '0'; // stays solid under the lens as it fades in
    gl.uniform2f(at('u_size'), s, s);
    gl.uniform1f(at('u_presence'), presence);
    gl.uniform1f(at('u_tint'), 0.55 * (1 - ramp(t, T.tint)));
    gl.uniform1f(at('u_focus'), ramp(t, T.focus));
    gl.uniform1f(at('u_zoom'), zoom(t));
    gl.uniform1f(at('u_edge'), edge(t));
    gl.uniform1f(at('u_warp'), warp);
    gl.uniform1f(at('u_rimfade'), 1 - ramp(t, T.rim));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (t >= T.out[0] && intro.isConnected) { // the screen is covered: show the real page underneath
      document.documentElement.classList.remove('intro-open');
      document.querySelector('.page').inert = false;
      scrollTo(0, 0);
      intro.remove();
    }
    canvas.style.opacity = String(1 - out);
    if (t < T.out[1]) { requestAnimationFrame(frame); return; }
    canvas.remove();
    done(worst, pause);
  };
  requestAnimationFrame(frame);
}

/** A replay button, and how smooth it was (handy on a phone). */
function done(worst, pause) {
  const bar = document.createElement('button');
  bar.textContent = `Replay  ·  starts after ${pause} ms  ·  slowest frame ${Math.round(worst)} ms`;
  bar.style.cssText = 'position:fixed; left:12px; bottom:12px; z-index:300; padding:8px 12px; border:1px solid #999; border-radius:20px; background:#fff; font:12px system-ui;';
  bar.addEventListener('click', () => location.reload());
  document.body.append(bar);
}

setTimeout(() => {
  const button = document.querySelector('.intro-enter');
  if (button) distanceField(button.offsetWidth, button.offsetHeight);
}, 2500);

// Take the press before the real intro sees it.
let pressed = false;
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('.intro-enter')) return;
  e.stopImmediatePropagation();
  if (pressed) return;
  pressed = true;
  run();
}, true);
