# Spec Delta

## MODIFIED Requirements

### Requirement: Hero shows footage only
The hero SHALL show only the video (or its still), with no gradient overlaid and no text other than the opening spiral described in `spiral-opening`, which is gone once the guest has scrolled past the opening. The invitation text ("We are getting married", the couple's names and the reception line) SHALL appear at the top of the info section instead, above Date / Time / Venue.

#### Scenario: Landing on the page
- **WHEN** a visitor opens the landing page
- **THEN** the hero shows its first frame with only the spiral over it, and the names appear in the info section with the rest of the wedding details

#### Scenario: Past the opening
- **WHEN** a visitor has scrolled about one screen into the hero
- **THEN** the hero shows the video with no text on it
