// Single place for site-wide settings. Dates are exact instants written with
// an explicit Singapore offset (+08:00), so they mean the same thing for every
// visitor regardless of time zone.
export const config = {
  // Start of the wedding day, Singapore time. Phase 3 begins at this instant.
  weddingDate: '2027-04-03T00:00:00+08:00',

  // PLACEHOLDER — set before launch. RSVPs close at this instant (Phase 2 begins).
  // Must match the RSVP_DEADLINE script property in the Google Apps Script
  // (see backend/README.md) — the backend enforces it independently.
  rsvpDeadline: '2027-01-30T23:59:59+08:00',

  // The gallery isn't finished: while false, neither its teaser on the home page nor the gallery page
  // appears, even from the wedding day. Set to true to bring both back.
  showGallery: false,

  // Google Apps Script web app URL (the "/exec" address). Filled in once the
  // backend is deployed (task 4.7).
  apiUrl: 'https://script.google.com/macros/s/AKfycbz6pbqn2zkO7po8BTij4MKpIgE4R93UMHapd2_AqbWXinW_sRWsB67VLOZZC3j1kr4y/exec',

  // Path to the hero scroll-scrub video, e.g. './img/hero.mp4'. Leave null to
  // keep the static still image until the real asset is supplied.
  heroVideo: './video/hero.mp4',

  // Photos for the drag-around photo field in the full-screen intro: scanned
  // Instax prints (mini, square and wide), as WebP with everything around the print
  // transparent. To add some, put the scans in source-media/polaroids/ and run
  // `npm run photos` (see README). The hand-made layout in photo-layout.js decides
  // where each goes and how big it is. An empty list here and no hand layout means
  // no intro.
  photoField: [
    './img/photo-field/02.webp', './img/photo-field/03.webp', './img/photo-field/04.webp',
    './img/photo-field/05.webp', './img/photo-field/06.webp', './img/photo-field/07.webp', './img/photo-field/08.webp',
    './img/photo-field/09.webp', './img/photo-field/10.webp', './img/photo-field/11.webp', './img/photo-field/12.webp',
    './img/photo-field/13.webp', './img/photo-field/14.webp', './img/photo-field/15.webp', './img/photo-field/16.webp',
    './img/photo-field/17.webp', './img/photo-field/18.webp', './img/photo-field/19.webp', './img/photo-field/20.webp',
    './img/photo-field/21.webp', './img/photo-field/22.webp', './img/photo-field/23.webp', './img/photo-field/24.webp',
    './img/photo-field/25.webp', './img/photo-field/26.webp', './img/photo-field/27.webp', './img/photo-field/28.webp',
    './img/photo-field/29.webp', './img/photo-field/30.webp', './img/photo-field/31.webp', './img/photo-field/32.webp',
    './img/photo-field/33.webp', './img/photo-field/34.webp', './img/photo-field/35.webp', './img/photo-field/36.webp',
    './img/photo-field/37.webp', './img/photo-field/38.webp', './img/photo-field/39.webp', './img/photo-field/40.webp',
    './img/photo-field/41.webp', './img/photo-field/42.webp', './img/photo-field/43.webp', './img/photo-field/44.webp',
    './img/photo-field/45.webp', './img/photo-field/46.webp', './img/photo-field/47.webp', './img/photo-field/48.webp',
    './img/photo-field/49.webp', './img/photo-field/50.webp', './img/photo-field/51.webp', './img/photo-field/52.webp',
    './img/photo-field/53.webp', './img/photo-field/54.webp', './img/photo-field/55.webp', './img/photo-field/56.webp',
    './img/photo-field/57.webp', './img/photo-field/58.webp', './img/photo-field/59.webp',
  ],

  // Prints for the swipeable polaroid stack below the info section, bottom first:
  // WebP with everything around the print transparent. `npm run photos` rewrites
  // this list from the scans in source-media/stack/. An empty list hides the
  // section.
  stackPhotos: [
    './img/stack/01.webp', './img/stack/02.webp',
    './img/stack/03.webp', './img/stack/04.webp',
    './img/stack/05.webp', './img/stack/06.webp',
    './img/stack/07.webp',
  ],

  // The handwriting on each stack print, in the same order as stackPhotos. If you
  // reorder the scans, reorder these too. Keep each to about two short lines.
  // Typed words, or { ink, text }: a picture of real handwriting and what it says.
  stackCaptions: [
    { ink: './img/stack/hand-01.webp', text: 'It all began under the blossoms' },
    { ink: './img/stack/hand-02.webp', text: 'We tasted so yall wont suffer' },
    { ink: './img/stack/hand-03.webp', text: 'One ring was not enough' },
    { ink: './img/stack/hand-04.webp', text: 'D-day body prep for Rayven' },
    { ink: './img/stack/hand-05.webp', text: 'meanwhile Rae.....' },
    { ink: './img/stack/hand-06.webp', text: 'Got scolded: Rae posed too little, Rayven too much' },
    { ink: './img/stack/hand-07.webp', text: 'Wedding planning boot camp' },
  ],

  // An undeveloped print that waits at the edge after the last photo. Pulling it
  // shows its handwriting, then it springs back. `text` is what it says, for
  // screen readers. null: no such print.
  stackTeaser: {
    src: './img/stack/teaser.webp',
    text: 'developing... watch this space! the story continues :)',
  },
};
