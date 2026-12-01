# swipe-panorama Specification

## Purpose

A wide, endlessly looping picture on the home page, below the info section, that visitors pan sideways with a swipe or drag, while vertical swipes over it still scroll the page.

## Requirements

### Requirement: Section placement and visibility
The landing page SHALL show the panorama section directly below the info section, in every site phase. In Phase 3 the gallery teaser SHALL render directly below it.

#### Scenario: Any phase
- **WHEN** a visitor opens the landing page in Phase 1, 2 or 3 and enters the site
- **THEN** the panorama appears directly below the info section

#### Scenario: Wedding day
- **WHEN** a visitor views the landing page in Phase 3
- **THEN** the gallery teaser appears directly below the panorama

### Requirement: Horizontal movement pans the image
Swiping left over the section SHALL move the view toward the right of the image, and swiping right SHALL move it toward the left, with the image moving the same distance as the finger. The image SHALL start with its left edge at the left of the section and SHALL NOT move on its own without input.

#### Scenario: Swipe left
- **WHEN** a visitor moves their finger from right to left across the section
- **THEN** the image moves left with the finger, bringing in what lies further right in the picture

#### Scenario: Swipe right
- **WHEN** a visitor moves their finger from left to right across the section
- **THEN** the image moves right with the finger, bringing in what lies further left in the picture

#### Scenario: Not touching
- **WHEN** a visitor views the section without interacting with it
- **THEN** the image stays still

### Requirement: Momentum after a flick
When a swipe or mouse drag is released while still moving, the image SHALL keep moving in the same direction and slow to a stop, travelling further after a faster flick. A movement that stopped before release SHALL stay where it is. Touching the section while the image is still gliding SHALL stop it.

#### Scenario: Flick
- **WHEN** a visitor flicks across the section and lifts their finger while it is moving
- **THEN** the image keeps gliding in that direction and eases to a stop

#### Scenario: Stopping before letting go
- **WHEN** a visitor stops their finger and then lifts it
- **THEN** the image stays where the finger stopped

#### Scenario: Catching a gliding image
- **WHEN** the image is still gliding and the visitor touches the section again
- **THEN** it stops where it is

### Requirement: The image loops endlessly
The image SHALL repeat horizontally so that neither edge is ever an end: what follows its right edge is its left edge, and what precedes its left edge is its right edge. No amount of movement in either direction SHALL reach a blank area, a gap or a visible jump in position.

#### Scenario: Past the right edge
- **WHEN** a visitor keeps swiping left until the right edge of the image comes into view
- **THEN** the left edge of the image follows straight after it and panning continues

#### Scenario: Past the left edge at the start
- **WHEN** a visitor swipes right from the starting position
- **THEN** the right edge of the image comes in from the left

#### Scenario: Gliding across the join
- **WHEN** a flick carries the view past either edge of the image
- **THEN** the glide continues across the join without stopping or jumping

#### Scenario: Image narrower than the screen
- **WHEN** the displayed image is narrower than the section
- **THEN** it repeats as many times as needed to fill the section, with no blank area

### Requirement: Fills the section at every screen size
The image SHALL fill the section's full height without cropping its top or bottom and without distortion, spanning the full screen width. The section's height SHALL be 928/848 of the screen width (the size of the video section it replaces), and never more than the visible screen. After a resize or rotation the same part of the image SHALL stay in view.

#### Scenario: Phone
- **WHEN** a visitor views the section on a phone held upright
- **THEN** the picture fills the section from top to bottom and only part of its width is visible

#### Scenario: Wide desktop
- **WHEN** a visitor views the section in a 1920px-wide window
- **THEN** the picture fills the window's width with no empty bands, the section is no taller than the window, and the other sections stay within their 1280px limit

#### Scenario: Rotating a phone
- **WHEN** a visitor pans partway along the image and then rotates their phone
- **THEN** the same part of the picture is still at the left of the section, with no blank area

### Requirement: Vertical movement scrolls the page
Vertical swipes, vertical wheel scrolling and vertical trackpad scrolling over the section SHALL scroll the page normally and SHALL NOT move the image sideways. The section SHALL NOT be pinned.

#### Scenario: Swiping up over the section
- **WHEN** a visitor on a phone swipes up while their finger is on the section
- **THEN** the page scrolls down past it

### Requirement: Desktop and keyboard input
On desktop the image SHALL pan with a horizontal trackpad swipe and with a mouse drag, without triggering browser back/forward navigation. The section SHALL be keyboard-focusable with an accessible label explaining how to move it, and the Left and Right arrow keys SHALL move the view toward the left or right of the image.

#### Scenario: Trackpad swipe
- **WHEN** a visitor two-finger swipes left on a trackpad over the section
- **THEN** the view moves toward the right of the image and the browser does not navigate

#### Scenario: Mouse drag
- **WHEN** a desktop visitor presses on the picture and drags sideways
- **THEN** the image follows the mouse, and the browser does not drag the image file or select text

#### Scenario: Keyboard
- **WHEN** the section has focus and the visitor presses the Right arrow
- **THEN** the view steps toward the right of the image, looping like any other movement

### Requirement: Page background
The section's background, including the area around the placeholder's boxes, SHALL be the same colour as the sections above it (`#F3F3F5`).

#### Scenario: Scrolling into the section
- **WHEN** a visitor scrolls from the info section to the panorama with the placeholder showing
- **THEN** there is no visible change of background colour between them

### Requirement: No text overlay
The panorama SHALL show no caption, heading, arrow or other overlay on the picture.

#### Scenario: Viewing the section
- **WHEN** the section is on screen
- **THEN** only the picture is visible

### Requirement: Reduced motion
For visitors with `prefers-reduced-motion: reduce`, the image SHALL still follow swipes, drags, trackpad and arrow keys directly, but SHALL NOT glide after release.

#### Scenario: Reduced motion flick
- **WHEN** a visitor with reduced motion enabled flicks the section
- **THEN** the image stops as soon as they let go

### Requirement: Replaceable placeholder image
Until Rae supplies the final picture, the section SHALL show a placeholder strip with a row of four equal boxes, numbered 1 to 4 from left to right and half the section's height, standing in for individual images, with box 1 in view at the start. Replacing the placeholder file with an image of the same name SHALL show that image with no code change, whatever its width and height.

#### Scenario: Advancing through the boxes
- **WHEN** a visitor keeps swiping from right to left, starting at box 1
- **THEN** boxes 2, 3 and 4 come into view in turn, followed by box 1 again

#### Scenario: Going the other way
- **WHEN** a visitor keeps swiping from left to right, starting at box 1
- **THEN** boxes 4, 3 and 2 come into view in turn, followed by box 1 again

#### Scenario: Across the join
- **WHEN** box 4 and box 1 are both partly in view
- **THEN** the gap between them is the same as between any other two neighbouring boxes

#### Scenario: Swapping the image
- **WHEN** Rae replaces the placeholder file with a picture of different proportions and redeploys
- **THEN** the section shows it at the section's height, looping at its own width

### Requirement: Fallbacks
If JavaScript is unavailable, the section SHALL show the image from its left edge, without panning. If the image fails to load, the section SHALL be hidden, with no broken-image icon or empty block, and the rest of the page SHALL work normally.

#### Scenario: Image fails to load
- **WHEN** the panorama file is missing
- **THEN** the info section is followed directly by whatever comes next on the page

#### Scenario: No JavaScript
- **WHEN** a visitor's browser does not run the page's scripts
- **THEN** the section shows the left part of the picture
