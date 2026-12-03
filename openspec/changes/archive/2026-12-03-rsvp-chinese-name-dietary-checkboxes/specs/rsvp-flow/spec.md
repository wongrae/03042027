# Spec Delta

## MODIFIED Requirements

### Requirement: RSVP form fields
For a verified invitation the form SHALL collect: attendance ("Joyfully attending" / "Regretfully declining" pill toggle); party size; the main guest's full Chinese name (optional); dietary restrictions as checkboxes for the whole party; and parking needed (Yes/No). Party size SHALL be a whole-number stepper limited to the invitation's seat count. The form SHALL NOT ask for a contact number or well wishes.

#### Scenario: Attending guest fills the form
- **WHEN** a guest chooses "Joyfully attending"
- **THEN** party size (from 1 up to their invitation's seat count), full Chinese name, dietary and parking fields are available

#### Scenario: Declining guest
- **WHEN** a guest chooses "Regretfully declining"
- **THEN** party size, Chinese name, dietary and parking are not asked for or stored

#### Scenario: No well wishes field
- **WHEN** a guest views the RSVP form, whether attending or declining
- **THEN** there is no well wishes field

#### Scenario: Invalid input
- **WHEN** a guest submits without choosing attendance, or with a party size outside 1 to their seat count while attending
- **THEN** the form is not sent, the problem fields are indicated, and the entered values are kept

### Requirement: Submitting a first response
Submitting a valid form for an invitation with no prior response SHALL record the response on that invitation's row. The guest SHALL then see a confirmation summary of exactly what was recorded.

#### Scenario: New RSVP
- **WHEN** a verified guest with no prior response submits a valid form in Phase 1
- **THEN** the response is stored on their invitation row
- **AND** they see "Thank you, <display name>" with a summary of attendance, party size, Chinese name, dietary and parking as stored

#### Scenario: Summary of dietary choices
- **WHEN** an attending guest's stored response has Vegetarian and Halal ticked and Others "no nuts"
- **THEN** the summary's dietary row reads "Vegetarian, Halal, Other: no nuts"
- **AND** a response with no dietary boxes ticked reads "None"

#### Scenario: Chinese name left blank
- **WHEN** an attending guest's stored response has no Chinese name
- **THEN** the summary's Chinese name row shows "—"

## ADDED Requirements

### Requirement: Full Chinese name field
For an attending guest the form SHALL offer one optional field for the main guest's full Chinese name, one per invitation. When filled, it SHALL contain only Chinese characters, with surrounding spaces ignored, and at most 20 characters. It SHALL be pre-filled when editing.

#### Scenario: Guest with a Chinese name
- **WHEN** an attending guest enters "陈大文" and submits
- **THEN** "陈大文" is stored as the invitation's Chinese name

#### Scenario: Guest without a Chinese name
- **WHEN** an attending guest leaves the Chinese name blank and submits
- **THEN** the form is accepted and no Chinese name is stored

#### Scenario: Non-Chinese characters
- **WHEN** an attending guest enters "Tan Da Wen" or "陈 Da Wen" in the Chinese name field and submits
- **THEN** the form is not sent, the field is indicated with a message asking for Chinese characters only, and the entered values are kept

### Requirement: Dietary restriction checkboxes
For an attending guest the form SHALL show dietary checkboxes for the whole party: Vegetarian, Halal and Others. Any number SHALL be tickable at once, and none ticked means no restrictions. Ticking Others SHALL reveal a required text box of at most 300 characters; unticking it SHALL hide the box and discard its text.

#### Scenario: Several restrictions
- **WHEN** an attending guest ticks Vegetarian and Halal and submits
- **THEN** both Vegetarian and Halal are stored for the invitation

#### Scenario: Other restriction
- **WHEN** an attending guest ticks Others and types "no nuts, one child allergic to shellfish"
- **THEN** that text is stored as the invitation's other dietary restriction

#### Scenario: Others ticked but left empty
- **WHEN** an attending guest ticks Others, leaves its text box empty, and submits
- **THEN** the form is not sent and the text box is indicated with a message asking them to describe the restriction

#### Scenario: No restrictions
- **WHEN** an attending guest ticks no dietary boxes and submits
- **THEN** the form is accepted and no dietary restriction is stored

#### Scenario: Editing keeps choices
- **WHEN** a guest whose stored response has Halal ticked and Others "no beef" chooses "Edit my RSVP"
- **THEN** the form shows Halal and Others ticked, Vegetarian unticked, and "no beef" in the Others text box
