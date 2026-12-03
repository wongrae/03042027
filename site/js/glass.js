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
export const TINT = 0.16; // how much white is mixed in (keeps the label readable)
export const SHINE = 0.75; // strength of the edge highlights (tinted by the colours at the rim)
export const MAX_SCALE = 2; // device-pixel cap for the drawing
// Room around the button for samples pulled in by the bend or wrap and spread by the blur.
export const PATCH_MARGIN_PX = BEND_PX + WRAP_PX + 3 * BLUR_PX + 2; // both pull at the very edge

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
varying vec2 v_pos;
void main() {
  v_pos = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5) * u_size; // button px, top-left origin
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const LENS_FRAGMENT = `${PRECISION}
varying vec2 v_pos;
uniform sampler2D u_sharp;
uniform sampler2D u_blurred;
uniform vec2 u_size;   // button size
uniform vec2 u_margin; // patch margin around the button
uniform vec2 u_patch;  // patch size
uniform float u_radius, u_rim, u_bend, u_clear, u_band, u_wrap, u_sat, u_rimsat, u_bright, u_tint, u_shine;

// Signed distance to the button's rounded rectangle (negative inside).
float box(vec2 q) {
  vec2 hs = u_size * 0.5;
  vec2 d = abs(q) - hs + u_radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - u_radius;
}
void main() {
  vec2 q = v_pos - u_size * 0.5;
  float d = box(q);
  float cover = clamp(0.5 - d, 0.0, 1.0);
  if (cover <= 0.0) discard;
  vec2 e = vec2(0.5, 0.0);
  vec2 n = vec2(box(q + e.xy) - box(q - e.xy), box(q + e.yx) - box(q - e.yx));
  n = length(n) > 0.0001 ? normalize(n) : vec2(0.0);
  // Lens: 0 in the middle, rising to 1 at the edge; the picture is pulled in from outside.
  float t = clamp(1.0 + d / u_rim, 0.0, 1.0);
  // The thick edge: 0 inside the band, 1 at the outline; it reaches much further out.
  float w = clamp(1.0 + d / u_band, 0.0, 1.0);
  w *= w;
  vec2 uv = (v_pos + n * (u_bend * t * t + u_wrap * w) + u_margin) / u_patch;
  vec3 blurred = texture2D(u_blurred, uv).rgb;
  // toward the rim some of the sharp picture, so the bending shows; in the band smooth colour
  vec3 c = mix(blurred, texture2D(u_sharp, uv).rgb, u_clear * t * t * (1.0 - w));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(l), c, mix(u_sat, u_rimsat, w)) * u_bright, 0.0, 1.0);
  // white tint, a little stronger at the top, like light on the glass; none in the band
  c = mix(c, vec3(1.0), u_tint * (1.4 - 0.8 * v_pos.y / u_size.y) * (1.0 - w));
  // inner glow and the glint along the edge (top-left and bottom-right brightest),
  // in a lightened version of the colour there rather than plain white
  float edge = exp(d / 5.0);
  float glint = abs(dot(n, vec2(-0.7071, -0.7071)));
  vec3 light = mix(clamp(c * 1.35 + 0.08, 0.0, 1.0), vec3(1.0), 0.35);
  c = mix(c, light, clamp(u_shine * edge * (0.25 + 0.75 * glint * glint), 0.0, 1.0));
  gl_FragColor = vec4(c * cover, cover);
}`;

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
  gl.uniform1f(lens.at('u_shine'), SHINE);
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
 * Starts the glass on `button`, which sits over `section` (the photo field).
 * Call update(photos) with each onRender report; destroy() removes it.
 * @param {{ button?: HTMLElement|null, section?: HTMLElement|null, win?: Window }} options
 * @returns {{ active: boolean, update: (photos: object[]) => void, destroy: () => void }}
 */
export function initGlass({ button, section, win = globalThis.window } = {}) {
  const inactive = { active: false, update() {}, destroy() {} };
  if (!button || !section || !win) return inactive;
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

  function teardown() {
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
    button.prepend(canvas);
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
    const cw = Math.max(1, Math.round(box.w * scale));
    const ch = Math.max(1, Math.round(box.h * scale));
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
    gl.uniform2f(lens.at('u_margin'), box.x - patch.x, box.y - patch.y);
    gl.uniform2f(lens.at('u_patch'), ow / scale, oh / scale); // the area the rounded texture covers
    gl.uniform1f(lens.at('u_radius'), Math.min(box.w, box.h) / 2); // the button is a pill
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
      draw(photos);
    },
    destroy() {
      if (failed) return;
      failed = true;
      last = null;
      teardown();
    },
  };
}
