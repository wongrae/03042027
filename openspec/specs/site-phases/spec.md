# site-phases Specification

## Purpose

Drive the site through its three life-cycle phases (RSVP open, RSVP closed, wedding day) automatically from configured dates, and define how the landing page's RSVP button, countdown and gallery teaser behave in each phase.

## Requirements

### Requirement: Automatic phase determination
The system SHALL compute the current phase from the current date/time compared against two configured instants: `rsvpDeadline` and `weddingDate` (start of 3 April 2027). Both SHALL be interpreted in Singapore time (UTC+8), whatever the visitor's own time zone. There SHALL be no manual phase switch on the live site.

#### Scenario: Before the RSVP deadline
- **WHEN** the current instant is before `rsvpDeadline`
- **THEN** the site is in Phase 1 (RSVP open)

#### Scenario: Between the RSVP deadline and the wedding
- **WHEN** the current instant is on or after `rsvpDeadline` and before `weddingDate`
- **THEN** the site is in Phase 2 (RSVP closed, pre-wedding)

#### Scenario: On or after the wedding date
- **WHEN** the current instant is on or after `weddingDate`
- **THEN** the site is in Phase 3 (wedding day onward)

#### Scenario: Visitor in a different time zone
- **WHEN** a visitor whose device is set to a non-Singapore time zone loads the site at an instant after `rsvpDeadline` in Singapore time
- **THEN** the site is in Phase 2 for that visitor, the same as for a visitor in Singapore

### Requirement: Current time comes from the server, not the visitor's device
The site SHALL determine the current instant from the time reported by the web server that delivers the page, so a visitor's incorrect device clock does not change the phase shown. Only if the server time is unavailable SHALL it fall back to the device clock.

#### Scenario: Device clock is wrong
- **WHEN** a visitor's device clock is set one month ahead of the real time and they load the site
- **THEN** the phase, countdown and gallery visibility reflect the real time, not the device's

#### Scenario: Server time unavailable
- **WHEN** the server's time cannot be read
- **THEN** the site uses the device clock to determine the phase

### Requirement: RSVP deadline is a single configurable value
The `rsvpDeadline` SHALL be configurable in one documented place for the site and one for the backend, and it SHALL ship with a clearly marked placeholder until Rae sets the real date.

#### Scenario: Deadline changed before launch
- **WHEN** Rae's chosen deadline is entered in the documented configuration locations and the site is redeployed
- **THEN** phase determination and backend write acceptance both use the new deadline

### Requirement: Phase 1 RSVP button
In Phase 1 the landing page SHALL show an "RSVP" button in the invitation section (per `invitation-section`), below the timeline, that links to the RSVP page. It SHALL show no deadline date. Guests who have already responded SHALL still be able to use it to view or change their response.

#### Scenario: Button in Phase 1
- **WHEN** the landing page loads in Phase 1
- **THEN** the RSVP button is shown and activating it opens the RSVP page
- **AND** no countdown is on the page

#### Scenario: Returning guest in Phase 1
- **WHEN** a guest who has already submitted an RSVP returns in Phase 1 and activates the button
- **THEN** they reach their existing response (see `rsvp-flow`), and nothing blocks the repeat visit

### Requirement: RSVP button invites a press
The button SHALL dip briefly every few seconds with three hand-drawn red strokes at its top right, which are gone as it springs back. While pressed it SHALL be dipped, filled black with light lettering and show the strokes; the strokes SHALL go the moment it is released. For visitors who request reduced motion it SHALL not move by itself.

#### Scenario: Releasing the button
- **WHEN** a visitor presses the button and lets go
- **THEN** the strokes disappear on release and the RSVP page opens a moment later

#### Scenario: Reduced motion
- **WHEN** a visitor with `prefers-reduced-motion: reduce` sees the button
- **THEN** it stays still, with no strokes until pressed

### Requirement: Countdown takes the button's place
From `rsvpDeadline` the landing page SHALL show, in place of the RSVP button, a hand-drawn tear-off calendar with the number of days to `weddingDate` and the words "days to go" ("day to go" for 1). A part day SHALL count as one day. The countdown SHALL not link anywhere and SHALL stay current while the page is open. The first time it comes into view, the page showing one day more SHALL tear off; with reduced motion the current number SHALL simply be shown.

#### Scenario: After the deadline
- **WHEN** the landing page loads in Phase 2 on 31 January 2027
- **THEN** the calendar reads "62 days to go" and there is no RSVP button
- **AND** clicking or tapping the calendar goes nowhere

#### Scenario: The day before
- **WHEN** the landing page loads at any time on 2 April 2027
- **THEN** the calendar reads "1 day to go"

#### Scenario: Wedding day onward
- **WHEN** the landing page loads in Phase 3
- **THEN** the calendar reads "0 days to go"

### Requirement: No floating pill
The landing page SHALL have no floating RSVP or countdown pill in any phase.

#### Scenario: Any phase
- **WHEN** the landing page loads in Phase 1, 2 or 3
- **THEN** nothing is fixed over the page after the intro

### Requirement: Gallery teaser visibility follows phase and a switch
The gallery isn't finished, so it SHALL be switched off by one documented setting (`showGallery`), off until Rae turns it on. The landing page's gallery teaser SHALL render only in Phase 3 with the setting on, positioned below the invitation section. Otherwise it SHALL not render at all.

#### Scenario: Teaser absent before the wedding
- **WHEN** the landing page loads in Phase 1 or Phase 2
- **THEN** no gallery teaser section and no link to the full gallery is present

#### Scenario: Gallery switched off
- **WHEN** the landing page loads in Phase 3 with the setting off
- **THEN** no gallery teaser section and no link to the full gallery is present

#### Scenario: Gallery switched on
- **WHEN** the landing page loads in Phase 3 with the setting on
- **THEN** the gallery teaser renders below the invitation section (behavior per `gallery`)

### Requirement: Phase can be previewed for testing without affecting guests
For QA, the site SHALL allow simulating a different current date/time only when served from a local development host. On the deployed site, any such override SHALL be ignored.

#### Scenario: Local preview of Phase 3
- **WHEN** the site is served locally and loaded with a simulated date of 2027-04-03
- **THEN** the site renders in Phase 3

#### Scenario: Override ignored in production
- **WHEN** the deployed site is loaded with a simulated-date override
- **THEN** the override is ignored and the real current date determines the phase
