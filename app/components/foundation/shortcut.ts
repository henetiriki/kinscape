// A key typed in these is text, not a shortcut. An input that takes no text (slider, radio, checkbox, button) is not in the list.
const TYPES_TEXT =
  'input:not([type=button],[type=checkbox],[type=color],[type=file],[type=image],[type=radio],[type=range],[type=reset],[type=submit]), select, textarea, [contenteditable]';

/** Whether a page shortcut may take this key. `owner` is the element the shortcut acts for; an inert owner cannot take the focus. */
export const takesShortcut = (
  event: KeyboardEvent,
  owner: Element | null
): boolean =>
  !(
    // Another handler already took the key.
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    (event.target instanceof Element && event.target.closest(TYPES_TEXT)) ||
    owner?.closest('[inert]')
  );
