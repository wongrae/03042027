# Spec Delta

## MODIFIED Requirements

### Requirement: Responses are recorded on the invitation's row
A guest's RSVP response SHALL be stored in the same row as their invitation, with a last-updated timestamp, so Rae can see every invitation and its current response in one place. The response columns SHALL be: Attending, Party size, Chinese name, Vegetarian, Halal, Other dietary and Parking. Vegetarian and Halal SHALL each read "Yes" when ticked and be blank otherwise, so they can be counted or filtered.

#### Scenario: Rae reviews responses
- **WHEN** a guest submits or edits their RSVP
- **THEN** the corresponding row shows the current response fields and the time of the latest change
- **AND** no additional row is created

#### Scenario: Dietary choices in separate columns
- **WHEN** an attending guest submits with Vegetarian and Others "no nuts" ticked
- **THEN** their row shows "Yes" under Vegetarian, a blank Halal cell, and "no nuts" under Other dietary

#### Scenario: Changing to declined clears attending-only columns
- **WHEN** a guest who had attended with a Chinese name and dietary choices edits their RSVP to "Regretfully declining"
- **THEN** their row's Party size, Chinese name, Vegetarian, Halal, Other dietary and Parking cells are blank

#### Scenario: Sheet missing a response column
- **WHEN** the backend runs against a sheet that lacks any response column header listed above
- **THEN** every request returns an error response and no row is changed
