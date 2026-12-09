// The helpers that a board shares. A board is one file and the bundle holds only the controls,
// so this script is their one home. A board loads it after the bundle and reads window.KinScapeBoard.
(() => {
  const camel = name => name.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
  // The drawn parts keep their CSS text. This turns it into the style object that React takes.
  const css = text => Object.fromEntries(text.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const at = part.indexOf(':');
    return [camel(part.slice(0, at).trim()), part.slice(at + 1).trim()];
  }));
  const BOOLEAN = { checked: 'defaultChecked', disabled: 'disabled', readonly: 'readOnly' };
  const RENAME = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex' };
  // The exporter reads a named prop only from renderVals, and it throws on an <svg> child. So the drawn
  // parts of a slot are markup strings, and this turns one into React elements: an <x-import> is its component.
  const mount = html => {
    const h = window.React.createElement;
    const box = document.createElement('template');
    box.innerHTML = html;
    const build = (node, key) => {
      if (node.nodeType === 3) return node.nodeValue;
      if (node.nodeType !== 1) return null;

      const tag = node.localName;
      const props = { key };

      for (const { name, value } of Array.from(node.attributes)) {
        if (name === 'component-from-global-scope') continue;
        if (name === 'style') props.style = css(value);
        else if (tag !== 'x-import' && name in BOOLEAN) props[BOOLEAN[name]] = true;
        else if (tag !== 'x-import' && name in RENAME) props[RENAME[name]] = value;
        else if (tag !== 'x-import' && name === 'value' && /^(input|select|textarea)$/.test(tag)) props.defaultValue = value;
        else props[/^(aria|data)-/.test(name) ? name : camel(name)] = value;
      }

      const path = node.getAttribute('component-from-global-scope');
      const type = tag === 'x-import' ? path.split('.').reduce((part, name) => part && part[name], window) : tag;

      // React names no component when it gets none, so this names the one that the bundle lacks.
      if (!type) throw new Error(`No component ${path}`);

      return h(type, props, ...Array.from(node.childNodes, build));
    };

    return h(window.React.Fragment, null, ...Array.from(box.content.childNodes, build));
  };
  // The exporter throws on an <svg> child, so a drawn <svg> is a string that this mounts as it is.
  const drawn = html => window.React.createElement('div', { style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: html } });

  // The chain rows of a jurisdiction look-up, as markup for `mount`. A row is a polity name. When the span of a Pin
  // crosses a change, a row also has its first and last day. The popups take the node as `chain`.
  const TEXT = (variant, as, text) => `<x-import component-from-global-scope="KinScape.Text" variant="${variant}" as="${as}">${text}</x-import>`;
  const chainRows = rows => `<div style="display: flex; flex-direction: column; gap: var(--space-gap-xs)">${rows.map(row => `<div style="display: flex; flex-direction: column">${TEXT('title', 'span', row.name)}${row.days ? TEXT('small', 'span', row.days) : ''}</div>`).join('')}</div>`;
  // The sheet of a tap on empty map, as markup for `mount`. The boards keep this Text drawing (D16): the head with Close, the rows, and the phone note at the foot of the date sheet. Close sits 8px up and right, as `PopupTop` puts it.
  const closeButton = `<span style="flex: none; margin: calc(-1 * var(--space-inset-xs)) calc(-1 * var(--space-inset-xs)) 0 0"><x-import component-from-global-scope="KinScape.IconButton" label="Close"><x-import component-from-global-scope="KinScape.Icon" name="close" size="m"></x-import></x-import></span>`;
  const phoneTap = (point, rows) => `<div role="group" aria-label="Point on the map" style="display: flex; flex-direction: column; gap: var(--space-gap-s)"><div style="display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-gap-xs)"><div style="display: flex; flex-direction: column; gap: var(--space-gap-2xs); min-width: 0">${TEXT('overline', 'span', 'Point on the map')}${TEXT('monoCaption', 'span', point)}</div>${closeButton}</div>${chainRows(rows)}</div><p style="margin: auto 0 0; color: var(--ink-3); font-size: var(--type-small-size)">Look-up only on a phone. Add people and pins on a tablet or computer.</p>`;

  // The toast box of a Map board: bottom centre of the free map area, above the dock. The Pin-save toast and the search messages sit here.
  const toastBox = toast => window.React.createElement('div', { style: { position: 'absolute', left: 'var(--layout-dock-left)', right: 'var(--size-gutter)', bottom: 'calc(var(--layout-furniture-bottom) + var(--layout-dock-height) + var(--space-inset-m))', display: 'flex', justifyContent: 'center', zIndex: 'var(--z-furniture)' } }, toast);

  // The search results list that hangs under the search bar (EXP-04), as markup for `mount`. A Person row is a PickerRow.
  // Four parts have no component: the group heading, the Place row, the "more" line and the "no match" line.
  // The Drafts board "Search results" draws them with these helpers, and M3.3.8 builds the list from that drawing.
  // The caller sets the width of the box that holds the list.
  const listHeading = text => `<h3 style="margin: 0; padding: var(--space-inset-xs) var(--space-inset-l) var(--space-inset-2xs); font-size: var(--type-overline-size); line-height: var(--type-overline-line); font-weight: var(--type-overline-weight); letter-spacing: var(--type-overline-tracking); text-transform: uppercase; color: var(--ink-3)">${text}</h3>`;
  const personRow = (person, state) => `<x-import component-from-global-scope="KinScape.PickerRow" surname="${person.surname}" given-names="${person.givenNames}" born="${person.born}" born-reading="${person.born}" died="${person.died}" died-reading="${person.died}" deceased="true"${person.maidenName ? ` maiden-name="${person.maidenName}"` : ''}${person.variant ? ` matched-variant="${person.variant}"` : ''}${state ? ` state="${state}"` : ''}></x-import>`;
  const placeRow = (place, state) => `<div role="option" style="display: flex; flex-direction: column; justify-content: center; box-sizing: border-box; min-height: var(--size-row-l); padding: var(--space-inset-xs) var(--space-inset-l); background: ${state === 'hover' ? 'var(--surface-2)' : 'transparent'}"><span style="display: flex; align-items: baseline; gap: var(--space-gap-xs)">${TEXT('title', 'span', place.name)}${place.also ? `<span style="color: var(--ink-3); font-size: var(--type-small-size); line-height: var(--type-small-line)">also ${place.also}</span>` : ''}</span>${TEXT('small', 'span', place.line)}</div>`;
  const listLine = (text, role) => `<p role="${role}" style="margin: 0; padding: var(--space-inset-xs) var(--space-inset-l); color: var(--ink-3); font-size: var(--type-small-size); line-height: var(--type-small-line)">${text}</p>`;
  const listBox = (parts, label = 'Search results') => `<div role="listbox" aria-label="${label}" style="box-sizing: border-box; width: 100%; padding: var(--space-inset-2xs) 0; background: var(--surface); border-radius: var(--radius-panel); box-shadow: var(--shadow-floating); display: flex; flex-direction: column">${parts.join('')}</div>`;
  // Synthetic people and places. The Results form of "Ross" has 5 of 8 people: 3 more.
  const SEARCH_PEOPLE = [
    { surname: 'Botha', givenNames: 'Hester', maidenName: 'Rossouw', born: '1862', died: '1931' },
    { surname: 'Rossau', givenNames: 'Johannes', variant: 'Rossouw', born: '1838', died: '1899' },
    { surname: 'Rossouw', givenNames: 'Maria', born: '1871', died: '1944' },
    { surname: 'Rossouw', givenNames: 'Pieter', born: '1850', died: '1901' },
    { surname: 'Rossouw', givenNames: 'Sarel', born: '1879', died: '1948' }
  ];
  const SEARCH_PLACES = [{ line: 'Farm · Cape Colony', name: 'Rossfontein' }, { line: 'Hill · Natal', name: 'Rosskop' }];
  const searchResults = {
    // "Ross": the first row is the active one, as the arrow keys leave it.
    results: () => listBox([
      listHeading('People'), ...SEARCH_PEOPLE.map((person, at) => personRow(person, at === 0 ? 'hover' : undefined)), listLine('3 more: type more letters', 'status'),
      listHeading('Places'), ...SEARCH_PLACES.map(place => placeRow(place))
    ]),
    // "Gqeb": the Place has another name on the map date, so the row shows the name that matched and then the name on the date.
    'other-name': () => listBox([listHeading('Places'), placeRow({ also: 'Port Elizabeth', line: 'Town or city · Cape Colony', name: 'Gqeberha' }, 'hover')]),
    'no-match': () => listBox([listLine('No people or places match', 'status')])
  };

  // The name row of the "Place names" dialog (EXP-04), as markup for `mount`: a name, an optional From and To, and Remove.
  // No component draws it. The Drafts board "Place name row" draws it, and M3.3.15 builds PlaceNameRow from that drawing.
  // A row is { name, from, to } with an optional nameError and toError. Remove has the name "Remove {name}", as Chip names its remove button.
  const placeNameRow = row => {
    const field = (part, label, value, error) => `<x-import component-from-global-scope="KinScape.${part}" label="${label}" default-value="${value}"${error ? ` error="${error}"` : ''} auto-complete="off" spell-check="false"></x-import>`;
    const remove = `<span style="flex: none; margin-top: calc(var(--space-inset-l) + var(--space-inset-2xs))"><x-import component-from-global-scope="KinScape.IconButton" label="Remove ${row.name || 'name'}"><x-import component-from-global-scope="KinScape.Icon" name="close" size="m"></x-import></x-import></span>`;

    return `<div style="display: flex; align-items: flex-start; gap: var(--space-gap-s)"><div style="flex: 1; min-width: 0">${field('TextField', 'Name', row.name, row.nameError)}</div><div style="flex: none; width: var(--size-date-field)">${field('FuzzyDateField', 'From', row.from || '')}</div><div style="flex: none; width: var(--size-date-field)">${field('FuzzyDateField', 'To', row.to || '', row.toError)}</div>${remove}</div>`;
  };
  // The body of the dialog: the optional error Alert, the rows, "Add a name", then Save and Cancel. The panel (DialogPanel) holds it.
  const placeNamesBody = (rows, failed) => {
    const BUTTON = (kind, text) => `<x-import component-from-global-scope="KinScape.Button" variant="${kind}">${text}</x-import>`;
    const alert = failed ? `<x-import component-from-global-scope="KinScape.Alert" tone="error" title="Couldn't save the names">Your names are still here. Try again.</x-import>` : '';

    return `${alert}<div style="display: flex; flex-direction: column; gap: var(--space-gap-m)">${rows.map(placeNameRow).join('')}</div><div style="display: flex">${BUTTON('secondary', 'Add a name')}</div><div style="display: flex; gap: var(--space-gap-s)">${BUTTON('primary', 'Save')}${BUTTON('secondary', 'Cancel')}</div>`;
  };

  // React marks the chosen option of a controlled select as a property, which the snapshot HTML loses. A control that takes only
  // `value` (FilterFields) therefore shows its first option. This wraps it and copies each chosen option to the `selected` attribute.
  const keepSelected = child => window.React.createElement('div', {
    ref: box => {
      if (box) box.querySelectorAll('option').forEach(option => { option.defaultSelected = option.selected; });
    },
    style: { display: 'contents' }
  }, child);

  window.KinScapeBoard = { chainRows, drawn, keepSelected, listBox, listHeading, listLine, mount, personRow, phoneTap, placeNameRow, placeNamesBody, placeRow, searchPeople: SEARCH_PEOPLE, searchResults, text: TEXT, toastBox };
})();
