# Spec Delta

## MODIFIED Requirements

### Requirement: Section placement and visibility
The photo field SHALL appear only in the full-screen intro (per `landing-intro`), in every site phase. The home page SHALL NOT have a photo field section of its own below the invitation section.

#### Scenario: Any phase
- **WHEN** a visitor opens the home page in Phase 1, 2 or 3
- **THEN** the photo field fills the intro, and after entering there is no photo field section further down the page

#### Scenario: Wedding day
- **WHEN** a visitor enters the home page in Phase 3
- **THEN** there is no photo field section below the invitation section, whether or not the gallery teaser is switched on
