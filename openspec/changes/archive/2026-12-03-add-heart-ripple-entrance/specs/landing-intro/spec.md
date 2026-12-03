# Spec Delta

## ADDED Requirements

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
