# landing-intro Specification

## Purpose

A full-screen opening for the home page, like afterduskmedia.com: the drag-around photo field fills the screen, and an Enter button takes the visitor into the site.

## Requirements

### Requirement: Intro fills the screen on arrival
When a visitor opens the home page, the site SHALL first show the photo field (per `photo-field`) filling the whole visible screen, in every site phase, above all other page content including the floating RSVP or countdown pill. The home page SHALL NOT be visible before the intro appears, even briefly.

#### Scenario: Opening the site
- **WHEN** a visitor opens the home page from a link, a bookmark or by typing the address
- **THEN** the screen is filled edge to edge with the photo field, with no hero, info text or floating pill showing, and the hero never flashes up first

#### Scenario: Reload
- **WHEN** a visitor reloads the home page
- **THEN** the intro shows again

### Requirement: Enter button
The intro SHALL show an "Enter" button fixed in the middle of the screen, on top of the photos, that stays in place while the photos are dragged. It SHALL be reachable and usable with the keyboard. It SHALL look like a rose-tinted glass heart: the photos behind show through blurred, with a clear rim and highlights, and no text inside it. Its accessible name SHALL be "Enter". Only the heart itself SHALL respond to taps and clicks.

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
- **THEN** the heart's outline and rose colour can still be made out

#### Scenario: Screen reader
- **WHEN** a screen reader user reaches the button
- **THEN** it is announced as a button named "Enter"

### Requirement: Entering the site
Activating the Enter button SHALL fade the intro out and leave the home page showing at the top of the hero, ready to scroll as it does today. Once entered, the intro SHALL NOT come back until the page is loaded again. For visitors with `prefers-reduced-motion: reduce` the intro SHALL disappear without a fade.

#### Scenario: Pressing Enter
- **WHEN** a visitor presses the Enter button
- **THEN** the intro fades away, the hero video is showing from its start, and scrolling scrubs the hero as before

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion enabled presses Enter
- **THEN** the intro disappears at once and the home page shows

### Requirement: The page behind is locked
While the intro is showing, the home page behind it SHALL NOT scroll by any means (touch, wheel, trackpad, keyboard), and keyboard focus SHALL NOT move into it.

#### Scenario: Scroll attempt during the intro
- **WHEN** a visitor scrolls the mouse wheel or swipes up on the intro
- **THEN** the photos move and, after pressing Enter, the page is still at the top of the hero

#### Scenario: Tabbing during the intro
- **WHEN** a keyboard user presses Tab repeatedly during the intro
- **THEN** focus stays on the intro's photo field and Enter button, never the RSVP pill or links behind it

### Requirement: Returning guests skip the intro
When a visitor arrives at the home page from another page of this site (for example the "Back" link on the RSVP or gallery page), the home page SHALL show directly with no intro.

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
Where the bending effect cannot run or stops working, or the visitor asks their device for reduced transparency, the button SHALL still appear and work as the same heart, without bending: frosted rose, or a nearly solid rose for reduced transparency or where blur is unavailable. Adding `?glass=css` to the address SHALL show the button without bending.

#### Scenario: Graphics not available
- **WHEN** the browser cannot provide the graphics support, or loses it during the intro
- **THEN** a frosted rose heart shows, with no blank or broken area, and still enters the site

#### Scenario: Comparing looks
- **WHEN** a visitor opens the home page with `?glass=css`
- **THEN** the button is a frosted rose heart without bending

### Requirement: The heart arrives with a heartbeat
When the intro opens, the Enter button SHALL appear once, after the photos are in place, by growing in and beating twice, each beat a strong thump then a softer one, with its outline shaking and waves crossing its surface. Within 2 seconds of appearing it SHALL settle into its resting shape and look. If the photos take long to load, the button SHALL appear anyway within 4 seconds.

#### Scenario: Opening the site
- **WHEN** a visitor opens the home page and the photos have been placed
- **THEN** the heart grows in at the middle, beats "lub-dub, lub-dub", and comes to rest looking as it did before this change

#### Scenario: Slow connection
- **WHEN** the photos have not loaded after 4 seconds
- **THEN** the heart is showing and can be used

### Requirement: The heart is usable while it ripples
The ripple SHALL NOT delay or block entering the site or dragging the photos.

#### Scenario: Eager visitor
- **WHEN** a visitor activates the Enter button while it is still rippling
- **THEN** the site is entered straight away

### Requirement: Calmer arrival where needed
With `prefers-reduced-motion: reduce`, the button SHALL appear without popping or rippling. Where the bending glass is not running, it SHALL appear beating in the same rhythm without bending.

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion opens the home page
- **THEN** the heart is shown still

#### Scenario: Without the bending glass
- **WHEN** a visitor opens the home page with `?glass=css`
- **THEN** the frosted heart beats into place and works as usual

### Requirement: The heart beats while idle
While the intro is showing, the Enter button SHALL give a single soft "lub-dub" every 3 seconds, counted from the start of one heartbeat to the start of the next. It SHALL beat in place, visibly gentler than on arrival, settle within 1.2 seconds and stay usable throughout. It SHALL NOT beat after the site is entered. Where the bending glass is not running, it SHALL beat in the same rhythm without bending.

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
