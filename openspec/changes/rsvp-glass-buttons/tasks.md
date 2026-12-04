# Tasks

## 1. Glass styles (`site/css/base.css`)

- [x] 1.1 Restyle `.btn-primary` and `.btn-outline` (both clear) as glass capsules with rim and shadow; verify on the verify, not-found, error, confirmation and closed screens, including the closed screen's link button.
- [x] 1.2 Restyle `.pill-choice` and `.stepper button`, with the frosted matte `aria-checked` state; verify selecting and unselecting attendance, dietary and parking, and stepping the party size to both limits.
- [x] 1.3 Add hover, press, disabled and focus states; verify with mouse, keyboard and a busy Continue / Send button that disabled buttons don't react.
- [x] 1.4 Add reduced motion and reduced transparency rules; verify by emulating each setting.
- [x] 1.5 Check text contrast of the buttons, including hover, and verify each is at least 4.5:1 on the form.

## 2. Floating RSVP button (`site/css/base.css`)

- [ ] 2.1 Restyle `a.float-pill` as frosted glass with hover, press and focus states; verify over the hero video, panorama and plain background at phone and desktop widths, with mouse, touch emulation and keyboard.
- [x] 2.2 Add the no-blur, reduced transparency and reduced motion rules; verify each by emulation or by temporarily disabling the blur.
- [x] 2.3 With `?now=2027-03-20` on the home page, verify the countdown looks and behaves as before.

## 3. Integration checks

- [x] 3.1 With `npm run serve` and `npm run mock`, open `http://localhost:8080/rsvp/?api=http://localhost:8787/` and walk through every screen at 320px, 375px and desktop widths; verify nothing is clipped or overlapping. Use `?now=2027-03-20` for the closed screen.
- [ ] 3.2 Check in Safari, and on a real phone if one is available (including scrolling smoothness behind the floating button); record what could not be checked.
- [x] 3.3 Run `npm test` and verify all tests pass; confirm the gallery page, and the home page apart from the floating button, look unchanged.
