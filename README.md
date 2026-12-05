# Wedding site

Wedding website: the date, time and venue are set in the site itself (`site/`), not repeated here.
Plain static HTML/CSS/JS in `site/`, hosted on GitHub Pages. RSVPs and the guest list live in a private Google Sheet, accessed through a Google Apps Script web app (`backend/`).

What the site should do is written in `openspec/specs/`; work in progress is in `openspec/changes/`.

## Layout

| Path | What it is |
|---|---|
| `site/` | The deployed website (the only folder published) |
| `backend/` | Apps Script source + setup guide — see [`backend/README.md`](backend/README.md) |
| `tests/` | Unit tests (`node --test`) |
| `scripts/serve.mjs` | Dependency-free local preview server |
| `scripts/mock-backend.mjs` | Local stand-in for the Google backend (runs the real `Code.gs` on a fake sheet) |
| `tools/photo-layout-editor/` | Local-only editor for arranging the intro's photo field by hand (not published) |
| `design-reference/` | Read-only snapshot of the approved mockup — see [`design-reference/README.md`](design-reference/README.md) |

## Run locally

Requires Node.js 22+ (no `npm install` needed).

```bash
npm run serve        # http://localhost:8080/
npm test             # unit tests
```

### Previewing the three phases

On `localhost` / `127.0.0.1` only, add `?now=<date>` to simulate the current time:

| Phase | Example |
|---|---|
| 1 — RSVP open | `http://localhost:8080/?now=2026-12-01` (any date before the deadline) |
| 2 — RSVP closed | `http://localhost:8080/?now=2027-03-20` (between deadline and wedding) |
| 3 — wedding day (countdown shows 0; the gallery is off until `showGallery` in `site/js/config.js` is `true`) | `http://localhost:8080/?now=2027-04-03` |

The preview date is remembered for the browser session, so it carries to the RSVP and gallery pages (`?now=` with no value clears it). It is ignored on the deployed site.

### Trying the RSVP flow without Google

```bash
npm run serve        # terminal 1 — the site on :8080
npm run mock         # terminal 2 — fake backend on :8787 (resets when stopped)
```

Open `http://localhost:8080/rsvp/?api=http://localhost:8787/` (the `?api=` is remembered, localhost only). Test guests, as *surname / last 4 digits*: **Tan 4567** (4 seats), **Lim 1111** (2), **Ng 4567** (1). **Lee 2222** matches two rows, so it's refused like an unknown guest. `http://localhost:8787/__mock/state` shows the fake sheet.

## Where media files live

| Folder | What's in it | Published? |
|---|---|---|
| `source-media/hero/` | The Premiere master of the hero clip (`Sequence 02_update.mp4`, 50 fps, 94 frames). Re-encode from this. | No (git-ignored, this computer only: back it up) |
| `source-media/stack/` | Scans of the polaroid stack's prints | No (git-ignored, this computer only: back it up) |
| `site/video/` | Web encode the site plays: `hero.mp4` | Yes |
| `site/img/` | The still shown while the hero video loads (`hero-still.jpg`), the polaroid stack's prints (`stack/`), the gallery-teaser placeholders (`photo-*.jpg`) and the intro's photo-field photos (`photo-field/`) | Yes |
| `design-reference/placeholder-images/` | Original mockup placeholders, kept as reference only; the site doesn't load them | Committed, not served |

## Hero video (scroll-scrubbing)

The hero is a scroll-scrubbed video with no text over it (the invitation wording is in the section below). The frame follows how far you have scrolled, forwards and backwards (no autoplay). It is already switched on with `site/video/hero.mp4` (`heroVideo` in `site/js/config.js`), and `site/img/hero-still.jpg` is the picture shown while it loads and as the fallback.

To use a different clip:

1. Make it **short, silent and all-keyframe**: every frame a keyframe is what lets it scrub smoothly *backwards* as well as forwards (especially on iPhones). With [ffmpeg](https://ffmpeg.org/):

   ```bash
   ffmpeg -i "source-media/hero/Sequence 02_update.mp4" -an \
     -c:v libx264 -preset slow -crf 21 -g 1 -pix_fmt yuv420p -movflags +faststart \
     site/video/hero.mp4
   ffmpeg -i site/video/hero.mp4 -frames:v 1 -q:v 2 site/img/hero-still.jpg
   ```

   - **Full quality:** keep the full 1080 × 1920 (no `scale`) at `-crf 21`. That looks almost identical to the export. Don't go back to 720 px or `-crf 28`, which look visibly soft. `-g 1` makes the file bigger than the master, and over ~10 MB is acceptable.
   - **Never trim the clip** (no `-t` or `-ss`): its timing is curated in Premiere. All frames are kept, and only the scroll pace changes.
   - **Scroll pace:** the hero is encoded at its real length (above), and the pace is set on the page, not in the encode (see below).
   - **No ghosting:** export from Premiere with Time Interpolation set to *Frame Sampling*, not Frame Blending or Optical Flow (see `MEDIA-GUIDE.md`).
   - The second command makes the still from the first frame so there is no flash when the video appears. Keep original clips in `source-media/` (not published).
2. If the file name changes, update `heroVideo` in `site/js/config.js`, then commit and push.
3. Test on a real iPhone and an Android phone: scroll down and back up; the frame should follow your finger in both directions.

The hero is one video scrubbed at **two paces**: the couple running (the first second of the clip), then the polaroid, which goes six times as fast. In `site/js/hero.js`, `RUN_VH_PER_SECOND` (121) and `POLAROID_VH_PER_SECOND` (a sixth of that) set how much scrolling each second of video gets, in screen heights as a % (lower = faster), and `POLAROID_START_S` is where the polaroid starts. **A new clip needs `POLAROID_START_S` checked.** The scroll length follows from these (about 100vh + 139vh for the current clip), plus a 12.5vh hold at the end where the last frame stays pinned before the next section comes up (`HOLD_VH`). All heights are locked in px by `hero.js`, so in-app browsers like the Google app, which resize the page as their toolbars show and hide, don't re-crop or jump the video mid-scroll. The video handling (iPhone priming, smooth gliding between frames) is in `site/js/video-scrub.js`.

Scrubbing is skipped (the still image stays) for visitors who ask their device for reduced motion, and on browsers that cannot pin the hero; if the video fails to load it retries once, then falls back to the still. When a visitor leaves the tab and comes back, iOS can leave the video unable to redraw when scrubbed, so a fresh video element is swapped in on top of the old one and the old one is removed once the new one shows the right frame (`site/js/video-scrub.js`). An error while the tab is hidden is ignored for the same reason. Scrubbing never seeks to the exact end of the clip (it stops 5 ms short, still inside the last frame): on iPhone a video at its very end counts as "ended", is drawn shrunk instead of cropped to fill, and jumps when scrolled back (`END_MARGIN` in `site/js/video-scrub.js`). If iPhone seeking is still jerky with your clip, the fallback is to draw an image sequence onto a `<canvas>` using the same scroll progress: ask Claude to add that.

## Polaroid stack (in the "Big plans" frame)

Between "Big plans are" and "in the works", above the calendar, is a pile of instant prints that guests build up. The pile starts empty, with the first print peeking in from the right edge. Swiping from right to left brings it onto the pile; swiping from left to right sends the top one back out the way it came. One swipe moves one print, and the pile starts and ends (no looping). Each print always lands in the same place, at its own angle; the first sits inside the four corner marks drawn in the artwork. Swiping up or down over it still scrolls the page, and it is not pinned. On desktop, a two-finger trackpad swipe, a mouse drag (including macOS three-finger drag) or the ← → keys (after tabbing to it) work too. Reduced-motion visitors can still swipe; prints just move into place without animating.

- **Change the prints:** put numbered scans in `source-media/stack/` and run `npm run photos`; see [`MEDIA-GUIDE.md`](MEDIA-GUIDE.md).

- **Teaser:** after the last photo, an undeveloped print waits at the edge. Pulling it left shows its handwriting; it never joins the pile and springs back. On a trackpad or the → key it slides out and back by itself. It is `stackTeaser` in `site/js/config.js` (`null` for no teaser): `src` is the picture, `site/img/stack/teaser.webp` (827 × 1000, transparent around the print, lettering included; made from `source-media/stack-teaser/teaser-print.png`, with the bottom line redrawn from the handwriting file, larger, bolder and multiplied onto the paper to match the other captions, and left alone by `npm run photos`), and `text` is what it says, for screen readers.
- **Which prints:** `stackPhotos` in `site/js/config.js`, bottom of the pile first. Each is a WebP with everything around the print transparent. Mini, square and wide prints, and a mini lying sideways, are sized true to each other. An empty list hides the section.
- **Handwriting:** `stackCaptions` in `site/js/config.js` is written on each print's bottom border, in the same order as `stackPhotos`; reorder them together. Keep each to about two short lines. An entry is typed words, or `{ ink, text }`: a transparent picture of real handwriting (`site/img/stack/hand-NN.webp`) with the words it says, for screen readers. The current seven are Rayven's own writing in an HB pencil grey (`#4f5054`). Typed words are made to look like thin marker (soft black with a faint bleed); their font is Sue Ellen Francisco (Google Fonts), shown in the case it is typed, styled by `.stack-caption` in `site/css/base.css`; its size is `CAPTION_SIZE` in `site/js/polaroid-stack.js`.
- **Loading and failures:** the prints are fetched once the section is within a screen of view. One that fails to load is left out; if none load, or without JavaScript, the section isn't shown.
- **Size on screen:** the section spans the full window, over the artwork's frame; its height sets the size of the prints (`.bigplans` and `.stack-shell` in `site/css/base.css`). The corner marks are drawn for a square print. `site/img/invite-bigplans.jpg` differs from the designer's export, so a fresh export needs the same: the corner marks are moved out (97 px sideways of 1290 px wide, 50 up, 44 down, around a frame centred 46 px lower), the swipe hint sits 46 px lower, and "in the works" 192 px lower so that no print covers it. "Big plans are" stays put; the prints overlap its bottom a little. Also, new "Big plans" artwork or a different first print needs it checked (`LANDINGS[0]` and that CSS).

Tuning, in `site/js/polaroid-stack.js`:

| Setting | What it changes |
|---|---|
| `LANDINGS` | Where each print comes to rest and at what angle |
| `PEEK`, `PEEK_TILT` | How much of the next print shows, and its extra tilt |
| `CENTRE_Y`, `FILL`, `MAX_CARD_PX` | Height of the pile and size of the prints |
| `DRAG_GAIN` | How far a print moves for each px of finger |
| `STEP_AT`, `FLICK_SPEED` | How far, or how fast, a swipe must be to count |
| `SETTLE_MS`, `MIN_SETTLE_MS` | How long a print takes to land after letting go |
| `WHEEL_STEP_PX`, `WHEEL_IDLE_MS`, `WHEEL_AGAIN_MS`, `WHEEL_AGAIN_PX` | Trackpad: when a swipe counts, and when the next one starts |
| `DRAG_IDLE_MS` | How long a mouse drag pauses before the print lands by itself |
| `TEASER_PULL`, `TEASER_EASE` | How far the teaser comes out, and how stiffly |
| `TEASER_SPRING_MS`, `TEASER_OUT_MS`, `TEASER_HOLD_MS`, `TEASER_READ_MS` | Its spring back, and its slide out and wait for trackpad and keys |

`tests/polaroid-stack.test.mjs` covers it.

## Intro: the photo field and the Enter button

When guests open the site, the first thing they see is a full-screen wall of photos, copied from the phone layout of afterduskmedia.com, that they drag around in any direction with a finger or a mouse. It repeats endlessly, keeps gliding briefly after a flick, and the photos trail the drag by slightly different amounts for a sense of depth (settling back into place when it stops). A mouse wheel or trackpad scroll in any direction, or the arrow keys (after clicking or tabbing to it), also move the photos. The page behind can't be scrolled while the intro is up.

An **Enter** button sits in the middle of the screen: a clear glass heart with no text on it (screen readers announce it as "Enter", from `aria-label` in `site/index.html`, `#intro`). Pressing it opens the home page at the top of the hero video through a growing heart (see "Entering" below). Only the heart itself responds; a tap just beside it moves the photos instead.

The heart has an iOS 26 style "liquid glass" look, clear, with a soft grey shadow: the photos behind it show through blurred and richer, and bend around its edges like a lens, with the colours around it wrapping along its outline.

- **How it works:** browsers can't bend what is behind an element in a way Safari supports, so `site/js/glass.js` draws it itself. Each time the photo field places the photos it reports where each one is (`onRender` in `site/js/photo-field.js`); the glass paints the photos behind the button onto a small hidden canvas (each photo shrunk once and reused), WebGL blurs that picture smoothly (across, then down), and a last pass draws the bent, blurred glass into a `<canvas>` inside the button. It draws only while the photos move, at most at 2× the screen's resolution. Once it has drawn, the button gets the `glass-live` class, which turns the CSS blur and tint off.
- **The heart's shape** comes from `heartPath()` and `heartDistance()` in `site/js/glass.js`: each half is four circular arcs (lobe, side, tip and a round dip at the top, like an apple's), so the glass and the CSS outline match exactly. The CSS copies of the outline (the `clip-path` and the SVG pictures in `.intro-enter` and `.intro::after`) are generated for the button's 116 × 108 px box: after changing the shape or size, regenerate them with `node -e "import('./site/js/glass.js').then(m=>console.log(m.heartPath(116,108)))"`. `tests/glass.test.mjs` checks every copy matches.
- **Arrival heartbeat:** once the photos are in place, the heart grows in and beats twice, "lub-dub, lub-dub", each beat shaking the outline and sending rings across its surface, then settles within 2 seconds (`rippleAt()` in `site/js/glass.js`). The glass canvas sits behind the button, in `.intro-heart`, and reaches `CANVAS_PAD_PX` past it so nothing is cut off. Without the bending glass the heart beats in the same rhythm with CSS (`heart-beat` in `base.css`); with reduced motion it just appears; if the photos take more than 4 seconds it shows without either (`ARRIVE_LIMIT_MS` in `site/js/intro.js`). Tune with `RIPPLE_MS`, `POP_FROM`, `GROW_MS`, `BEATS`, `BEAT_ATTACK_MS`, `WOBBLE_PX`, `WOBBLE_DECAY_MS`, `WOBBLE_PERIOD_MS`, `WAVE_PX`, `WAVE_LENGTH_PX` and `WAVE_PERIOD_MS` at the top of `glass.js` (the CSS keyframes are separate).
- **Idle heartbeat:** while the intro is up, the heart gives one soft "lub-dub" in place every 3 seconds (`IDLE_MS` in `site/js/intro.js`), also while a guest is touching or dragging the photos. It does not beat while the page is hidden or with reduced motion. Tune the beat with `IDLE_RIPPLE` in `site/js/glass.js` (`ms` length, `beats` timing and size, `strength`; 0.5 is half as strong as on arrival). Without the bending glass it uses the `heart-soft-beat` CSS keyframes in `base.css`, which are separate.
- **Entering:** pressing the heart stops any beat that is playing, gives one "lub-dub" like the idle one, squeezes it a little from the top of the "dub", then grows it until the home page fills the screen, about 1.6 seconds in all. As it grows it is a glass lens with the home page in it (`site/js/lens.js`): a full-screen canvas draws a still copy of the hero, soft at first, bent toward the heart's edge, settling flat as the real page takes over. The lens is built shortly after the heart arrives, so a press starts at once. The page stays locked until the screen is covered. With reduced motion the intro just disappears. Where the bending glass isn't running, or the lens can't be drawn, a flat heart-shaped window with a white rim opens instead; browsers that can't cut that fade out. Tune the movement with `SQUEEZE_TO`, `SQUEEZE_MS` (also the glow's fade, `.intro-heart::before` in `base.css`), `GROW`, `COVER_MS`, `PRESS_BLEND_MS`, `LENS_REACH` and `PREPARE_MS` in `site/js/intro.js`; the "lub-dub" is `IDLE_RIPPLE` in `site/js/glass.js`. Tune the lens with `LENS_WARP`, `LENS_BULGE`, `LENS_TINT`, `LENS_MAX_SCALE` and the timeline (`LENS_IN` to `LENS_FADE`) at the top of `lens.js`; keep the whole entrance within 1.7 seconds. The window's own settings are `WINDOW_HEART_FADE_MS`, `RIM_IN_MS`, `RIM_OUT_MS` and `.intro-rim` in `base.css`.
- **Fallback:** the CSS glass in `.intro-enter` (`site/css/base.css`), a frosted clear heart, is the base look. It shows without bending where WebGL is missing or fails, if the graphics are lost during the intro, and when the visitor's device asks for reduced transparency (then as a nearly solid white heart).
- **Compare:** add `?glass=css` to the address (e.g. `http://localhost:8080/?glass=css`) to see the frosted look on the same phone.
- **Tuning**, at the top of `site/js/glass.js`: `RIM_PX` (width of the bending edge), `BEND_PX` (how strongly it bends), `BLUR_PX` (blur strength), `RIM_CLEAR` (how sharp the picture stays at the rim, so the bending shows), `WRAP_BAND_PX` and `WRAP_PX` (the thin band along the outline that wraps colours from around the button, and how far out it reaches), `SATURATION`, `RIM_SATURATION` (colour strength in that band), `BRIGHTNESS`, `TINT`, `TINT_COLOR` and `TINT_DEEP` (`TINT` 0 is clear; above that, how much colour, and its top and tip shades), `HEART_ROUND`, `HEART_DIP`, `HEART_DEPTH`, `HEART_TIP` and `HEART_FULL` (the heart's overall softness, the dip's roundness and depth, the tip's roundness, and how much the lower sides curve out), `SHINE` (edge highlights, tinted by the colours at the rim) and `MAX_SCALE` (resolution cap). The frosted fallback, rim glint, focus ring and shadow are styled in `.intro-enter` and `.intro::after`. `tests/glass.test.mjs` covers the logic and fallbacks.

- **When it shows:** on every visit and reload, except when a guest comes back from another page of the site (e.g. "Back" from the RSVP or gallery page), who goes straight to the home page. The rule is in the small script in `<head>` of `site/index.html`, and the intro itself is in `site/js/intro.js`.
- **Turning it off:** an empty `photoField` list (with no hand-made layout) skips the intro, but that also removes the photos.

The photos are 23 scanned Instax prints (mini, square and wide): `site/img/photo-field/01.webp` … `23.webp`, listed in `photoField` in `site/js/config.js`. The originals are kept in `source-media/polaroids/` (not published, so back them up), and `scripts/photo-record.json` records which original became which number. The saved hand-made layout (`site/js/photo-layout.js`) shows each once, at its real size relative to the others (every print is 86 mm tall).

- **Add photos:**
  1. Put the new scans in `source-media/polaroids/`. Each should be an upright Instax mini, square or wide print with a margin of the same light grey (`#F3F3F3`) background around it, like the existing ones.
  2. Run `npm run photos`. Each new scan is converted to sRGB, resized to 1000px on the long side, has everything around the print made transparent (the print stays solid and its shadow see-through, so overlapping photos look like stacked prints), is saved without camera or location data as the next number in `site/img/photo-field/`, and is added to `photoField`. Photos already prepared are left alone, and a scan that doesn't fit is reported and skipped.
  3. Place the new photos in the layout editor (below) and save: they don't appear on the wall until you do. Each starts at the size of the other prints of its format.

  It needs ffmpeg with WebP support (set `FFMPEG` to its path if it isn't found). Colour conversion uses a macOS tool, so on Windows export the scans as sRGB first.
- **Swap a photo:** delete its file in `site/img/photo-field/`, replace the original in `source-media/polaroids/` using the same file name, and run `npm run photos`. It keeps its number and place; if the format changed, adjust its size in the editor.
- **Remove a photo:** delete it in the layout editor, remove its line from `photoField`, and delete its original and web file.
- **Arrange the photos by hand:** run `npm run serve` and open **http://localhost:8080/__layout-editor/** on this computer. It starts from the current arrangement. Drag photos to move them, drag the round handle to resize, and use the buttons (or `[` `]`) to bring a photo forward or send it back. Click a photo in the list on the left to add it, and press Delete to remove the selected one. The dashed box is one copy of the pattern, which repeats in every direction; the faded photos around it show how its edges join up, and the dark-edged box shows what a phone screen sees in the intro (375 × 667; drag its label to move it). The *Check* panel shows how much of the area is covered and warns if a photo is mostly hidden. **Save to site** writes `site/js/photo-layout.js`; open the site preview to see it, then commit and push to publish. **Switch site back to automatic** returns to the afterdusk arrangement. While a hand layout is saved, the site shows exactly the photos placed in it, so new photos must be added in the editor too.
- **Placeholder generator** (not needed now that the real photos are in; it writes `01.jpg` … `20.jpg`, which the site doesn't use):

  ```bash
  FFMPEG=/path/to/ffmpeg node scripts/gen-photo-field-placeholders.mjs
  ```

Tuning, in `site/js/photo-field.js`: `BLOCK` (the arrangement: each slot's position, size and stacking layer, in px of afterdusk's 400 × 800 phone frame); `DENSITY`, `U_MIN` and `U_MAX` (overall size: a lower `DENSITY` means bigger photos); and `LAG_MIN_MS` and `LAG_MAX_MS` (the range of lags behind the depth effect). How far a flick glides is `MOMENTUM_MS` in `site/js/gesture.js`. `tests/photo-field.test.mjs` checks the arrangement, how full it is, and that every photo stays at least 40% visible, so run `npm test` after changing any of these. The intro's fade-out length is `FADE_MS` in `site/js/intro.js` (keep it equal to the `.intro` transition in `site/css/base.css`). Reduced-motion visitors can still drag, but get no glide or depth effect, and the intro disappears without a fade.

## Deploying (GitHub Pages)

`.github/workflows/pages.yml` runs the tests and publishes `site/` on every push to `main`. One-time setup: create a **public** GitHub repository, push this project to it, then in the repo go to **Settings → Pages → Source: GitHub Actions**. The site appears at `https://<your-username>.github.io/<repo-name>/`. All links in the site are relative, so it works the same under a custom domain.

## Cleanup (local tools)

Two portable tools were downloaded outside the project to build and publish the site. Neither is part of the site, and both can be deleted once you are done pushing and encoding video:

- `gh-portable` (in the Windows user folder): GitHub CLI, used to sign in and push. Deleting it does not sign you out of GitHub or stop the site; the saved login is in Windows credential storage (`gh auth logout` removes it first, if you want that).
- `ffmpeg-portable` (in the Windows user folder): ffmpeg, used to encode the hero video (see *Hero video* above). Keep it if you will make another clip.

Also left for later: the real guest list (replace the test rows in the Sheet, run **Wedding → Check guest list**, then clear the test guests' `Code` cells) and the optional custom domain.
