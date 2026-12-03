# rsvp-flow Specification

## Purpose

Let each invited guest verify who they are with their surname and the last 4 digits of their phone number, submit their RSVP, and return later to view or change it while RSVPs are open. Visitors who cannot verify cannot create or change any response.

## Requirements

### Requirement: Guests verify with surname and phone last 4 digits
In Phase 1, a visitor with no remembered invitation SHALL see a verification screen asking for their surname and the last 4 digits of their phone number. It SHALL always show a note to reach out to Rae or Rayven if they are unable to verify. Matching follows `guest-list`.

#### Scenario: Successful verification
- **WHEN** a visitor enters a surname and 4 digits that match exactly one invitation
- **THEN** they are greeted with "Hi, <display name>" and shown the form, or their saved response if they already replied

#### Scenario: Help note always visible
- **WHEN** the verification screen is shown
- **THEN** it includes a note telling the guest to reach out to Rae or Rayven if they are unable to verify

#### Scenario: Invalid entry
- **WHEN** a visitor submits an empty surname, or anything other than exactly 4 digits
- **THEN** the request is not sent and the problem field is indicated

### Requirement: Failed verification creates nothing
When verification finds no matching invitation, or more than one, the page SHALL show a single generic message to check the details or contact Rae & Rayven, without revealing which field was wrong. No record SHALL be created or changed.

#### Scenario: No match
- **WHEN** a visitor enters a surname and digits that match no invitation
- **THEN** they see "We couldn't find your invitation" with the contact note and a way to try again
- **AND** no record is created anywhere

#### Scenario: Ambiguous match
- **WHEN** a surname and digits pair matches more than one invitation
- **THEN** the visitor sees the same generic message, and no invitation is opened

### Requirement: Verified device is remembered
After a successful verification the device SHALL remember the invitation, so later visits open it without verifying again. A "Not you?" option SHALL forget it and return to verification. If the remembered access is no longer valid, the device SHALL forget it and show verification.

#### Scenario: Guest returns later on the same device
- **WHEN** a guest who verified earlier opens the RSVP page again on the same device in Phase 1
- **THEN** their invitation opens without them entering anything

#### Scenario: Shared device
- **WHEN** a second guest uses a device that remembers someone else and chooses "Not you?"
- **THEN** the remembered invitation is forgotten and the verification screen is shown

#### Scenario: Access revoked
- **WHEN** a device holding access that Rae has since revoked opens the RSVP page
- **THEN** the device forgets it and shows the verification screen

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

### Requirement: Viewing and editing an existing response
A verified guest with a saved response SHALL see that summary first, with an option to edit. The edit form SHALL be pre-filled and titled for updating ("Update your RSVP"). Saving SHALL overwrite the same invitation's response, never creating a second record.

#### Scenario: Returning guest sees their response
- **WHEN** a verified guest who has already responded opens the RSVP page in Phase 1
- **THEN** they see the confirmation summary of their saved response and an "Edit my RSVP" option

#### Scenario: Guest edits their response
- **WHEN** that guest chooses to edit, changes a field and saves
- **THEN** the form was pre-filled with their saved values and its submit action read "Update your RSVP"
- **AND** the invitation's single stored response now reflects the change, with no additional record created

### Requirement: Saving feedback and failure handling
While verifying or saving, the page SHALL show a busy state and prevent duplicate submission. If a request fails, the guest SHALL see a clear message and be able to retry without losing their entries.

#### Scenario: Slow save
- **WHEN** a guest submits and the backend takes several seconds to respond
- **THEN** the submit control shows a saving state and cannot be activated again until the save finishes

#### Scenario: Network failure
- **WHEN** the save request fails
- **THEN** the guest sees a "couldn't save, please try again" message and their entered values remain in the form

### Requirement: RSVP closed outside Phase 1
Outside Phase 1 the RSVP page SHALL show only a minimal "RSVPs have closed" notice with a link back home. No verification screen, form, summary or edit option SHALL appear. The backend SHALL independently reject any create or edit received on or after `rsvpDeadline`, judged by the backend's own clock.

#### Scenario: RSVP page in Phase 2 or 3
- **WHEN** anyone opens the RSVP page in Phase 2 or Phase 3, whether or not their device is verified
- **THEN** they see only the "RSVPs have closed" notice and a link to the landing page

#### Scenario: Late write attempt
- **WHEN** a save request reaches the backend on or after `rsvpDeadline`, even from a page loaded before the deadline or a device with a wrong clock
- **THEN** the backend rejects it, the stored response is unchanged, and the guest is shown the closed notice
