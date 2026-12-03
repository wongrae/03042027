# Spec Delta

## ADDED Requirements

### Requirement: The heart ripples while idle
While the intro is showing and the visitor is not interacting, the Enter button SHALL ripple again, more gently than on arrival, about 5 seconds after the previous ripple ends. It SHALL stay usable throughout, and SHALL NOT ripple after the site is entered. Where the bending glass is not running, a gentle bounce SHALL be used.

#### Scenario: Waiting on the intro
- **WHEN** a visitor leaves the intro untouched for 20 seconds
- **THEN** the heart ripples gently a few times and rests in between

#### Scenario: Without the bending glass
- **WHEN** a visitor waits on the intro opened with `?glass=css`
- **THEN** the frosted heart bounces gently now and then

### Requirement: The idle ripple stays out of the way
The idle ripple SHALL NOT start while the visitor is touching or dragging the photos, while they are still gliding, or while the page is hidden. The 5 second wait SHALL start again afterwards. With `prefers-reduced-motion: reduce` there SHALL be no idle ripple.

#### Scenario: Dragging
- **WHEN** a visitor keeps dragging the photos
- **THEN** no ripple starts until about 5 seconds after they stop

#### Scenario: Returning to the tab
- **WHEN** a visitor returns after a few minutes in another tab
- **THEN** one ripple happens after about 5 seconds, not several at once

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion waits on the intro
- **THEN** the heart stays still
