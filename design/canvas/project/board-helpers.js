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

  // The chain rows of a jurisdiction look-up, as markup for `mount`. A row is a Polity name and its type. When the span
  // of a Pin crosses a change, a row also has its first and last day. The popups take the node as `chain`.
  const TEXT = (variant, as, text) => `<x-import component-from-global-scope="KinScape.Text" variant="${variant}" as="${as}">${text}</x-import>`;
  const chainRows = rows => `<div style="display: flex; flex-direction: column; gap: var(--space-gap-xs)">${rows.map(row => { const small = [row.type, row.days].filter(Boolean).join(' · '); return `<div style="display: flex; flex-direction: column">${TEXT('title', 'span', row.name)}${small ? TEXT('small', 'span', small) : ''}</div>`; }).join('')}</div>`;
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
  // The panel and the phone sheet draw from these people. The people and Pin spans are synthetic, and match MARIA, JAN and LISTED_PINS in lib/design/samples.mts.
  // A Pin is { pin, reason? }: `pin` is a ListedPin. `reason` is why the map can't show it: the phone sheet takes it, and the panel gets it from `offMapReasonOf`.
  // `unmapped` holds the Unmapped pins of a person, which have no Place (PIN-10).
  // A Day counts days since 1652-01-01 (lib/domain/validity/), and a chain part ends the day after its last day.
  const toDay = iso => Math.round((Date.parse(iso) - Date.parse('1652-01-01')) / 86400000);
  const part = (from, to, name, type, parent) => ({ parents: parent ? [{ ...parent, polity: parent.name }] : [], rows: [{ name, polity: name, type }], validFrom: toDay(from), validTo: to === null ? null : toDay(to) });
  const listed = (year, fields) => ({ chain: [], id: `${fields.eventType}-${year}`, latitude: -33.9, longitude: 18.4, personId: 'sample', placeId: `place-${year}`, span: { validFrom: toDay(`${year}-01-01`), validTo: toDay(`${year + 1}-01-01`) }, ...fields });
  // A PersonSummary of a Person who died in `died` (lib/design/samples.mts).
  const summary = (id, givenNames, born, died) => ({ born, bornReading: `In ${born}`, deceased: true, died, diedReading: `In ${died}`, givenNames, id, maidenName: '', surname: 'Rossouw', variants: [] });
  const mariaBirth = listed(1850, { chain: [part('1652-04-06', null, 'Cape Colony', 'colony')], date1: '1850', eventType: 'birth', placeName: 'Wynberg', qualifier: 'ABT' });
  const unmapped = (id, fields, from, to) => ({ id, personId: 'anna', span: { validFrom: toDay(from), validTo: toDay(to) }, ...fields });
  const PERSON_PINS = {
    // ANNA_UNMAPPED in lib/design/samples.mts.
    anna: {
      name: 'Anna Rossouw',
      person: summary('anna', 'Anna', '1790', '1850'),
      pins: [],
      unmapped: [
        unmapped('baptism-1790', { date1: '1790', eventType: 'baptism', qualifier: 'EXACT' }, '1790-01-01', '1791-01-01'),
        unmapped('residence-1820', { date1: '1820', date2: '1835', eventType: 'residence', qualifier: 'FROM' }, '1820-01-01', '1836-01-01')
      ]
    },
    // A Pin starts no earlier than the birth of its Person (lib/domain/pins/span.mts), so only a Person born before 1652 has a Pin dated 1640.
    jan: { dates: '1615 – 1680', name: 'Jan Rossouw', person: summary('jan', 'Jan', '1615', '1680'), pins: [{ pin: listed(1640, { date1: '1640', eventType: 'baptism', placeName: 'Amsterdam', qualifier: 'EXACT' }), reason: 'before-map' }] },
    maria: {
      dates: '1850 – 1921',
      name: 'Maria Rossouw',
      person: summary('maria', 'Maria', '1850', '1921'),
      pins: [
        { pin: mariaBirth },
        { pin: listed(1870, { chain: [part('1870-01-01', '1880-10-18', 'Griqualand West', 'colony'), part('1880-10-18', '1886-01-01', 'Cape Colony', 'colony')], date1: '1870', date2: '1885', eventType: 'residence', placeName: 'Kimberley', qualifier: 'FROM' }) },
        { pin: listed(1890, { date1: '1890', eventType: 'residence', placeName: 'Rietfontein', qualifier: 'EXACT' }) },
        // Luanda lies north of the map box (MAX_BOUNDS), so the Pin is outside the map.
        { pin: listed(1895, { date1: '1895', eventType: 'residence', latitude: -8.8, longitude: 13.2, placeName: 'Luanda', qualifier: 'EXACT' }), reason: 'outside-map' },
        // A Residence after the death has an empty span (lib/domain/pins/span.mts).
        { pin: listed(1930, { chain: [part('1910-05-31', null, 'Cape of Good Hope/Cape Province', 'province', { name: 'Union of South Africa', type: 'country' })], date1: '1930', eventType: 'residence', placeName: 'Cape Town', qualifier: 'EXACT', span: { validFrom: toDay('1930-01-01'), validTo: toDay('1930-01-01') } }), reason: 'outside-life' }
      ]
    },
    // Maria as `person-panel-no-place` draws her: her Birth, then her Baptism and Death with the Place of the Birth (lib/design/samples.mts).
    mariaInferred: {
      name: 'Maria Rossouw',
      person: summary('maria', 'Maria', '1850', '1921'),
      pins: [
        { pin: mariaBirth },
        { pin: listed(1851, { date1: '1851', eventType: 'baptism', inferredFrom: mariaBirth.id, placeId: mariaBirth.placeId, placeName: 'Wynberg', qualifier: 'EXACT' }) },
        { pin: listed(1921,{ date1: '1921', eventType: 'death', inferredFrom: mariaBirth.id, placeId: mariaBirth.placeId, placeName: 'Wynberg', qualifier: 'EXACT' }) }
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

  // The desktop panel: it takes the left slot in place of the Layers and Filters tabs. It draws the real component for each `look`: loaded, loading, failed, no-pins or unknown.
  // `years` is EVENT_WINDOW_YEARS (lib/domain/pins/shown.mts). The failed look has the name, as a caller that knows it passes it.
  const personPanel = (who, look) => {
    const info = PERSON_PINS[who];
    const loaded = (pins, unmapped = []) => ({ pins: { person: info.person, pins, unmapped }, state: 'loaded' });
    const VIEWS = {
      failed: { name: info.name, onRetry: noop, state: 'failed' },
      loaded: loaded(info.pins.map(({ pin }) => pin), info.unmapped),
      loading: { state: 'loading' },
      'no-pins': loaded([]),
      unknown: { state: 'unknown' }
    };

    return window.React.createElement(window.KinScape.PersonPanel, { onClose: noop, onEdit: noop, onSelect: noop, view: VIEWS[look], years: 5 });
  };

  // The African areas at 1820 (BND-10), for the three `areas` boards. The session drew the shapes and the Cape border by hand. They are not data.
  // The words for each area are in plans/M4.2.1-african-area-sources-part-2.md. The points are in the units of the Map.dc.html drawing:
  // x = 52.5 × longitude − 630, y = 805 − (33.92 − degrees south) × 58.
  // `fill` closes on the coast. `line` omits the coast. `desktop` and `phone` are the label points. An area out of a view has none.
  const AREAS = [
    { name: 'Great Namaqua', fill: 'M163 348 L165 369 L173 408 L194 444 L220 474 L234 488 L283 495 L325 504 L355 470 L356 420 L320 370 L235 340 Z', line: 'M234 488 L283 495 L325 504 L355 470 L356 420 L320 370 L235 340 L163 348', desktop: [[262, 420]] },
    { name: 'Little Namaqua', fill: 'M234 488 L256 525 L268 564 L278 594 L338 598 L362 548 L350 500 L325 504 L283 495 Z', line: 'M234 488 L283 495 L325 504 L350 500 L362 548 L338 598 L278 594', desktop: [[305, 548]] },
    { name: 'Koranna', fill: 'M432 462 L486 453 L528 480 L564 524 L595 510 L620 492 L645 470 L678 432 L698 428 L706 448 L672 492 L640 530 L604 556 L562 576 L515 528 L482 502 L440 510 Z', line: 'M432 462 L486 453 L528 480 L564 524 L595 510 L620 492 L645 470 L678 432 L698 428 L706 448 L672 492 L640 530 L604 556 L562 576 L515 528 L482 502 L440 510 Z', desktop: [[508, 492]], phone: [[648, 510]] },
    { name: 'Griqua', fill: 'M548 488 L575 466 L622 462 L646 490 L630 522 L595 530 L556 516 Z', line: 'M548 488 L575 466 L622 462 L646 490 L630 522 L595 530 L556 516 Z', desktop: [[596, 486]], phone: [[592, 486]] },
    { name: 'Thembu', fill: 'M808 668 L836 656 L850 676 L834 696 L810 688 Z', line: 'M808 668 L836 656 L850 676 L834 696 L810 688 Z', desktop: [[828, 678]], phone: [[812, 668]] },
    { name: 'Thembu', fill: 'M892 699 L900 692 L870 656 L854 670 L878 686 Z', line: 'M900 692 L870 656 L854 670 L878 686 L892 699', desktop: [[868, 672]], phone: [[872, 674]] },
    { name: 'Mpondo', fill: 'M900 692 L921 668 L902 632 L872 636 L870 656 Z', line: 'M921 668 L902 632 L872 636 L870 656 L900 692', desktop: [[895, 654]], phone: [[896, 650]] },
    { name: 'Gcaleka', fill: 'M866 726 L892 699 L878 686 L856 690 L844 706 Z', line: 'M866 726 L844 706 L856 690 L878 686 L892 699', desktop: [[866, 710]], phone: [[866, 712]] },
    { name: 'Ndlambe', fill: 'M835 751 L866 726 L844 706 L824 718 L820 738 Z', line: 'M835 751 L820 738 L824 718 L844 706 L866 726', desktop: [[843, 731]], phone: [[843, 733]] },
    { name: 'Ngqika', fill: 'M757 718 L775 704 L800 705 L822 718 L826 742 L810 754 L790 759 L770 749 L757 735 Z', line: 'M757 718 L775 704 L800 705 L822 718 L826 742 L810 754 L790 759 L770 749 L757 735 Z', desktop: [[799, 741]], phone: [[788, 740]] }
  ];

  const LAND = 'M63 0 L89 60 L126 114 L131 147 L136 210 L150 270 L163 348 L165 369 L173 408 L194 444 L220 474 L234 488 L256 525 L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 L814 765 L835 751 L866 726 L892 699 L921 668 L945 645 L955 635 L969 614 L987 582 L999 562 L1018 534 L1037 507 L1052 498 L1071 473 L1082 426 L1097 382 L1098 348 L1082 328 L1102 294 L1144 270 L1197 246 L1228 210 L1234 150 L1228 96 L1218 54 L1202 0';
  // The land border of the Cape Colony on 1820, from the Keiskamma mouth west to the Atlantic. The fill closes it along the coast.
  const CAPE_BORDER = 'M814 765 L800 752 L786 741 L782 726 L770 715 L740 690 L700 668 L660 658 L610 655 L540 650 L470 640 L400 625 L330 600 L265 556';
  const CAPE_COAST = 'L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 Z';
  const RIVERS = [
    'M887 516 L877 546 L861 576 L835 600 L798 603 L772 611 L733 600 L706 608 L665 575 L634 547 L625 514 L598 534 L564 550 L525 504 L486 477 L438 486 L420 474 L399 486 L368 507 L325 504 L283 495 L234 488',
    'M950 369 L929 381 L905 387 L872 378 L836 370 L808 381 L770 389 L714 429 L691 445 L662 483 L625 514',
    'M703 684 L715 701 L735 732 L761 756 L782 786'
  ];
  // A view is the viewBox of a board and its width and height in px. A dot and a label size are px of the board, so they hold at each zoom.
  const VIEWS = {
    desktop: {
      box: [-89, 353, 1067, 667], width: 1440, height: 900,
      cape: [480, 735], ocean: [['ATLANTIC', 252, 716], ['OCEAN', 252, 733], ['INDIAN OCEAN', 898, 800]],
      places: [['Cape Town', 337, 805, 'end'], ['Swellendam', 443, 800, 'start'], ['Graaff-Reinet', 658, 705, 'start'], ['Grahamstown', 763, 771, 'end'], ['Port Elizabeth', 714, 808, 'start']],
      pins: [[337, 805], [400, 765], [430, 690]]
    },
    phone: {
      box: [545, 370, 392, 844], width: 392, height: 844,
      cape: [628, 682], ocean: [],
      places: [['Graaff-Reinet', 658, 705, 'start'], ['Grahamstown', 763, 771, 'end']],
      pins: [[590, 722]]
    }
  };
  const areaSvg = form => {
    const view = VIEWS[form];
    // One px of the board in units of the drawing.
    const u = view.box[2] / view.width;
    const text = (label, x, y, size, attributes) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size * u}" data-own="drawing" ${attributes}>${label}</text>`;
    const halo = `paint-order="stroke" stroke-linejoin="round" stroke-width="${3 * u}"`;
    const landHalo = `${halo} style="stroke: var(--map-label-halo-colour)`;
    const areaName = area => area[form].map(([x, y]) => text(area.name.toUpperCase(), x, y, 11, `font-style="italic" ${landHalo}; fill: var(--map-area-label); letter-spacing: ${1.32 * u}px"`)).join('');
    const drawnAreas = AREAS.filter(area => area[form]);
    const dot = 'fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0 5" vector-effect="non-scaling-stroke" style="stroke: var(--map-area-colour)"';
    const place = ([name, x, y, anchor]) => `<circle cx="${x}" cy="${y}" r="${3.4 * u}" fill="#18211B" stroke="#ffffff" stroke-width="${1.6 * u}"></circle><text x="${x + (anchor === 'end' ? -8 : 8) * u}" y="${y + (anchor === 'end' ? -6 : 14) * u}" text-anchor="${anchor}" font-size="${12 * u}" font-weight="500" fill="#18211B" ${landHalo}">${name}</text>`;
    const k = 0.9167 * u;
    const pin = ([x, y]) => `<path transform="translate(${x - 12 * k} ${y - 12 * k}) scale(${k})" d="M6 18V6H18V18Z" fill="#9A3B12" stroke="#ffffff" stroke-width="4" vector-effect="non-scaling-stroke" stroke-linejoin="round" paint-order="stroke"></path>`;
    const [haloX, haloY] = view.pins[view.pins.length - 1];

    return `<svg viewBox="${view.box.join(' ')}" width="${view.width}" height="${view.height}" style="position: absolute; left: 0; top: 0; display: block" role="img" aria-label="Map of South Africa on 1820: the Cape Colony and the approximate areas of African polities">
      <defs>
        <clipPath id="areaLandClip"><path d="${LAND} L1202 -90 L63 -90 Z"></path></clipPath>
        <filter id="areaTexture" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="5" seed="11"></feTurbulence><feDiffuseLighting surfaceScale="4" lighting-color="#ffffff" diffuseConstant="1.1"><feDistantLight azimuth="315" elevation="38"></feDistantLight></feDiffuseLighting></filter>
        <filter id="areaPinHalo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${6 * u}"></feGaussianBlur></filter>
      </defs>
      <rect x="-400" y="-100" width="2000" height="1300" fill="#C9D5D2"></rect>
      <path d="${LAND} L1202 -90 L63 -90 Z" fill="#E9EBE2"></path>
      ${drawnAreas.map(area => `<path d="${area.fill}" style="fill: var(--map-area-fill)"></path>`).join('')}
      <path d="${CAPE_BORDER} ${CAPE_COAST}" fill="#D3DCC4"></path>
      <g clip-path="url(#areaLandClip)"><rect x="-289" y="-100" width="1600" height="1200" filter="url(#areaTexture)" style="mix-blend-mode: multiply" opacity="0.3"></rect></g>
      <path d="${LAND}" fill="none" stroke="#7E9A98" stroke-width="0.9" stroke-linejoin="round" vector-effect="non-scaling-stroke"></path>
      <g fill="none" stroke="#6E99A3" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${RIVERS.map(d => `<path d="${d}" vector-effect="non-scaling-stroke"></path>`).join('')}</g>
      ${drawnAreas.map(area => `<path d="${area.line}" ${dot}></path>`).join('')}
      <g font-family="Public Sans, sans-serif" data-own="drawing">${drawnAreas.map(areaName).join('')}</g>
      <path d="${CAPE_BORDER}" fill="none" stroke-width="1" stroke-dasharray="4 2.6" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke: var(--map-border-colour)"></path>
      <g font-family="Public Sans, sans-serif" data-own="drawing">
        ${text('CAPE COLONY', view.cape[0], view.cape[1], 12, `font-weight="600" ${landHalo}; fill: var(--map-polity-label-colour); letter-spacing: ${1.8 * u}px"`)}
        ${text('(BRITISH)', view.cape[0], view.cape[1] + 16 * u, 12, `font-weight="600" ${landHalo}; fill: var(--map-polity-label-colour); letter-spacing: ${1.8 * u}px"`)}
        ${view.ocean.map(([label, x, y]) => text(label, x, y, 13, `font-style="italic" fill="#3F646C" style="letter-spacing: ${2.6 * u}px"`)).join('')}
        ${view.places.map(place).join('')}
      </g>
      <circle cx="${haloX}" cy="${haloY}" r="${22 * u}" fill="#9A3B12" opacity="0.24" filter="url(#areaPinHalo)"></circle>
      ${view.pins.map(pin).join('')}
    </svg>`;
  };

  // `KinScape.Legend` takes only its `rows`, so it cannot hold "Approximate area" between two of them. This draws the whole legend by
  // hand (D14). The rows are those of the live map (`DRAWN_LEGEND_ROWS`), and the new row. #1663 mounts `KinScape.Legend` again.
  const areaLegend = () => {
    const h = window.React.createElement;
    const row = (swatch, label) => h('span', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-gap-s)' } }, swatch, label);
    const svg = (height, shapes) => drawn(`<svg aria-hidden="true" style="width: var(--size-swatch-wide); height: var(${height})">${shapes}</svg>`);
    const stroke = dash => svg('--size-swatch-stroke', `<line x1="3%" x2="97%" y1="50%" y2="50%" stroke-width="1"${dash} style="stroke: var(--map-border-colour)"></line>`);
    const disc = '<circle cx="50%" cy="50%" r="5" fill-opacity="0.6" stroke-width="2" style="fill: var(--map-pin-colour); stroke: var(--map-pin-halo)"></circle>';
    const area = svg('--size-swatch', '<rect x="1" y="1" width="96%" height="90%" rx="4" stroke-width="2" stroke-linecap="round" stroke-dasharray="0 5" style="fill: var(--map-area-fill); stroke: var(--map-area-colour)"></rect>');
    const pill = h('span', { 'aria-hidden': true, style: { background: 'var(--map-pin-colour)', border: 'var(--border-emphasis) solid var(--white)', borderRadius: 'var(--radius-full)', boxSizing: 'border-box', flex: 'none', height: 'var(--size-swatch)', width: 'var(--size-swatch-wide)' } });
    const glyphs = [['birth', 'Birth'], ['residence', 'Residence'], ['marriage', 'Marriage'], ['death', 'Death']];

    return h('div', { style: { background: 'var(--surface-2)', borderRadius: 'var(--radius-panel)', boxSizing: 'border-box', color: 'var(--ink-2)', display: 'flex', flexDirection: 'column', fontSize: 'var(--type-small-size)', gap: 'var(--space-gap-xs)', lineHeight: 'var(--type-small-line)', padding: 'var(--space-inset-s) var(--space-inset-m)' } },
      h('div', { style: { color: 'var(--ink-3)' } }, mount(TEXT('overline', 'h3', 'Reading the map'))),
      row(stroke(''), 'Border as recorded'),
      row(stroke(' stroke-dasharray="4 2.6"'), 'Approximate border'),
      row(area, 'Approximate area'),
      row(svg('--size-swatch-pin', `<circle cx="50%" cy="50%" r="11" opacity="0.24" style="fill: var(--map-pin-halo-colour)"></circle>${disc}`), 'Uncertain date (ABT, BEF, AFT…)'),
      row(svg('--size-swatch-pin', `<circle cx="50%" cy="50%" r="10.5" fill="none" stroke-width="1.6" stroke-dasharray="2.8 1.9" style="stroke: var(--map-pin-colour)"></circle>${disc}`), 'Inferred place'),
      row(pill, 'No known place'),
      h('span', { style: { borderTop: 'var(--border-hairline) solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-gap-2xs) var(--space-gap-m)', paddingTop: 'var(--space-inset-2xs)' } },
        ...glyphs.map(([event, name]) => h('span', { key: event }, h(window.KinScape.EventGlyph, { event }), ` ${name}`))));
  };

  // A click or tap in the Tyhume valley, where the colony and the Ngqika area both hold the point (MAP-07).
  const areas = {
    chain: [{ name: 'Cape Colony (British)', type: 'Colony' }, { name: 'Ngqika', type: 'Approximate area' }],
    day: toDay('1820-06-01'),
    legend: areaLegend,
    point: { latitude: -32.66, longitude: 26.63 },
    // The click point of the desktop view, in px of the board.
    pointAt: { x: 1157, y: 512 },
    // The two Boundaries rows: [id, label, description].
    rows: [['polities', 'Polities', 'Colonies, republics, provinces, homelands'], ['areas', 'African polities', 'Approximate areas on the Map date.']],
    svg: areaSvg
  };

  window.KinScapeBoard = { areas, chainRows, column, drawn, keepSelected, mount, people: PERSON_PINS, personLink, personPanel, phoneTap, placeNamesBody, searchEmpty: SEARCH_EMPTY, searchResults, sheetBody, text: TEXT, toastBox };
})();
