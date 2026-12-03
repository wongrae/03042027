// A tiny fake page for the Enter button's glass (site/js/glass.js): a button and
// section, canvases with fake WebGL and 2D contexts that record what they draw,
// and switches to make any step fail. Not a test file itself.

export function fakeGL({ failAt = null } = {}) {
  const calls = [];
  let lost = false;
  const rec = (name, ret) => (...args) => { calls.push([name, ...args]); return ret; };
  const gl = {
    calls,
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4, ARRAY_BUFFER: 5, STATIC_DRAW: 6,
    FLOAT: 7, TEXTURE0: 8, TEXTURE_2D: 9, TEXTURE_MIN_FILTER: 10, TEXTURE_MAG_FILTER: 11, LINEAR: 12,
    TEXTURE_WRAP_S: 13, TEXTURE_WRAP_T: 14, CLAMP_TO_EDGE: 15, RGBA: 16, UNSIGNED_BYTE: 17, COLOR_BUFFER_BIT: 18,
    TRIANGLE_STRIP: 19, CONTEXT_LOST_WEBGL: 20, TEXTURE1: 21, FRAMEBUFFER: 22, COLOR_ATTACHMENT0: 23,
    FRAMEBUFFER_COMPLETE: 24,
    createShader: (t) => (failAt === 'createShader' ? null : { t }),
    shaderSource: rec('shaderSource'),
    compileShader: rec('compileShader'),
    getShaderParameter: () => failAt !== 'compile',
    getShaderInfoLog: () => 'fake error',
    createProgram: () => ({}),
    attachShader: rec('attachShader'),
    linkProgram: rec('linkProgram'),
    bindAttribLocation: rec('bindAttribLocation'),
    createFramebuffer: () => ({}),
    bindFramebuffer: rec('bindFramebuffer'),
    framebufferTexture2D: rec('framebufferTexture2D'),
    checkFramebufferStatus: () => (failAt === 'framebuffer' ? 0 : 24),
    getProgramParameter: () => failAt !== 'link',
    getProgramInfoLog: () => 'fake error',
    useProgram: rec('useProgram'),
    createBuffer: () => ({}),
    bindBuffer: rec('bindBuffer'),
    bufferData: rec('bufferData'),
    getAttribLocation: () => 0,
    enableVertexAttribArray: rec('enableVertexAttribArray'),
    vertexAttribPointer: rec('vertexAttribPointer'),
    createTexture: () => ({}),
    activeTexture: rec('activeTexture'),
    bindTexture: rec('bindTexture'),
    texParameteri: rec('texParameteri'),
    getUniformLocation: (prog, n) => n,
    uniform1i: rec('uniform1i'),
    uniform1f: rec('uniform1f'),
    uniform2f: rec('uniform2f'),
    uniform3f: rec('uniform3f'),
    viewport: rec('viewport'),
    texImage2D: (...a) => { if (failAt === 'upload') throw new Error('upload failed'); calls.push(['texImage2D', ...a]); },
    clearColor: rec('clearColor'),
    clear: rec('clear'),
    drawArrays: rec('drawArrays'),
    getError: () => (lost ? 20 : 0),
    isContextLost: () => lost,
    getExtension: (n) => (n === 'WEBGL_lose_context' ? { loseContext: () => { gl.released = true; } } : null),
    lose: () => { lost = true; },
    // finished glass drawings (each is three passes, ending with a clear and draw on the canvas)
    draws: () => calls.filter((c) => c[0] === 'clear').length,
    passes: () => calls.filter((c) => c[0] === 'drawArrays').length,
  };
  return gl;
}

export function fake2D() {
  const drawn = [];
  return {
    drawn,
    setTransform(...m) { this.matrix = m; },
    fillRect() {},
    drawImage(img, x, y, w, h) { drawn.push({ img, x, y, w, h, matrix: this.matrix }); },
  };
}

function el(tag, doc) {
  const listeners = {};
  const attrs = {};
  const classes = new Set();
  const e = {
    tag, ownerDocument: doc, children: [], parent: null, style: {}, attrs, listeners,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    addEventListener: (t, fn) => { (listeners[t] ||= new Set()).add(fn); },
    removeEventListener: (t, fn) => { listeners[t]?.delete(fn); },
    dispatch: (t, ev = {}) => { for (const fn of [...(listeners[t] || [])]) fn({ type: t, preventDefault() { ev.prevented = true; }, ...ev }); return ev; },
    append: (...kids) => kids.forEach((k) => { k.parent = e; e.children.push(k); }),
    prepend: (...kids) => kids.forEach((k) => { k.parent = e; e.children.unshift(k); }),
    replaceChildren: () => { e.children = []; },
    remove: () => { if (e.parent) e.parent.children = e.parent.children.filter((k) => k !== e); e.removed = true; },
    setPointerCapture() {},
    get parentElement() { return e.parent; },
  };
  return e;
}

/**
 * options.failAt: 'webgl' (no WebGL), '2d' (no 2D canvas), 'createShader', 'compile', 'link', 'upload',
 * 'framebuffer' (can't draw into a texture).
 * options.search: the address's query string; options.reduceTransparency: the system setting.
 */
export function fakeGlassPage({ failAt = null, search = '', reduceTransparency = false, reduceMotion = false, dpr = 3 } = {}) {
  const canvases = [];
  const gls = [];
  const doc = {
    createElement(tag) {
      const e = el(tag, doc);
      if (tag === 'canvas') {
        canvases.push(e);
        e.getContext = (kind) => {
          if (kind === '2d') return failAt === '2d' ? null : (e.ctx ||= fake2D());
          if (failAt === 'webgl') return null;
          if (!e.gl) { e.gl = fakeGL({ failAt }); gls.push(e.gl); }
          return e.gl;
        };
      }
      return e;
    },
  };
  doc.documentElement = el('html', doc);
  const button = el('button', doc);
  const section = el('section', doc);
  const heart = el('div', doc); // the button's wrapper, where the canvas goes
  heart.append(button);
  button.offsetWidth = 140;
  button.offsetHeight = 46;
  button.getBoundingClientRect = () => ({ left: 125, top: 399, width: 140, height: 46 });
  section.getBoundingClientRect = () => ({ left: 0, top: 0, width: 390, height: 844 });
  section.clientWidth = 390;
  section.clientHeight = 844;
  const winListeners = {};
  let frame = null;
  let frameId = 0;
  const win = {
    requestAnimationFrame: (fn) => { frame = fn; return ++frameId; },
    cancelAnimationFrame: () => { frame = null; },
    devicePixelRatio: dpr,
    location: { search },
    matchMedia: (q) => ({
      matches: (reduceTransparency && q.includes('reduced-transparency')) || (reduceMotion && q.includes('reduced-motion')),
    }),
    getComputedStyle: () => ({ backgroundColor: 'rgb(243, 243, 245)' }),
    addEventListener: (t, fn) => { (winListeners[t] ||= new Set()).add(fn); },
    removeEventListener: (t, fn) => { winListeners[t]?.delete(fn); },
    fire: (t) => { for (const fn of [...(winListeners[t] || [])]) fn({ type: t }); },
  };
  const glassCanvas = () => heart.children.find((c) => c.tag === 'canvas');
  // runs the pending animation frame at time t; false if none was asked for
  const step = (t) => { const fn = frame; frame = null; fn?.(t); return !!fn; };
  return { doc, button, heart, section, win, winListeners, canvases, gls, glassCanvas, step };
}

/** A loaded photo image, as the photo field would have drawn it. */
export function photo(x, y, w, h, z, { complete = true } = {}) {
  const img = el('img', null);
  img.complete = complete;
  img.naturalWidth = complete ? 1000 : 0;
  return { img, x, y, w, h, z };
}
