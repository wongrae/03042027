# Spec Delta

## REMOVED Requirements

### Requirement: Section placement and visibility
**Reason**: The swipe video section is replaced by the panorama section.
**Migration**: See `swipe-panorama`, "Section placement and visibility".

### Requirement: Horizontal swipe scrubs the video
**Reason**: There is no video to move through; swiping now pans a looping image, which has no first or last frame.
**Migration**: See `swipe-panorama`, "Horizontal movement pans the image", "Momentum after a flick" and "The image loops endlessly".

### Requirement: Vertical movement scrolls the page
**Reason**: Moves to the replacement section.
**Migration**: See `swipe-panorama`, "Vertical movement scrolls the page".

### Requirement: Desktop and keyboard input
**Reason**: Moves to the replacement section.
**Migration**: See `swipe-panorama`, "Desktop and keyboard input".

### Requirement: No text overlay
**Reason**: Moves to the replacement section.
**Migration**: See `swipe-panorama`, "No text overlay".

### Requirement: Still fallback
**Reason**: An image needs no separate still, and reduced-motion visitors can now pan it.
**Migration**: See `swipe-panorama`, "Reduced motion", "Replaceable placeholder image" and "Fallbacks". Delete the swipe clip and its still.
