# Spec Delta

## ADDED Requirements

### Requirement: The heart beats while idle
While the intro is showing, the Enter button SHALL give a single soft "lub-dub" every 3 seconds, counted from the start of one heartbeat to the start of the next. It SHALL beat in place, visibly gentler than on arrival, settle within 1.2 seconds and stay usable throughout. It SHALL NOT beat after the site is entered. Where the bending glass is not running, it SHALL beat in the same rhythm without bending.

#### Scenario: Waiting on the intro
- **WHEN** a visitor leaves the intro untouched for 10 seconds after the heart arrives
- **THEN** the heart beats "lub-dub" softly three times, resting in between, without shrinking or growing in again

#### Scenario: Without the bending glass
- **WHEN** a visitor waits on the intro opened with `?glass=css`
- **THEN** the frosted heart beats softly now and then

### Requirement: The idle heartbeat keeps its time
Touching, dragging, scrolling, key presses and gliding photos SHALL NOT delay or stop the idle heartbeat. It SHALL NOT beat while the page is hidden, and the 3 second wait SHALL start again when the page is shown. With `prefers-reduced-motion: reduce` there SHALL be no idle heartbeat.

#### Scenario: Dragging
- **WHEN** a visitor keeps dragging the photos
- **THEN** the heart still beats every 3 seconds

#### Scenario: Returning to the tab
- **WHEN** a visitor returns after a few minutes in another tab
- **THEN** one "lub-dub" happens after about 3 seconds, not several at once

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion waits on the intro
- **THEN** the heart stays still
