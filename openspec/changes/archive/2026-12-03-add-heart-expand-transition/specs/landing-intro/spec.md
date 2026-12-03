# Spec Delta

## MODIFIED Requirements

### Requirement: Entering the site
Activating the Enter button SHALL end any heartbeat in progress at once, without the heart jumping, and then move it in this order: one "lub-dub" like the idle one; from the top of the "dub", one smooth squeeze to a little smaller than its resting size; then growth alone, with no pause or reversal, until it covers the screen. The growing shape SHALL stay a heart and look like a glass lens carrying the home page: the hero comes into focus inside it, stretched toward its edge and magnified in the middle, with an outline as thin as the idle heart's. The photos outside it SHALL NOT bend. The growing heart, as a lens or a flat window, SHALL have no pink glow or pink rim; the idle heart's shadow SHALL fade out during the squeeze rather than vanish at once. It SHALL end flat, sharp and lined up with the home page at the top of the hero, ready to scroll as it does today.

The whole entrance SHALL finish within 1.7 seconds and SHALL start moving as soon as Enter is activated, including the first time. Once entered, the intro SHALL NOT come back until the page is loaded again. With `prefers-reduced-motion: reduce` the intro SHALL disappear at once, with no heartbeat. Where the lens cannot be drawn, or the bending glass is not running, the same "lub-dub" and squeeze SHALL lead into a flat heart-shaped window showing the home page; where that cannot be drawn either, they SHALL lead into a fade.

#### Scenario: Pressing Enter
- **WHEN** a visitor presses the Enter button
- **THEN** the heart gives a "lub-dub", squeezes a little, then grows as a glass lens with the hero inside until the screen shows the hero at its start, and scrolling scrubs the hero as before

#### Scenario: Pressing mid-beat
- **WHEN** a visitor presses Enter during the arrival heartbeat or an idle one
- **THEN** that beat stops without a jump and the entrance's own "lub-dub", squeeze and growth play cleanly, with no other beat on top

#### Scenario: Any screen shape
- **WHEN** the entrance finishes on a tall phone or a wide desktop screen
- **THEN** no part of the intro is left in any corner, and the picture does not shift as the real page takes over

#### Scenario: Pressing twice or scrolling during it
- **WHEN** a visitor presses again or scrolls during the entrance
- **THEN** the entrance carries on once without restarting, and the page is at the top of the hero when it finishes

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion enabled presses Enter
- **THEN** the intro disappears at once and the home page shows

#### Scenario: Lens not available
- **WHEN** a visitor presses Enter on a page opened with `?glass=css`, or in a browser that cannot draw the lens
- **THEN** the heart gives a "lub-dub" and squeeze, and a flat heart-shaped window opens onto the home page

#### Scenario: Window not supported
- **WHEN** the browser can draw neither the lens nor the heart-shaped window
- **THEN** the heart gives a "lub-dub" and squeeze and the intro fades out

### Requirement: The heart is usable while it ripples
The ripple SHALL NOT block activating Enter or dragging the photos, and a press SHALL be answered at once, without waiting for the ripple to finish.

#### Scenario: Eager visitor
- **WHEN** a visitor activates the Enter button while it is still rippling
- **THEN** the ripple stops and entering starts straight away, with the "lub-dub", the squeeze and then the growth

### Requirement: The heart beats while idle
While the intro is showing, the Enter button SHALL give a single soft "lub-dub" every 3 seconds, counted from the start of one heartbeat to the start of the next. It SHALL beat in place, visibly gentler than on arrival, settle within 1.2 seconds and stay usable throughout. It SHALL stop beating idly as soon as Enter is activated. Where the bending glass is not running, it SHALL beat in the same rhythm without bending.

#### Scenario: Waiting on the intro
- **WHEN** a visitor leaves the intro untouched for 10 seconds after the heart arrives
- **THEN** the heart beats "lub-dub" softly three times, resting in between, without shrinking or growing in again

#### Scenario: Without the bending glass
- **WHEN** a visitor waits on the intro opened with `?glass=css`
- **THEN** the frosted heart beats softly now and then

### Requirement: Enter button
The intro SHALL show an "Enter" button fixed in the middle of the screen, on top of the photos, that stays in place while the photos are dragged. It SHALL be reachable and usable with the keyboard. It SHALL look like a clear glass heart: the photos behind show through blurred, with a clear rim, highlights and a soft grey shadow, and no text inside it. Its accessible name SHALL be "Enter". Only the heart itself SHALL respond to taps and clicks.

#### Scenario: Dragging around the button
- **WHEN** a visitor drags the photos
- **THEN** the photos move underneath and the Enter button stays centred

#### Scenario: Keyboard
- **WHEN** a keyboard user tabs through the intro
- **THEN** they reach the Enter button, see a focus outline around the heart, and can activate it with Enter or Space

#### Scenario: Tapping beside the heart
- **WHEN** a visitor taps just outside the heart, in a corner of the space it sits in
- **THEN** the intro stays and the photos can be dragged from there

#### Scenario: Over light and dark photos
- **WHEN** the button is over a very light or a very dark part of a photo
- **THEN** the heart's outline can still be made out

#### Scenario: Screen reader
- **WHEN** a screen reader user reaches the button
- **THEN** it is announced as a button named "Enter"

### Requirement: Glass fallback
Where the bending effect cannot run or stops working, or the visitor asks their device for reduced transparency, the button SHALL still appear and work as the same heart, without bending: frosted clear, or a nearly solid white for reduced transparency or where blur is unavailable. Adding `?glass=css` to the address SHALL show the button without bending.

#### Scenario: Graphics not available
- **WHEN** the browser cannot provide the graphics support, or loses it during the intro
- **THEN** a frosted clear heart shows, with no blank or broken area, and still enters the site

#### Scenario: Comparing looks
- **WHEN** a visitor opens the home page with `?glass=css`
- **THEN** the button is a frosted clear heart without bending
