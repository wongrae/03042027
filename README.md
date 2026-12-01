# Wedding site

Wedding website: the date, time and venue are set in the site itself (`site/`), not repeated here.
Plain static HTML/CSS/JS in `site/`, hosted on GitHub Pages. RSVPs and the guest list live in a private Google Sheet, accessed through a Google Apps Script web app (`backend/`).

The plan lives in `openspec/changes/initial-site-build/` (proposal, specs, design, tasks).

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
| 3 — wedding day | `http://localhost:8080/?now=2027-04-03` |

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
| `source-media/hero/` | The Premiere master of the hero clip (`hero-master-50p-v2.mp4`, 50 fps, 62 frames). Re-encode from this. | No (git-ignored, this computer only: back it up) |
| `source-media/swipe/` | The real swipe clip's master, once supplied | No (git-ignored) |
| `site/video/` | Web encodes the site plays: `hero.mp4`, `swipe.mp4` (placeholder) | Yes |
| `site/img/` | Stills shown while videos load (`hero-still.jpg`, `swipe-still.jpg`), the gallery-teaser placeholders (`photo-*.jpg`) and the intro's photo-field photos (`photo-field/`) | Yes |
| `design-reference/placeholder-images/` | Original mockup placeholders, kept as reference only; the site doesn't load them | Committed, not served |

## Hero video (scroll-scrubbing)

The hero is a scroll-scrubbed video with no text over it (the names are in the info section below). The frame follows how far you have scrolled, forwards and backwards (no autoplay). It is already switched on with `site/video/hero.mp4` (`heroVideo` in `site/js/config.js`), and `site/img/hero-still.jpg` is the picture shown while it loads and as the fallback.

To use a different clip:

1. Make it **short, silent and all-keyframe**: every frame a keyframe is what lets it scrub smoothly *backwards* as well as forwards (especially on iPhones). With [ffmpeg](https://ffmpeg.org/):

   ```bash
   ffmpeg -i source-media/hero/hero-master-50p-v2.mp4 -an \
     -c:v libx264 -preset slow -crf 21 -g 1 -pix_fmt yuv420p -movflags +faststart \
     site/video/hero.mp4
   ffmpeg -i site/video/hero.mp4 -frames:v 1 -q:v 2 site/img/hero-still.jpg
   ```

   - **Full quality:** keep the full 1080 × 1920 (no `scale`) at `-crf 21`. That looks almost identical to the export. Don't go back to 720 px or `-crf 28`, which look visibly soft. `-g 1` makes the file bigger than the master, and over ~10 MB is acceptable.
   - **Never trim the clip** (no `-t` or `-ss`): its timing is curated in Premiere. All frames are kept, and only the scroll pace changes.
   - **Scroll pace:** the current hero is encoded at its real length (above). To give the same frames more scroll, add `-vf "setpts=<factor>*PTS" -r <source fps ÷ factor>` (for example, 50 fps × 2.5 → `-r 20`). That spreads the frames over a longer file without dropping or duplicating any. Check that the encoded frame count matches the source.
   - **No ghosting:** export from Premiere with Time Interpolation set to *Frame Sampling*, not Frame Blending or Optical Flow (see `MEDIA-GUIDE.md`).
   - The second command makes the still from the first frame so there is no flash when the video appears. Keep original clips in `source-media/` (not published).
2. If the file name changes, update `heroVideo` in `site/js/config.js`, then commit and push.
3. Test on a real iPhone and an Android phone: scroll down and back up; the frame should follow your finger in both directions.

How long the scroll takes is set automatically from the clip length (in screen heights, locked in px by `hero.js` so in-app browsers like the Google app, which resize the page as their toolbars show and hide, don't re-crop or jump the video mid-scroll; 100vh plus 40vh per second of video, between 250vh and 700vh), plus a 25vh hold at the end where the last frame stays pinned before the next section comes up (`HOLD_VH` in `site/js/hero.js`). To change the pace, edit `SCROLL_VH_PER_SECOND` in `site/js/hero.js`. Very short clips (under ~2.5 s) always get the minimum, so for those change `MIN_TRACK_VH` instead. The video handling shared with the swipe video (iPhone priming, smooth gliding between frames) is in `site/js/video-scrub.js`.

Scrubbing is skipped (the still image stays) for visitors who ask their device for reduced motion, and on browsers that cannot pin the hero; if the video fails to load it retries once, then falls back to the still. When a visitor leaves the tab and comes back, iOS can leave the video unable to redraw when scrubbed, so a fresh video element is swapped in on top of the old one and the old one is removed once the new one shows the right frame (`site/js/video-scrub.js`). An error while the tab is hidden is ignored for the same reason. Scrubbing never seeks to the exact end of the clip (it stops 5 ms short, still inside the last frame): on iPhone a video at its very end counts as "ended", is drawn shrunk instead of cropped to fill, and jumps when scrolled back (`END_MARGIN` in `site/js/video-scrub.js`). If iPhone seeking is still jerky with your clip, the fallback is to draw an image sequence onto a `<canvas>` using the same scroll progress: ask Claude to add that.

## Swipe video (below the info section)

The section under the date/time/venue text is a second scrubbed video, driven by sideways swipes instead of scrolling. Swiping left advances it and swiping right rewinds it. Swiping up or down over it still scrolls the page, and it is not pinned. On desktop, a sideways trackpad swipe, a mouse drag or the ← → keys (after clicking or tabbing to it) scrub it. It currently uses a **placeholder** clip: `site/video/swipe.mp4` (`swipeVideo` in `site/js/config.js`), with `site/img/swipe-still.jpg` as its still.

To use the real clip, encode it the same way as the hero clip (keep the original in `source-media/swipe/`):

```bash
ffmpeg -i source-media/swipe/<your-clip>.mp4 -an \
  -c:v libx264 -preset slow -crf 22 -g 1 -pix_fmt yuv420p -movflags +faststart \
  site/video/swipe.mp4
ffmpeg -i site/video/swipe.mp4 -frames:v 1 -q:v 4 site/img/swipe-still.jpg
```

`-crf 22` is gentler than the hero's 28: detailed landscapes break up into blotches at 28. For a large source (1080p or more), add `-vf "scale=1280:-2"` after `-an` and check the file is under ~10 MB. The section is full width and twice as tall as the clip's shape, so the sides of the video are cropped (`aspect-ratio` on `.swipe-shell > img` in `site/css/base.css`, set from the clip's 848x464; update it if the real clip has a different shape). It is never taller than the screen. How far you swipe to get through the whole clip is set by `SWIPE_WIDTHS_PER_CLIP` in `site/js/swipe.js` (default 2.25 section-widths; lower is faster). Reduced-motion visitors, and browsers where the video fails to load, see the still.

## Intro: the photo field and the Enter button

When guests open the site, the first thing they see is a full-screen wall of photos, copied from the phone layout of afterduskmedia.com, that they drag around in any direction with a finger or a mouse. It repeats endlessly, keeps gliding briefly after a flick, and the photos trail the drag by slightly different amounts for a sense of depth (settling back into place when it stops). A mouse wheel or trackpad scroll in any direction, or the arrow keys (after clicking or tabbing to it), also move the photos. The page behind can't be scrolled while the intro is up.

An **Enter** button sits in the middle of the screen. Pressing it fades the intro away and shows the home page at the top of the hero video. The button's look is a **placeholder**: restyle it in `.intro-enter` in `site/css/base.css`, and change its wording in `site/index.html` (`#intro`).

- **When it shows:** on every visit and reload, except when a guest comes back from another page of the site (e.g. "Back" from the RSVP or gallery page), who goes straight to the home page. The rule is in the small script in `<head>` of `site/index.html`, and the intro itself is in `site/js/intro.js`.
- **Turning it off:** an empty `photoField` list (with no hand-made layout) skips the intro, but that also removes the photos.

The photos are currently **placeholders**: `site/img/photo-field/01.jpg` … `20.jpg`, listed in `photoField` in `site/js/config.js`.

- **Swap a photo:** replace a file with a real photo of the **same name** (e.g. save it as `site/img/photo-field/07.jpg`). Resize to about **1200px on the long side** and save as JPEG first. Phone photos straight off the camera are several MB each. Photos are never cropped (so a Polaroid-style border is fine), and each goes to the slot closest to its shape. For the layout to match afterdusk exactly, crop each photo to the shape of the placeholder it replaces:
  - **Tall 2:3** (e.g. 800 × 1200): 01, 04, 07, 08, 12, 15, 18, 19
  - **Portrait 5:6** (e.g. 1000 × 1200): 02, 05, 06, 09, 11, 13, 16, 17, 20
  - **Landscape 5:4** (e.g. 1200 × 960): 03, 10, 14

  Other shapes work too, but then gaps and overlaps shift a little from the original.
- **More or fewer photos:** add or remove lines in `photoField` (e.g. add `'./img/photo-field/21.jpg'`). Every 11 photos fill one copy of the arrangement, and spare slots show a second copy of another photo (so 22 photos fill two copies exactly). An empty list means no intro.
- **Arrange the photos by hand:** run `npm run serve` and open **http://localhost:8080/__layout-editor/** on this computer. It starts from the current arrangement. Drag photos to move them, drag the round handle to resize, and use the buttons (or `[` `]`) to bring a photo forward or send it back. Click a photo in the list on the left to add it, and press Delete to remove the selected one. The dashed box is one copy of the pattern, which repeats in every direction; the faded photos around it show how its edges join up, and the dark-edged box shows what a phone screen sees in the intro (375 × 667; drag its label to move it). The *Check* panel shows how much of the area is covered and warns if a photo is mostly hidden. **Save to site** writes `site/js/photo-layout.js`; open the site preview to see it, then commit and push to publish. **Switch site back to automatic** returns to the afterdusk arrangement. While a hand layout is saved, the site shows exactly the photos placed in it, so add new photos in the editor too (after adding them to `photoField`).
- **Remake the placeholders** (overwrites files of the same name, so move real photos out first):

  ```bash
  FFMPEG=/path/to/ffmpeg node scripts/gen-photo-field-placeholders.mjs
  ```

Tuning, in `site/js/photo-field.js`: `BLOCK` (the arrangement: each slot's position, size and stacking layer, in px of afterdusk's 400 × 800 phone frame); `DENSITY`, `U_MIN` and `U_MAX` (overall size: a lower `DENSITY` means bigger photos); `LAG_MAX_MS` (strength of the depth effect); and `MOMENTUM_MS` (how far a flick glides). `tests/photo-field.test.mjs` checks the arrangement, how full it is, and that every photo stays at least 40% visible, so run `npm test` after changing any of these. The intro's fade-out length is `FADE_MS` in `site/js/intro.js` (keep it equal to the `.intro` transition in `site/css/base.css`). Reduced-motion visitors can still drag, but get no glide or depth effect, and the intro disappears without a fade.

## Deploying (GitHub Pages)

`.github/workflows/pages.yml` runs the tests and publishes `site/` on every push to `main`. One-time setup: create a **public** GitHub repository, push this project to it, then in the repo go to **Settings → Pages → Source: GitHub Actions**. The site appears at `https://<your-username>.github.io/<repo-name>/`. All links in the site are relative, so it works the same under a custom domain.

## Cleanup (local tools)

Two portable tools were downloaded outside the project to build and publish the site. Neither is part of the site, and both can be deleted once you are done pushing and encoding video:

- `gh-portable` (in the Windows user folder): GitHub CLI, used to sign in and push. Deleting it does not sign you out of GitHub or stop the site; the saved login is in Windows credential storage (`gh auth logout` removes it first, if you want that).
- `ffmpeg-portable` (in the Windows user folder): ffmpeg, used to encode the hero video (see *Hero video* above). Keep it if you will make another clip.

Also left for later: the real guest list (replace the test rows in the Sheet, run **Wedding → Check guest list**, then clear the test guests' `Code` cells) and the optional custom domain.
