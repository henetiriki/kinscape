import type { Locator, Page } from '@playwright/test';

/** Waits for the slide-in of a dialog, so a measure or a screenshot reads its resting place. */
export const settled = (dialog: Locator) =>
  dialog.evaluate(node =>
    Promise.all(node.getAnimations().map(animation => animation.finished))
  );

/** Chooses "Add" in the group `title` of the Relationships page, as an Account does. */
const add = (page: Page, title: 'Children' | 'Parents' | 'Spouses') =>
  page
    .getByRole('region', { name: title })
    .getByRole('button', { name: 'Add' })
    .click();

/** Picks the row of `name` in the picker. */
const pick = (page: Page, name: RegExp) =>
  page.getByRole('button', { name }).click();

/** Chooses "Add a pin" and waits until the panel has its Persons. */
const openPinForm = async (page: Page) => {
  await page.getByRole('button', { name: 'Add a pin' }).click();
  await page.getByRole('combobox', { name: 'Person' }).waitFor();
  await page
    .getByRole('button', { name: 'Save' })
    .and(page.locator(':enabled'))
    .waitFor();
};

/** A field of the add panel. The map has its own "Precision" and "Sources" controls. */
const panelField = (page: Page, name: string) =>
  page
    .getByRole('form', { name: 'Add a pin' })
    .getByLabel(name, { exact: true });

/**
 * Scrolls the panel body and each text area to the top. A fill puts the caret at the end and the
 * browser scrolls to it, but the boards show the start.
 */
const showTop = (page: Page) =>
  page.getByRole('form', { name: 'Add a pin' }).evaluate(form => {
    for (const node of form.querySelectorAll('*')) node.scrollTop = 0;
  });

/** What the boards `pin-form`, `pin-form-saving` and `pin-form-save-failed` hold in the fields. */
const fillPinForm = async (page: Page) => {
  await page.getByRole('combobox', { name: 'Person' }).fill('Maria Magdalena');
  await page
    .getByRole('option')
    .filter({ hasText: 'Maria Magdalena' })
    .first()
    .click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill('FROM 1890 TO 1905');
  await page.getByLabel('Coordinates').fill('-28.742600, 25.311800');
  await page
    .getByLabel('Address as recorded')
    .fill('Farm Example, district Example');
  await panelField(page, 'Precision').selectOption('farm');
  await panelField(page, 'Sources').fill('Example parish register, 1890.');
  await panelField(page, 'Notes').fill('Lived here with the Example family.');
  await showTop(page);
  // The boards show no focus border.
  await panelField(page, 'Notes').blur();
};

/** What the board `pin-form-no-place` holds in the fields: the `NO_PLACE` of `Map-add-pin.dc.html`. */
const fillNoPlace = async (page: Page) => {
  await page.getByRole('combobox', { name: 'Person' }).fill('Maria Magdalena');
  await page
    .getByRole('option')
    .filter({ hasText: 'Maria Magdalena' })
    .first()
    .click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill('FROM 1890 TO 1905');
  await page
    .getByLabel('Address as recorded')
    .fill('Farm Example, district Example');
  await showTop(page);
  // The boards show no focus border.
  await panelField(page, 'Notes').blur();
};

/** Fills the panel and chooses "Save". The server action then never answers (`hold`) or fails as a network failure does (`abort`). */
const saveWith = async (page: Page, answer: 'abort' | 'hold') => {
  await page.route('**/*', route => {
    if (!route.request().headers()['next-action']) return route.continue();

    return answer === 'abort' ? route.abort() : new Promise<void>(() => {});
  });
  await openPinForm(page);
  await fillPinForm(page);
  await page.getByRole('button', { name: 'Save' }).click();
};

/**
 * Opens the add panel, types `address` and chooses Look up. It waits for the answer: the rows, the
 * "no match" line or the warning.
 */
const lookUp = async (page: Page, address = 'Graaff-Reinet') => {
  await openPinForm(page);
  await page.getByLabel('Address as recorded').fill(address);
  await page.getByRole('button', { name: 'Look up' }).click();
  await page
    .getByRole('listbox', { name: 'Address matches' })
    .getByRole('option')
    .first()
    .or(page.getByText('No places match this address'))
    .or(page.getByText('Address lookup is not available now.'))
    .first()
    .waitFor();
};

/** Scrolls the panel body to its end, as the results board draws it. The other lookup boards show its top. */
const scrollPanelToEnd = async (page: Page) => {
  await page.getByRole('form', { name: 'Add a pin' }).evaluate(form => {
    for (const node of form.querySelectorAll('*')) {
      node.scrollTop = node.scrollHeight;
    }
  });
};

/** The fields of the synthetic Pin of the edit boards. Its Person is Maria Magdalena du Toit. */
const EDIT_FIELDS = {
  address: 'Farm Example, district Example',
  date: 'FROM 1890 TO 1905',
  eventType: 'residence',
  latitude: -29.12,
  longitude: 26.21,
  notes: 'Lived here with the Example family.',
  personId: '01900000-0000-7000-8000-0000000000a1',
  precision: 'farm',
  sources: 'Example parish register, 1890.',
  version: 1,
};

/**
 * The fields of the Pin of `pin-edit-no-place`: no Place of its own. Its Place comes from a Birth of
 * about 1850 at Graaff-Reinet, as the hint says.
 */
const NO_PLACE_FIELDS = {
  address: EDIT_FIELDS.address,
  date: EDIT_FIELDS.date,
  eventType: EDIT_FIELDS.eventType,
  inferred: {
    date1: '1850',
    eventType: 'birth',
    placeName: 'Graaff-Reinet',
    qualifier: 'ABT',
  },
  notes: EDIT_FIELDS.notes,
  personId: EDIT_FIELDS.personId,
  sources: EDIT_FIELDS.sources,
  version: EDIT_FIELDS.version,
};

/**
 * The dev page asks for `/data/pins/{id}/edit` as it loads, before a state runs. The state routes
 * the request, then reloads the page, so the first request meets the route. `hold` never answers.
 * `fields` are what `ok` answers with.
 */
const editPanel = async (
  page: Page,
  answer: 'fail' | 'hold' | 'ok',
  fields: object = EDIT_FIELDS
) => {
  await page.route('**/data/pins/*/edit', route => {
    if (answer === 'hold') return new Promise<void>(() => {});

    return answer === 'fail'
      ? route.fulfill({ status: 404 })
      : route.fulfill({ json: fields });
  });
  await page.reload();
};

/** A synthetic named Place, as `/data/places` sends it. */
const place = (id: string, name: string, at: number[], precision = 'farm') => ({
  id,
  latitude: at[0],
  longitude: at[1],
  names: [{ name }],
  precision,
  version: 1,
});

/** The Place of the fixed and the edit boards: the dev pages give it to the panel. */
const EXAMPLE_FARM = place(
  '01900000-0000-7000-a000-0000000000c1',
  'Example Farm',
  [-29.12, 26.21]
);

/**
 * Answers `/data/places` with `places` for the boards of the Place name field. A dev page that opens
 * its panel on mount sends the request when it loads. Its state then reloads the page after the
 * route (`reload`).
 */
const placesRoute = async (page: Page, places: unknown[], reload: boolean) => {
  await page.route('**/data/places', route => route.fulfill({ json: places }));

  if (reload) await page.reload();
};

/** The Places that the boards list for "Riet". Rietfontein lies in the Cape Colony, Rietkuil in the Orange Free State and Rietvlei in the Transvaal. */
const RIET_PLACES = [
  place('01900000-0000-7000-a000-0000000000c2', 'Rietfontein', [-30.55, 24.35]),
  place('01900000-0000-7000-a000-0000000000c3', 'Rietkuil', [-29.5, 26.1]),
  place(
    '01900000-0000-7000-a000-0000000000c4',
    'Rietvlei',
    [-26.2, 28.0],
    'town'
  ),
];

/** Waits until the edit panel has its Persons and its fields. */
const editReady = async (page: Page) => {
  await page.getByRole('combobox', { name: 'Person' }).waitFor();
  await page
    .getByRole('button', { name: 'Save' })
    .and(page.locator(':enabled'))
    .waitFor();
};

/** The states that need desktop UI. A phone page has no "Add a pin" button and no edit panel, and the People pages say "use a computer". The 200% check runs these at 1440px only. */
export const DESKTOP_ONLY = new Set([
  'person-errors',
  'person-leave',
  'person-saved-nothing',
  'pin-edit',
  'pin-edit-load-failed',
  'pin-edit-loading',
  'pin-edit-moved',
  'pin-edit-no-place',
  'pin-edit-no-place-off',
  'pin-edit-place',
  'pin-form',
  'pin-form-empty',
  'pin-form-errors',
  'pin-form-existing-place',
  'pin-form-lookup-busy',
  'pin-form-lookup-no-match',
  'pin-form-lookup-picked',
  'pin-form-lookup-results',
  'pin-form-lookup-unavailable',
  'pin-form-no-people',
  'pin-form-no-place',
  'pin-form-no-place-off',
  'pin-form-place-empty',
  'pin-form-place-fixed',
  'pin-form-place-matches',
  'pin-form-place-new',
  'pin-form-place-picked',
  'pin-form-place-unnamed',
  'pin-form-save-failed',
  'pin-form-saving',
  'place-names',
  'place-names-conflict',
  'place-names-empty',
  'place-names-errors',
  'place-names-leave',
  'place-names-save-failed',
  'relationship-cycle',
  'relationship-details-parent',
  'relationship-details-spouse',
  'relationship-pick',
  'relationship-pick-empty',
  'relationship-pick-no-match',
  'relationship-save-failed',
]);

/** Puts the page in the state a screen in `design/screens.json` names, before the screenshot. */
export const states: Record<string, (page: Page) => Promise<void>> = {
  // The board draws the menu open with People hovered.
  'account-menu-open': async page => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page
      .getByRole('menuitem', { name: /^People/ })
      .evaluate(node => node.setAttribute('data-state', 'hover'));
  },
  // The board filters on a surname that only a maiden name carries, so no row matches.
  'people-no-match': async page => {
    await page
      .getByRole('searchbox', { name: 'Find a person' })
      .fill('Pretorius');
  },
  // The board's dates sit beside two blank names: Save marks all three fields.
  'person-errors': async page => {
    await page.getByLabel('Birth').fill('ABT 1850');
    await page.getByLabel('Death').fill('31 FEB 1850');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('3 fields need fixing').waitFor();
  },
  // The board edits Notes, then chooses "Relationships", so the leave warning shows.
  'person-leave': async page => {
    await page
      .getByLabel('Notes')
      .fill(
        'Her baptism record spells the family name Rossau. Six children are named in the family Bible.'
      );
    await page.getByRole('link', { name: 'Relationships' }).click();
    await page.getByRole('dialog', { name: 'Leave without saving?' }).waitFor();
  },
  // On a read-only Tree the store refuses Save, so the form shows the toast. `person-conflict` uses a stand-in action.
  'person-saved-nothing': async page => {
    await page.getByRole('button', { name: 'Save' }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: /Couldn't save|changed while/ })
      .waitFor();
  },
  // The boards draw the phone sheet with no focus ring on a tab.
  'phone-sheet-filters': async page => {
    await settled(page.getByRole('dialog'));
    await page
      .getByRole('dialog')
      .getByRole('tab', { name: /^Filters/ })
      .click();
    await page.getByRole('dialog').getByRole('tab').first().blur();
    await page
      .getByRole('dialog')
      .getByRole('tab', { name: /^Filters/ })
      .blur();
  },
  'phone-sheet-layers': async page => {
    await settled(page.getByRole('dialog'));
    await page.getByRole('dialog').getByRole('tab').first().blur();
  },
  // The board shows the form of a Pin at its own point: the precision is fixed.
  'pin-edit': async page => {
    await editPanel(page, 'ok');
    await editReady(page);
  },
  // The route answers 404, so the panel shows its alert.
  'pin-edit-load-failed': async page => {
    await editPanel(page, 'fail');
    await page
      .getByRole('alert')
      .filter({ hasText: "Couldn't load this Pin" })
      .waitFor();
  },
  // The route holds the request, so the panel stays in its loading state.
  'pin-edit-loading': async page => {
    await editPanel(page, 'hold');
    await page.getByRole('form', { name: 'Edit a pin' }).waitFor();
  },
  // The board shows a typed point: the precision is free.
  'pin-edit-moved': async page => {
    await editPanel(page, 'ok');
    await editReady(page);
    await page.getByLabel('Coordinates').fill('-28.742600, 25.311800');
    await page
      .getByRole('form', { name: 'Edit a pin' })
      .getByLabel('Precision', { exact: true })
      .selectOption('farm');
    await page.getByLabel('Coordinates').blur();
  },
  // The board shows a Pin with no Place of its own: the control is on, with the hint of its inferred Place.
  'pin-edit-no-place': async page => {
    await editPanel(page, 'ok', NO_PLACE_FIELDS);
    await editReady(page);
    await page.getByLabel('Address as recorded').blur();
  },
  // The board shows the form of `pin-edit-place` with the control off.
  'pin-edit-no-place-off': async page => {
    await placesRoute(page, [EXAMPLE_FARM], false);
    await editPanel(page, 'ok');
    await page.getByLabel('Place name').and(page.locator(':enabled')).waitFor();
    await editReady(page);
  },
  // The board shows the form of a Pin at a named Place: the name and the helper of its Place.
  'pin-edit-place': async page => {
    await placesRoute(page, [EXAMPLE_FARM], false);
    await editPanel(page, 'ok');
    await page.getByLabel('Place name').and(page.locator(':enabled')).waitFor();
    await editReady(page);
  },
  'pin-form': async page => {
    await openPinForm(page);
    await fillPinForm(page);
  },
  'pin-form-empty': openPinForm,
  // The board's coordinates are in degrees, minutes and seconds, and its date has the wrong format. Its address has 501 characters, and its sources and notes have 10,001.
  'pin-form-errors': async page => {
    await openPinForm(page);
    await page.getByLabel('Date', { exact: true }).fill('14/03/1850');
    await page.getByLabel('Coordinates').fill('28°44′33″S 25°18′42″E');
    await page
      .getByLabel('Address as recorded')
      .fill('Farm Example, district Example, '.repeat(16).slice(0, 501));
    const long = 'Example text that runs past the end of the field. '
      .repeat(201)
      .slice(0, 10_001);

    await panelField(page, 'Sources').fill(long);
    await panelField(page, 'Notes').fill(long);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Choose a person.').waitFor();
    await showTop(page);
    await page.getByRole('button', { name: 'Save' }).blur();
  },
  // The page opens the panel at a synthetic Place. The board shows the Persons loaded.
  'pin-form-existing-place': async page => {
    await page.getByRole('combobox', { name: 'Person' }).waitFor();
  },
  // The route holds the action request, so Look up stays busy. The board shows no focus ring.
  'pin-form-lookup-busy': async page => {
    await page.route('**/*', route =>
      route.request().headers()['next-action']
        ? new Promise<void>(() => {})
        : route.continue()
    );
    await openPinForm(page);
    await page.getByLabel('Address as recorded').fill('Graaff-Reinet');
    await page.getByRole('button', { name: 'Look up' }).click();
    await page
      .getByRole('button', { name: 'Looking up…' })
      .and(page.locator(':disabled'))
      .waitFor();
    await page.getByLabel('Address as recorded').blur();
  },
  // The fake gives an empty list for any address but its two.
  'pin-form-lookup-no-match': async page => {
    await lookUp(page, 'Nowhere Road, Example');
  },
  // The board shows the pick of the first row: its point and precision, and "Use this name".
  'pin-form-lookup-picked': async page => {
    await lookUp(page);
    await page
      .getByRole('listbox', { name: 'Address matches' })
      .getByRole('option')
      .first()
      .click();
    await page.getByRole('button', { name: 'Use this name' }).waitFor();
    await page.getByLabel('Address as recorded').blur();
    // The pick scrolls the panel body, and the board shows its top.
    await showTop(page);
  },
  // The board shows the first 3 rows of the fake answer, and the panel body scrolled to its end. The list stays open while the field has focus.
  'pin-form-lookup-results': async page => {
    await lookUp(page);
    await scrollPanelToEnd(page);
  },
  // The route aborts the action request, so the call throws and the form shows the warning.
  'pin-form-lookup-unavailable': async page => {
    await page.route('**/*', route =>
      route.request().headers()['next-action']
        ? route.abort()
        : route.continue()
    );
    await lookUp(page);
    await page.getByLabel('Address as recorded').blur();
  },
  // The Researcher Tree has no Person.
  'pin-form-no-people': async page => {
    await page.getByRole('button', { name: 'Add a pin' }).click();
    await page.getByText('No people yet').waitFor();
  },
  // The board shows the control ticked: no Place name, Look up, Coordinates or Precision.
  'pin-form-no-place': async page => {
    await openPinForm(page);
    await fillNoPlace(page);
    await page.getByRole('checkbox', { name: 'Place not known' }).check();
    await page.getByRole('checkbox', { name: 'Place not known' }).blur();
  },
  // The board shows the empty form, with the control off.
  'pin-form-no-place-off': openPinForm,
  // The board is the empty form with the "Place name" field above Coordinates.
  'pin-form-place-empty': async page => {
    await placesRoute(page, RIET_PLACES, false);
    await openPinForm(page);
    await page.getByLabel('Place name').and(page.locator(':enabled')).waitFor();
  },
  // The page opens the panel at Example Farm, which `/data/places` names.
  'pin-form-place-fixed': async page => {
    await placesRoute(page, [EXAMPLE_FARM], true);
    await page.getByText('Example Farm', { exact: true }).waitFor();
    await page.getByRole('combobox', { name: 'Person' }).waitFor();
  },
  // The board shows "Riet" with no pick: the helper of a new Place, and the list of matches open.
  'pin-form-place-matches': async page => {
    await placesRoute(page, RIET_PLACES, false);
    await openPinForm(page);

    const field = page.getByLabel('Place name');

    await field.and(page.locator(':enabled')).waitFor();
    await field.fill('Riet');
    await page.getByText('A new Place named Riet', { exact: true }).waitFor();
    await page
      .getByRole('listbox', { name: 'Places' })
      .getByRole('option')
      .first()
      .waitFor();
  },
  // The board shows the point of the click and "Rietfontein": no Place of the Tree has that name.
  'pin-form-place-new': async page => {
    await placesRoute(page, RIET_PLACES.slice(1), false);
    await openPinForm(page);

    const field = page.getByLabel('Place name');

    await field.and(page.locator(':enabled')).waitFor();
    await page.getByLabel('Coordinates').fill('-28.742600, 25.311800');
    await field.fill('Rietfontein');
    await page
      .getByText('A new Place named Rietfontein', { exact: true })
      .waitFor();
    // The list stays open while the field has focus, as the board draws it.
    await page.getByText('No places match', { exact: true }).waitFor();
  },
  // The board shows the pick of Rietfontein: its helper, and its point and precision, fixed.
  'pin-form-place-picked': async page => {
    await placesRoute(page, RIET_PLACES, false);
    await openPinForm(page);

    const field = page.getByLabel('Place name');

    await field.and(page.locator(':enabled')).waitFor();
    await field.fill('Riet');
    await page.getByRole('option').filter({ hasText: 'Rietfontein' }).click();
    await page.getByText('Farm · Cape Colony').waitFor();
    await field.blur();
  },
  // The board shows the form at a Place with no name: an editable field and "Name this place".
  'pin-form-place-unnamed': async page => {
    await placesRoute(page, [], true);
    await page.getByRole('combobox', { name: 'Person' }).waitFor();
    await page.getByLabel('Place name').and(page.locator(':enabled')).waitFor();
    await page.getByText('Name this place', { exact: true }).waitFor();
  },
  'pin-form-save-failed': async page => {
    await saveWith(page, 'abort');
    await page
      .getByRole('alert')
      .filter({ hasText: "Couldn't save the pin" })
      .waitFor();
    await page.unroute('**/*');
  },
  // The route holds the action request, so the panel stays in its saving state.
  'pin-form-saving': async page => {
    await saveWith(page, 'hold');
    await page
      .getByRole('button', { name: 'Saving…' })
      .and(page.locator(':disabled'))
      .waitFor();
  },
  // The dialog is open at load. The state only marks the screen as desktop-only for the 200% check.
  'place-names': async page => {
    await settled(page.getByRole('dialog', { name: 'Place names' }));
  },
  // The stand-in save answers "conflict", so Save shows the alert. The boards show no focus ring.
  'place-names-conflict': async page => {
    await settled(page.getByRole('dialog', { name: 'Place names' }));
    await page.getByRole('button', { name: 'Save' }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'changed while you were editing' })
      .waitFor();
    await page.getByRole('button', { name: 'Save' }).blur();
  },
  'place-names-empty': async page => {
    await settled(page.getByRole('dialog', { name: 'Place names' }));
  },
  // The board has an empty name beside a To before its From: Save marks both.
  'place-names-errors': async page => {
    await settled(page.getByRole('dialog', { name: 'Place names' }));
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Enter a name.').waitFor();
    await page.getByRole('button', { name: 'Save' }).blur();
  },
  // A new row is a change, so Cancel asks "Leave without saving?".
  'place-names-leave': async page => {
    await settled(page.getByRole('dialog', { name: 'Place names' }));
    await page.getByRole('button', { name: 'Add a name' }).click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('dialog', { name: 'Leave without saving?' }).waitFor();
  },
  // The stand-in save fails, as a network failure does, so Save shows the alert with the rows kept.
  'place-names-save-failed': async page => {
    await settled(page.getByRole('dialog', { name: 'Place names' }));
    await page.getByRole('button', { name: 'Save' }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: "Couldn't save the names" })
      .waitFor();
    await page.getByRole('button', { name: 'Save' }).blur();
  },
  // A child of Maria as her parent makes a cycle, so Save shows the alert.
  'relationship-cycle': async page => {
    await add(page, 'Parents');
    await pick(page, /du Toit, Hendrik Willem/);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('alert').filter({ hasText: 'ancestor' }).waitFor();
  },
  'relationship-details-parent': async page => {
    await add(page, 'Parents');
    await pick(page, /Fourie, Pieter/);
  },
  'relationship-details-spouse': async page => {
    await add(page, 'Spouses');
    await pick(page, /Botha, Hendrik Willem/);
    await page.getByLabel('Marriage').fill('ABT 1875');
    await page.getByLabel('Marriage').blur();
  },
  // The board filters the picker on a surname that three rows match, and shows no focus border.
  'relationship-pick': async page => {
    await add(page, 'Parents');
    await page.getByLabel('Find a person').fill('Fourie');
    await page.getByLabel('Find a person').blur();
  },
  // The alone Tree holds one Person, so the picker has no other Person to list.
  'relationship-pick-empty': async page => {
    await add(page, 'Parents');
  },
  // The board filters on a surname that no row carries.
  'relationship-pick-no-match': async page => {
    await add(page, 'Parents');
    await page.getByLabel('Find a person').fill('Pretorius');
    await page.getByLabel('Find a person').blur();
  },
  // The route aborts each server action request, as a network failure does, so Save shows the toast.
  'relationship-save-failed': async page => {
    await page.route('**/*', route =>
      route.request().headers()['next-action']
        ? route.abort()
        : route.continue()
    );
    await add(page, 'Children');
    await pick(page, /le Roux, Anna Catharina/);
    await page.getByRole('button', { name: 'Save' }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: "Couldn't save" })
      .waitFor();
    await page.unroute('**/*');
  },
  // The sign-in snapshot's password; the email stays empty and shows its placeholder.
  'sign-in-filled': async page => {
    await page.getByLabel('Password', { exact: true }).fill('example-password');
    // The snapshot shows no focus border.
    await page.getByLabel('Password', { exact: true }).blur();
  },
  // Researcher's fixture password is not this one, so this is a real wrong-details sign-in.
  'sign-in-wrong-password': async page => {
    await page.getByLabel('Email').fill('researcher@example.com');
    await page.getByLabel('Password', { exact: true }).fill('example-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('alert').filter({ hasText: "don't match" }).waitFor();
  },
};
