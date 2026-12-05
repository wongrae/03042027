# invitation-section Specification

## Purpose

The designer's invitation on the landing page, below the hero: "You are invited", "Big plans are in the works", the April 2027 calendar, the venue, the day's timeline and "See you there!", with a few parts that move.

## Requirements

### Requirement: The designer's artwork
The section SHALL show the designer's artwork in one centred column at most 430px wide, in every phase, on the page's light grey. On phones it SHALL fill the screen's width. With the scrubbing hero, its top SHALL overlap the foot of the hero's last frame.

#### Scenario: Wide desktop
- **WHEN** the page is viewed in a 1920px-wide window
- **THEN** the artwork is centred and no wider than 430px

### Requirement: Invitation lines appear with the scroll
The repeated "You are invited" lines SHALL appear one by one as the visitor scrolls, and go again on the way back.

#### Scenario: Scrolling down and back
- **WHEN** a visitor scrolls down past the lines and then back up
- **THEN** they appear in turn and then disappear in turn

### Requirement: The date is circled in disappearing ink
A red pen SHALL draw a loop round 3 April while the calendar is on screen, the ink fading oldest first, and SHALL draw it again after it has gone.

#### Scenario: Calendar on screen
- **WHEN** the calendar stays on screen
- **THEN** the circle is drawn, fades and is drawn again

### Requirement: Get directions
"Get directions" with a paper plane SHALL open the venue in Google Maps in a new tab. The plane SHALL fly in once, when its place comes up the screen, and then hover.

#### Scenario: Tapping the link
- **WHEN** a visitor taps the words or the plane
- **THEN** the venue's map opens in a new tab

### Requirement: Timeline draws with the scroll
The timeline's line SHALL be drawn as the visitor scrolls, each time appearing as the pen reaches it. Once the pen reaches the heart, the heart SHALL be outlined and coloured in without further scrolling, and when the page can scroll no further everything SHALL finish drawing. What is drawn SHALL stay drawn. The last stretch of the line and the heart SHALL point toward the RSVP button.

#### Scenario: Reaching the end
- **WHEN** a visitor scrolls to the end of the timeline
- **THEN** all three times are shown and the heart points at the button

### Requirement: RSVP button or countdown below the timeline
Between the timeline and "See you there!" the section SHALL show what the phase calls for (per `site-phases`).

#### Scenario: Phase 1
- **WHEN** the page loads in Phase 1
- **THEN** the designer's RSVP button is below the heart

### Requirement: Still without motion
For visitors who request reduced motion, every line, time, the circle, the heart, "Get directions" and the plane SHALL simply be shown, without animation.

#### Scenario: Reduced motion
- **WHEN** a visitor with `prefers-reduced-motion: reduce` scrolls the section
- **THEN** everything is already in place
