# Spec Delta

## ADDED Requirements

### Requirement: Floating RSVP button is liquid glass
The Phase 1 floating RSVP button SHALL be a clear glossy glass capsule with a bright rim and a soft shadow, blurring what is behind it, and SHALL turn frosted matte while pressed. Its label SHALL have a light halo so that it stays legible over pictures. It SHALL show keyboard focus, swell under a mouse and squeeze when pressed. The Phase 2 countdown SHALL keep its own look.

#### Scenario: Over pictures and plain background
- **WHEN** the page is scrolled so the button sits over the hero video, the panorama or the plain background
- **THEN** its edge is visible and "RSVP" is readable

#### Scenario: Accessibility settings
- **WHEN** the guest's device asks for reduced transparency or reduced motion
- **THEN** the button has a solid fill, or does not change size, respectively

#### Scenario: Blur not supported
- **WHEN** the browser cannot blur what is behind the button
- **THEN** the button has a nearly solid light fill

#### Scenario: Countdown unchanged
- **WHEN** the site is in Phase 2
- **THEN** the countdown looks as it did before and does not react to hover or press
