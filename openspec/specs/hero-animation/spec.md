# hero-animation Specification

## Purpose

Make the landing page hero play a short animation of the couple whose progress is tied to the visitor's scroll position, forward and backward, rather than autoplaying. The hero degrades gracefully to a still image.

## Requirements

### Requirement: Hero playback follows scroll position
While the visitor scrolls through the hero section, the animation's visible frame SHALL follow scroll position through that section, at one pace through the couple running and a faster pace through the closing polaroid. It SHALL NOT play independently of scrolling. After the last frame, that frame SHALL stay pinned for a short stretch of scrolling before the next section comes up.

#### Scenario: Scrolling down through the hero
- **WHEN** a visitor scrolls from the top to the end of the hero section
- **THEN** the animation advances from its first frame to its last, in step with scroll position

#### Scenario: Reaching the polaroid
- **WHEN** the animation reaches the part where the footage becomes a polaroid
- **THEN** each further bit of scrolling advances it several times further than during the running part, with no jump between the two

#### Scenario: Reaching the last frame
- **WHEN** the animation reaches its last frame
- **THEN** the frame stays on screen briefly as the visitor keeps scrolling, before the next section slides up

#### Scenario: Not scrolling
- **WHEN** the visitor stops scrolling partway through the hero
- **THEN** the animation holds on the frame matching that scroll position

### Requirement: Hero playback is reversible
Scrolling back up through the hero section SHALL scrub the animation backward to match the scroll position.

#### Scenario: Scrolling back up
- **WHEN** a visitor scrolls upward through the hero section
- **THEN** the animation moves backward, showing the frame that matches each scroll position

### Requirement: Single uploaded asset drives the effect
The hero animation SHALL be driven by a single asset supplied by Rae: a video, or an equivalent image sequence. This is one of three manual media uploads in the design. The others are the info section's collage photo and the panorama section's image.

#### Scenario: Asset supplied
- **WHEN** Rae's hero asset is added to the site and deployed
- **THEN** the hero scrubs through that asset with no other media changes required

### Requirement: Static still fallback
Until the asset is supplied, and for visitors who request reduced motion or whose browser cannot scrub the asset, the hero SHALL show a static still image in the same layout.

#### Scenario: No asset yet
- **WHEN** the site is deployed before Rae supplies the hero asset
- **THEN** the hero shows the placeholder still image and the rest of the page works normally

#### Scenario: Reduced motion requested
- **WHEN** a visitor with `prefers-reduced-motion: reduce` views the hero
- **THEN** they see a still image instead of scroll-driven animation

### Requirement: Hero shows footage only
The hero SHALL show only the video (or its still), with no gradient overlaid and no text other than the opening spiral described in `spiral-opening`, which is gone once the guest has scrolled past the opening. The invitation text ("We are getting married", the couple's names and the reception line) SHALL appear at the top of the info section instead, above Date / Time / Venue.

#### Scenario: Landing on the page
- **WHEN** a visitor opens the landing page
- **THEN** the hero shows its first frame with only the spiral over it, and the names appear in the info section with the rest of the wedding details

#### Scenario: Past the opening
- **WHEN** a visitor has scrolled about one screen into the hero
- **THEN** the hero shows the video with no text on it
