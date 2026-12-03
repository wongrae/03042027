# Spec Delta

## MODIFIED Requirements

### Requirement: Enter button
The intro SHALL show an "Enter" button fixed in the middle of the screen, on top of the photos, that stays in place while the photos are dragged. It SHALL be reachable and usable with the keyboard. It SHALL look like a rose-tinted glass heart: the photos behind show through blurred, with a clear rim and highlights, and no text inside it. Its accessible name SHALL be "Enter". Only the heart itself SHALL respond to taps and clicks.

#### Scenario: Dragging around the button
- **WHEN** a visitor drags the photos
- **THEN** the photos move underneath and the Enter button stays centred

#### Scenario: Keyboard
- **WHEN** a keyboard user tabs through the intro
- **THEN** they reach the Enter button, see a focus outline around the heart, and can activate it with Enter or Space

#### Scenario: Tapping beside the heart
- **WHEN** a visitor taps just outside the heart, in a corner of the space it sits in
- **THEN** the intro stays and the photos can be dragged from there

#### Scenario: Over light and dark photos
- **WHEN** the button is over a very light or a very dark part of a photo
- **THEN** the heart's outline and rose colour can still be made out

#### Scenario: Screen reader
- **WHEN** a screen reader user reaches the button
- **THEN** it is announced as a button named "Enter"

## ADDED Requirements

### Requirement: The button's edges bend the photos
On browsers able to draw it, including current iPhone and Android browsers, the Enter button SHALL bend the photos behind it around its edges like a lens, leaving the middle nearly undistorted.

#### Scenario: A photo edge passes under the button
- **WHEN** a straight edge of a photo is moved under the button's rim, on an iPhone or an Android phone
- **THEN** the edge appears curved near the rim and nearly straight in the middle

### Requirement: The glass keeps up with the wall
What the button shows SHALL match where the photos behind it are, however they are moved and while they trail and glide, and SHALL be correct on first appearance and after the screen is resized or rotated.

#### Scenario: Flick
- **WHEN** a visitor flicks the wall
- **THEN** the picture in the button moves with the photos around it, without visibly lagging or jumping, until they settle

#### Scenario: Rotating the phone
- **WHEN** a visitor rotates their phone during the intro
- **THEN** the button shows the photos that are now behind it

### Requirement: Glass fallback
Where the bending effect cannot run or stops working, or the visitor asks their device for reduced transparency, the button SHALL still appear and work as the same heart, without bending: frosted rose, or a nearly solid rose for reduced transparency or where blur is unavailable. Adding `?glass=css` to the address SHALL show the button without bending.

#### Scenario: Graphics not available
- **WHEN** the browser cannot provide the graphics support, or loses it during the intro
- **THEN** a frosted rose heart shows, with no blank or broken area, and still enters the site

#### Scenario: Comparing looks
- **WHEN** a visitor opens the home page with `?glass=css`
- **THEN** the button is a frosted rose heart without bending
