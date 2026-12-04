# Spec Delta

## ADDED Requirements

### Requirement: Liquid glass buttons
Every button on the RSVP page, including the choice pills and the party size steppers, SHALL have a liquid glass look matching the landing page's Enter heart: a rounded capsule or circle with a translucent fill, a bright rim and a soft shadow. Text links SHALL stay as text links.

#### Scenario: Every screen
- **WHEN** a guest goes through verification, the form, the confirmation summary, an error screen or the closed notice
- **THEN** every button shown has the glass look and stands out clearly from the page background

#### Scenario: Text links unchanged
- **WHEN** "← Back", "Not you?" or "Cancel" is shown
- **THEN** it appears as a text link

### Requirement: Button states are distinguishable
At rest, buttons SHALL be clear glossy glass with no colour fill. A button SHALL turn frosted matte while pressed, and a selected choice SHALL stay matte with a bolder label and no coloured outline. A disabled button SHALL look flat and faded. Keyboard focus SHALL show a visible outline. Button text SHALL have a contrast of at least 4.5:1 against its button, except when disabled.

#### Scenario: Choosing a pill
- **WHEN** a guest selects a choice pill
- **THEN** it turns frosted matte with a bolder label, stays so until unselected, and is easy to tell apart from the unselected pills

#### Scenario: Pressing a button
- **WHEN** a guest presses or taps a button that is not a choice pill, including on an iPhone
- **THEN** it turns frosted matte, then returns to glossy after release

#### Scenario: Stepper at its limit
- **WHEN** the party size is at its minimum or maximum
- **THEN** the button that cannot be used looks flat and faded and does not react to hover or press

#### Scenario: Saving
- **WHEN** a verify or save request is in progress
- **THEN** the busy button looks disabled and shows its busy text

#### Scenario: Keyboard use
- **WHEN** a guest moves to a button with the keyboard
- **THEN** a visible outline surrounds it

### Requirement: Button motion and accessibility settings
Enabled buttons SHALL swell slightly under a mouse pointer and squeeze when pressed. For guests who ask for reduced motion the buttons SHALL NOT change size. For guests who ask for reduced transparency the buttons SHALL have solid fills.

#### Scenario: Mouse and press
- **WHEN** a guest moves a mouse over an enabled button, then presses it
- **THEN** it swells slightly, then squeezes

#### Scenario: Touch screen
- **WHEN** a guest taps a button on a touch screen
- **THEN** it squeezes while pressed and does not stay swollen afterwards

#### Scenario: Reduced motion
- **WHEN** the guest's device asks for reduced motion
- **THEN** hovering or pressing does not change a button's size

#### Scenario: Reduced transparency
- **WHEN** the guest's device asks for reduced transparency
- **THEN** button fills are solid white and their states remain distinguishable
