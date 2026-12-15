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

  // The rows of the search results list (EXP-04), as the groups that `KinScape.SearchResults` takes. A board gives the list the id
  // "search-results", so the option id of a row is "search-results-" and the row id. The first row is the active one, as the arrow keys leave it.
  const person = (id, surname, givenNames, born, died, more) => ({ id, kind: 'person', props: { born, bornReading: `In ${born}`, deceased: true, died, diedReading: `In ${died}`, givenNames, surname, ...more } });
  const place = (id, name, line, also) => ({ id, kind: 'place', props: { also, line, name } });
  // Synthetic people and places. The Results form of "Ross" has 5 of 8 people: 3 more.
  const searchResults = {
    results: {
      activeId: 'search-results-p1',
      groups: [
        {
          heading: 'People',
          id: 'people',
          more: '3 more: type more letters',
          rows: [
            person('p1', 'Botha', 'Hester', '1862', '1931', { maidenName: 'Rossouw' }),
            person('p2', 'Rossau', 'Johannes', '1838', '1899', { matchedVariant: 'Rossouw' }),
            person('p3', 'Rossouw', 'Maria', '1871', '1944'),
            person('p4', 'Rossouw', 'Pieter', '1850', '1901'),
            person('p5', 'Rossouw', 'Sarel', '1879', '1948')
          ]
        },
        { heading: 'Places', id: 'places', rows: [place('place-1', 'Rossfontein', 'Farm · Cape Colony'), place('place-2', 'Rosskop', 'Hill · Natal')] }
      ]
    },
    // "Gqeb": the Place has another name on the map date, so the row shows the name that matched and then the name on the date.
    'other-name': { activeId: 'search-results-place-3', groups: [{ heading: 'Places', id: 'places', rows: [place('place-3', 'Gqeberha', 'Town or city · Cape Colony', 'Port Elizabeth')] }] },
    'no-match': { groups: [] }
  };
  const SEARCH_EMPTY = 'No people or places match';

  // The body of the "Place names" dialog (EXP-04): the optional error Alert, the rows, "Add a name", then Save and Cancel. The panel (DialogPanel) holds it.
  // A row is { name, from, to } with an optional nameError and toError. KinScape.PlaceNameRow takes its row and errors as objects,
  // so this returns React elements, not markup for `mount`. `look` is the error Alert: 'failed' (the save failed) or 'conflict' (another tab saved).
  const placeNamesBody = (rows, look) => {
    const React = window.React;
    const h = React.createElement;
    const BUTTON = (kind, text) => `<x-import component-from-global-scope="KinScape.Button" variant="${kind}">${text}</x-import>`;
    const ALERTS = {
      conflict: `<div style="display: flex; align-items: flex-start; gap: var(--space-gap-s)"><x-import component-from-global-scope="KinScape.Alert" tone="error" title="These names changed while you were editing">Nothing was saved. Reload to see the latest names, then make your changes again.</x-import>${BUTTON('secondary', 'Reload')}</div>`,
      failed: `<x-import component-from-global-scope="KinScape.Alert" tone="error" title="Couldn't save the names">Your names are still here. Try again.</x-import>`
    };
    const list = rows.map((row, index) => h(window.KinScape.PlaceNameRow, {
      errors: { name: row.nameError, to: row.toError },
      key: index,
      onChange: () => {},
      onRemove: () => {},
      row: { from: row.from, name: row.name, to: row.to }
    }));

    return h(React.Fragment, null,
      mount(ALERTS[look] ?? ''),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--space-gap-m)' } }, ...list),
      mount(`<div style="display: flex">${BUTTON('secondary', 'Add a name')}</div><div style="display: flex; gap: var(--space-gap-s)">${BUTTON('primary', 'Save')}${BUTTON('secondary', 'Cancel')}</div>`)
    );
  };

  // React marks the chosen option of a controlled select as a property, which the snapshot HTML loses. A control that takes only
  // `value` (FilterFields) therefore shows its first option. This wraps it and copies each chosen option to the `selected` attribute.
  const keepSelected = child => window.React.createElement('div', {
    ref: box => {
      if (box) box.querySelectorAll('option').forEach(option => { option.defaultSelected = option.selected; });
    },
    style: { display: 'contents' }
  }, child);

  // The Person panel (EXP-05). `KinScape.PersonPanel` draws the loaded desktop panel, and `KinScape.PinRow` draws each phone row.
  // M3.4.5 and M3.4.10 build the other states and the sheet from these boards. The people and Pin spans are synthetic, and match MARIA, JAN and LISTED_PINS in lib/design/samples.mts.
  // A Pin is { pin, reason? }: `pin` is a ListedPin. `reason` is why the map can't show it: the phone sheet takes it, and the panel works it out with `offMapReasonOf`.
  // A Day counts days since 1652-01-01 (lib/domain/validity/), and a chain part ends the day after its last day.
  const toDay = iso => Math.round((Date.parse(iso) - Date.parse('1652-01-01')) / 86400000);
  const part = (from, to, name) => ({ rows: [{ name, polity: name }], validFrom: toDay(from), validTo: to === null ? null : toDay(to) });
  const listed = (year, fields) => ({ chain: [], id: `${fields.eventType}-${year}`, latitude: -33.9, longitude: 18.4, personId: 'sample', placeId: `place-${year}`, span: { validFrom: toDay(`${year}-01-01`), validTo: toDay(`${year + 1}-01-01`) }, ...fields });
  // A PersonSummary of a Person who died in `died` (lib/design/samples.mts).
  const summary = (id, givenNames, born, died) => ({ born, bornReading: `In ${born}`, deceased: true, died, diedReading: `In ${died}`, givenNames, id, maidenName: '', surname: 'Rossouw', variants: [] });
  const PERSON_PINS = {
    // A Pin starts no earlier than the birth of its Person (lib/domain/pins/span.mts), so only a Person born before 1652 has a Pin dated 1640.
    jan: { dates: '1615 – 1680', name: 'Jan Rossouw', person: summary('jan', 'Jan', '1615', '1680'), pins: [{ pin: listed(1640, { date1: '1640', eventType: 'baptism', placeName: 'Amsterdam', qualifier: 'EXACT' }), reason: 'before-map' }] },
    maria: {
      dates: '1850 – 1921',
      name: 'Maria Rossouw',
      person: summary('maria', 'Maria', '1850', '1921'),
      pins: [
        { pin: listed(1850, { chain: [part('1652-04-06', null, 'Cape Colony')], date1: '1850', eventType: 'birth', placeName: 'Wynberg', qualifier: 'ABT' }) },
        { pin: listed(1870, { chain: [part('1870-01-01', '1880-10-18', 'Griqualand West'), part('1880-10-18', '1886-01-01', 'Cape Colony')], date1: '1870', date2: '1885', eventType: 'residence', placeName: 'Kimberley', qualifier: 'FROM' }) },
        { pin: listed(1890, { date1: '1890', eventType: 'residence', placeName: 'Rietfontein', qualifier: 'EXACT' }) },
        // Luanda lies north of the map box (MAX_BOUNDS), so the Pin is outside the map.
        { pin: listed(1895, { date1: '1895', eventType: 'residence', latitude: -8.8, longitude: 13.2, placeName: 'Luanda', qualifier: 'EXACT' }), reason: 'outside-map' },
        // A Residence after the death has an empty span (lib/domain/pins/span.mts).
        { pin: listed(1930, { chain: [part('1910-05-31', null, 'Cape of Good Hope')], date1: '1930', eventType: 'residence', placeName: 'Cape Town', qualifier: 'EXACT', span: { validFrom: toDay('1930-01-01'), validTo: toDay('1930-01-01') } }), reason: 'outside-life' }
      ]
    }
  };
  const noop = () => {};
  const column = gap => ({ display: 'flex', flexDirection: 'column', gap });

  // The Person link of the Pin popup (EXP-05). PinPopup takes a name as a string, so a form passes this link as the name. The link keeps the h3 type of the name.
  const personLink = name => window.React.createElement(window.KinScape.TextLink, { 'data-own': 'drawing', href: '#', style: { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit', lineHeight: 'inherit' } }, name);

  // The rows of one person, as the desktop panel body and the phone sheet body draw them. A desktop row ends in "Edit"; a phone row has none.
  const pinRows = (who, { edit = true } = {}) => PERSON_PINS[who].pins.map(({ pin, reason }, index) => window.React.createElement(window.KinScape.PinRow, { key: index, onEdit: edit ? noop : undefined, onSelect: noop, pin, reason }));
  const sheetBody = who => window.React.createElement('div', { style: column('var(--space-gap-2xs)') }, ...pinRows(who, { edit: false }));

  // The desktop panel: it takes the left slot in place of the Layers and Filters tabs. `look` is a state: loaded, loading, failed, no-pins or unknown.
  // The header holds the name, the life dates and Close, 8px up and right. The loading look puts a 180px bar in place of the name and drops the dates.
  const personPanel = (who, look) => {
    const h = window.React.createElement;
    const K = window.KinScape;
    const info = PERSON_PINS[who];

    // The loaded look is the real component. `years` is EVENT_WINDOW_YEARS (lib/domain/pins/shown.mts). The other looks stay drawn until M3.4.5.
    if (look === 'loaded') return h(K.PersonPanel, { onClose: noop, onEdit: noop, onSelect: noop, pins: { person: info.person, pins: info.pins.map(({ pin }) => pin) }, years: 5 });

    const close = h('span', { style: { flex: 'none', margin: 'calc(-1 * var(--space-inset-xs)) calc(-1 * var(--space-inset-xs)) 0 0' } }, h(K.IconButton, { label: 'Close', onClick: noop }, h(K.Icon, { name: 'close', size: 'm' })));
    const pad = { boxSizing: 'border-box', padding: 'var(--space-inset-m)' };
    const row = (...children) => h('div', { style: { alignItems: 'flex-start', display: 'flex', gap: 'var(--space-gap-xs)', justifyContent: 'space-between', ...pad } }, ...children);
    const titles = (...children) => h('div', { style: { ...column('var(--space-gap-2xs)'), minWidth: 0 } }, ...children);
    const name = h(K.Text, { as: 'h3', style: { margin: 0 }, variant: 'h3' }, info.name);
    const dates = h(K.Text, { as: 'span', variant: 'monoCaption' }, info.dates);
    const head = look === 'unknown' ? row(h(K.Text, { as: 'p', variant: 'body' }, "This person isn't in the tree."), close)
      : row(titles(look === 'loading' ? h(K.LoadingBar, { width: 'm' }) : name, look === 'loading' ? null : dates), close);
    const BODIES = {
      failed: h('div', { style: { ...column('var(--space-gap-m)'), ...pad } }, h(K.Alert, { title: "Couldn't load the pins", tone: 'error' }, "The pins didn't load."), h('div', { style: { display: 'flex' } }, h(K.Button, { variant: 'secondary' }, 'Try again'))),
      loading: h('div', { 'aria-busy': 'true', style: { ...column('var(--space-gap-s)'), ...pad } }, h(K.LoadingBar, { width: 'l' }), h(K.LoadingBar, { width: 'l' }), h(K.LoadingBar, { width: 'l' })),
      'no-pins': h('div', { style: pad }, h(K.Text, { as: 'p', variant: 'body' }, `${info.name} has no pins yet.`))
    };
    const body = look === 'unknown' ? null : BODIES[look] ?? h('div', { style: { ...column('var(--space-gap-2xs)'), boxSizing: 'border-box', overflowY: 'auto', padding: 'var(--space-inset-xs)' } }, ...pinRows(who));

    return h('aside', { 'aria-label': 'Person panel', style: { background: 'var(--surface)', borderRadius: 'var(--radius-panel)', boxShadow: 'var(--shadow-raised)', boxSizing: 'border-box', display: 'flex', flex: 1, flexDirection: 'column', maxHeight: '100%', width: '100%' } },
      head,
      body ? h('div', { style: { borderTop: 'var(--border-hairline) solid var(--line)', display: 'flex', flexDirection: 'column', minHeight: 0 } }, body) : null);
  };

  window.KinScapeBoard = { chainRows, column, drawn, keepSelected, mount, people: PERSON_PINS, personLink, personPanel, phoneTap, placeNamesBody, searchEmpty: SEARCH_EMPTY, searchResults, sheetBody, text: TEXT, toastBox };
})();
