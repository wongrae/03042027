# spiral-opening Specification

## Purpose

Give the home page an opening moment: the hero's first frame in black and white with the designer's spiral of words writing itself over it, which falls away as the guest starts scrolling and the video comes back to colour.

## Requirements

### Requirement: The hero opens in black and white
At the top of the home page, in every site phase, the hero's first frame SHALL show in black and white with the spiral artwork centred over it in its own red, with no glow, outline or backing added. No scroll hint SHALL be shown.

#### Scenario: Arriving through the intro
- **WHEN** a guest presses the heart and the entrance finishes
- **THEN** the hero is in black and white, the red spiral is over it, and the colour picture has not flashed up first

#### Scenario: Different screens
- **WHEN** the page is opened on a narrow phone, a short phone screen or a wide desktop screen
- **THEN** the whole spiral fits on screen, centred, with its proportions kept

### Requirement: The spiral writes itself as the heart opens
When the heart is pressed, the spiral SHALL start writing as the heart starts to grow. Its letters and "o"s SHALL appear one at a time in reading order, from "I'm" inward to "RLD", and the whole spiral SHALL be complete within 2.5 seconds of starting.

#### Scenario: Pressing the heart
- **WHEN** a guest presses the heart
- **THEN** the sentence appears letter by letter, then the "o"s run round the spiral from the outer ring to the inner, ending with "RLD", above the opening heart

#### Scenario: Scrolling before it is complete
- **WHEN** a guest scrolls while the spiral is still being written
- **THEN** writing carries on while the outer pieces already leave, with no jump

### Requirement: The spiral writes itself when the intro is skipped
When the intro is skipped, the spiral SHALL write itself shortly after the page and artwork have loaded, in the same order and time as after the heart. When the browser's back button restores the page, the spiral SHALL write itself again. In both cases, if the guest is scrolled down, writing SHALL wait until they are back at the top.

#### Scenario: Back from RSVP
- **WHEN** a guest returns to the home page from the RSVP page
- **THEN** the black-and-white hero shows and the spiral writes itself, then leaves on scroll as usual

#### Scenario: Browser back button
- **WHEN** a guest returns from the RSVP page with the back button, part way down the page, and scrolls up
- **THEN** the spiral writes itself when they reach the top

#### Scenario: No intro configured
- **WHEN** there are no intro photos
- **THEN** the home page shows and the spiral writes itself

### Requirement: The spiral falls away on scroll
As the guest scrolls from the top, each letter and "o" SHALL drift outward and down like a petal, turning and fading, outermost first and "RLD" last. All SHALL be gone within about one screen of scrolling. Their positions SHALL follow scroll position in both directions and hold still when scrolling stops.

#### Scenario: Scrolling down
- **WHEN** a guest scrolls down from the top
- **THEN** the pieces leave from the start of the sentence inward, and none remain after about one screen

#### Scenario: Scrolling back up
- **WHEN** a guest scrolls back to the top
- **THEN** every piece returns to its place and the spiral is whole again, without being rewritten (unless they have left the page and come back)

#### Scenario: Stopping partway
- **WHEN** a guest stops scrolling partway through
- **THEN** the pieces stay where they are

### Requirement: The video plays as the spiral leaves and colour returns
The hero video SHALL scrub from the first bit of scrolling, while the spiral is leaving. The moving picture SHALL begin in black and white and ease into full colour by the time the spiral has gone. The hero's scroll length and pace SHALL be the same as without the opening.

#### Scenario: First scroll
- **WHEN** a guest scrolls a little from the top
- **THEN** the couple start moving, still black and white, as the first pieces leave, with no jump in picture or shade

#### Scenario: After the spiral
- **WHEN** the last piece has gone
- **THEN** the video is in full colour and carries on to the polaroid as before

#### Scenario: Back at the top
- **WHEN** a guest scrolls back to the top
- **THEN** the first frame shows in black and white

### Requirement: No opening where the hero cannot move
With `prefers-reduced-motion: reduce`, or where the hero video cannot be scrubbed or stops working, the hero SHALL show its colour still with no spiral and no black and white. Without JavaScript the same SHALL happen.

#### Scenario: Reduced motion
- **WHEN** a guest with reduced motion enabled opens the home page
- **THEN** the hero shows the colour still, with nothing writing or falling over it

#### Scenario: Video fails
- **WHEN** the video cannot be loaded
- **THEN** the page shows the colour still and no spiral is left behind

#### Scenario: Artwork fails
- **WHEN** the spiral artwork cannot be loaded
- **THEN** the hero scrubs in colour as it would without the opening

### Requirement: The opening does not get in the way
The spiral SHALL NOT block taps, clicks or scrolling. Its words SHALL be available to screen readers as "I'm happy we get to be together in this world".

#### Scenario: Tapping through
- **WHEN** a guest taps anything under the spiral while it is over the page
- **THEN** the link works

#### Scenario: Screen reader
- **WHEN** a screen reader user reaches the opening
- **THEN** the sentence is read once, as a whole
