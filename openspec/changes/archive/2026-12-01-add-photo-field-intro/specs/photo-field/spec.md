# Spec Delta

## MODIFIED Requirements

### Requirement: Section placement and visibility
The photo field SHALL appear only in the full-screen intro (per `landing-intro`), in every site phase. The home page SHALL NOT have a photo field section of its own below the swipe video.

#### Scenario: Any phase
- **WHEN** a visitor opens the home page in Phase 1, 2 or 3
- **THEN** the photo field fills the intro, and after entering there is no photo field section further down the page

#### Scenario: Wedding day
- **WHEN** a visitor enters the home page in Phase 3
- **THEN** the gallery teaser appears directly below the swipe video, with no photo field between them

### Requirement: Every screen size
The field SHALL work on phones, tablets and desktops in any orientation, filling the whole visible screen. Photo sizes SHALL scale with the screen so that a phone and a desktop show a comparably dense field, and resizing or rotating the screen, or a phone's browser toolbars sliding in and out, SHALL keep the field filled with no gaps.

#### Scenario: Rotating a phone
- **WHEN** a visitor rotates their phone during the intro
- **THEN** the field still fills the screen with photos and remains draggable

#### Scenario: Wide desktop
- **WHEN** a visitor views the intro in a 1920px-wide window
- **THEN** the screen is filled with photos with no empty bands, and mouse dragging works in every direction

#### Scenario: Phone toolbars
- **WHEN** a phone browser's address bar hides or shows during the intro
- **THEN** no empty band appears at the top or bottom of the screen

### Requirement: Page scrolling outside a drag
Because the page behind the intro cannot scroll, a mouse wheel or trackpad scroll in any direction over the field SHALL move the field in that direction, and SHALL NOT trigger browser back/forward navigation.

#### Scenario: Mouse wheel over the section
- **WHEN** a desktop visitor scrolls the mouse wheel down over the intro
- **THEN** the photos move up, as if dragged up

#### Scenario: Trackpad sideways swipe
- **WHEN** a visitor two-finger swipes left on a trackpad over the intro
- **THEN** the field moves left and the browser does not navigate

### Requirement: Keyboard access
The field SHALL be keyboard-focusable with an accessible label explaining how to move it (dragging, scrolling or the arrow keys), and the arrow keys SHALL move the field in the matching direction while it has focus.

#### Scenario: Arrow key
- **WHEN** the field has focus and the visitor presses the Down arrow
- **THEN** the field moves

### Requirement: Densely filled, with overlapped photos still visible
The photos SHALL cover about as much of the screen as the reference (about 92% with photos shaped like their slots), and every photo SHALL remain at least 40% visible where photos overlap. The same photo MAY appear more than once on screen; how much it repeats is left to the arrangement Rae fine-tunes in the layout editor.

#### Scenario: Phone screen
- **WHEN** a visitor on a phone looks at the intro at any drag position
- **THEN** it is filled like the reference and no photo is mostly hidden behind another (a photo may show twice)

## REMOVED Requirements

### Requirement: Section height leaves room to scroll
**Reason**: The field now fills the screen in an intro that the visitor leaves with the Enter button, so there is no page to scroll past it.
**Migration**: None needed; covered by `landing-intro` ("Intro fills the screen on arrival", "Entering the site").
