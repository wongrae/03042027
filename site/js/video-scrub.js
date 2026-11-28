// Shared video handling for the scrubbed videos (hero and swipe section): a
// muted, inline video whose frame glides toward a progress value (0..1) that
// the caller supplies, instead of playing on its own.
//
// For smooth *reverse* scrubbing the video should be encoded with every frame
// a keyframe (see README: ffmpeg … -g 1).

// How quickly the shown frame catches up with the target (0..1 per animation frame).
const GLIDE = 0.15;

/**
 * Creates the video and starts following `progress()`. Call `schedule()` whenever
 * the progress may have changed (scroll, swipe, resize…).
 * @param {{ src: string, poster?: string|null, win: Window, progress: () => number,
 *           onMeta?: (video: HTMLVideoElement) => void, onFail?: () => void }} options
 * @returns {{ video: HTMLVideoElement, schedule: () => void, destroy: () => void }}
 */
export function createScrubVideo({ src, poster = null, win, progress, onMeta, onFail, name = 'video' }) {
  const log = debugLogger(win, name);
  const video = win.document.createElement('video');
  video.className = 'scrub-video';
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.setAttribute('disablepictureinpicture', '');
  video.tabIndex = -1;
  video.src = src;
  if (poster) video.poster = poster;

  let raf = 0;
  let destroyed = false;
  let lastTime = -1;
  let shown = -1; // the time the video is gliding through (-1 = not started)

  function update() {
    raf = 0;
    if (destroyed) return;
    const d = video.duration;
    if (!Number.isFinite(d) || d <= 0) return; // metadata not ready yet
    const target = progress() * d;
    // Glide toward the target so a quick flick doesn't jump the video.
    if (shown < 0 || Math.abs(target - shown) < 0.02) shown = target;
    else shown += (target - shown) * GLIDE;
    if (Math.abs(shown - lastTime) > 1e-4) {
      lastTime = shown;
      video.currentTime = shown;
    }
    if (shown !== target) schedule();
  }
  const schedule = () => {
    if (!raf && !destroyed) raf = win.requestAnimationFrame(update);
  };

  // iOS Safari won't load or show a video's frames until it has been "played" once, even
  // muted and inline, so start and immediately pause it (retried on the first touch for
  // Low Power Mode, where autoplay is blocked).
  const prime = () => {
    try {
      const p = video.play();
      if (p && p.then) p.then(() => video.pause()).catch(() => {});
      else video.pause();
    } catch {
      /* ignore */
    }
  };
  const onLoadedMeta = () => {
    onMeta?.(video);
    prime();
    schedule();
  };
  const onReady = () => {
    video.classList.add('ready');
    schedule();
  };
  const onFirstTouch = () => {
    prime();
    win.removeEventListener('touchstart', onFirstTouch);
  };
  // The video must never play by itself. Phone browsers can resolve the priming play() late,
  // start playback after our pause() call, or (iOS Safari) resume it on their own, so stop it
  // whenever it starts or is found moving without us seeking it (by then it has been "played"
  // once, which is all iOS needs).
  let primed = false;
  const stopPlayback = (why) => {
    log(`stop (${why})`);
    video.pause();
    lastTime = -1; // re-seek to the scroll/swipe position on the next update
    shown = -1;
    schedule();
  };
  const onPlay = () => {
    log('play');
    if (primed) stopPlayback('play after priming');
  };
  const onPlaying = () => {
    log('playing');
    primed = true;
    stopPlayback('playing');
  };
  const onTimeUpdate = () => {
    if (!video.paused) return stopPlayback('timeupdate while playing');
    // Paused, yet the frame moved without our seeking it: iOS is still playing it.
    if (!video.seeking && lastTime >= 0 && Math.abs(video.currentTime - lastTime) > 0.25) {
      stopPlayback(`drifted ${lastTime.toFixed(2)}→${video.currentTime.toFixed(2)}`);
    }
  };
  const onError = () => onFail?.();

  video.addEventListener('play', onPlay);
  video.addEventListener('playing', onPlaying);
  video.addEventListener('timeupdate', onTimeUpdate);
  for (const type of ['pause', 'ended', 'loadedmetadata', 'canplay', 'stalled', 'waiting']) {
    video.addEventListener(type, () => log(type));
  }
  video.addEventListener('loadedmetadata', onLoadedMeta);
  video.addEventListener('loadeddata', onReady);
  video.addEventListener('canplay', onReady);
  video.addEventListener('durationchange', schedule);
  video.addEventListener('error', onError);
  win.addEventListener('touchstart', onFirstTouch, { passive: true });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (raf) win.cancelAnimationFrame(raf);
    win.removeEventListener('touchstart', onFirstTouch);
    video.remove();
  }

  return { video, schedule, destroy };
}

// Opening the page with ?debug=video shows a small on-screen log of what each scrubbed video
// does (for phones, where there are no developer tools). Otherwise logging does nothing.
const noop = () => {};
function debugLogger(win, name) {
  let on = false;
  try {
    on = new URLSearchParams(win.location?.search || '').get('debug') === 'video';
  } catch {
    /* ignore */
  }
  if (!on) return noop;
  const doc = win.document;
  let panel = doc.getElementById('video-debug');
  if (!panel) {
    panel = doc.createElement('pre');
    panel.id = 'video-debug';
    panel.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;z-index:99999;margin:0;max-height:40vh;overflow:auto;' +
      'background:rgba(0,0,0,.8);color:#fff;font:11px/1.35 monospace;padding:6px;white-space:pre-wrap;pointer-events:none;';
    doc.body.append(panel);
  }
  return (msg) => {
    const s = ((win.performance?.now?.() ?? 0) / 1000).toFixed(2); // seconds since the page started loading
    panel.textContent = `${s}s ${name}: ${msg}  [y=${Math.round(win.scrollY)}]\n` + panel.textContent.slice(0, 4000);
  };
}

export function prefersReducedMotion(win = globalThis.window) {
  try {
    return !!win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
