// Landing page: picks the phase and mounts what belongs to it: the RSVP button, then the countdown in its
// place, and from the wedding day the gallery teaser too
// (off for now: config.showGallery). Nothing for another phase is ever put in the DOM (so in Phases 1/2
// the gallery photos aren't even requested).
import { config } from './config.js';
import { getPhase, daysToGo } from './phase.js';
import { syncClock } from './clock.js';
import { pageNowMs } from './page-now.js';
import { setupMarquee } from './marquee.js';
import { initHero } from './hero.js?v=2';
import { initPolaroidStack } from './polaroid-stack.js';
import { initIntro, LOW_MS } from './intro.js?v=2';
import { initIntroHint } from './intro-hint.js';
import { initSpiral } from './spiral.js?v=3';
import { photoLayout } from './photo-layout.js';
import { photoShapes } from './photo-shapes.js';
import { initInviteStack } from './invite-stack.js?v=4';
import { initInviteCircle } from './invite-circle.js';
import { initInviteTimeline } from './invite-timeline.js';
import { initInviteMotion } from './invite-motion.js?v=2';
import { initInviteFloat } from './invite-float.js?v=2';
import { initInviteRibbon } from './invite-ribbon.js';
import { initInviteDirections } from './invite-directions.js';
import { initInviteRsvp } from './invite-rsvp.js';
import { initInviteCountdown } from './invite-countdown.js';

const rsvpSlot = document.getElementById('rsvp-slot');
const gallerySlot = document.getElementById('gallery-slot');

const clone = (id) => document.getElementById(id).content.cloneNode(true);

let clock = { now: Date.now };
let mountedPhase = null;
let countdown = null;

const nowMs = () => pageNowMs(clock);

function mount(phase) {
  rsvpSlot.replaceChildren();
  gallerySlot.replaceChildren();
  countdown = null;

  if (phase === 1) {
    rsvpSlot.append(clone('tpl-rsvp'));
    initInviteRsvp(rsvpSlot.querySelector('.invite-rsvp'));
  } else {
    // From the wedding day the countdown stays, at 0.
    rsvpSlot.append(clone('tpl-countdown'));
    countdown = initInviteCountdown(rsvpSlot.querySelector('.invite-countdown'));
  }
  if (phase === 3 && config.showGallery) {
    gallerySlot.append(clone('tpl-gallery'));
    setupMarquee(gallerySlot);
  }
  mountedPhase = phase;
}

function render() {
  const now = nowMs();
  const phase = getPhase(now, config);
  if (phase !== mountedPhase) mount(phase);
  countdown?.show(daysToGo(now, config));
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
const intro = initIntro({
  photos: config.photoField, layout: photoLayout, shapes: photoShapes, hint: initIntroHint, onEnter: () => spiral?.write(LOW_MS),
});
// Hero scroll-scrub (no-op until config.heroVideo is set, or for reduced-motion visitors). Behind the
// intro, the video waits until the photos have appeared (or the visitor enters), so it doesn't
// compete with them for the connection.
const hero = initHero({
  src: config.heroVideo,
  startWhen: intro.active ? Promise.race([intro.shown, intro.entered]) : null,
});
// Black-and-white opening with the spiral (only over a scrubbing hero). No intro: writes on arrival.
spiral = initSpiral({ source: hero });
if (!intro.active) spiral?.writeOnArrival();
// Polaroid stack below the info section (all phases).
initPolaroidStack({ sources: config.stackPhotos, captions: config.stackCaptions, teaser: config.stackTeaser });
initInviteStack();
initInviteCircle();
initInviteTimeline();
initInviteMotion();
initInviteFloat();
initInviteRibbon();
initInviteDirections();

(async () => {
  clock = await syncClock({ timeoutMs: 2000 });
  tick();
})();
