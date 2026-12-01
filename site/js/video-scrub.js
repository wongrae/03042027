// Shared video handling for the scrubbed videos (hero and swipe section): a
// muted, inline video whose frame glides toward a progress value (0..1) that
// the caller supplies, instead of playing on its own.
//
// For smooth *reverse* scrubbing the video should be encoded with every frame
// a keyframe (see README: ffmpeg … -g 1).

// How quickly the shown frame catches up with the target (0..1 per animation frame).
const GLIDE = 0.15;
// Never seek to the very end: at currentTime == duration iOS treats the video as "ended", then
// draws the last frame ignoring object-fit (shrunk to fit instead of cropped to fill) and is slow
// to follow seeks back. Stopping this far short (in seconds) is still inside the last frame for
// clips up to 100fps.
export const END_MARGIN = 0.005;

/**
 * Creates the video and starts following `progress()`. Call `schedule()` whenever
 * the progress may have changed (scroll, swipe, resize…).
 *
 * After the visitor leaves the tab and comes back, iOS can leave a video element that no
 * longer redraws when seeked (only a page refresh used to fix it). So on return a fresh video
 * element is swapped in over the old one, which is removed once the new one shows the frame.
 * @param {{ src: string, poster?: string|null, win: Window, progress: () => number,
 *           onMeta?: (video: HTMLVideoElement) => void, onFail?: () => void }} options
 * @returns {{ video: HTMLVideoElement, schedule: () => void, destroy: () => void }}
 */
export function createScrubVideo(options) {
  const { win, name = 'video', onFail } = options;
  const log = debugLogger(win, name);
  let destroyed = false;
  let current = null; // the player whose video is showing
  let incoming = null; // a fresh player getting ready to replace it (after a return to the tab)

  const make = (extra) => {
    let player = null;
    player = createPlayer({ ...options, log, onFail: () => handleFail(player), ...extra });
    return player;
  };
  function handleFail(player) {
    if (destroyed) return;
    if (player === incoming) {
      // The replacement didn't work out: keep the old video rather than lose the hero.
      log('fresh video failed; keeping the old one');
      incoming.destroy();
      incoming = null;
    } else if (player === current && !incoming) {
      onFail?.();
    }
  }

  function renew(why) {
    if (destroyed) return;
    log(`${why}: swapping in a fresh video`);
    incoming?.destroy();
    const fresh = make({
      poster: null, // the poster is the first frame, which would flash over the current one
      revealWhenShown: true,
      onShown: () => {
        if (fresh !== incoming) return;
        // Wait until it has moved to the scroll position, then fade it in over the old video
        // and remove the old one once the fade (0.4s, see .scrub-video in base.css) is done.
        let revealed = false;
        const reveal = () => {
          if (revealed || fresh !== incoming) return;
          revealed = true;
          fresh.video.removeEventListener('seeked', reveal);
          const old = current;
          current = fresh;
          incoming = null;
          fresh.video.classList.add('ready');
          win.setTimeout(() => old.destroy(), 450);
          log('fresh video in place');
        };
        fresh.video.addEventListener('seeked', reveal);
        win.setTimeout(reveal, 400);
      },
    });
    incoming = fresh;
    current.video.after(fresh.video);
  }

  let wasHidden = false;
  const onVisibility = () => {
    if (win.document.visibilityState === 'hidden') {
      wasHidden = true;
      return;
    }
    if (!wasHidden) return;
    wasHidden = false;
    renew('visible again');
  };
  const onPageShow = (e) => {
    if (e.persisted) renew('back/forward cache');
  };
  win.document.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('pageshow', onPageShow);

  current = make({});

  const schedule = () => {
    current?.schedule();
    incoming?.schedule();
  };
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    win.document.removeEventListener('visibilitychange', onVisibility);
    win.removeEventListener('pageshow', onPageShow);
    incoming?.destroy();
    current.destroy();
  }

  return {
    get video() {
      return current.video;
    },
    schedule,
    destroy,
  };
}

/** One video element following `progress()`. `onShown` runs once it has really shown a frame. */
function createPlayer({ src, poster = null, win, progress, onMeta, onFail, onShown, revealWhenShown = false, log }) {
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
    const target = Math.min(progress() * d, d - END_MARGIN);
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
  // muted and inline, so play it briefly (retried on the first touch for Low Power Mode,
  // where autoplay is blocked). It is paused again by onPlaying below, only once a frame
  // has really been shown: pausing any sooner can leave iOS playing the clip to the end
  // while reporting the video as paused, with no events along the way.
  let primed = false;
  const prime = () => {
    try {
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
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
    if (!revealWhenShown) video.classList.add('ready');
    schedule();
  };
  const onFirstTouch = () => {
    if (!primed) prime();
    win.removeEventListener('touchstart', onFirstTouch);
  };

  // Stop playback and put the frame back where scroll/swipe says it should be.
  const stopPlayback = (why) => {
    log(`stop (${why})`);
    video.pause();
    lastTime = -1; // re-seek to the scroll/swipe position on the next update
    shown = -1;
    schedule();
  };
  /** Runs fn once the playing video has shown a frame (or after a short wait). */
  const afterAFrame = (fn) => {
    let done = false;
    const go = () => {
      if (done || destroyed) return;
      done = true;
      fn();
    };
    try {
      video.requestVideoFrameCallback?.(go);
    } catch {
      /* ignore */
    }
    win.setTimeout(go, 150);
  };
  let announced = false;
  const onPlaying = () => {
    log('playing');
    afterAFrame(() => {
      primed = true;
      stopPlayback('playing');
      if (!announced) {
        announced = true;
        onShown?.();
      }
    });
  };

  // Watchdog for the iOS case above: the video says it is paused, yet its frame keeps moving
  // without our seeking it. Play-and-pause it properly to really stop it (a few tries, then
  // fall back to the still image rather than let it keep playing).
  const MAX_RESTARTS = 3;
  let restarts = 0;
  const isHidden = () => win.document.visibilityState === 'hidden';
  const watchdog = win.setInterval(() => {
    if (!primed || destroyed || isHidden() || !video.paused || video.seeking || lastTime < 0) return;
    if (Math.abs(video.currentTime - lastTime) <= 0.25) return;
    log(`drifted ${lastTime.toFixed(2)}→${video.currentTime.toFixed(2)} (paused, yet moving)`);
    if (++restarts > MAX_RESTARTS) {
      log('giving up: showing the still image');
      onFail?.();
      return;
    }
    lastTime = -1;
    prime();
  }, 250);
  // A media error while the tab is in the background is iOS reclaiming the video, not a broken
  // file: ignore it (a fresh video replaces this one on return). Otherwise reload once, then give up.
  let reloaded = false;
  const onError = () => {
    if (destroyed) return;
    log(`error ${video.error?.code ?? ''}`);
    if (isHidden()) return;
    if (reloaded) {
      onFail?.();
      return;
    }
    log('reloading');
    reloaded = true;
    primed = false;
    lastTime = -1;
    shown = -1;
    win.addEventListener('touchstart', onFirstTouch, { passive: true }); // if autoplay is blocked
    video.load(); // loadedmetadata primes it again
  };

  video.addEventListener('playing', onPlaying);
  video.addEventListener('timeupdate', () => {
    if (!video.paused && primed) stopPlayback('timeupdate while playing');
  });
  for (const type of ['play', 'pause', 'ended', 'loadedmetadata', 'canplay', 'stalled', 'waiting']) {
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
    win.clearInterval(watchdog);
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
