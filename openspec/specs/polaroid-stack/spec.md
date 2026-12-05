# polaroid-stack Specification

## Purpose

A stack of Rae's instant prints on the home page, in the "Big plans" part of the invitation section, that visitors build up and take apart with sideways swipes, while vertical swipes over it still scroll the page.

## Requirements

### Requirement: Section placement and visibility
The landing page SHALL show the polaroid stack inside the "Big plans" part of the invitation section, over its frame, in every site phase. The first polaroid SHALL rest within the frame's four corner marks, with the marks showing around it.

#### Scenario: Any phase
- **WHEN** a visitor opens the landing page in Phase 1, 2 or 3 and reaches "Big plans"
- **THEN** the polaroid stack is in its frame

#### Scenario: First print
- **WHEN** the first polaroid has landed
- **THEN** it sits within the four corner marks, which frame it

### Requirement: Starting arrangement
At first, the pile SHALL be empty, with only the first polaroid peeking in from the right edge. The other polaroids SHALL be out of view. Nothing SHALL move without input.

#### Scenario: First view
- **WHEN** a visitor reaches the section without having touched it
- **THEN** the middle is empty, a strip of the first polaroid shows at the right edge, and it stays still

#### Scenario: First swipe
- **WHEN** the visitor first swipes from right to left
- **THEN** the first polaroid lands in the middle and the second starts peeking

### Requirement: Next polaroid peeks
While any polaroid has not yet been added, the next one SHALL peek in from the right edge. After the last one is added, only the teaser print (see Teaser print) SHALL show at the edge; with no teaser, nothing SHALL.

#### Scenario: Partway through
- **WHEN** a visitor has added a polaroid and more remain
- **THEN** the one after it slides into view at the right edge

#### Scenario: Complete stack
- **WHEN** the last polaroid is on the stack
- **THEN** the teaser print peeks at the right edge

### Requirement: Swiping left adds a polaroid
Moving a finger from right to left across the section SHALL bring the peeking polaroid toward the stack, moving with the finger. Released far enough along, or with a flick leftward, it SHALL settle on top of the stack; otherwise it SHALL return to the edge.

#### Scenario: Full swipe
- **WHEN** a visitor swipes from right to left and lets go
- **THEN** the peeking polaroid comes in from the right and lands on top of the stack

#### Scenario: Short, slow drag
- **WHEN** a visitor drags only a little way, stops and lets go
- **THEN** the polaroid goes back to peeking at the edge and the stack is unchanged

#### Scenario: Reversing before letting go
- **WHEN** a visitor drags leftward and then back to where they started
- **THEN** the polaroid follows back and nothing is added

### Requirement: Swiping right removes the top polaroid
Moving a finger from left to right SHALL take the top polaroid off the stack and send it back to the right, retracing the way it came in, until it is the one peeking. The release rules for adding SHALL apply in this direction too. Swiping right repeatedly SHALL empty the pile.

#### Scenario: Undo
- **WHEN** a visitor adds a polaroid and then swipes from left to right
- **THEN** it exits to the right and the stack looks as it did before it was added

#### Scenario: Last one off
- **WHEN** only the first polaroid is on the pile and the visitor swipes from left to right
- **THEN** it exits to the right and peeks again, leaving the pile empty

#### Scenario: Already empty
- **WHEN** the pile is empty and the visitor swipes from left to right
- **THEN** nothing is removed; the peeking polaroid gives at most slightly before returning

### Requirement: One polaroid per swipe
A single swipe SHALL add or remove at most one polaroid, however long or fast it is. A swipe made while a polaroid is still settling SHALL count, without a jump.

#### Scenario: Hard flick
- **WHEN** a visitor flicks very fast across the whole screen
- **THEN** only one polaroid moves onto or off the stack

#### Scenario: Quick successive swipes
- **WHEN** a visitor swipes twice from right to left in quick succession
- **THEN** two polaroids are added

### Requirement: No looping
The stack SHALL start empty and end with the last polaroid. Swiping past the end SHALL NOT wrap around or add anything.

#### Scenario: Past the end
- **WHEN** every polaroid is on the stack and the visitor swipes from right to left
- **THEN** the stack stays as it is, and only the teaser print comes further out

### Requirement: Teaser print
After the last polaroid, an undeveloped polaroid supplied by Rae SHALL peek at the right edge, with handwriting saying more is to come in its picture area and on its bottom border, hidden or nearly so while it only peeks. Pulling it leftward SHALL bring it partly further out, with rising resistance, enough to read the words. It SHALL never join the pile, and SHALL spring back to peeking when let go.

#### Scenario: Pulling the teaser
- **WHEN** every polaroid is on the stack and the visitor drags leftward and holds
- **THEN** the blank polaroid comes partly out, showing its words, and stays while held

#### Scenario: Letting go
- **WHEN** the visitor lets go or flicks it
- **THEN** it springs back to the edge and the stack is unchanged

#### Scenario: Teaser picture missing
- **WHEN** its image cannot be loaded
- **THEN** the stack ends at the last polaroid with nothing peeking

#### Scenario: Trackpad or keyboard
- **WHEN** the visitor two-finger swipes left or presses Right arrow at the end
- **THEN** the blank polaroid slides out and back by itself

### Requirement: Hand-placed landing positions
Each polaroid SHALL come to rest near the middle with its own slight offset and angle, so that earlier ones show around the edges. A polaroid SHALL rest in the same place every time, for every visitor. Later polaroids SHALL lie above earlier ones.

#### Scenario: Remove and add again
- **WHEN** a visitor removes a polaroid and adds it back
- **THEN** it lands exactly where it was before

#### Scenario: Looking at the pile
- **WHEN** several polaroids are on the stack
- **THEN** they are visibly not squared up, and edges of earlier ones show

### Requirement: Fits every screen size
Every polaroid SHALL be shown whole and undistorted once resting on the stack, at a size relative to the others that matches its print format. The stack SHALL be sized with the artwork (per `invitation-section`), and reach the window's right edge so the next polaroid peeks in from there. A resize or rotation SHALL keep the same polaroids on the stack.

#### Scenario: Phone
- **WHEN** the section is viewed on a phone held upright
- **THEN** the whole stack is within the screen

#### Scenario: Wide desktop
- **WHEN** the section is viewed in a 1920px-wide window
- **THEN** the stack sits in the centred artwork's frame, and the next polaroid peeks from the window's right edge

#### Scenario: Rotating a phone
- **WHEN** a visitor rotates their phone with three polaroids added
- **THEN** the same three are on the stack, laid out for the new size

### Requirement: Vertical movement scrolls the page
Vertical swipes, wheel scrolling and trackpad scrolling over the section SHALL scroll the page normally and SHALL NOT move any polaroid. The section SHALL NOT be pinned. The stack SHALL keep its state while the visitor scrolls away and back.

#### Scenario: Swiping up over the section
- **WHEN** a visitor on a phone swipes up while their finger is on the section
- **THEN** the page scrolls and the stack is unchanged

#### Scenario: Coming back
- **WHEN** a visitor adds polaroids, scrolls away and returns
- **THEN** they are still on the stack

### Requirement: Desktop and keyboard input
A mouse drag SHALL work like a finger swipe. A horizontal trackpad swipe SHALL add or remove one polaroid per swipe, without browser back or forward navigation. The section SHALL be keyboard-focusable with an accessible label explaining it, where Right arrow adds and Left arrow removes.

#### Scenario: Trackpad swipe
- **WHEN** a visitor two-finger swipes left on a trackpad over the section, including its momentum tail
- **THEN** one polaroid is added and the browser does not navigate

#### Scenario: Mouse drag
- **WHEN** a desktop visitor drags leftward on the section
- **THEN** a polaroid follows onto the stack, with no image drag or text selection

#### Scenario: Drag that pauses
- **WHEN** a mouse or three-finger drag has gone far enough to move a polaroid and then stops
- **THEN** the polaroid lands without waiting for the button to be released

#### Scenario: Keyboard
- **WHEN** the section has focus and the visitor presses Right arrow, then Left arrow
- **THEN** one polaroid is added and then removed

### Requirement: Reduced motion
For visitors with `prefers-reduced-motion: reduce`, polaroids SHALL still follow a finger or mouse directly, but SHALL move to their resting place at once on release, key press or trackpad swipe, with no animation.

#### Scenario: Reduced motion swipe
- **WHEN** a visitor with reduced motion enabled swipes and lets go
- **THEN** the polaroid is immediately in its resting place

### Requirement: Nothing added around the prints
The stack SHALL add only the polaroids, with the captions written on them, and their soft shadows over the artwork, with no background of its own, counter or arrow. The "Swipe" hint, hand and corner marks are the artwork's.

#### Scenario: Viewing the section
- **WHEN** the section is on screen
- **THEN** the artwork shows behind and around the prints

### Requirement: Polaroids supplied by Rae
The stack's polaroids SHALL be Rae's scans, one per print, stacked in the order of their file names from the bottom up. Mini, square and wide prints, and mini prints lying sideways, SHALL be accepted. Published images SHALL carry no camera or location data, and everything around each print SHALL be transparent.

#### Scenario: Adding scans
- **WHEN** Rae prepares numbered scans with the documented command and deploys
- **THEN** the stack shows them in that order with no code edited by hand

#### Scenario: Unusable scan
- **WHEN** a scan cannot be cut out
- **THEN** the command says which file and why, and leaves it out

### Requirement: Handwritten captions
Each polaroid SHALL be able to carry a caption on its bottom white border, in a tall, narrow handwritten style that suits the page's lettering, keeping capitals and small letters as written. The caption SHALL move and turn with its polaroid, stay on its own polaroid when another fails to load, and take no more than two lines on a phone.

#### Scenario: Captioned polaroid
- **WHEN** a polaroid with a caption is swiped on or off the pile
- **THEN** the caption stays in place on its bottom border throughout

#### Scenario: Handwritten picture
- **WHEN** a caption is a picture of real handwriting
- **THEN** it is shown in a pencil-like graphite grey on the bottom border, and its words are available to screen readers

#### Scenario: No caption
- **WHEN** a polaroid has no caption
- **THEN** it is shown as the picture alone

### Requirement: Fallbacks
A polaroid whose image fails to load SHALL be left out, with no broken-image icon or empty step. If none load, or JavaScript is unavailable, the section SHALL be hidden and the rest of the page SHALL work normally.

#### Scenario: One image missing
- **WHEN** one polaroid's image cannot be loaded
- **THEN** the others stack in order without it

#### Scenario: No JavaScript
- **WHEN** a visitor's browser does not run the page's scripts
- **THEN** "Big plans" shows with an empty frame and the rest of the page is unchanged
