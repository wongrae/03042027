# Spec Delta

## MODIFIED Requirements

### Requirement: Entering the site
Activating the Enter button SHALL open a heart-shaped window that grows from the button until the home page fills the screen, at the top of the hero, ready to scroll as it does today. It SHALL finish within 1.5 seconds. Once entered, the intro SHALL NOT come back until the page is loaded again. With `prefers-reduced-motion: reduce` the intro SHALL disappear at once; where the window cannot be drawn it SHALL fade out.

#### Scenario: Pressing Enter
- **WHEN** a visitor presses the Enter button
- **THEN** the home page shows through a growing heart with a glassy rim, then fills the screen with the hero at its start, and scrolling scrubs the hero as before

#### Scenario: Any screen shape
- **WHEN** the window finishes on a tall phone or a wide desktop screen
- **THEN** no part of the intro is left in any corner

#### Scenario: Pressing twice or scrolling during it
- **WHEN** a visitor presses again or scrolls while the window is growing
- **THEN** it carries on once, and the page is at the top of the hero when it finishes

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion enabled presses Enter
- **THEN** the intro disappears at once and the home page shows

#### Scenario: Window not supported
- **WHEN** the browser cannot cut the heart-shaped window
- **THEN** the intro fades out as before
