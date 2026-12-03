# Media guide: hero video, info image and panorama

How to prepare the three pieces of media that replace the placeholders on the main page. These are phone-first: most guests will open the site on a phone.

---

## 1. Hero video (scroll-scrubbed)

### How the site shows it
- The video fills the **whole phone screen** (full width, full height), cropped to fit like a "fill" setting.
- It stays **pinned** while the guest scrolls, and their scroll moves it forward and backward, frame by frame. It never plays on its own and is always muted.
- **Playback speed doesn't matter.** Guests never see it play. Only two things matter:
  1. **How many frames** it has: smoothness and file size.
  2. **How long the file says it is**: how far guests scroll. Claude can change this when encoding or in the code.

### Premiere Pro sequence
| Setting | Value |
|---|---|
| Frame size | **1080 × 1920** (9:16 vertical), square pixels, progressive |
| Frame rate | **50p** (same as the footage) |
| Audio | None |

### Which footage, and how long
- Footage is shot at **50p**. Pick about **4 seconds** of real action and export it **as is, at 50p**. That's ~200 frames.
- **No need to conform it to 25p or make it slow-mo.** A 4s 50p export and an 8s 25p conform have exactly the same frames. When encoding, Claude stretches it to ~8s for the scroll length without dropping frames.
- **Don't put the clip in a 25p sequence or export at 25 fps.** Premiere would throw away every other frame, and that makes the scrub choppier.
- **Don't use Optical Flow** or frame blending to make extra frames. It warps hands, hair and fabric, which shows badly in a slow scrub.
- If the moment you want really lasts longer than 4s in real life, it can be longer. More frames make a bigger file, though, so keep it reasonable.
- **The clip's timing is curated in Premiere.** Claude uses the whole export, every frame from first to last, and never trims or cuts it. Only the scroll pace (how much scrolling moves through it) gets adjusted.
- In Premiere, set the clip's **Time Interpolation to Frame Sampling** and keep it at 100% speed. Frame Blending (the default when the frame rate or speed changes) bakes see-through "ghost" double images into frames, which show up badly in a slow scrub.

### Framing: safe zones
- Modern phones are taller and narrower than 9:16 (an iPhone 15/16 is about 9:19.5), so **about 100 px is cut off each side** of the 1080-wide frame.
  → Keep faces and anything important inside the **middle ~880 px**.
- Safari's toolbar can cover the bottom of the screen.
  → Keep key content out of the **bottom ~10%**.
- On desktop, a vertical video gets cropped to a band across its middle. That's expected for a phone-first site. A blurred backdrop or side bars can be added later if wanted.

### Footage that scrubs well
- **Slow, steady motion** (gentle camera moves, slow turns, fabric, hair) looks dreamy. Fast pans and whip moves look jumpy in any scrub. Hard cuts are fine.
- The **first frame** is the still guests see while it loads (and the fallback image), so make it a good picture.
- The home page **opens in black and white** on the first frame, with the spiral of words over it, so check the first frame reads well that way too.
- The **last frame** is what's on screen as guests scroll on to the next section.

### Smoothness and scroll feel
- 50p footage means each frame is only 1/50 s after the last, so every step is tiny. That's what makes it read as slow motion rather than stutter.
- With ~200 frames over ~3 screen-heights of scrolling, the frame changes about every 13 px of scrolling. On a very slow scroll, guests see small frame steps a few times a second. Every scroll-scrubbed site works like this.
- **Scroll length:** the running part gets about 1.2 screens of scrolling per second of video, and the polaroid part a sixth of that (six times as fast). The current clip takes about 2.4 screens plus a short hold on the last frame. If a new clip's polaroid starts at a different time, `POLAROID_START_S` in `site/js/hero.js` has to change too.
- If it doesn't feel dreamy enough on a real phone:
  - **change the pace** (`RUN_VH_PER_SECOND` and `POLAROID_VH_PER_SECOND` in `site/js/hero.js`)
  - Don't trim the clip or blend frames to fix it: the timing is curated, and blended frames look like ghosting.

### Export from Premiere (high-quality master)
- **H.264**, 1080 × 1920, **50 fps**, VBR 2-pass, about **20–30 Mbps** target, **audio off**.
- Or **ProRes 422** if the file is easy to transfer. Even better.
- Don't compress it yourself. Claude re-encodes it at **full quality**: full 1080 × 1920 (no downscaling), CRF 21, every frame a keyframe, every frame kept. That looks almost identical to the export. Every frame being a keyframe makes the file bigger than the master (84 frames came to ~10 MB), so the file can go over ~10 MB. Quality comes first.

### Tip: test first
Send a rough 4s 50p clip before the final edit. It can go into the hero so you can scroll it on your phone and judge the feel before finishing.

---

## 2. Info section image (date, time, venue)

The whole info section (the text with the date, time and venue) gets replaced by one image designed in Photoshop or Canva. No layout work happens in the code.

### Canvas
- **Width: 1290 px.** That's the widest common phone (430 points across) at 3× pixel density, so it's sharp on every phone. Narrower phones scale it down.
- **Height: anything.** Guests just scroll longer. Try to stay **under ~10,000 px tall**, because iPhones can quietly blur very large images. If it's taller, Claude will cut it into stacked slices that join seamlessly.
- Canva: **Custom size → 1290 × (your height) px**.

### Design tips
- **Text size:** at least **42 px** on the 1290 canvas (about 14 pt on a phone). It's scaled down to about 84% on narrower Android phones, so bigger is safer for small print.
- **Side margins:** leave about **80–100 px** left and right. Nothing is cropped, but it shouldn't feel cramped.
- **"Get directions" link:** an image can't contain a working link. Design a button or label where you want it, and Claude will put an invisible tap area over that spot that opens Google Maps. Do the same for any other link you want.

### Export
- **PNG** at 1× (exactly **1290 px wide**).
- If the PNG is very large (for example a full photo background), **JPEG at maximum quality** is fine instead.
- Don't compress it yourself. Claude will:
  - compress it for the web
  - add alt text with the date, time and venue for screen readers
  - center it at phone width on the blush background on desktop, so it isn't stretched huge

---

## 3. Panorama (the looping picture below the info section)

### How the site shows it
- It spans the **full screen width**. The section is about **1.09 times as tall as the screen is wide** (928/848), and never taller than the screen.
- Your picture **fills that height**. Nothing is cut off the top or bottom, and it isn't stretched.
- The page background is **`#F3F3F5`**. Use it around your photos if the picture should blend into the page.
- Guests swipe sideways to see the rest, and it **loops**: after the right edge comes the left edge again.
- It **opens at the left edge**, so put what guests should see first there.

### Size
| Setting | Value |
|---|---|
| Height | about **1800 px** |
| Width | as long as you like, from about **4000 px** (narrower repeats on screen on a wide desktop) |
| Total pixels | at most about **16 million**, for example **8800 × 1800** |
| File | **JPEG**, sRGB, about **2 MB** |

The upper limits are cautious guidelines, not measured ones: very large images can load slowly or look blurry on phones. If your picture needs to be longer, ask Claude.

### What guests see at once
At 1800 px tall, a phone held upright shows about **1650 px** of the width at a time. A 1920 × 950 desktop window shows about **3600 px**.

### Make the loop join invisible
- The **right edge must continue into the left edge**.
- **To check it:** in Photoshop, **Filter → Other → Offset**, move it horizontally by half the width with **Wrap Around** on. The join is now in the middle, where you can see and fix it. Undo the offset (or don't save it) before exporting. In any other app, put two copies side by side and look where they meet.
- **A row of separate photos:** combine them into one file, and make the margin at each end **half** the gap between photos, so the gap across the join matches the others. The placeholder does this (450 px at each end, 900 px between 900 px boxes).

### Handing it over
Keep the original in `source-media/panorama/`. The site uses `site/img/panorama.jpg`.

---

## Handing over
Put the files anywhere in this project folder (originals go in `source-media/`, which isn't published) and tell Claude. Claude will then:
1. Encode the hero video: re-time it to ~8s with no frames dropped, every frame a keyframe, under ~10 MB.
2. Make the hero still from the video's first frame, and its black-and-white copy for the opening.
3. Swap in the info image (slicing it if needed), adding the tap area for directions and the alt text.
4. Compress the panorama if needed and save it as `site/img/panorama.jpg`.
5. Test them, then you check on a real iPhone and Android phone.

<details>
<summary>Encoding notes (for Claude)</summary>

Re-time 50p to 25p without dropping frames, so 4s becomes 8s, then encode all-keyframe as in the README:

```bash
ffmpeg -i source-media/hero/<clip>.mov -an \
  -vf "setpts=2.0*PTS,scale=720:-2" -r 25 \
  -c:v libx264 -preset slow -crf 28 -g 1 -pix_fmt yuv420p -movflags +faststart \
  site/video/hero.mp4
ffmpeg -i site/video/hero.mp4 -frames:v 1 -q:v 4 site/img/hero-still.jpg
# black-and-white copy for the opening: redo it whenever hero-still.jpg changes
# (the same grey as the browser's grayscale(), so nothing shifts when the video takes over)
ffmpeg -i site/img/hero-still.jpg -vf "format=rgb24,colorchannelmixer=.2126:.7152:.0722:0:.2126:.7152:.0722:0:.2126:.7152:.0722,format=yuvj420p" -q:v 3 site/img/hero-still-bw.jpg
```

Raise the width (for example to 900) if the file stays well under 10 MB. Adjust `-crf` to trade size against quality.
</details>

## Spiral artwork (the opening)

The spiral that writes itself over the hero is `site/img/spiral.png` (transparent background, red writing). If it changes, replace the file and run `node scripts/cut-spiral.mjs`, which cuts it into letters in writing order. The letters and "o"s must not touch each other.
