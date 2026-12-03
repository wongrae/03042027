// The glass lens that carries the home page in when Enter is pressed (intro.js runs it).
//
// A full-screen WebGL canvas draws a thick glass heart over the intro. Inside it is a still
// copy of the home page's first screen, soft at first, bent toward the heart's edge and
// magnified in the middle, settling flat once the heart covers the screen. Outside the heart
// the canvas is clear, so the photos show as they are and never need redrawing.
//
// createLens() does the slow work (the heart's distance field, the graphics program) so it
// can be done before the press; start() copies the page and puts the canvas up.
import { heartFit, heartDistance, SHINE, WRAP_BAND_PX, WRAP_PX, RIM_SATURATION } from './glass.js';

export const LENS_CLASS = 'intro-lens';

// ---- Tuning ----
export const LENS_WARP = 1; // how strongly the lens bends the page (0 = not at all)
export const LENS_BULGE = 0.18; // how much the middle of the drop magnifies
export const LENS_TINT = 0; // tint of the glass as it starts to open (0 = clear, like the button)
export const LENS_MAX_SCALE = 1.5; // device-pixel cap for the drawing

// ---- Timeline: ms from the bottom of the heart's squeeze ----
export const LENS_IN = [0, 130]; // the lens fades in over the button
export const LENS_TINT_OUT = [0, 370]; // any tint clears
export const LENS_FOCUS = [70, 460]; // the page comes into focus
export const LENS_ZOOM = [[0, 1.3], [510, 1.12], [850, 1]]; // the page inside, magnified, settling
export const LENS_EDGE = [[410, 0], [610, 1], [850, 0]]; // bending sliding off the screen's edges
export const LENS_RIM_OUT = [610, 800]; // the heart's edge goes
export const LENS_FLATTEN = [660, 850]; // past the screen, the lens's bending settles flat
export const LENS_FADE = [850, 1000]; // the canvas gives way to the real page
export const LENS_COVERED_MS = LENS_FADE[0]; // the screen is covered and flat
export const LENS_END_MS = LENS_FADE[1]; // nothing left to draw

const clamp = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, [a, b]) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };

/** A smooth curve through [t, value] points that never overshoots them (monotone cubic). */
export function curve(points) {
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
    return v0 * (1 + 2 * x) * (1 - x) ** 2 + m[i] * h * x * (1 - x) ** 2
      + v1 * x * x * (3 - 2 * x) + m[i + 1] * h * x * x * (x - 1);
  };
}

const zoomAt = curve(LENS_ZOOM);
const edgeAt = curve(LENS_EDGE);

/** How the lens looks `since` ms after the bottom of the squeeze. */
export function lensAt(since) {
  return {
    presence: ramp(since, LENS_IN),
    tint: LENS_TINT * (1 - ramp(since, LENS_TINT_OUT)),
    focus: ramp(since, LENS_FOCUS),
    zoom: zoomAt(since),
    edge: edgeAt(since),
    rim: 1 - ramp(since, LENS_RIM_OUT),
    bend: 1 - ramp(since, LENS_FLATTEN),
    opacity: 1 - ramp(since, LENS_FADE), // of the whole canvas
  };
}

// ---- The heart's distance field ----
export const FIELD_SIZE = 256; // texels each way
export const FIELD_HALF_PX = 90; // it covers this far (button px) each way from the button's middle
export const FIELD_RANGE_PX = 64; // distances are stored from -this to +this
const SOFT_PASSES = 10; // smoothing for the bending's direction, so the heart's dip leaves no crease
const SOFT_RADIUS = 11;

/** One box blur along rows (`step` 1) or columns (`step` FIELD_SIZE), edges repeated. */
function boxBlur(src, step) {
  const N = FIELD_SIZE;
  const out = new Float32Array(N * N);
  const line = step === 1 ? N : 1;
  for (let l = 0; l < N; l++) {
    const base = l * line;
    const at = (i) => src[base + Math.min(N - 1, Math.max(0, i)) * step];
    let sum = 0;
    for (let k = -SOFT_RADIUS; k <= SOFT_RADIUS; k++) sum += at(k);
    for (let i = 0; i < N; i++) {
      out[base + i * step] = sum / (2 * SOFT_RADIUS + 1);
      sum += at(i + SOFT_RADIUS + 1) - at(i - SOFT_RADIUS);
    }
  }
  return out;
}

/**
 * Signed distances to the outline of a w × h button's heart (button px, negative inside), as
 * RGBA bytes: R,G the exact distance in 16 bits, B,A a smoothed copy.
 */
export function distanceField(w, h) {
  const N = FIELD_SIZE;
  const fit = heartFit(w, h);
  const exact = new Float32Array(N * N);
  const at = (i) => ((i + 0.5) / N) * 2 * FIELD_HALF_PX - FIELD_HALF_PX;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N / 2; i++) { // the heart is the same both sides
      const d = heartDistance(w / 2 + at(i), h / 2 + at(j), fit);
      exact[j * N + i] = d;
      exact[j * N + N - 1 - i] = d;
    }
  }
  let soft = exact;
  for (let pass = 0; pass < SOFT_PASSES; pass++) soft = boxBlur(soft, pass % 2 ? N : 1);
  const out = new Uint8Array(N * N * 4);
  const put = (i, v) => {
    const u = Math.round(clamp((v + FIELD_RANGE_PX) / (2 * FIELD_RANGE_PX)) * 65535);
    out[i] = u >> 8;
    out[i + 1] = u & 255;
  };
  for (let i = 0; i < N * N; i++) { put(i * 4, exact[i]); put(i * 4 + 2, soft[i]); }
  return out;
}

// ---- Drawing ----
const VERTEX = 'attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }';
const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`); // a float literal

const FRAGMENT = `
precision highp float;
uniform sampler2D u_sharp, u_blur, u_field;
uniform vec2 u_screen, u_centre; // CSS px
uniform float u_size, u_dpr, u_presence, u_tint, u_focus, u_zoom, u_edge, u_rim, u_bend;

vec2 texel(vec2 i) {
  vec4 c = texture2D(u_field, (clamp(i, 0.0, ${f(FIELD_SIZE - 1)}) + 0.5) / ${f(FIELD_SIZE)}) * 255.0;
  return vec2(c.r * 256.0 + c.g, c.b * 256.0 + c.a) / 65535.0 * ${f(2 * FIELD_RANGE_PX)} - ${f(FIELD_RANGE_PX)};
}
vec2 field(vec2 q) { // (exact, smoothed) distance at q button px from the middle
  vec2 g = (q + ${f(FIELD_HALF_PX)}) / ${f(2 * FIELD_HALF_PX)} * ${f(FIELD_SIZE)} - 0.5;
  vec2 i = floor(g), k = g - i;
  vec2 d = mix(mix(texel(i), texel(i + vec2(1, 0)), k.x), mix(texel(i + vec2(0, 1)), texel(i + vec2(1, 1)), k.x), k.y);
  return d + max(0.0, length(q) - ${f(FIELD_HALF_PX - 4)});
}
vec2 inside(vec2 p) { return 1.0 - abs(1.0 - mod(p / u_screen, 2.0)); } // mirrored past the edges, not smeared
vec3 scene(vec2 p) { return texture2D(u_sharp, inside(p)).rgb; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, u_screen.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 q = (p - u_centre) / u_size;
  float d = field(q).x * u_size;
  float a = clamp(0.5 - d * u_dpr, 0.0, 1.0) * u_presence;
  if (a <= 0.0) { gl_FragColor = vec4(0.0); return; } // clear outside the heart: no shadow or glow
  vec2 e = vec2(2.5, 0.0);
  vec2 n = vec2(field(q + e.xy).y - field(q - e.xy).y, field(q + e.yx).y - field(q - e.yx).y);
  n = length(n) > 0.0001 ? normalize(n) : vec2(0.0);
  float rimW = min(170.0, 26.0 * pow(u_size, 0.8)); // the thick edge of the lens
  float t = clamp(1.0 + d / rimW, 0.0, 1.0);
  // the lens: a wide band where the page is strongly bent, pulled from further in so it
  // stretches toward the edge (past 0.4 of the band it would fold over and double)
  float lensW = min(0.55 * min(u_screen.x, u_screen.y), 44.0 * pow(u_size, 0.85));
  float b = clamp(1.0 + d / lensW, 0.0, 1.0);
  vec2 off = -n * lensW * ${f(Math.min(0.4, 0.36 * LENS_WARP))} * pow(b, 2.4) * u_bend;
  // left on the screen's edges once the heart has gone past them
  vec2 v = p / u_screen * 2.0 - 1.0;
  off -= v * v * v * v * v * u_edge * min(u_screen.x, u_screen.y) * 0.08;
  // the idle heart's thin band along the outline, wrapping in colours from just outside it
  float w = clamp(1.0 + d / ${f(WRAP_BAND_PX)}, 0.0, 1.0);
  w *= w * u_rim;
  off += n * ${f(WRAP_PX)} * w;
  // and the whole drop bulges, magnifying the middle, until the screen is covered
  float dome = clamp(-d / (45.0 * u_size), 0.0, 1.0);
  float bulge = 1.0 + ${f(LENS_BULGE * LENS_WARP)} * u_rim * dome * dome;
  vec2 at = u_centre + (p - u_centre) / (u_zoom * bulge);
  float spread = min(0.12, 6.0 / max(1.0, length(off))); // colour fringes a few px wide at most
  vec3 sharp = vec3(scene(at + off * (1.0 + spread)).r, scene(at + off).g, scene(at + off * (1.0 - spread)).b);
  vec3 blurred = vec3(texture2D(u_blur, inside(at + off * (1.0 + spread))).r,
                      texture2D(u_blur, inside(at + off)).g,
                      texture2D(u_blur, inside(at + off * (1.0 - spread))).b);
  vec3 c = mix(sharp, blurred, max(1.0 - u_focus, 0.4 * t * t * t * t * u_rim));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(l), c, mix(1.0, ${f(RIM_SATURATION)}, w)), 0.0, 1.0);
  float down = clamp(q.y / 100.0 + 0.5, 0.0, 1.0);
  c = mix(c, mix(vec3(1.0, 0.83, 0.88), vec3(1.0, 0.53, 0.68), down), u_tint * (1.0 - 0.4 * t) * (1.0 - w));
  // the edge highlight, as on the idle heart (glass.js): thin, and a lightened version of the
  // colour there; it stays about as thin however big the heart gets
  float edge = exp(d / (5.0 * clamp(sqrt(u_size), 1.0, 1.4)));
  float glint = abs(dot(n, vec2(-0.7071, -0.7071)));
  vec3 light = mix(clamp(c * 1.35 + 0.08, 0.0, 1.0), vec3(1.0), 0.35);
  c = mix(c, light, clamp(u_rim * ${f(SHINE)} * edge * (0.25 + 0.75 * glint * glint), 0.0, 1.0));
  // and its fine glint line (.intro-enter::before in base.css): brightest top-left and bottom-right
  float along = clamp(0.5 + (q.x / 116.0 + q.y / 108.0) * 0.5, 0.0, 1.0);
  float gleam = along < 0.35 ? mix(0.95, 0.15, along / 0.35)
    : along < 0.65 ? mix(0.15, 0.1, (along - 0.35) / 0.3) : mix(0.1, 0.8, (along - 0.65) / 0.35);
  c = mix(c, vec3(1.0), 0.55 * gleam * u_rim * clamp((d + 1.6) * u_dpr, 0.0, 1.0));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

/**
 * Where an element showing a picture with object-fit: cover draws it: the part of the
 * picture (sx, sy, sw, sh) and where on the screen (x, y, w, h). `position` is the
 * element's computed object-position.
 */
export function coverCrop(box, naturalWidth, naturalHeight, position = '50% 50%') {
  const k = Math.max(box.width / naturalWidth, box.height / naturalHeight);
  const [sw, sh] = [box.width / k, box.height / k];
  const [px, py] = String(position).split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
  return {
    sx: (naturalWidth - sw) * px, sy: (naturalHeight - sh) * (py ?? 0.5), sw, sh,
    x: box.left, y: box.top, w: box.width, h: box.height,
  };
}

/** The home page's first screen as it will look: the hero (a video or an image) where it sits. */
function copyPage({ doc, win, hero, W, H, scale }) {
  const canvas = doc.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const g = canvas.getContext('2d');
  g.fillStyle = win.getComputedStyle?.(doc.body)?.backgroundColor || '#F3F3F5';
  g.fillRect(0, 0, canvas.width, canvas.height);
  const nw = hero.videoWidth || hero.naturalWidth;
  const nh = hero.videoHeight || hero.naturalHeight;
  const box = hero.getBoundingClientRect();
  if (!(nw > 0 && nh > 0 && box.width > 0 && box.height > 0)) throw new Error('no picture');
  const c = coverCrop(box, nw, nh, win.getComputedStyle?.(hero)?.objectPosition || '50% 50%');
  g.drawImage(hero, c.sx, c.sy, c.sw, c.sh, c.x * scale, c.y * scale, c.w * scale, c.h * scale);
  return canvas;
}

/** A soft copy: shrunk by halves, then grown back by doubles. */
function soften(doc, source) {
  const resize = (from, width, height) => {
    const c = doc.createElement('canvas');
    c.width = Math.max(1, width);
    c.height = Math.max(1, height);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, 0, 0, c.width, c.height);
    return c;
  };
  let c = source;
  const sizes = [];
  for (let i = 0; i < 5; i++) { sizes.push([c.width, c.height]); c = resize(c, c.width >> 1, c.height >> 1); }
  for (let i = 4; i >= 1; i--) c = resize(c, ...sizes[i]);
  return c;
}

/**
 * Builds the lens for a w × h button, or returns null if this browser can't draw it.
 * start({ hero, W, H, cx, cy }) copies the page and puts the canvas up (false if it can't);
 * draw(look, size) draws a lensAt() look with the heart `size` times the button's, or returns
 * false if the graphics were lost; remove() takes the canvas down; destroy() frees everything.
 */
export function createLens({ doc, win, w, h }) {
  let canvas = null;
  let gl = null;
  let at = null;
  let lost = false;
  const onLost = (e) => { e?.preventDefault?.(); lost = true; };
  const remove = () => canvas?.remove?.();
  const destroy = () => {
    remove();
    canvas?.removeEventListener?.('webglcontextlost', onLost);
    try { gl?.getExtension?.('WEBGL_lose_context')?.loseContext(); } catch { /* already gone */ }
    canvas = gl = null;
  };
  const textures = [];
  const upload = (unit, filter, ...image) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    textures[unit] ||= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (image.length === 1) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image[0]);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, image[0], image[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, image[2]);
  };

  try {
    canvas = doc.createElement('canvas');
    canvas.className = LENS_CLASS;
    canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext?.('webgl', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('no WebGL');
    canvas.addEventListener('webglcontextlost', onLost);
    const prog = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const s = gl.createShader(type);
      if (!s) throw new Error('no shader');
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'a_pos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`link: ${gl.getProgramInfoLog(prog)}`);
    gl.useProgram(prog);
    at = (name) => gl.getUniformLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    upload(2, gl.NEAREST, FIELD_SIZE, FIELD_SIZE, distanceField(w, h));
    ['u_sharp', 'u_blur', 'u_field'].forEach((name, unit) => gl.uniform1i(at(name), unit));
    // one tiny drawing now: some drivers leave the compiling until the first
    const blank = new Uint8Array([0, 0, 0, 0]);
    upload(0, gl.LINEAR, 1, 1, blank);
    upload(1, gl.LINEAR, 1, 1, blank);
    canvas.width = canvas.height = 1;
    gl.viewport(0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } catch {
    destroy();
    return null;
  }

  const broken = () => lost || !gl || gl.isContextLost?.();
  return {
    start({ hero, W, H, cx, cy }) {
      if (broken() || !hero) return false;
      try {
        const scale = Math.min(LENS_MAX_SCALE, win.devicePixelRatio >= 1 ? win.devicePixelRatio : 1);
        const sharp = copyPage({ doc, win, hero, W, H, scale });
        upload(0, gl.LINEAR, sharp);
        upload(1, gl.LINEAR, soften(doc, sharp));
        canvas.width = sharp.width;
        canvas.height = sharp.height;
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(at('u_screen'), W, H);
        gl.uniform2f(at('u_centre'), cx, cy);
        gl.uniform1f(at('u_dpr'), scale);
        gl.uniform1f(at('u_presence'), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3); // clear, until the lens fades in
        doc.body.append(canvas);
        return !broken();
      } catch {
        return false;
      }
    },
    draw(look, size) {
      if (broken()) return false;
      gl.uniform1f(at('u_size'), size);
      for (const name of ['presence', 'tint', 'focus', 'zoom', 'edge', 'rim', 'bend']) gl.uniform1f(at(`u_${name}`), look[name]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.style.opacity = String(look.opacity);
      return !broken();
    },
    remove,
    destroy,
  };
}
