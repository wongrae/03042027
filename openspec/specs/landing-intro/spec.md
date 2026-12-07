# landing-intro Specification

## Purpose

A full-screen opening for the home page, like afterduskmedia.com: the drag-around photo field fills the screen, and an Enter button takes the visitor into the site.

## Requirements

### Requirement: Intro fills the screen on arrival
When a visitor opens the home page, the site SHALL first show the photo field (per `photo-field`) filling the whole visible screen, in every site phase, above all other page content. The home page SHALL NOT be visible before the intro appears, even briefly.

#### Scenario: Opening the site
- **WHEN** a visitor opens the home page from a link, a bookmark or by typing the address
- **THEN** the screen is filled edge to edge with the photo field, with no hero or invitation section showing, and the hero never flashes up first

#### Scenario: Reload
- **WHEN** a visitor reloads the home page
- **THEN** the intro shows again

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

### Requirement: Entering the site
Activating the Enter button SHALL end any heartbeat in progress at once, without the heart jumping, then give one "lub-dub" like the idle one, one smooth squeeze from the top of the "dub" to a little under resting size, and growth alone, with no pause or reversal, until it covers the screen. It SHALL end on the home page at the top of the hero, ready to scroll. Once entered, the intro SHALL NOT come back until the page is loaded again.

#### Scenario: Pressing mid-beat
- **WHEN** a visitor presses Enter during the arrival heartbeat or an idle one
- **THEN** that beat stops without a jump and the entrance's own "lub-dub", squeeze and growth play cleanly, with no other beat on top

#### Scenario: Pressing twice or scrolling during it
- **WHEN** a visitor presses again or scrolls during the entrance
- **THEN** the entrance carries on once without restarting, and the page is at the top of the hero when it finishes

### Requirement: The heart opens as a glass lens
The growing shape SHALL stay a heart and look like a glass lens carrying the home page: the hero, as it will appear once entered (black and white, per `spiral-opening`), comes into focus inside it, stretched toward its edge and magnified in the middle, with an outline as thin as the idle heart's and no pink glow or rim. The heart's shadow SHALL fade out during the squeeze. The photos outside it SHALL NOT bend. It SHALL end flat, sharp and lined up with the home page.

#### Scenario: Pressing Enter
- **WHEN** a visitor presses the Enter button
- **THEN** the heart gives a "lub-dub", squeezes a little, then grows as a glass lens with the black-and-white hero inside and the spiral writing above it, until the screen shows the hero at its start, and scrolling scrubs the hero

#### Scenario: Any screen shape
- **WHEN** the entrance finishes on a tall phone or a wide desktop screen
- **THEN** no part of the intro is left in any corner, and the picture does not shift as the real page takes over

### Requirement: The entrance keeps its time and falls back
The entrance SHALL finish within 1.7 seconds and start moving as soon as Enter is activated, including the first time. With `prefers-reduced-motion: reduce` the intro SHALL disappear at once. Where the lens cannot be drawn or the bending glass is not running, the same "lub-dub" and squeeze SHALL lead into a flat heart-shaped window with no pink rim; where that cannot be drawn either, into a fade.

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion enabled presses Enter
- **THEN** the intro disappears at once and the home page shows

#### Scenario: Lens not available
- **WHEN** a visitor presses Enter on a page opened with `?glass=css`, or in a browser that cannot draw the lens
- **THEN** the heart gives a "lub-dub" and squeeze, and a flat heart-shaped window opens onto the home page

#### Scenario: Window not supported
- **WHEN** the browser can draw neither the lens nor the heart-shaped window
- **THEN** the heart gives a "lub-dub" and squeeze and the intro fades out

### Requirement: The page behind is locked
While the intro is showing, the home page behind it SHALL NOT scroll by any means (touch, wheel, trackpad, keyboard), and keyboard focus SHALL NOT move into it.

#### Scenario: Scroll attempt during the intro
- **WHEN** a visitor scrolls the mouse wheel or swipes up on the intro
- **THEN** the photos move and, after pressing Enter, the page is still at the top of the hero

#### Scenario: Tabbing during the intro
- **WHEN** a keyboard user presses Tab repeatedly during the intro
- **THEN** focus stays on the intro's photo field and Enter button, never the RSVP button or links behind it

### Requirement: Returning guests skip the intro
When a visitor arrives at the home page from another page of this site (for example the "Back" link on the RSVP or gallery page), the home page SHALL show directly with no intro. Reloading the page is not arriving: it SHALL show the intro.

#### Scenario: Reload after coming back
- **WHEN** a guest returns from the RSVP page and then reloads the home page
- **THEN** the intro shows

#### Scenario: Back from RSVP
- **WHEN** a guest on the RSVP page clicks "Back to the website"
- **THEN** the home page shows at the hero with no intro

#### Scenario: Arriving from elsewhere
- **WHEN** a visitor opens the home page from a message, another website or a bookmark
- **THEN** the intro shows

### Requirement: Works without the photos
If JavaScript is unavailable or no photos are configured, the home page SHALL show directly with no intro and no blank screen.

#### Scenario: Empty photo list
- **WHEN** `config.photoField` is empty and there is no hand-made layout
- **THEN** the home page shows at the hero with no intro

### Requirement: The button's edges bend the photos
On browsers able to draw it, including current iPhone and Android browsers, the Enter button SHALL bend the photos behind it around its edges like a lens, leaving the middle nearly undistorted.

#### Scenario: A photo edge passes under the button
- **WHEN** a straight edge of a photo is moved under the button's rim, on an iPhone or an Android phone
- **THEN** the edge appears curved near the rim and nearly straight in the middle

### Requirement: The glass keeps up with the wall
What the button shows SHALL match where the photos behind it are, however they are moved and while they trail and glide, and SHALL be correct on first appearance and after the screen is resized or rotated.

#### Scenario: Flick
- **WHEN** a visitor flicks the wall
- **THEN** the picture in the button moves with the photos around it, without visibly lagging or jumping, until they settle

#### Scenario: Rotating the phone
- **WHEN** a visitor rotates their phone during the intro
- **THEN** the button shows the photos that are now behind it

### Requirement: Glass fallback
Where the bending effect cannot run or stops working, or the visitor asks their device for reduced transparency, the button SHALL still appear and work as the same heart, without bending: frosted clear, or a nearly solid white for reduced transparency or where blur is unavailable. Adding `?glass=css` to the address SHALL show the button without bending.

#### Scenario: Graphics not available
- **WHEN** the browser cannot provide the graphics support, or loses it during the intro
- **THEN** a frosted clear heart shows, with no blank or broken area, and still enters the site

#### Scenario: Comparing looks
- **WHEN** a visitor opens the home page with `?glass=css`
- **THEN** the button is a frosted clear heart without bending

### Requirement: The heart arrives with a heartbeat
When the intro opens, the Enter button SHALL appear once, after the photos are in place, by growing in and beating twice, each beat a strong thump then a softer one, with its outline shaking and waves crossing its surface. Within 2 seconds of appearing it SHALL settle into its resting shape and look. If the photos take long to load, the button SHALL appear anyway within 4 seconds.

#### Scenario: Opening the site
- **WHEN** a visitor opens the home page and the photos have been placed
- **THEN** the heart grows in at the middle, beats "lub-dub, lub-dub", and comes to rest looking as it did before this change

#### Scenario: Slow connection
- **WHEN** the photos have not loaded after 4 seconds
- **THEN** the heart is showing and can be used

### Requirement: The heart is usable while it ripples
The ripple SHALL NOT block activating Enter or dragging the photos, and a press SHALL be answered at once, without waiting for the ripple to finish.

#### Scenario: Eager visitor
- **WHEN** a visitor activates the Enter button while it is still rippling
- **THEN** the ripple stops and entering starts straight away, with the "lub-dub", the squeeze and then the growth

### Requirement: Calmer arrival where needed
With `prefers-reduced-motion: reduce`, the button SHALL appear without popping or rippling. Where the bending glass is not running, it SHALL appear beating in the same rhythm without bending.

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion opens the home page
- **THEN** the heart is shown still

#### Scenario: Without the bending glass
- **WHEN** a visitor opens the home page with `?glass=css`
- **THEN** the frosted heart beats into place and works as usual

### Requirement: The heart beats while idle
While the intro is showing, the Enter button SHALL give a single soft "lub-dub" every 3 seconds, counted from the start of one heartbeat to the start of the next. It SHALL beat in place, visibly gentler than on arrival, settle within 1.2 seconds and stay usable throughout. It SHALL stop beating idly as soon as Enter is activated. Where the bending glass is not running, it SHALL beat in the same rhythm without bending.

#### Scenario: Waiting on the intro
- **WHEN** a visitor leaves the intro untouched for 10 seconds after the heart arrives
- **THEN** the heart beats "lub-dub" softly three times, resting in between, without shrinking or growing in again

#### Scenario: Without the bending glass
- **WHEN** a visitor waits on the intro opened with `?glass=css`
- **THEN** the frosted heart beats softly now and then

### Requirement: The idle heartbeat keeps its time
Touching, dragging, scrolling, key presses and gliding photos SHALL NOT delay or stop the idle heartbeat. It SHALL NOT beat while the page is hidden, and the 3 second wait SHALL start again when the page is shown. With `prefers-reduced-motion: reduce` there SHALL be no idle heartbeat.

#### Scenario: Dragging
- **WHEN** a visitor keeps dragging the photos
- **THEN** the heart still beats every 3 seconds

#### Scenario: Returning to the tab
- **WHEN** a visitor returns after a few minutes in another tab
- **THEN** one "lub-dub" happens after about 3 seconds, not several at once

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion waits on the intro
- **THEN** the heart stays still

### Requirement: The wall shows it can be dragged
Shortly after the photos appear, the intro SHALL show a fingertip dot below the heart that presses and swipes, with the photo field moving along with it, and no text. If the visitor does not drag, it SHALL swipe once more about 5 seconds later, then stop. A real drag, scroll or arrow key SHALL end it for good, a tap SHALL only put it off, and activating Enter SHALL remove it at once. With `prefers-reduced-motion: reduce` there SHALL be no swipe.

#### Scenario: Waiting on the intro
- **WHEN** a visitor leaves the intro untouched
- **THEN** the dot swipes the wall twice, then does not come back

#### Scenario: The visitor drags
- **WHEN** a visitor drags the photos
- **THEN** the dot disappears and does not come back
