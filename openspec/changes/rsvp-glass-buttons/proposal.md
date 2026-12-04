# Proposal

## Why

The RSVP page's flat clay buttons look unrelated to the liquid glass Enter heart that guests see on the landing page. Giving the form's buttons, and the home page's floating RSVP button that leads to it, the same glass treatment makes the site feel like one piece.

## What Changes

- Every button in the RSVP flow gets a liquid glass look: Continue, Send / Update RSVP, Edit my RSVP, Try again, Back to the website (closed screen), the attendance, dietary and parking choice pills, and the party size − and + buttons.
- The look follows the Enter heart's CSS glass: translucent fill, bright rim glint, soft grey shadow, a small springy swell under a mouse and a squeeze when pressed. Buttons become fully rounded capsules.
- All buttons are clear, glossy glass, with no colour tint. Pressing one turns it frosted matte; a selected pill stays matte, with a bolder label and no coloured outline.
- The home page's floating RSVP button becomes a clear glass capsule that blurs whatever is behind it.
- Out of scope:
  - The text links "← Back", "Not you?", "Cancel" and "Back to the website" (confirmation screen).
  - The countdown that replaces the floating button after RSVPs close. It is not a button and keeps its current look.
  - The WebGL bending lens.
  - The background colour: the RSVP page already uses the home page's `#F3F3F5`, so there is nothing to change.
  - Any change to form fields, wording or behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rsvp-flow`: adds requirements for how the form's buttons look, show their state, and respect accessibility settings.
- `site-phases`: adds a requirement for the look of the Phase 1 floating RSVP button.

## Impact

- `site/css/base.css`: button, choice pill and stepper styles (RSVP page section; no other page uses these classes) and the floating button's style.
- `site/index.html`, `site/rsvp/index.html`: an empty touch handler on `<body>` so iPhones show the pressed look. No changes to `site/js/`, the backend, or dependencies.
