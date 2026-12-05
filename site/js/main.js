// Landing page: picks the phase and mounts the matching floating pill and
// gallery teaser. Nothing for another phase is ever put in the DOM (so in
// Phases 1/2 the gallery photos aren't even requested).
import { config } from './config.js';
import { getPhase, countdownParts, formatCountdown } from './phase.js';
import { syncClock } from './clock.js';
import { pageNowMs } from './page-now.js';
import { setupMarquee } from './marquee.js';
import { initHero } from './hero.js';
import { initPolaroidStack } from './polaroid-stack.js';
import { initIntro, LOW_MS } from './intro.js';
import { initSpiral } from './spiral.js';
import { photoLayout } from './photo-layout.js';
import { initReveal } from './reveal.js';
import { initInviteStack } from './invite-stack.js';
import { initInviteCircle } from './invite-circle.js';
import { initInviteTimeline } from './invite-timeline.js';
import { initInviteDirections } from './invite-directions.js';

const pillSlot = document.getElementById('pill-slot');
const gallerySlot = document.getElementById('gallery-slot');

const clone = (id) => document.getElementById(id).content.cloneNode(true);

let clock = { now: Date.now };
let mountedPhase = null;
let countdownEl = null;

const nowMs = () => pageNowMs(clock);

function mount(phase) {
  pillSlot.replaceChildren();
  gallerySlot.replaceChildren();
  countdownEl = null;

  if (phase === 1) {
    pillSlot.append(clone('tpl-pill-rsvp'));
  } else if (phase === 2) {
    pillSlot.append(clone('tpl-pill-countdown'));
    countdownEl = pillSlot.querySelector('[data-countdown]');
  } else {
    // Phase 3: no pill at all; show the gallery teaser.
    gallerySlot.append(clone('tpl-gallery'));
    setupMarquee(gallerySlot);
  }
  mountedPhase = phase;
}

function render() {
  const now = nowMs();
  const phase = getPhase(now, config);
  if (phase !== mountedPhase) mount(phase);
  if (countdownEl) countdownEl.textContent = formatCountdown(countdownParts(now, config));
}

// Re-render on each minute boundary so the countdown stays current and the
// phase flips on its own if the page is left open across a deadline.
function tick() {
  render();
  const msToNextMinute = 60000 - (clock.now() % 60000);
  setTimeout(tick, msToNextMinute + 50);
}

// Full-screen photo intro with the Enter button (all phases; skipped when arriving from another page of
// the site, or if config.photoField is empty). Uses the hand-made layout from the layout editor when there
// is one. First, so nothing set up below can leave a visitor stuck behind it.
// The opening's spiral writes itself from the moment the heart starts to grow.
let spiral = null;
const intro = initIntro({ photos: config.photoField, layout: photoLayout, onEnter: () => spiral?.write(LOW_MS) });
// Hero scroll-scrub (no-op until config.heroVideo is set, or for reduced-motion visitors).
const hero = initHero({ src: config.heroVideo });
// Black-and-white opening with the spiral (only over a scrubbing hero). No intro: already written.
spiral = initSpiral({ source: hero });
if (!intro.active) spiral?.showAll();
// Polaroid stack below the info section (all phases).
initPolaroidStack({ sources: config.stackPhotos, captions: config.stackCaptions });
initReveal();
initInviteStack();
initInviteCircle();
initInviteTimeline();
initInviteDirections();

(async () => {
  clock = await syncClock({ timeoutMs: 2000 });
  tick();
})();
