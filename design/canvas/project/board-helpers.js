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
  const RENAME = { class: 'className', colspan: 'colSpan', for: 'htmlFor', tabindex: 'tabIndex' };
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
  // The click popup at the point of a map object (`areas`, `contested`): its chain rows, its point and the px of the click.
  const clickPopup = map => {
    const h = window.React.createElement;
    const K = window.KinScape;
    return h('div', { style: { position: 'absolute', inset: 0 } }, h(K.ClickPopup, {
      chain: h(K.ChainRows, { rows: map.chain }),
      onAdd: () => {},
      onClose: () => {},
      point: map.point,
      ...map.pointAt
    }));
  };
  // The tap sheet of a phone at the point of a map object: the point as text, then its chain rows.
  const mapTap = map => mount(phoneTap(`${map.point.latitude.toFixed(6)}, ${map.point.longitude.toFixed(6)}`, map.chain));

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
  // "Ross" with a farm in the contested area (step 9 of #1757): the People rows of `results`, then one Place row that names both claims, joined with " / ".
  searchResults.contested = { activeId: searchResults.results.activeId, groups: [searchResults.results.groups[0], { heading: 'Places', id: 'places', rows: [place('place-1', 'Rossfontein', 'Farm · South African Republic / Transvaal Colony')] }] };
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
  // The words for each area are in `plans/M4.2.1-african-area-sources.md`, part 2. The points are in the units of the Map.dc.html drawing:
  // x = 52.5 × longitude − 630, y = 805 − (33.92 − degrees south) × 58.
  // `fill` closes on the coast. `line` omits the coast. `desktop` and `phone` are the label points. An area out of a view has none.
  const AREAS = [
    { name: 'Great Namaqua', fill: 'M163 348 L165 369 L173 408 L194 444 L220 474 L234 488 L283 495 L325 504 L355 470 L356 420 L320 370 L235 340 Z', line: 'M234 488 L283 495 L325 504 L355 470 L356 420 L320 370 L235 340 L163 348', desktop: [[262, 420]] },
    { name: 'Little Namaqua', fill: 'M234 488 L256 525 L268 564 L278 594 L338 598 L362 548 L350 500 L325 504 L283 495 Z', line: 'M234 488 L283 495 L325 504 L350 500 L362 548 L338 598 L278 594', desktop: [[305, 548]] },
    { name: 'Koranna', fill: 'M432 462 L486 453 L528 480 L564 524 L595 510 L620 492 L645 470 L678 432 L698 428 L706 448 L672 492 L640 530 L604 556 L562 576 L515 528 L482 502 L440 510 Z', line: 'M432 462 L486 453 L528 480 L564 524 L595 510 L620 492 L645 470 L678 432 L698 428 L706 448 L672 492 L640 530 L604 556 L562 576 L515 528 L482 502 L440 510 Z', desktop: [[508, 492]], phone: [[648, 510]] },
    { name: 'Griqua', fill: 'M548 488 L575 466 L622 462 L646 490 L630 522 L595 530 L556 516 Z', line: 'M548 488 L575 466 L622 462 L646 490 L630 522 L595 530 L556 516 Z', desktop: [[596, 486]], phone: [[592, 486]] },
    { name: 'Tembu (Thembu)', fill: 'M808 668 L836 656 L850 676 L834 696 L810 688 Z', line: 'M808 668 L836 656 L850 676 L834 696 L810 688 Z', desktop: [[828, 678]], phone: [[812, 668]] },
    { name: 'Tembu (Thembu)', fill: 'M892 699 L900 692 L870 656 L854 670 L878 686 Z', line: 'M900 692 L870 656 L854 670 L878 686 L892 699', desktop: [[868, 672]], phone: [[872, 674]] },
    { name: 'Pondo (Mpondo)', fill: 'M900 692 L921 668 L902 632 L872 636 L870 656 Z', line: 'M921 668 L902 632 L872 636 L870 656 L900 692', desktop: [[895, 654]], phone: [[896, 650]] },
    { name: 'Galeka (Gcaleka)', fill: 'M866 726 L892 699 L878 686 L856 690 L844 706 Z', line: 'M866 726 L844 706 L856 690 L878 686 L892 699', desktop: [[866, 710]], phone: [[866, 712]] },
    { name: 'Ndlambe', fill: 'M835 751 L866 726 L844 706 L824 718 L820 738 Z', line: 'M835 751 L820 738 L824 718 L844 706 L866 726', desktop: [[843, 731]], phone: [[843, 733]] },
    { name: 'Gaika (Ngqika)', fill: 'M757 718 L775 704 L800 705 L822 718 L826 742 L810 754 L790 759 L770 749 L757 735 Z', line: 'M757 718 L775 704 L800 705 L822 718 L826 742 L810 754 L790 759 L770 749 L757 735 Z', desktop: [[799, 741]], phone: [[788, 740]] }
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
  // The parts that the `areas` boards (1820) and the `contested` boards (1901) draw alike: the labels, the dotted line, the
  // place and the Pin. `project` turns a point of a view into units of the drawing. The 1820 views hold those units, and
  // the 1901 views hold [longitude, latitude]. `filters` is the land texture and the Pin halo, under the ids of one board.
  const mapParts = (form, view, project = (x, y) => [x, y]) => {
    // One px of the board in units of the drawing.
    const u = view.box[2] / view.width;
    const text = (label, x, y, size, attributes) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size * u}" data-own="drawing" ${attributes}>${label}</text>`;
    const halo = `paint-order="stroke" stroke-linejoin="round" stroke-width="${3 * u}"`;
    const landHalo = `${halo} style="stroke: var(--map-label-halo-colour)`;
    // The map wraps a name at the width of a polity label (`map.area.max-width`), at its space. A name of more than 10 letters has two lines, centred on the label point.
    const nameLines = name => (name.length > 10 ? name.split(' ') : [name]);
    const areaName = area => (area[form] ?? []).map(([x, y]) => nameLines(area.name).map((line, index, lines) => text(line.toUpperCase(), x, y + (index - (lines.length - 1) / 2) * 13 * u, 11, `font-style="italic" ${landHalo}; fill: var(--map-area-label); letter-spacing: ${1.32 * u}px"`)).join('')).join('');
    const dot = 'fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0 5" vector-effect="non-scaling-stroke" style="stroke: var(--map-area-colour)"';
    const place = ([name, a, b, anchor]) => {
      const [x, y] = project(a, b);
      return `<circle cx="${x}" cy="${y}" r="${3.4 * u}" fill="#18211B" stroke="#ffffff" stroke-width="${1.6 * u}"></circle><text x="${x + (anchor === 'end' ? -8 : 8) * u}" y="${y + (anchor === 'end' ? -6 : 14) * u}" text-anchor="${anchor}" font-size="${12 * u}" font-weight="500" fill="#18211B" ${landHalo}">${name}</text>`;
    };
    const k = 0.9167 * u;
    const pin = ([a, b]) => {
      const [x, y] = project(a, b);
      return `<path transform="translate(${x - 12 * k} ${y - 12 * k}) scale(${k})" d="M6 18V6H18V18Z" fill="#9A3B12" stroke="#ffffff" stroke-width="4" vector-effect="non-scaling-stroke" stroke-linejoin="round" paint-order="stroke"></path>`;
    };
    const filters = id => `<filter id="${id}Texture" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="5" seed="11"></feTurbulence><feDiffuseLighting surfaceScale="4" lighting-color="#ffffff" diffuseConstant="1.1"><feDistantLight azimuth="315" elevation="38"></feDistantLight></feDiffuseLighting></filter>
        <filter id="${id}PinHalo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${6 * u}"></feGaussianBlur></filter>`;
    // The ocean names, the places, and the Pins with the halo of one of them.
    const marks = (id, halo) => {
      const [haloX, haloY] = project(...halo);
      return `${view.ocean.map(([label, x, y]) => text(label, x, y, 13, `font-style="italic" fill="#3F646C" style="letter-spacing: ${2.6 * u}px"`)).join('')}
        ${view.places.map(place).join('')}
      </g>
      <circle cx="${haloX}" cy="${haloY}" r="${22 * u}" fill="#9A3B12" opacity="0.24" filter="url(#${id}PinHalo)"></circle>
      ${view.pins.map(pin).join('')}`;
    };
    return { areaName, dot, filters, landHalo, marks, nameLines, pin, text, u };
  };
  const areaSvg = form => {
    const view = VIEWS[form];
    const { areaName, dot, filters, landHalo, marks, text, u } = mapParts(form, view);
    const drawnAreas = AREAS.filter(area => area[form]);

    return `<svg viewBox="${view.box.join(' ')}" width="${view.width}" height="${view.height}" style="position: absolute; left: 0; top: 0; display: block" role="img" aria-label="Map of South Africa on 1820: the Cape Colony and the approximate areas of African polities">
      <defs>
        <clipPath id="areaLandClip"><path d="${LAND} L1202 -90 L63 -90 Z"></path></clipPath>
        ${filters('area')}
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
        ${marks('area', view.pins[view.pins.length - 1])}
    </svg>`;
  };

  // "Reading the map" on the `areas` and `contested` boards: each row of `LEGEND_ROWS` (lib/ui/legend.mts), so "Contested claim" follows "Approximate area" on each map date (#1766 plan D7, #1771 plan D3).
  const areaLegend = () => window.React.createElement(window.KinScape.Legend, { rows: ['border', 'approximate', 'area', 'contested', 'uncertain', 'inferred', 'noPlace', 'events'] });

  // The Districts row of every panel. M4.6.7 changes its text to a count.
  const DISTRICTS_ROW = ['districts', 'Districts', '15 districts on this date'];
  // The two Boundaries rows of the `areas` and `contested` boards: [id, label, description].
  const AFRICAN_ROWS = [['polities', 'Polities', 'Colonies, republics, provinces, homelands'], ['areas', 'African polities', 'Approximate areas on the Map date.']];

  // A click or tap in the Tyhume valley, where the colony and the Ngqika area both hold the point (MAP-07).
  const areas = {
    chain: [{ name: 'Cape Colony (British)', type: 'Colony' }, { name: 'Gaika (Ngqika)', type: 'Approximate area' }],
    day: toDay('1820-06-01'),
    legend: areaLegend,
    point: { latitude: -32.66, longitude: 26.63 },
    // The click point of the desktop view, in px of the board.
    pointAt: { x: 1157, y: 512 },
    rows: AFRICAN_ROWS,
    svg: areaSvg
  };

  // The 1901 map of the contested boards (BND-04, MAP-07, BND-10): 14 June 1901, with each African area that is valid on 10 October 1899 and in a view.
  // A one-off script projected the shapes from data/boundaries/1652.geojson with the formula of `AREAS` and simplified them to 0.6 units. They are a drawing, not data: the app reads data/.
  // `fill` closes on the coast. `line` omits the coast. A label point is the pole of the part of a shape that a view shows. An area out of a view has none.
  const CONTESTED_SHAPES = {
    areas: [{"name":"Amatonga (Tonga)","fill":"M1068.2 395.5 L1066.4 396.7 L1067.3 400.2 L1064.4 401.9 L1066.4 404.4 L1062.9 406.2 L1063.9 408.9 L1062.7 411.1 L1063.2 411.6 L1061.3 413.7 L1062.6 413.7 L1063.5 417.9 L1061 422 L1061.8 422.8 L1059.9 424.2 L1059.4 426.1 L1057.7 426 L1056.4 427.3 L1089.9 421.5 L1092.2 413.4 L1094.1 410.8 L1096.9 394.7 Z","line":"M1068.2 395.5 L1066.4 396.7 L1067.3 400.2 L1064.4 401.9 L1066.4 404.4 L1062.9 406.2 L1063.9 408.9 L1062.7 411.1 L1063.2 411.6 L1061.3 413.7 L1062.6 413.7 L1063.5 417.9 L1061 422 L1061.8 422.8 L1059.9 424.2 L1059.4 426.1 L1057.7 426 L1056.4 427.3 L1089.9 421.5 M1096.9 394.7 L1068.2 395.5","desktop":[[1079.1,409.2]],"country":[[1079.1,409.2]]},{"name":"Baca (Bhaca)","fill":"M884.6 638.5 L898.8 638.5 L898.8 621.1 L884.6 621.1 Z","line":"M884.6 638.5 L898.8 638.5 L898.8 621.1 L884.6 621.1 L884.6 638.5","desktop":[[896.8,628.1]],"pin":[[894.4,630]],"phone":[[891.7,638.8]]},{"name":"Bahurutsi (Hurutshe)","fill":"M714 325.3 L737.6 325.3 L737.6 302.1 L714 302.1 Z","line":"M714 325.3 L737.6 325.3 L737.6 302.1 L714 302.1 L714 325.3","desktop":[[725.8,313.7]]},{"name":"Bakhananwa (Hananwa)","fill":"M908.3 165.8 L895.1 168.7 L895.1 186.1 L908.3 186.1 Z","line":"M908.3 165.8 L895.1 168.7 L895.1 186.1 L908.3 186.1 L908.3 165.8","desktop":[[901.7,176]]},{"name":"Bakhatla (Kgatla)","fill":"M779.6 313.7 L805.9 310.8 L803.3 290.5 L779.6 290.5 Z M732.4 264.4 L758.6 261.5 L756 241.2 L732.4 241.2 Z","line":"M779.6 313.7 L805.9 310.8 L803.3 290.5 L779.6 290.5 L779.6 313.7 M732.4 264.4 L758.6 261.5 L756 241.2 L732.4 241.2 L732.4 264.4","desktop":[[791.9,301.4]],"phone":[[791.9,296.2]]},{"name":"Bakwebo (Lobedu)","fill":"M942.4 186.1 L943.4 222.1 L960.8 219.2 L970.7 215.3 L972.4 213.6 L973.2 215.2 L974.8 212.4 L979.7 209 L983.5 208.7 L984.9 211.7 L987 211.7 L991.7 210.7 L995.2 211 L996.1 210 L997.9 210.6 L999.7 210 L1000 208.8 L1003.1 210.4 L1003.6 209.2 L1004.8 209 L1031.2 205.7 L1025.2 198.1 L1025.7 186.1 Z","line":"M942.4 186.1 L943.4 222.1 L960.8 219.2 L970.7 215.3 L972.4 213.6 L973.2 215.2 L974.8 212.4 L979.7 209 L983.5 208.7 L984.9 211.7 L987 211.7 L991.7 210.7 L995.2 211 L996.1 210 L997.9 210.6 L999.7 210 L1000 208.8 L1003.1 210.4 L1003.6 209.2 L1004.8 209 L1031.2 205.7 L1025.2 198.1 L1025.7 186.1 L942.4 186.1","desktop":[[959,202.7]],"country":[[959.6,202.1]]},{"name":"Bakwena (Kwena)","fill":"M729.8 281.8 L729.8 223.8 L677.3 223.8 L677.3 281.8 Z","line":"M729.8 281.8 L729.8 223.8 L677.3 223.8 L677.3 281.8 L729.8 281.8","desktop":[[703.5,252.8]]},{"name":"Bamangwato (Ngwato)","fill":"M735 212.2 L771.8 212.2 L803.3 194.8 L787.5 142.6 L735 148.4 Z","line":"M735 212.2 L771.8 212.2 L803.3 194.8 L787.5 142.6 L735 148.4 L735 212.2","desktop":[[766.2,179.7]],"country":[[766.2,179.7]]},{"name":"Bamapela (Langa Ndebele)","fill":"M876.8 232.5 L890.9 232.5 L890.9 215.1 L876.8 215.1 Z","line":"M876.8 232.5 L890.9 232.5 L890.9 215.1 L876.8 215.1 L876.8 232.5","desktop":[[883.8,220.6]],"phone":[[883.8,246.1]]},{"name":"Bangwaketse (Ngwaketse)","fill":"M729.8 281.8 L714 247 L672 247 L656.3 281.8 L661.5 313.7 L714 313.7 Z","line":"M729.8 281.8 L714 247 L672 247 L656.3 281.8 L661.5 313.7 L714 313.7 L729.8 281.8","desktop":[[693,280.7]],"country":[[693,280.6]]},{"name":"Bapedi (Pedi)","fill":"M926.6 287.6 L955.5 287.6 L968.6 258.6 L955.5 229.6 L926.6 229.6 L921.4 258.6 Z","line":"M926.6 287.6 L955.5 287.6 L968.6 258.6 L955.5 229.6 L926.6 229.6 L921.4 258.6 L926.6 287.6","desktop":[[945,258.6]],"phone":[[944.1,285]]},{"name":"Baputi (Phuthi)","fill":"M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 Z M808.5 615.3 L842.6 615.3 L842.6 589.2 L808.5 589.2 Z","line":"M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 L871.5 602 M808.5 615.3 L842.6 615.3 L842.6 589.2 L808.5 589.2 L808.5 615.3","desktop":[[825.6,602.3]],"pin":[[825.6,602.3]],"phone":[[825.5,602.3]],"country":[[825.6,602.3]]},{"name":"Barolong (Rolong)","fill":"M615.5 313.5 L614.7 314.1 L612.9 313.4 L612.3 311.7 L611 312.7 L609.7 311 L609.9 310 L608.5 310.4 L605.2 307.2 L603.5 307.8 L603.7 306.3 L601.6 304.8 L601.9 303.6 L600.8 303.5 L599.4 305.6 L596.3 304 L587.9 303.4 L584.6 305.7 L582.5 305.5 L581.5 306.7 L580.4 306 L580.6 304.3 L579.2 305.5 L578.1 304.7 L578 306.8 L576.4 307.3 L576 309.7 L572.9 311.9 L571.7 314.8 L572.4 315.8 L569.6 316 L570 318.3 L568 321.5 L569.8 323.2 L567.6 324.5 L567.6 325.5 L568.6 326.2 L568.3 328 L565.8 330.2 L564.1 333.9 L567.9 336.2 L571.2 332.9 L574.8 333 L578.4 335.8 L582.5 336.6 L592.2 345.3 L592 348.2 L594.2 353.6 L599.5 357.4 L603.2 358 L605.4 359.9 L608.8 360.2 L610.1 362.4 L614.3 386.2 L661.5 389.1 L729.8 371.7 L729.8 365.9 L758.6 363 L756 334 L729.8 336.9 L729.8 328.2 L715.1 331.1 L712.7 338.3 L708.6 336.9 L705.7 337.6 L700.5 336.5 L694.3 331.9 L689.1 331.6 L685.1 329.5 L683.1 329.9 L677.5 334.8 L664.3 335.2 L653.4 330.3 L651.1 331.8 L648.7 331.6 L647 330.2 L647 329.1 L644.7 329.5 L645.2 328.4 L643.8 328.3 L642.1 325.1 L639.9 323.6 L638.3 324.2 L638.3 323.1 L634.4 325 L633.4 324.1 L633.2 325.5 L631.8 324.7 L630.4 325.3 L630.5 323.8 L628.5 323.4 L627.2 324.6 L625.2 324 L623.6 321.2 L620.2 319.2 L620.5 317.5 L617.7 316.9 Z M758.6 513.8 L758.6 548.6 L782.3 557.3 L803.3 548.6 L803.3 519.6 L782.3 505.1 Z","line":"M615.5 313.5 L614.7 314.1 L612.9 313.4 L612.3 311.7 L611 312.7 L609.7 311 L609.9 310 L608.5 310.4 L605.2 307.2 L603.5 307.8 L603.7 306.3 L601.6 304.8 L601.9 303.6 L600.8 303.5 L599.4 305.6 L596.3 304 L587.9 303.4 L584.6 305.7 L582.5 305.5 L581.5 306.7 L580.4 306 L580.6 304.3 L579.2 305.5 L578.1 304.7 L578 306.8 L576.4 307.3 L576 309.7 L572.9 311.9 L571.7 314.8 L572.4 315.8 L569.6 316 L570 318.3 L568 321.5 L569.8 323.2 L567.6 324.5 L567.6 325.5 L568.6 326.2 L568.3 328 L565.8 330.2 L564.1 333.9 L567.9 336.2 L571.2 332.9 L574.8 333 L578.4 335.8 L582.5 336.6 L592.2 345.3 L592 348.2 L594.2 353.6 L599.5 357.4 L603.2 358 L605.4 359.9 L608.8 360.2 L610.1 362.4 L614.3 386.2 L661.5 389.1 L729.8 371.7 L729.8 365.9 L758.6 363 L756 334 L729.8 336.9 L729.8 328.2 L715.1 331.1 L712.7 338.3 L708.6 336.9 L705.7 337.6 L700.5 336.5 L694.3 331.9 L689.1 331.6 L685.1 329.5 L683.1 329.9 L677.5 334.8 L664.3 335.2 L653.4 330.3 L651.1 331.8 L648.7 331.6 L647 330.2 L647 329.1 L644.7 329.5 L645.2 328.4 L643.8 328.3 L642.1 325.1 L639.9 323.6 L638.3 324.2 L638.3 323.1 L634.4 325 L633.4 324.1 L633.2 325.5 L631.8 324.7 L630.4 325.3 L630.5 323.8 L628.5 323.4 L627.2 324.6 L625.2 324 L623.6 321.2 L620.2 319.2 L620.5 317.5 L617.7 316.9 L615.5 313.5 M758.6 513.8 L758.6 548.6 L782.3 557.3 L803.3 548.6 L803.3 519.6 L782.3 505.1 L758.6 513.8","desktop":[[638.7,358.7]],"pin":[[780.9,531.2]],"phone":[[780.9,518.7]],"country":[[638.8,358.6]]},{"name":"Basuto (Basotho)","fill":"M874.7 603.7 L874.7 613.6 L877.6 626 L885.1 628.7 L892.5 621.1 L889.9 603.7 Z M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 Z M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 Z","line":"M874.7 603.7 L874.7 613.6 L877.6 626 L885.1 628.7 L892.5 621.1 L889.9 603.7 L874.7 603.7 M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 L871.5 602 M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 L881 650.7","desktop":[[883,601.3]],"pin":[[883,617.2]],"phone":[[883.1,608]]},{"name":"Bataung (Taung)","fill":"M798 571.8 L824.3 571.8 L824.3 548.6 L798 548.6 Z","line":"M798 571.8 L824.3 571.8 L824.3 548.6 L798 548.6 L798 571.8","desktop":[[811.1,560.2]],"pin":[[811.1,560.2]],"phone":[[811.1,561]]},{"name":"Batlapin (Tlhaping)","fill":"M687.8 415.2 L656.3 415.2 L656.3 464.5 L677.3 464.5 L693 444.2 Z M588 444.2 L616.9 441.3 L614.3 418.1 L588 421 Z","line":"M687.8 415.2 L656.3 415.2 L656.3 464.5 L677.3 464.5 L693 444.2 L687.8 415.2 M588 444.2 L616.9 441.3 L614.3 418.1 L588 421 L588 444.2","desktop":[[674.1,438.8]],"pin":[[674.1,439.2]],"country":[[674.1,438.7]]},{"name":"Batlaro (Tlharo)","fill":"M588 441.3 L632.6 432.6 L630 400.7 L588 403.6 Z M577.5 374.6 L601.1 374.6 L598.5 351.4 L577.5 351.4 Z","line":"M588 441.3 L632.6 432.6 L630 400.7 L588 403.6 L588 441.3 M577.5 374.6 L601.1 374.6 L598.5 351.4 L577.5 351.4 L577.5 374.6","desktop":[[605.4,420.1]],"pin":[[603.6,422.5]]},{"name":"Batlokua (Tlokwa)","fill":"M861 635.6 L876.8 635.6 L876.8 621.1 L861 621.1 Z M971.3 484.8 L994.9 484.8 L994.9 464.5 L971.3 464.5 Z","line":"M861 635.6 L876.8 635.6 L876.8 621.1 L861 621.1 L861 635.6 M971.3 484.8 L994.9 484.8 L994.9 464.5 L971.3 464.5 L971.3 484.8","desktop":[[983.1,474.7]],"pin":[[861.8,630]],"phone":[[983.1,480.9]]},{"name":"Batlou (Kekana Ndebele)","fill":"M884.6 249.9 L916.1 255.7 L913.5 232.5 L884.6 233.7 Z","line":"M884.6 249.9 L916.1 255.7 L913.5 232.5 L884.6 233.7 L884.6 249.9","desktop":[[902.9,246.3]],"phone":[[903.8,241.1]]},{"name":"Bavenda (Venda)","fill":"M942.4 168.7 L955.5 168.7 L955.5 157.1 L942.4 157.1 Z M958.1 177.4 L984.4 177.4 L984.4 160 L958.1 160 Z","line":"M942.4 168.7 L955.5 168.7 L955.5 157.1 L942.4 157.1 L942.4 168.7 M958.1 177.4 L984.4 177.4 L984.4 160 L958.1 160 L958.1 177.4","desktop":[[971.3,162.1]]},{"name":"Bomvana","fill":"M888.5 679.4 L887 678.9 L871.5 686.7 L864.4 691.8 L868.3 691.3 L868.4 692.7 L867.2 692.7 L867.8 693.4 L869.6 692.5 L871.1 693.4 L870.6 692 L871.9 692.3 L871.3 693.9 L872.8 694 L871.1 694.7 L873.2 695.1 L873.5 696.4 L872.2 696.5 L870.2 694.7 L870.8 696.6 L869.1 696.9 L872.3 697 L873.3 699 L874.4 698.6 L874.8 700.2 L875.5 700 L875.7 701.1 L879.2 700.8 L879.4 701.5 L878.4 701.6 L879.3 702.8 L881.3 703.1 L882.1 702.3 L881.3 704.4 L883 704.7 L883 705.8 L884.2 705.1 L887.1 708.4 L897.6 696.7 L900.2 691.9 L902.6 690.9 L901.7 689.5 L900.1 689.6 L899.7 688.2 L898.6 688.2 L898.4 686.8 L896.5 687.7 L897.2 686.1 L892.8 686.2 L893.6 684.6 L892 684.5 L891.9 682.7 L889.9 683.5 L888.2 681 L887.5 682.6 L886.3 682.6 Z M887.4 678.7 L887.8 678.4 Z","line":"M888.5 679.4 L887 678.9 L871.5 686.7 L864.4 691.8 L868.3 691.3 L868.4 692.7 L867.2 692.7 L867.8 693.4 L869.6 692.5 L871.1 693.4 L870.6 692 L871.9 692.3 L871.3 693.9 L872.8 694 L871.1 694.7 L873.2 695.1 L873.5 696.4 L872.2 696.5 L870.2 694.7 L870.8 696.6 L869.1 696.9 L872.3 697 L873.3 699 L874.4 698.6 L874.8 700.2 L875.5 700 L875.7 701.1 L879.2 700.8 L879.4 701.5 L878.4 701.6 L879.3 702.8 M897.2 686.1 L892.8 686.2 L893.6 684.6 L892 684.5 L891.9 682.7 L889.9 683.5 L888.2 681 L887.5 682.6 L886.3 682.6 L888.5 679.4 M887.4 678.7 L887.8 678.4 L887.4 678.7","pin":[[884.9,692.5]],"phone":[[884.9,694.9]]},{"name":"Fingo (Mfengu)","fill":"M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 Z M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 Z M781.8 761.9 L782.6 763.6 L785.4 761.9 L785.8 764.7 L784.9 765.3 L787.5 766.6 L785.4 767.3 L787.5 769.7 L786.6 772.7 L791.2 779.2 L793.6 781.1 L805.5 772.7 L807.5 772.4 L811.6 769 L811.9 767.5 L812.7 767.7 L809.1 765.5 L809.9 763.4 L807 762.5 L807.7 761 L806.6 760.5 L806.4 758.8 L804 759.5 L804.7 758 L803.8 756.5 L803.1 757.7 L802.5 755.7 L801.7 757.4 L800.6 756.3 L799.4 756.6 L799.2 755.6 L798.3 757 L797 757.1 L798.3 754.1 L796.1 753.2 L787.5 757.4 Z M777 745.8 L792.8 745.8 L792.8 728.4 L777 728.4 Z M750.8 702.3 L784.9 702.3 L784.9 664.6 L750.8 664.6 Z M826.9 713.9 L863.6 713.9 L863.6 687.8 L826.9 687.8 Z M847.9 650.1 L866.3 650.1 L866.3 629.8 L847.9 629.8 Z M875.7 658.8 L884.6 658.8 L884.6 651.3 L875.7 651.3 Z","line":"M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 L871.5 602 M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 L881 650.7 M781.8 761.9 L782.6 763.6 L785.4 761.9 L785.8 764.7 L784.9 765.3 L787.5 766.6 L785.4 767.3 L787.5 769.7 L786.6 772.7 L791.2 779.2 M807.7 761 L806.6 760.5 L806.4 758.8 L804 759.5 L804.7 758 L803.8 756.5 L803.1 757.7 L802.5 755.7 L801.7 757.4 L800.6 756.3 L799.4 756.6 L799.2 755.6 L798.3 757 L797 757.1 L798.3 754.1 L796.1 753.2 L787.5 757.4 L781.8 761.9 M777 745.8 L792.8 745.8 L792.8 728.4 L777 728.4 L777 745.8 M750.8 702.3 L784.9 702.3 L784.9 664.6 L750.8 664.6 L750.8 702.3 M826.9 713.9 L863.6 713.9 L863.6 687.8 L826.9 687.8 L826.9 713.9 M847.9 650.1 L866.3 650.1 L866.3 629.8 L847.9 629.8 L847.9 650.1 M875.7 658.8 L884.6 658.8 L884.6 651.3 L875.7 651.3 L875.7 658.8","desktop":[[852,638.7]],"pin":[[767.8,683.5]],"phone":[[773.6,700.5]],"districts-phone":[[767.8,683.5]]},{"name":"Gaika (Ngqika)","fill":"M771.8 742.9 L784.9 742.9 L784.9 734.2 L771.8 734.2 Z M850.5 731.3 L861.5 731.3 L863.6 730 L863.6 716.8 L850.5 716.8 Z","line":"M771.8 742.9 L784.9 742.9 L784.9 734.2 L771.8 734.2 L771.8 742.9 M863.6 730 L863.6 716.8 L850.5 716.8 L850.5 731.3","pin":[[857.1,724.1]],"phone":[[857.1,751.2]],"country":[[857.1,724.1]],"districts-phone":[[778.3,738.6]]},{"name":"Galeka (Gcaleka)","fill":"M862.6 719.7 L874.6 719.7 L879.4 715.2 L879.4 702.3 L862.6 702.3 Z M868.9 699.4 L884.6 699.4 L884.6 689.6 L868.9 689.6 Z","line":"M879.4 702.3 L862.6 702.3 L862.6 719.7 M868.9 699.4 L884.6 699.4 L884.6 689.6 L868.9 689.6 L868.9 699.4","pin":[[871,711.1]],"phone":[[871,731.2]]},{"name":"Great Namaqua","fill":"M250.6 485 L252.2 482.9 L250.3 479.2 L250.3 477 L253.3 477 L252.5 474.6 L254.9 473.6 L254.3 471.1 L256.5 471 L256.8 466.4 L258.3 465 L260.3 465.6 L266.9 463.2 L269.6 466.5 L272 467.4 L272.5 473.8 L273.7 475.1 L280.6 474.8 L283.5 481.7 L283.5 484.5 L279.5 488.9 L282.1 494.1 L284 494.8 L284.5 496.1 L283.7 502.5 L293.1 501.1 L293.9 501.6 L294.3 505.5 L295.5 506 L297.8 506.4 L301.7 505.1 L310.4 506.9 L317.3 511.4 L323.7 513.9 L331.2 512.7 L335.8 513.8 L339.6 512.4 L341 513.1 L344.1 511.8 L354.1 510.3 L365.1 511.9 L366 512.7 L393.8 403.6 L414.8 229.6 L414.8 131 L330.8 131 L294 157.1 L132.8 157.1 L132.8 165.9 L129.6 170.9 L129.8 169.2 L128.3 168.9 L128.7 166.5 L127.7 164.8 L126.7 173.5 L129.9 182.8 L130.9 191.8 L130.7 193.1 L130.2 191.6 L129.5 192.3 L127.8 195.7 L131 205.2 L130.5 215.6 L132 223.4 L131.1 225.3 L129.8 225.8 L128.7 229 L129.1 235.3 L132 244.8 L137.1 255.5 L136.6 262.3 L143 270.4 L146 276.2 L146.8 283.1 L149.8 291.4 L147.1 302.9 L149.8 316.6 L151.2 318.9 L149.2 325.4 L149.2 331.9 L153.2 336.7 L152.7 340.7 L156.4 349.1 L155.7 353.4 L154.3 354.2 L155.5 356.2 L155.7 365.1 L163 370 L166.4 380 L165.1 384.8 L164.2 382 L162.3 382.6 L161.9 386 L165.8 397.7 L169.5 400.5 L169.9 405.4 L171.2 408.6 L171.2 415.6 L173 422.3 L184.8 440.4 L185.5 446 L192.8 454.1 L193.4 458.7 L205.3 471.6 L212.3 476.6 L218.8 484.6 L220.8 486 Z","line":"M250.6 485 L252.2 482.9 L250.3 479.2 L250.3 477 L253.3 477 L252.5 474.6 L254.9 473.6 L254.3 471.1 L256.5 471 L256.8 466.4 L258.3 465 L260.3 465.6 L266.9 463.2 L269.6 466.5 L272 467.4 L272.5 473.8 L273.7 475.1 L280.6 474.8 L283.5 481.7 L283.5 484.5 L279.5 488.9 L282.1 494.1 L284 494.8 L284.5 496.1 L283.7 502.5 L293.1 501.1 L293.9 501.6 L294.3 505.5 L295.5 506 L297.8 506.4 L301.7 505.1 L310.4 506.9 L317.3 511.4 L323.7 513.9 L331.2 512.7 L335.8 513.8 L339.6 512.4 L341 513.1 L344.1 511.8 L354.1 510.3 L365.1 511.9 L366 512.7 L393.8 403.6 L414.8 229.6 L414.8 131 L330.8 131 L294 157.1 L132.8 157.1 M129.5 192.3 L127.8 195.7 L131 205.2 M132 223.4 L131.1 225.3 L129.8 225.8 L128.7 229 L129.1 235.3 L132 244.8 L137.1 255.5 L136.6 262.3 L143 270.4 M149.8 291.4 L147.1 302.9 L149.8 316.6 L151.2 318.9 L149.2 325.4 L149.2 331.9 L153.2 336.7 L152.7 340.7 L156.4 349.1 L155.7 353.4 L154.3 354.2 L155.5 356.2 L155.7 365.1 L163 370 M171.2 415.6 L173 422.3 L184.8 440.4 L185.5 446 L192.8 454.1 L193.4 458.7 L205.3 471.6 L212.3 476.6 L218.8 484.6 L220.8 486 L250.6 485","desktop":[[373.6,172.2]],"pin":[[337.6,449.9]],"country":[[278.3,286]]},{"name":"Griqua","fill":"M569.6 525.4 L593.3 531.2 L609 519.6 L609 493.5 L593.3 487.7 L569.6 496.4 Z M874.1 603.7 L889.9 621.1 L913.5 626.9 L939.8 618.2 L950.3 600.8 L947.6 580.5 L908.3 577.6 L874.1 586.3 Z","line":"M569.6 525.4 L593.3 531.2 L609 519.6 L609 493.5 L593.3 487.7 L569.6 496.4 L569.6 525.4 M874.1 603.7 L889.9 621.1 L913.5 626.9 L939.8 618.2 L950.3 600.8 L947.6 580.5 L908.3 577.6 L874.1 586.3 L874.1 603.7","desktop":[[912.3,578.8]],"pin":[[912.3,601.9],[589,510.2]],"phone":[[912.3,581.9]],"country":[[912.2,601.9]]},{"name":"Gunukwebe (Gqunukhwebe)","fill":"M803.3 757.4 L816.4 757.4 L816.4 744.7 L803.3 744.7 Z M795.4 737.1 L782.3 737.1 L782.3 748.7 L795.4 748.7 Z","line":"M803.3 757.4 L816.4 757.4 L816.4 744.7 L803.3 744.7 L803.3 757.4 M795.4 737.1 L782.3 737.1 L782.3 748.7 L795.4 748.7 L795.4 737.1","pin":[[809.8,751.1]],"phone":[[809.8,771.3]]},{"name":"Hlangweni","fill":"M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 Z M931.9 603.7 L952.9 603.7 L952.9 580.5 L931.9 580.5 Z","line":"M871.5 602 L892.5 602 L892.5 586.3 L871.5 586.3 L871.5 602 M931.9 603.7 L952.9 603.7 L952.9 580.5 L931.9 580.5 L931.9 603.7","desktop":[[942.4,569.6]],"pin":[[882,594.2]],"phone":[[942.4,571]]},{"name":"Hlubi","fill":"M874.7 603.7 L874.7 613.6 L877.6 626 L885.1 628.7 L892.5 621.1 L889.9 603.7 Z M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 Z","line":"M874.7 603.7 L874.7 613.6 L877.6 626 L885.1 628.7 L892.5 621.1 L889.9 603.7 L874.7 603.7 M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 L881 650.7","desktop":[[883,588.2]],"pin":[[883,607.3]],"phone":[[883,592.7]]},{"name":"Little Namaqua","fill":"M366 512.7 L365.1 511.9 L354.1 510.3 L344.1 511.8 L341 513.1 L339.6 512.4 L335.8 513.8 L331.2 512.7 L323.7 513.9 L317.3 511.4 L310.4 506.9 L301.7 505.1 L297.8 506.4 L295.5 506 L294.3 505.5 L293.9 501.6 L293.1 501.1 L283.7 502.5 L284.5 496.1 L284 494.8 L282.1 494.1 L279.5 488.9 L283.5 484.5 L283.5 481.7 L280.6 474.8 L273.7 475.1 L272.5 473.8 L272 467.4 L269.6 466.5 L266.9 463.2 L260.3 465.6 L258.3 465 L256.8 466.4 L256.5 471 L254.3 471.1 L254.9 473.6 L252.5 474.6 L253.3 477 L250.3 477 L250.3 479.2 L252.2 482.9 L250.6 485 L221 486.2 L232 496.8 L233.4 497 L235.6 494.9 L234.8 497.9 L238.1 502.4 L239.3 502.7 L241.5 511.4 L245.1 514.3 L249.1 521.3 L253.3 525.5 L254.3 531.9 L259 540.4 L262.9 550.9 L265.5 558.9 L267 568 L274.6 589.2 L367.5 589.2 L367.5 512.7 Z","line":"M366 512.7 L365.1 511.9 L354.1 510.3 L344.1 511.8 L341 513.1 L339.6 512.4 L335.8 513.8 L331.2 512.7 L323.7 513.9 L317.3 511.4 L310.4 506.9 L301.7 505.1 L297.8 506.4 L295.5 506 L294.3 505.5 L293.9 501.6 L293.1 501.1 L283.7 502.5 L284.5 496.1 L284 494.8 L282.1 494.1 L279.5 488.9 L283.5 484.5 L283.5 481.7 L280.6 474.8 L273.7 475.1 L272.5 473.8 L272 467.4 L269.6 466.5 L266.9 463.2 L260.3 465.6 L258.3 465 L256.8 466.4 L256.5 471 L254.3 471.1 L254.9 473.6 L252.5 474.6 L253.3 477 L250.3 477 L250.3 479.2 L252.2 482.9 L250.6 485 L221 486.2 L232 496.8 M274.6 589.2 L367.5 589.2 L367.5 512.7 L366 512.7","desktop":[[352.2,549.8]],"pin":[[330.7,549.8]],"country":[[304.2,549.3]]},{"name":"Magwamba (Tsonga)","fill":"M939.8 189 L987 189 L987 157.1 L939.8 157.1 Z M960.8 232.5 L976.5 232.5 L976.5 215.1 L960.8 215.1 Z M997.5 299.2 L1023.8 299.2 L1023.8 258.6 L997.5 258.6 Z","line":"M939.8 189 L987 189 L987 157.1 L939.8 157.1 L939.8 189 M960.8 232.5 L976.5 232.5 L976.5 215.1 L960.8 215.1 L960.8 232.5 M997.5 299.2 L1023.8 299.2 L1023.8 258.6 L997.5 258.6 L997.5 299.2","desktop":[[963.4,179.7]],"phone":[[996.4,274.4]]},{"name":"Ndlambe","fill":"M863.6 696.5 L850.5 690.7 L840 699.4 L845.3 713.9 L860 708.1 Z","line":"M863.6 696.5 L850.5 690.7 L840 699.4 L845.3 713.9 L860 708.1 L863.6 696.5","pin":[[852.1,701.3]],"phone":[[852.1,715.7]]},{"name":"Pondo (Mpondo)","fill":"M887 682.7 L888.5 681.1 L889.9 683.5 L891.9 682.7 L892 684.5 L893.4 684.2 L892.8 686.2 L897.2 686.1 L896.5 687.7 L898.4 686.8 L898.4 688 L899.7 688.2 L900.1 689.6 L901.4 689.3 L902.6 690.9 L903.7 690.4 L907 684.6 L913.1 678.3 L914.1 674.9 L920.7 672.6 L919.7 671 L918 671.3 L917.2 669.9 L917.6 668.1 L915.1 669.6 L917 667.4 L918.5 666.8 L918.6 670 L920.8 669.7 L921.9 671.5 L927.8 666.9 L931.5 662.2 L937.9 659.5 L944.2 653.8 L954.6 639.6 L952.1 636.1 L953.2 634.3 L952.1 633.5 L952.6 632 L951.3 629.1 L949 628.8 L949.9 627.6 L948.9 627.9 L948.3 626.8 L943 625.8 L943.3 624.6 L941.5 624.5 L942.7 623.3 L942.2 622.3 L941.3 622.2 L940.9 623.4 L934.6 618.7 L933 618.8 L929.3 624.3 L915.6 629.8 L909.3 631 L904.1 634 L900.9 634.1 L892.5 638.5 L873.7 666.5 L878.7 665.4 L879.1 667.8 L880.4 667.7 L879.8 668.5 L881 668.9 L881.6 668.2 L883.8 670.7 L884.1 673.9 L882.8 675.3 L886.8 674.7 L885.8 676.3 L887.9 676.9 L886.9 679 L888.5 679.4 L887 680.8 L886.3 682.6 Z","line":"M887 682.7 L888.5 681.1 L889.9 683.5 L891.9 682.7 L892 684.5 L893.4 684.2 L892.8 686.2 L897.2 686.1 M951.3 629.1 L949 628.8 L949.9 627.6 L948.9 627.9 L948.3 626.8 L943 625.8 L943.3 624.6 L941.5 624.5 L942.7 623.3 L942.2 622.3 L941.3 622.2 L940.9 623.4 L934.6 618.7 L933 618.8 L929.3 624.3 L915.6 629.8 L909.3 631 L904.1 634 L900.9 634.1 L892.5 638.5 L873.7 666.5 L878.7 665.4 L879.1 667.8 L880.4 667.7 L879.8 668.5 L881 668.9 L881.6 668.2 L883.8 670.7 L884.1 673.9 L882.8 675.3 L886.8 674.7 L885.8 676.3 L887.9 676.9 L886.9 679 L888.5 679.4 L887 680.8 L886.3 682.6 L887 682.7","desktop":[[919.2,645.2]],"pin":[[923.9,648.1]],"phone":[[917.4,679.5]],"country":[[917.4,648.3]]},{"name":"Pondomsi (Mpondomise)","fill":"M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 Z M875.7 658.8 L884.6 658.8 L884.6 651.3 L875.7 651.3 Z","line":"M881 650.7 L891.5 650.7 L891.5 640.3 L881 640.3 L881 650.7 M875.7 658.8 L884.6 658.8 L884.6 651.3 L875.7 651.3 L875.7 658.8","desktop":[[886.2,662.5]],"pin":[[881.1,645.5]],"phone":[[886.2,658.9]]},{"name":"Swazi","fill":"M1021.4 420.9 L1005.7 415.6 L996.2 405.7 L994.8 402.2 L995.1 397.3 L992.4 393.9 L991.2 390.4 L988.9 392.3 L987.1 392.6 L986.1 373 L987.2 368.7 L995.9 357.8 L999.5 351.4 L1003.8 340.4 L1013.7 331.6 L1018.6 330.3 L1041.3 344.6 L1042.8 345.1 L1047.3 343.2 L1050.2 345.3 L1053.7 346.2 L1053 348 L1054.3 354.3 L1052.1 362.1 L1053.1 369.7 L1055.6 374.7 L1056 393.8 L1056.8 393.8 L1056.8 345.6 L1052.6 339.8 L1052.6 290.5 L989.6 290.5 L989.6 348.5 L982.8 371.7 L982.8 386.2 L989.6 397.8 L991 406.8 L993.9 406.9 L994.8 408.5 L1001 410.8 L1003.1 412.7 L1002.4 413.9 L1003.6 414.9 L1001.9 417 L1003 417.7 L1001.9 418.6 L1004.8 419.9 L1003.9 420.6 L1012.6 423.5 L1012.5 422.2 L1014.5 422.2 L1015.1 423 L1015.3 422 L1016.7 422.5 L1016.5 420.4 L1020.8 421.8 Z M1047 411.9 L1048.4 409.4 L1048.9 398 Z M1049 397.7 L1050 394.4 L1055.1 393.9 L1053.8 392.7 L1049.5 392.5 Z","line":"M1021.4 420.9 L1005.7 415.6 L996.2 405.7 L994.8 402.2 L995.1 397.3 L992.4 393.9 L991.2 390.4 L988.9 392.3 L987.1 392.6 L986.1 373 L987.2 368.7 L995.9 357.8 L999.5 351.4 L1003.8 340.4 L1013.7 331.6 L1018.6 330.3 L1041.3 344.6 L1042.8 345.1 L1047.3 343.2 L1050.2 345.3 L1053.7 346.2 L1053 348 L1054.3 354.3 L1052.1 362.1 L1053.1 369.7 L1055.6 374.7 L1056 393.8 L1056.8 393.8 L1056.8 345.6 L1052.6 339.8 L1052.6 290.5 L989.6 290.5 L989.6 348.5 L982.8 371.7 L982.8 386.2 L989.6 397.8 L991 406.8 L993.9 406.9 L994.8 408.5 L1001 410.8 L1003.1 412.7 L1002.4 413.9 L1003.6 414.9 L1001.9 417 L1003 417.7 L1001.9 418.6 L1004.8 419.9 L1003.9 420.6 L1012.6 423.5 L1012.5 422.2 L1014.5 422.2 L1015.1 423 L1015.3 422 L1016.7 422.5 L1016.5 420.4 L1020.8 421.8 L1021.4 420.9 M1047 411.9 L1048.4 409.4 L1048.9 398 L1047 411.9 M1049 397.7 L1050 394.4 L1055.1 393.9 L1053.8 392.7 L1049.5 392.5 L1049 397.7","desktop":[[1030.5,312.2]],"phone":[[1005.9,324.8]],"country":[[1030.5,312.2]]},{"name":"Tembu (Thembu)","fill":"M873.3 667.1 L864.4 691.8 L868.3 691.3 L868.4 692.7 L867.2 692.7 L867.8 693.4 L869.6 692.5 L871.1 693.4 L870.6 692 L871.9 692.3 L871.3 693.9 L872.8 694 L871.1 694.7 L873.2 695.1 L873.5 696.4 L872.2 696.5 L870.2 694.7 L870.8 696.6 L869.1 696.9 L872.3 697 L873.3 699 L874.4 698.6 L874.8 700.2 L875.5 700 L875.7 701.1 L879.2 700.8 L879.4 701.5 L878.4 701.6 L879.3 702.8 L881.3 703.1 L882.1 702.3 L881.3 704.4 L883 704.7 L883 705.8 L884.2 705.1 L887.1 708.4 L897.6 696.7 L900.2 691.9 L902.6 690.9 L901.7 689.5 L900.1 689.6 L899.7 688.2 L898.6 688.2 L898.4 686.8 L896.5 687.7 L897.2 686.1 L892.8 686.2 L893.6 684.6 L892 684.5 L891.9 682.7 L889.9 683.5 L888.2 681 L887.5 682.6 L886.3 682.6 L888.5 679.4 L886.9 679 L887.8 678.4 L887.8 676.4 L885.8 676.3 L887 675.5 L886.6 674.7 L885.1 675.6 L882.8 675.3 L884.1 673.9 L883.8 670.7 L881.6 668.2 L881 668.9 L879.8 668.5 L880.4 667.7 L879.1 667.8 L879.1 665.7 L874.9 665.6 Z M795.4 696.5 L817.9 700.6 L861 691.3 L855.8 667.5 L829.5 660 L795.4 661.7 Z","line":"M873.3 667.1 L864.4 691.8 L868.3 691.3 L868.4 692.7 L867.2 692.7 L867.8 693.4 L869.6 692.5 L871.1 693.4 L870.6 692 L871.9 692.3 L871.3 693.9 L872.8 694 L871.1 694.7 L873.2 695.1 L873.5 696.4 L872.2 696.5 L870.2 694.7 L870.8 696.6 L869.1 696.9 L872.3 697 L873.3 699 L874.4 698.6 L874.8 700.2 L875.5 700 L875.7 701.1 L879.2 700.8 L879.4 701.5 L878.4 701.6 L879.3 702.8 M897.2 686.1 L892.8 686.2 L893.6 684.6 L892 684.5 L891.9 682.7 L889.9 683.5 L888.2 681 L887.5 682.6 L886.3 682.6 L888.5 679.4 L886.9 679 L887.8 678.4 L887.8 676.4 L885.8 676.3 L887 675.5 L886.6 674.7 L885.1 675.6 L882.8 675.3 L884.1 673.9 L883.8 670.7 L881.6 668.2 L881 668.9 L879.8 668.5 L880.4 667.7 L879.1 667.8 L879.1 665.7 L874.9 665.6 L873.3 667.1 M795.4 696.5 L817.9 700.6 L861 691.3 L855.8 667.5 L829.5 660 L795.4 661.7 L795.4 696.5","desktop":[[825.8,662.5]],"pin":[[815.7,680.3]],"phone":[[827.9,700.4]],"country":[[815.7,680.3]],"districts-phone":[[818.3,680.3]]},{"name":"Xesibe","fill":"M904.1 625.8 L906.7 632.2 L919.8 628.4 L929.3 624.3 L933 619.3 L931.4 619.6 L928 616.5 Z","line":"M904.1 625.8 L906.7 632.2 L919.8 628.4 L929.3 624.3 L933 619.3 L931.4 619.6 L928 616.5 L904.1 625.8","desktop":[[918.5,614.8]],"pin":[[922.9,624.6]],"phone":[[918.5,623.4]]},{"name":"Zulu","fill":"M1042.2 426.4 L1040.5 426.9 L1038.3 423.8 L1036 423.5 L1035.4 424.6 L1037.1 424.7 L1036.9 425.9 L1035.3 425.7 L1035.2 427.5 L1033 427.3 L1032.7 428.1 L1031.1 426.3 L1029.4 430.1 L1027.7 428.4 L1026 428.7 L1025.3 427.4 L1024.1 428.2 L1022.8 427 L1020.8 428.8 L1016.5 427.4 L1016.7 429.5 L1015.3 429 L1015.1 430 L1014.5 429.2 L1012.5 429.2 L1012.6 430.5 L1009.5 429.9 L1006.5 427.8 L1004 427.7 L1004.8 426.9 L1001.9 425.6 L1003 424.7 L1001.9 424 L1003.6 421.9 L1002.4 420.8 L1003.1 419.7 L1001 417.8 L994.8 415.4 L993.9 413.8 L991 413.7 L974.1 437.2 L973.8 439.6 L971.6 440.5 L970.6 438.9 L968.5 439.4 L971 442.6 L970.9 444.3 L975.5 449.4 L976.3 452.8 L975.7 457.4 L976.8 457.9 L976.8 459.2 L975.1 462.2 L975.8 464.5 L973.5 466.6 L974.1 469.1 L972.5 471.4 L973.8 472.5 L971.8 476.2 L973.2 477.3 L972.1 477.9 L973.2 479.3 L971.4 480.1 L973.7 481.7 L974.9 481.3 L975.8 483.5 L978.5 484.7 L976.3 486.5 L978.8 488.1 L977.6 489.1 L977.7 490.7 L980.2 489.7 L981.1 491 L980.4 492 L981 493.2 L977.2 495.1 L978 498.2 L980.2 497.6 L981.2 500.3 L977.8 502.6 L978.8 503.6 L982.3 503.7 L982.1 507.1 L983.9 506.9 L984.9 503.9 L985.9 503.7 L987.7 506.1 L991.7 505.9 L992.8 510 L996.1 507.6 L996.7 508.2 L995.8 509.7 L999.4 512.3 L999.9 516.1 L1001.6 518.1 L1002.6 518.3 L1002.3 516.7 L1004.2 517.7 L1004.1 519.9 L1011.1 527.5 L1012.5 526.3 L1013.2 526.6 L1012.7 529 L1014.1 528.2 L1015.9 529 L1015.8 528 L1017 527.5 L1017.7 527.8 L1017.5 529.4 L1020.6 529.9 L1020.2 531.4 L1023 532.6 L1038.6 516.7 L1037.9 515.1 L1044.1 515.3 L1050.6 511.9 L1053.7 508.4 L1050.8 510 L1049.7 508.4 L1050.9 507.2 L1053 506.9 L1054.4 508 L1070.6 492.7 L1072.5 486.5 L1072.1 484.5 L1071 484.1 L1073.1 482.9 L1074.2 479.4 L1078.9 471.6 L1081.4 457.1 L1081.1 454.4 L1085.5 433.8 L1088.2 426.4 Z","line":"M1042.2 426.4 L1040.5 426.9 L1038.3 423.8 L1036 423.5 L1035.4 424.6 L1037.1 424.7 L1036.9 425.9 L1035.3 425.7 L1035.2 427.5 L1033 427.3 L1032.7 428.1 L1031.1 426.3 L1029.4 430.1 L1027.7 428.4 L1026 428.7 L1025.3 427.4 L1024.1 428.2 L1022.8 427 L1020.8 428.8 L1016.5 427.4 L1016.7 429.5 L1015.3 429 L1015.1 430 L1014.5 429.2 L1012.5 429.2 L1012.6 430.5 L1009.5 429.9 L1006.5 427.8 L1004 427.7 L1004.8 426.9 L1001.9 425.6 L1003 424.7 L1001.9 424 L1003.6 421.9 L1002.4 420.8 L1003.1 419.7 L1001 417.8 L994.8 415.4 L993.9 413.8 L991 413.7 L974.1 437.2 L973.8 439.6 L971.6 440.5 L970.6 438.9 L968.5 439.4 L971 442.6 L970.9 444.3 L975.5 449.4 L976.3 452.8 L975.7 457.4 L976.8 457.9 L976.8 459.2 L975.1 462.2 L975.8 464.5 L973.5 466.6 L974.1 469.1 L972.5 471.4 L973.8 472.5 L971.8 476.2 L973.2 477.3 L972.1 477.9 L973.2 479.3 L971.4 480.1 L973.7 481.7 L974.9 481.3 L975.8 483.5 L978.5 484.7 L976.3 486.5 L978.8 488.1 L977.6 489.1 L977.7 490.7 L980.2 489.7 L981.1 491 L980.4 492 L981 493.2 L977.2 495.1 L978 498.2 L980.2 497.6 L981.2 500.3 L977.8 502.6 L978.8 503.6 L982.3 503.7 L982.1 507.1 L983.9 506.9 L984.9 503.9 L985.9 503.7 L987.7 506.1 L991.7 505.9 L992.8 510 L996.1 507.6 L996.7 508.2 L995.8 509.7 L999.4 512.3 L999.9 516.1 L1001.6 518.1 L1002.6 518.3 L1002.3 516.7 L1004.2 517.7 L1004.1 519.9 L1011.1 527.5 L1012.5 526.3 L1013.2 526.6 L1012.7 529 L1014.1 528.2 M1037.9 515.1 L1044.1 515.3 L1050.6 511.9 L1053.7 508.4 L1050.8 510 L1049.7 508.4 L1050.9 507.2 L1053 506.9 L1054.4 508 L1070.6 492.7 L1072.5 486.5 L1072.1 484.5 L1071 484.1 L1073.1 482.9 L1074.2 479.4 L1078.9 471.6 L1081.4 457.1 M1088.2 426.4 L1042.2 426.4","desktop":[[1023,473.4]],"phone":[[998.5,465.6]],"country":[[1023.1,473.4]]}],
    pols: {"cape-colony":{"fill":"M712.6 324.2 L702.8 330.8 L691.8 331.9 L685.2 330.4 L673.5 335.5 L664.9 335.4 L654 330.7 L647.8 331.2 L639.6 323.9 L630.3 325.6 L629.4 323.6 L626.1 324.1 L616.5 314.9 L613.6 314 L601.6 304 L597.5 304.6 L588.8 303.1 L581.3 306.5 L579.1 305 L569.3 315.5 L567.7 321 L568.8 322.8 L567.6 323.9 L567.5 326.9 L563.9 332.7 L565.2 335.6 L562.2 339.3 L563.2 342.4 L562.3 345.5 L559.7 346.9 L559.9 348.6 L553.6 357.7 L548.7 357.8 L543 364 L538 365.8 L535.4 369.1 L532.7 375.8 L528 381.5 L524.9 383.4 L513.5 385 L512.5 392.3 L507.4 395.7 L494.9 393.4 L478.9 395.8 L472 394.3 L467.7 392 L464.7 392.4 L456.4 397.2 L452.3 389.3 L453.2 380.2 L451.8 377.4 L451.8 374.3 L452.7 370.4 L459.5 361.7 L464.2 353.3 L462.2 349.8 L461.7 339.5 L459.7 335.1 L458.1 335.6 L458.7 334 L457.6 330.1 L454.8 327.4 L455.2 324.9 L453.5 323.6 L455.2 321.9 L452.5 318.3 L452.6 316.7 L454.5 314.8 L451.8 314.4 L452.1 312.6 L448.5 309.8 L447.2 304.6 L445.3 301 L442.8 299.2 L443.4 297.4 L439.2 289.6 L432.4 283.9 L425.7 280.7 L419 274 L419 486.1 L414.5 486.4 L410.8 489.3 L397.3 492.4 L391.4 502.5 L385 504.4 L382.7 503.4 L381.4 504.7 L380.3 507.6 L382.6 512.9 L373.8 517.2 L368.2 515.5 L365.1 511.9 L354.1 510.3 L335.8 513.8 L331.2 512.7 L323.7 513.9 L317.3 511.4 L310.4 506.9 L301.7 505.1 L297.8 506.4 L295.5 506 L294.3 505.5 L293.1 501.1 L283.7 502.5 L284.5 496.1 L282.1 494.1 L279.5 488.9 L283.5 484.5 L283.5 481.7 L280.6 474.8 L273.7 475.1 L272.5 473.8 L272 467.4 L269.6 466.5 L266.9 463.2 L260.3 465.6 L258.3 465 L256.8 466.4 L256.5 471 L254.3 471.1 L254.9 473.6 L252.5 474.6 L253.3 477 L250.3 477 L252.2 482.9 L250.9 483.8 L248.8 489.5 L246.9 490.3 L246.3 488.4 L245.3 488.3 L241.3 492.2 L235.6 494.9 L236.2 499.4 L240.3 504.8 L241.5 511.4 L245.1 514.3 L249.1 521.3 L253.3 525.5 L254.3 531.9 L259 540.4 L262.9 550.9 L267 568 L271.2 578.4 L273.4 587.2 L276.1 591.8 L277.3 597.8 L286.3 612.5 L286.1 614.7 L290.6 621.3 L292 626.2 L301.6 643.1 L305.5 649.1 L308.3 651.5 L309.4 655.6 L315.5 662.1 L325.3 676.1 L327.4 683.7 L329.5 687.4 L329.5 691.2 L333.3 708.7 L331.6 713.6 L332.7 719.8 L330.6 728.9 L329.3 731.2 L321.2 738.5 L317 738.1 L313.3 734.4 L310.1 735.7 L309.6 739.6 L306.8 741.4 L308.8 744 L307.7 745.8 L309.5 753.2 L310.4 754.4 L312.6 753.2 L311.9 752 L316.2 752.5 L317 757 L321.7 763.1 L320.2 763.3 L315.3 757 L312.6 757.6 L314.6 760.4 L318.9 763.4 L322.9 770.2 L322.7 772.3 L329.8 777.5 L331.5 780.4 L331.8 784.6 L336 788.4 L337.7 792 L340.7 801.7 L340 803.8 L336.2 804 L334.5 805.3 L331.5 811.3 L332.3 813.2 L333.8 812.8 L331.5 818 L334 820.4 L335.1 824.8 L338.4 829.2 L340.7 829.5 L339.5 827.7 L339.9 822.8 L338.2 819.4 L340.1 815.8 L344.1 813.9 L357 814.8 L360.1 818.4 L358.2 820.4 L359.1 824.4 L357.7 826.5 L357.9 831.5 L367.4 829.3 L372.1 829.5 L374.8 826.7 L373.3 830.1 L372 830.3 L373.8 832.9 L378.4 833.9 L382.7 833.4 L385.6 836.8 L386.7 840.3 L383.5 845.2 L388.4 844.5 L401.2 854.4 L404.2 853.4 L412.6 853.1 L420 857.3 L423 856.1 L422.3 854.2 L423.8 852.4 L427.7 849.8 L431.7 848.8 L432.8 846.8 L439.7 842.7 L443.5 838.3 L447.5 836 L454.9 835.1 L464.2 836.6 L465.6 835 L462.3 832.7 L470.5 830.3 L477.7 831.1 L488.6 834.3 L500.7 829.9 L509.4 832.3 L513.9 831.8 L519.5 829.1 L521 826.8 L520.9 823.9 L522.2 822.6 L532.8 820 L530.8 817.8 L533.9 814.5 L539.4 813 L548.9 813 L555.6 809.3 L565.3 811.5 L563.4 808.5 L565.7 808.7 L566.8 809 L567 811.7 L574.1 814.4 L578.9 814.3 L579.5 813.8 L577.8 811.7 L580.1 812 L580.8 814.4 L598.9 816 L596.5 813.5 L597.8 811.4 L610.9 808.5 L638.6 812.8 L643.6 815.1 L651 816.2 L655.1 818.8 L671.7 820.4 L673.4 821.6 L675 820.5 L674.2 817.3 L678.7 812.7 L677.9 810.3 L683.1 808 L692.6 807.4 L704.1 811.6 L713.9 812.5 L717.5 811.2 L719.1 811.7 L718 808.9 L714.8 805.9 L716.8 799.4 L719.8 796.5 L732.7 792.9 L739.9 793.2 L750 796.1 L762 795.4 L768.2 792.9 L768.9 791.6 L780.3 787.8 L783.3 785.4 L792.8 782.1 L795 779.4 L810.3 770.2 L811.9 767.5 L813.8 767.5 L815.8 765.2 L819.5 763.9 L826 758 L834.6 754 L836.8 751 L844.9 745.1 L848.2 739.4 L857.7 734.8 L868.8 726.3 L872.4 721.4 L885.7 710.3 L897.6 696.7 L900.2 691.9 L903.7 690.4 L907 684.6 L913.1 678.3 L914.1 674.9 L921 672.5 L927.8 666.9 L931.5 662.2 L937.9 659.5 L944.2 653.8 L954.6 639.6 L952.1 636.1 L953.2 634.3 L952.1 633.5 L952.4 630.9 L951.3 629.1 L949 628.8 L949.9 627.6 L943.7 626.2 L943.3 624.6 L941.5 624.5 L942.7 623.3 L942.2 622.3 L940.9 623.4 L934.6 618.7 L931.4 619.6 L928 616.5 L924.2 617.6 L922.5 615.6 L926.4 608.2 L933.6 607.2 L937.5 610 L940.8 609.5 L942.7 611.5 L944.6 609.1 L945.4 605.7 L947.7 605.1 L947.2 602.5 L948.8 603.2 L950.2 601.5 L951.4 601.9 L950.7 599.4 L948 598.8 L947.5 596.8 L948.4 595.6 L947 595.7 L946.7 597 L944.6 596.2 L944.5 594 L942.8 593.6 L941.6 591.8 L941.8 590.7 L943.2 590.9 L942.6 589.8 L940.9 587.4 L938.2 586.4 L937.7 583.5 L935.2 580.4 L928.7 582.5 L925.7 579.6 L924 580.1 L920.4 577.9 L920.3 578.7 L917.6 575.6 L915.2 576.3 L912.7 574.6 L907.1 574.3 L903.1 572.2 L897.4 573.9 L881.8 582.8 L873.6 585.3 L868.4 584.2 L864 586.2 L860.2 586 L855.8 591.4 L850.5 594 L852.5 598.1 L846.6 604.2 L847.4 606.7 L844.3 611.7 L844.1 615.9 L836.7 614.8 L833.2 612.9 L826.5 612.5 L818.9 606.1 L815.3 599.8 L807.2 595.8 L805.8 596.2 L806.9 598.6 L808.7 599 L807.9 600.1 L804.6 600.4 L806.2 602.7 L805.1 603.4 L803 602.6 L802.7 603.7 L804.1 604.4 L803 606 L799.8 605.3 L797.4 606.8 L794.8 606.7 L793.6 608.9 L788 608.6 L789.2 611.7 L785.7 612.1 L784.3 613.8 L784.6 614.9 L779.7 616.9 L776 614.9 L771.9 616.8 L768.2 617 L767.4 615.7 L763.9 615.6 L760.8 614.2 L758.2 610.1 L749.7 611.2 L748.6 609.1 L742.7 605.8 L742.1 608.2 L738.1 607.4 L731.8 610.5 L729.3 609.1 L727.8 612.3 L720.6 617.1 L715.8 615.7 L714.6 612.8 L707 613.2 L701.5 609.3 L697.7 609.1 L696 606.5 L684.8 596.8 L684 594.1 L677.6 589.3 L671.2 577 L665.6 575.4 L664.5 571.6 L660.2 569.9 L657.8 567 L655.6 566.8 L654.9 565.2 L652.5 564.8 L649.1 561 L647.9 557.3 L675.9 499.3 L674.2 495.4 L674.4 491.8 L678 481.9 L677 478.2 L680.9 473.7 L683.2 467.4 L683.2 465.6 L673.5 457.6 L687.1 441.8 L683.3 435.9 L683.1 427.3 L676.8 426.6 L671.8 427.8 L670.7 422.4 L674.8 418.3 L677 414 L685.1 406.9 L685.6 400.9 L691.9 384 L691.5 375 L695.5 371.4 L694.3 368 L698.1 364.3 L702 365.3 L703.2 364.5 L706.5 359.3 L709.2 358.2 L711.8 352.7 L716.9 348.5 L716.5 347.3 L723 347.7 L723.8 346.8 L724.8 342.8 L724 336.8 Z M132.7 153.6 L132.8 165.9 L129.6 170.9 L129.8 169.2 L128.3 168.9 L128.7 166.5 L127.7 164.8 L126.6 169.4 L127.1 175.8 L129 180.3 L139.9 183.2 L142.7 185.4 L139.7 170.4 L140.1 150.9 Z","line":"M712.6 324.2 L702.8 330.8 L691.8 331.9 L685.2 330.4 L673.5 335.5 L664.9 335.4 L654 330.7 L647.8 331.2 L639.6 323.9 L630.3 325.6 L629.4 323.6 L626.1 324.1 L616.5 314.9 L613.6 314 L601.6 304 L597.5 304.6 L588.8 303.1 L581.3 306.5 L579.1 305 L569.3 315.5 L567.7 321 L568.8 322.8 L567.6 323.9 L567.5 326.9 L563.9 332.7 L565.2 335.6 L562.2 339.3 L563.2 342.4 L562.3 345.5 L559.7 346.9 L559.9 348.6 L553.6 357.7 L548.7 357.8 L543 364 L538 365.8 L535.4 369.1 L532.7 375.8 L528 381.5 L524.9 383.4 L513.5 385 L512.5 392.3 L507.4 395.7 L494.9 393.4 L478.9 395.8 L472 394.3 L467.7 392 L464.7 392.4 L456.4 397.2 L452.3 389.3 L453.2 380.2 L451.8 377.4 L451.8 374.3 L452.7 370.4 L459.5 361.7 L464.2 353.3 L462.2 349.8 L461.7 339.5 L459.7 335.1 L458.1 335.6 L458.7 334 L457.6 330.1 L454.8 327.4 L455.2 324.9 L453.5 323.6 L455.2 321.9 L452.5 318.3 L452.6 316.7 L454.5 314.8 L451.8 314.4 L452.1 312.6 L448.5 309.8 L447.2 304.6 L445.3 301 L442.8 299.2 L443.4 297.4 L439.2 289.6 L432.4 283.9 L425.7 280.7 L419 274 L419 486.1 L414.5 486.4 L410.8 489.3 L397.3 492.4 L391.4 502.5 L385 504.4 L382.7 503.4 L381.4 504.7 L380.3 507.6 L382.6 512.9 L373.8 517.2 L368.2 515.5 L365.1 511.9 L354.1 510.3 L335.8 513.8 L331.2 512.7 L323.7 513.9 L317.3 511.4 L310.4 506.9 L301.7 505.1 L297.8 506.4 L295.5 506 L294.3 505.5 L293.1 501.1 L283.7 502.5 L284.5 496.1 L282.1 494.1 L279.5 488.9 L283.5 484.5 L283.5 481.7 L280.6 474.8 L273.7 475.1 L272.5 473.8 L272 467.4 L269.6 466.5 L266.9 463.2 L260.3 465.6 L258.3 465 L256.8 466.4 L256.5 471 L254.3 471.1 L254.9 473.6 L252.5 474.6 L253.3 477 L250.3 477 L252.2 482.9 L250.9 483.8 L248.8 489.5 L246.9 490.3 L246.3 488.4 L245.3 488.3 L241.3 492.2 M329.3 731.2 L321.2 738.5 L317 738.1 M372.1 829.5 L374.8 826.7 L373.3 830.1 M386.7 840.3 L383.5 845.2 L388.4 844.5 M951.3 629.1 L949 628.8 L949.9 627.6 L943.7 626.2 L943.3 624.6 L941.5 624.5 L942.7 623.3 L942.2 622.3 L940.9 623.4 L934.6 618.7 L931.4 619.6 L928 616.5 L924.2 617.6 L922.5 615.6 L926.4 608.2 L933.6 607.2 L937.5 610 L940.8 609.5 L942.7 611.5 L944.6 609.1 L945.4 605.7 L947.7 605.1 L947.2 602.5 L948.8 603.2 L950.2 601.5 L951.4 601.9 L950.7 599.4 L948 598.8 L947.5 596.8 L948.4 595.6 L947 595.7 L946.7 597 L944.6 596.2 L944.5 594 L942.8 593.6 L941.6 591.8 L941.8 590.7 L943.2 590.9 L942.6 589.8 L940.9 587.4 L938.2 586.4 L937.7 583.5 L935.2 580.4 L928.7 582.5 L925.7 579.6 L924 580.1 L920.4 577.9 L920.3 578.7 L917.6 575.6 L915.2 576.3 L912.7 574.6 L907.1 574.3 L903.1 572.2 L897.4 573.9 L881.8 582.8 L873.6 585.3 L868.4 584.2 L864 586.2 L860.2 586 L855.8 591.4 L850.5 594 L852.5 598.1 L846.6 604.2 L847.4 606.7 L844.3 611.7 L844.1 615.9 L836.7 614.8 L833.2 612.9 L826.5 612.5 L818.9 606.1 L815.3 599.8 L807.2 595.8 L805.8 596.2 L806.9 598.6 L808.7 599 L807.9 600.1 L804.6 600.4 L806.2 602.7 L805.1 603.4 L803 602.6 L802.7 603.7 L804.1 604.4 L803 606 L799.8 605.3 L797.4 606.8 L794.8 606.7 L793.6 608.9 L788 608.6 L789.2 611.7 L785.7 612.1 L784.3 613.8 L784.6 614.9 L779.7 616.9 L776 614.9 L771.9 616.8 L768.2 617 L767.4 615.7 L763.9 615.6 L760.8 614.2 L758.2 610.1 L749.7 611.2 L748.6 609.1 L742.7 605.8 L742.1 608.2 L738.1 607.4 L731.8 610.5 L729.3 609.1 L727.8 612.3 L720.6 617.1 L715.8 615.7 L714.6 612.8 L707 613.2 L701.5 609.3 L697.7 609.1 L696 606.5 L684.8 596.8 L684 594.1 L677.6 589.3 L671.2 577 L665.6 575.4 L664.5 571.6 L660.2 569.9 L657.8 567 L655.6 566.8 L654.9 565.2 L652.5 564.8 L649.1 561 L647.9 557.3 L675.9 499.3 L674.2 495.4 L674.4 491.8 L678 481.9 L677 478.2 L680.9 473.7 L683.2 467.4 L683.2 465.6 L673.5 457.6 L687.1 441.8 L683.3 435.9 L683.1 427.3 L676.8 426.6 L671.8 427.8 L670.7 422.4 L674.8 418.3 L677 414 L685.1 406.9 L685.6 400.9 L691.9 384 L691.5 375 L695.5 371.4 L694.3 368 L698.1 364.3 L702 365.3 L703.2 364.5 L706.5 359.3 L709.2 358.2 L711.8 352.7 L716.9 348.5 L716.5 347.3 L723 347.7 L723.8 346.8 L724.8 342.8 L724 336.8 L712.6 324.2 M139.9 183.2 L142.7 185.4 L139.7 170.4 L140.1 150.9 L132.7 153.6","labels":{"desktop":[525.7,547.2],"pin":[497.1,640.6],"phone":[816.5,679.6],"country":[497.3,644.5],"districts-phone":[745,704]}},"colony-of-natal":{"fill":"M940 425.5 L936.6 425.6 L934 430.3 L930.3 429.7 L933 429.9 L930.5 431.1 L930.1 433.2 L932.8 435.3 L933.2 437.5 L928.3 442.4 L930.4 450.7 L925.3 464.4 L927.7 467.7 L927.3 471.2 L923.5 476.1 L918.5 476.9 L913.9 482.3 L910.3 484.1 L908.5 486.3 L904.6 487.3 L902.9 489.2 L902.7 492.4 L891.1 495 L885.1 506.5 L891.2 514.1 L894.6 515.2 L895.4 517.6 L899.1 519.2 L903.4 523.6 L908.9 524.8 L909.1 528.2 L911.3 530.3 L915.4 539.5 L913.8 544.2 L907.3 547.8 L906.9 550.5 L908.1 552.8 L907.1 555.2 L901 558.3 L898.5 563.1 L898.1 567.5 L900.3 572.6 L904.1 572.2 L907.1 574.3 L911.3 574.1 L915.2 576.3 L917.6 575.6 L920.3 578.7 L920.4 577.9 L924 580.1 L925.7 579.6 L928.7 582.5 L935.2 580.4 L937.7 583.5 L938.2 586.4 L940.9 587.4 L942.6 589.8 L943.2 590.9 L941.8 590.7 L941.6 591.8 L942.8 593.6 L944.5 594 L944.6 596.2 L946.7 597 L947 595.7 L948.4 595.6 L947.5 596.8 L948 598.8 L951.2 600.2 L951.4 601.9 L950.2 601.5 L948.8 603.2 L947.2 602.5 L947.7 605.1 L945.4 605.7 L944.6 609.1 L942.7 611.5 L940.8 609.5 L937.5 610 L933.6 607.2 L927.6 607.8 L926.4 608.2 L922.5 615.6 L924.2 617.6 L928 616.5 L931.4 619.6 L934.6 618.7 L940.9 623.4 L942.2 622.3 L942.7 623.3 L941.5 624.5 L943.3 624.6 L943.7 626.2 L949.9 627.6 L949 628.8 L951.3 629.1 L952.4 630.9 L952.1 633.5 L953.2 634.3 L952.2 636.3 L953.8 637.6 L953.9 639.1 L955.7 639.7 L965.6 626.8 L974.5 610.9 L976.9 608.5 L991.8 580.5 L1000.6 571.6 L1000.7 570.5 L997.6 572 L998.3 570 L1000.4 570 L1000.4 565.4 L1007.3 552.1 L1016.7 538.9 L1038.6 516.7 L1037.9 515.1 L1044.1 515.3 L1050.6 511.9 L1053.7 508.4 L1050.8 510 L1049.7 508.4 L1050.9 507.2 L1053 506.9 L1054.4 508 L1070.6 492.7 L1072.5 486.5 L1072.1 484.5 L1071 484.1 L1073.1 482.9 L1078.9 471.6 L1081.1 454.4 L1085.5 433.8 L1092.2 413.4 L1094.1 410.8 L1096.9 394.7 L1068.5 395.5 L1057.5 394.7 L1053.8 392.7 L1049.5 392.5 L1047 409.5 L1047.2 418.5 L1049.4 422.6 L1050.8 437.1 L1041.2 438.3 L1022.3 449.3 L1013.5 456.3 L1015.2 462 L1014.1 462.6 L1015.4 479.6 L1016.9 484.3 L1021 489.9 L1021.1 494.6 L1018 499.5 L1014.3 499.4 L1009.1 496.4 L1006 491.8 L996.5 492.5 L994.7 490.9 L991 484.5 L990.8 480.9 L992.4 479.1 L984.9 471.9 L976 459.7 L974.9 462.8 L975.8 464.5 L973.8 465.5 L974.1 469.1 L972.5 471.4 L973.8 472.2 L973.5 473.8 L971.7 475.2 L970.6 472.5 L971.9 472 L969.3 470.5 L969.9 468.5 L967.4 467.8 L967.7 466.9 L964.8 464.8 L965.8 462.1 L964.4 461 L962.1 462 L962.8 460.8 L960 458.1 L961 455 L959.9 450.8 L956.5 450 L955.5 450.7 L956.2 449.1 L955 448.7 L956.5 447.6 L956.2 445.7 L951.3 444.8 L949.4 445.7 L947.2 443.1 L945.4 443.1 L941.7 437.8 L940.5 434.5 Z","line":"M940 425.5 L936.6 425.6 L934 430.3 L930.3 429.7 L933 429.9 L930.5 431.1 L930.1 433.2 L932.8 435.3 L933.2 437.5 L928.3 442.4 L930.4 450.7 L925.3 464.4 L927.7 467.7 L927.3 471.2 L923.5 476.1 L918.5 476.9 L913.9 482.3 L910.3 484.1 L908.5 486.3 L904.6 487.3 L902.9 489.2 L902.7 492.4 L891.1 495 L885.1 506.5 L891.2 514.1 L894.6 515.2 L895.4 517.6 L899.1 519.2 L903.4 523.6 L908.9 524.8 L909.1 528.2 L911.3 530.3 L915.4 539.5 L913.8 544.2 L907.3 547.8 L906.9 550.5 L908.1 552.8 L907.1 555.2 L901 558.3 L898.5 563.1 L898.1 567.5 L900.3 572.6 L904.1 572.2 L907.1 574.3 L911.3 574.1 L915.2 576.3 L917.6 575.6 L920.3 578.7 L920.4 577.9 L924 580.1 L925.7 579.6 L928.7 582.5 L935.2 580.4 L937.7 583.5 L938.2 586.4 L940.9 587.4 L942.6 589.8 L943.2 590.9 L941.8 590.7 L941.6 591.8 L942.8 593.6 L944.5 594 L944.6 596.2 L946.7 597 L947 595.7 L948.4 595.6 L947.5 596.8 L948 598.8 L951.2 600.2 L951.4 601.9 L950.2 601.5 L948.8 603.2 L947.2 602.5 L947.7 605.1 L945.4 605.7 L944.6 609.1 L942.7 611.5 L940.8 609.5 L937.5 610 L933.6 607.2 L927.6 607.8 L926.4 608.2 L922.5 615.6 L924.2 617.6 L928 616.5 L931.4 619.6 L934.6 618.7 L940.9 623.4 L942.2 622.3 L942.7 623.3 L941.5 624.5 L943.3 624.6 L943.7 626.2 L949.9 627.6 L949 628.8 L951.3 629.1 M1037.9 515.1 L1044.1 515.3 L1050.6 511.9 L1053.7 508.4 L1050.8 510 L1049.7 508.4 L1050.9 507.2 L1053 506.9 L1054.4 508 L1070.6 492.7 L1072.5 486.5 L1072.1 484.5 L1071 484.1 L1073.1 482.9 L1078.9 471.6 L1081.1 454.4 M1096.9 394.7 L1068.5 395.5 L1057.5 394.7 L1053.8 392.7 L1049.5 392.5 L1047 409.5 L1047.2 418.5 L1049.4 422.6 L1050.8 437.1 L1041.2 438.3 L1022.3 449.3 L1013.5 456.3 L1015.2 462 L1014.1 462.6 L1015.4 479.6 L1016.9 484.3 L1021 489.9 L1021.1 494.6 L1018 499.5 L1014.3 499.4 L1009.1 496.4 L1006 491.8 L996.5 492.5 L994.7 490.9 L991 484.5 L990.8 480.9 L992.4 479.1 L984.9 471.9 L976 459.7 L974.9 462.8 L975.8 464.5 L973.8 465.5 L974.1 469.1 L972.5 471.4 L973.8 472.2 L973.5 473.8 L971.7 475.2 L970.6 472.5 L971.9 472 L969.3 470.5 L969.9 468.5 L967.4 467.8 L967.7 466.9 L964.8 464.8 L965.8 462.1 L964.4 461 L962.1 462 L962.8 460.8 L960 458.1 L961 455 L959.9 450.8 L956.5 450 L955.5 450.7 L956.2 449.1 L955 448.7 L956.5 447.6 L956.2 445.7 L951.3 444.8 L949.4 445.7 L947.2 443.1 L945.4 443.1 L941.7 437.8 L940.5 434.5 L940 425.5","labels":{"desktop":[963.7,529],"pin":[922.1,505.3],"phone":[963.5,529.1],"country":[963.7,529]}},"lesotho":{"fill":"M806.7 595.7 L812 597.4 L815.3 599.8 L818.9 606.1 L826.5 612.5 L833.2 612.9 L836.7 614.8 L844.1 615.9 L844.3 611.7 L847.4 606.7 L846.6 604.2 L852.5 598.1 L850.5 594 L855.8 591.4 L860.2 586 L864 586.2 L868.4 584.2 L873.6 585.3 L881.8 582.8 L900.3 572.6 L898.1 567.5 L898.5 563.1 L901 558.3 L907.1 555.2 L908.1 552.8 L906.9 550.5 L907.3 547.8 L913.8 544.2 L915.4 539.5 L911.3 530.3 L909.1 528.2 L908.9 524.8 L903.4 523.6 L899.1 519.2 L895.4 517.6 L894.6 515.2 L891.2 514.1 L885.1 506.5 L881.4 505.1 L879.1 501.6 L876.7 501.6 L875 496.3 L873.3 494.7 L869.5 496.8 L860.1 498 L855.6 502.6 L848.1 502.4 L840.7 512.6 L836.1 511.1 L832.7 514.7 L826.7 514.3 L827.1 515.3 L825.3 516.5 L824.6 519.1 L821 521.7 L822.4 523.4 L820.6 523.8 L819.7 527.4 L815.2 531.7 L815.2 534.8 L811.3 536.5 L810.9 538.9 L808.8 540.7 L809.4 542.6 L805.9 547.5 L804.1 547.9 L801.3 551 L793.9 553.4 L792 555.3 L790.5 554.7 L789.7 556 L788.7 555.4 L785.4 561.2 L789.5 559.5 L790.2 560.1 L797.9 576.4 L801.5 579.6 L803.9 585.3 L807.5 585.9 L805.5 590 Z","line":"M806.7 595.7 L812 597.4 L815.3 599.8 L818.9 606.1 L826.5 612.5 L833.2 612.9 L836.7 614.8 L844.1 615.9 L844.3 611.7 L847.4 606.7 L846.6 604.2 L852.5 598.1 L850.5 594 L855.8 591.4 L860.2 586 L864 586.2 L868.4 584.2 L873.6 585.3 L881.8 582.8 L900.3 572.6 L898.1 567.5 L898.5 563.1 L901 558.3 L907.1 555.2 L908.1 552.8 L906.9 550.5 L907.3 547.8 L913.8 544.2 L915.4 539.5 L911.3 530.3 L909.1 528.2 L908.9 524.8 L903.4 523.6 L899.1 519.2 L895.4 517.6 L894.6 515.2 L891.2 514.1 L885.1 506.5 L881.4 505.1 L879.1 501.6 L876.7 501.6 L875 496.3 L873.3 494.7 L869.5 496.8 L860.1 498 L855.6 502.6 L848.1 502.4 L840.7 512.6 L836.1 511.1 L832.7 514.7 L826.7 514.3 L827.1 515.3 L825.3 516.5 L824.6 519.1 L821 521.7 L822.4 523.4 L820.6 523.8 L819.7 527.4 L815.2 531.7 L815.2 534.8 L811.3 536.5 L810.9 538.9 L808.8 540.7 L809.4 542.6 L805.9 547.5 L804.1 547.9 L801.3 551 L793.9 553.4 L792 555.3 L790.5 554.7 L789.7 556 L788.7 555.4 L785.4 561.2 L789.5 559.5 L790.2 560.1 L797.9 576.4 L801.5 579.6 L803.9 585.3 L807.5 585.9 L805.5 590 L806.7 595.7","labels":{"desktop":[863.2,545.1],"pin":[863.2,545.1],"phone":[863.2,545.1],"country":[837.4,560.7],"districts-phone":[811.4,565.1]}},"eswatini":{"fill":"M1047.3 343.2 L1042.8 345.1 L1041.3 344.6 L1019.9 330.8 L1015.2 330.8 L1003.8 340.4 L995.9 357.8 L987.2 368.7 L986.1 373 L987.1 392.6 L991.2 390.4 L995.1 397.3 L995.1 403.7 L1005.7 415.6 L1025.1 421.7 L1048.3 422 L1047.2 418.5 L1047 409.5 L1049.5 392.5 L1053.8 392.7 L1056 394.4 L1056.2 379.4 L1055.6 374.7 L1052.7 368.1 L1052.1 362.1 L1054.3 354.3 L1053 348 L1053.7 346.2 Z","line":"M1047.3 343.2 L1042.8 345.1 L1041.3 344.6 L1019.9 330.8 L1015.2 330.8 L1003.8 340.4 L995.9 357.8 L987.2 368.7 L986.1 373 L987.1 392.6 L991.2 390.4 L995.1 397.3 L995.1 403.7 L1005.7 415.6 L1025.1 421.7 L1048.3 422 L1047.2 418.5 L1047 409.5 L1049.5 392.5 L1053.8 392.7 L1056 394.4 L1056.2 379.4 L1055.6 374.7 L1052.7 368.1 L1052.1 362.1 L1054.3 354.3 L1053 348 L1053.7 346.2 L1047.3 343.2","labels":{"desktop":[1021.4,377],"phone":[985,376],"country":[1021.4,377.1]}},"orange-free-state-republic":{"fill":"M895.4 406.2 L892 403.4 L890.3 403.3 L886.4 406.2 L883.2 405.9 L874.2 401.1 L872.7 402.5 L874.2 404.1 L871.8 404.3 L868.4 406.9 L868.7 404.4 L865.2 401.5 L862.4 402.6 L860.2 399.8 L857 399.6 L853.4 397.5 L850.4 398.1 L848.9 395.6 L847.2 396.5 L842.3 393.1 L839 387 L839.8 386.1 L837.8 384.3 L833.8 387.6 L828.1 389.2 L827.4 390.7 L825.8 389.5 L821.3 390 L819.8 387.8 L818.1 388.4 L817.4 390 L814.8 390.9 L814.3 393.9 L812.2 396.6 L808.2 397.6 L805.1 395.4 L803.6 395.7 L797 401.3 L796.8 399.3 L787.5 399.2 L784 395.8 L783 397.3 L783.2 401 L780 398.6 L777.9 400.4 L776.7 399.5 L773.7 401.1 L771.5 404.6 L767.8 404.1 L765.5 406.6 L765.6 409.1 L762.9 409.4 L756.6 413.9 L760.5 418.4 L760.5 421.7 L758.6 424.1 L761.7 426.5 L753.4 426.2 L752 428.1 L750.8 427.3 L748.1 428.3 L746.9 432.4 L739.3 439.1 L737.8 442.1 L738.4 444.9 L736 444.9 L734.7 440.5 L728.4 439.7 L724.4 437.3 L716.9 442.4 L713 441.6 L710.5 443.5 L704.6 444.8 L700 448.8 L697.2 449.3 L693.4 455.5 L689.3 457.5 L686 464.4 L683.7 464.9 L681.5 472.6 L677 478.2 L678 481.9 L674.4 491.8 L674.2 495.4 L675.9 499.3 L647.9 557.3 L649.1 561 L652.5 564.8 L654.9 565.2 L655.6 566.8 L657.8 567 L660.2 569.9 L664.5 571.6 L665.6 575.4 L671.2 577 L677.6 589.3 L684 594.1 L684.8 596.8 L696 606.5 L697.7 609.1 L701.5 609.3 L707 613.2 L714.6 612.8 L715.8 615.7 L719.1 616.9 L721 616.9 L726.6 613.5 L729.3 609.1 L731.8 610.5 L738.1 607.4 L742.1 608.2 L742.7 605.8 L748.6 609.1 L749.7 611.2 L758.2 610.1 L760.8 614.2 L763.9 615.6 L767.4 615.7 L768.2 617 L771.9 616.8 L776 614.9 L780.4 616.7 L784.6 614.9 L784.3 613.8 L785.7 612.1 L789.2 611.7 L788 608.6 L793.6 608.9 L794.8 606.7 L797.4 606.8 L799.8 605.3 L803 606 L804.1 604.4 L802.7 603.7 L803 602.6 L805.1 603.4 L806.2 602.7 L804.6 600.4 L807.9 600.1 L808.7 599 L806.9 598.6 L805.8 596.2 L807.3 595.8 L805.5 590 L807.5 585.9 L803.9 585.3 L801.5 579.6 L797.9 576.4 L790.2 560.1 L789.5 559.5 L785.4 561.6 L788.7 555.4 L789.7 556 L790.5 554.7 L792 555.3 L793.9 553.4 L801.3 551 L804.1 547.9 L805.9 547.5 L809.4 542.6 L808.8 540.7 L810.9 538.9 L811.3 536.5 L815.2 534.8 L815.2 531.7 L819.7 527.4 L820.6 523.8 L822.4 523.4 L821 521.7 L824.6 519.1 L825.3 516.5 L827.1 515.3 L826.7 514.3 L832.7 514.7 L836.1 511.1 L840.7 512.6 L848.1 502.4 L855.6 502.6 L860.1 498 L869.5 496.8 L872.5 494.8 L875 496.3 L876.7 501.6 L879.1 501.6 L881.4 505.1 L885.1 506.5 L891.1 495 L902.7 492.4 L902.9 489.2 L904.6 487.3 L908.5 486.3 L910.3 484.1 L913.9 482.3 L918.5 476.9 L923.5 476.1 L927.7 470.5 L927.7 467.7 L925.3 464.4 L930.4 450.7 L928.5 441.6 L933.1 438.2 L932.8 435.3 L930.2 433.9 L930.3 431.6 L933 429.9 L930.3 429.7 L929 432 L925.4 433.2 L920.7 427.4 L920.9 426.2 L917.9 423.5 L915.7 418.3 L912.8 417 L910.1 417.3 L909.8 415.5 L904 412.1 L898.4 412.4 Z","line":"M895.4 406.2 L892 403.4 L890.3 403.3 L886.4 406.2 L883.2 405.9 L874.2 401.1 L872.7 402.5 L874.2 404.1 L871.8 404.3 L868.4 406.9 L868.7 404.4 L865.2 401.5 L862.4 402.6 L860.2 399.8 L857 399.6 L853.4 397.5 L850.4 398.1 L848.9 395.6 L847.2 396.5 L842.3 393.1 L839 387 L839.8 386.1 L837.8 384.3 L833.8 387.6 L828.1 389.2 L827.4 390.7 L825.8 389.5 L821.3 390 L819.8 387.8 L818.1 388.4 L817.4 390 L814.8 390.9 L814.3 393.9 L812.2 396.6 L808.2 397.6 L805.1 395.4 L803.6 395.7 L797 401.3 L796.8 399.3 L787.5 399.2 L784 395.8 L783 397.3 L783.2 401 L780 398.6 L777.9 400.4 L776.7 399.5 L773.7 401.1 L771.5 404.6 L767.8 404.1 L765.5 406.6 L765.6 409.1 L762.9 409.4 L756.6 413.9 L760.5 418.4 L760.5 421.7 L758.6 424.1 L761.7 426.5 L753.4 426.2 L752 428.1 L750.8 427.3 L748.1 428.3 L746.9 432.4 L739.3 439.1 L737.8 442.1 L738.4 444.9 L736 444.9 L734.7 440.5 L728.4 439.7 L724.4 437.3 L716.9 442.4 L713 441.6 L710.5 443.5 L704.6 444.8 L700 448.8 L697.2 449.3 L693.4 455.5 L689.3 457.5 L686 464.4 L683.7 464.9 L681.5 472.6 L677 478.2 L678 481.9 L674.4 491.8 L674.2 495.4 L675.9 499.3 L647.9 557.3 L649.1 561 L652.5 564.8 L654.9 565.2 L655.6 566.8 L657.8 567 L660.2 569.9 L664.5 571.6 L665.6 575.4 L671.2 577 L677.6 589.3 L684 594.1 L684.8 596.8 L696 606.5 L697.7 609.1 L701.5 609.3 L707 613.2 L714.6 612.8 L715.8 615.7 L719.1 616.9 L721 616.9 L726.6 613.5 L729.3 609.1 L731.8 610.5 L738.1 607.4 L742.1 608.2 L742.7 605.8 L748.6 609.1 L749.7 611.2 L758.2 610.1 L760.8 614.2 L763.9 615.6 L767.4 615.7 L768.2 617 L771.9 616.8 L776 614.9 L780.4 616.7 L784.6 614.9 L784.3 613.8 L785.7 612.1 L789.2 611.7 L788 608.6 L793.6 608.9 L794.8 606.7 L797.4 606.8 L799.8 605.3 L803 606 L804.1 604.4 L802.7 603.7 L803 602.6 L805.1 603.4 L806.2 602.7 L804.6 600.4 L807.9 600.1 L808.7 599 L806.9 598.6 L805.8 596.2 L807.3 595.8 L805.5 590 L807.5 585.9 L803.9 585.3 L801.5 579.6 L797.9 576.4 L790.2 560.1 L789.5 559.5 L785.4 561.6 L788.7 555.4 L789.7 556 L790.5 554.7 L792 555.3 L793.9 553.4 L801.3 551 L804.1 547.9 L805.9 547.5 L809.4 542.6 L808.8 540.7 L810.9 538.9 L811.3 536.5 L815.2 534.8 L815.2 531.7 L819.7 527.4 L820.6 523.8 L822.4 523.4 L821 521.7 L824.6 519.1 L825.3 516.5 L827.1 515.3 L826.7 514.3 L832.7 514.7 L836.1 511.1 L840.7 512.6 L848.1 502.4 L855.6 502.6 L860.1 498 L869.5 496.8 L872.5 494.8 L875 496.3 L876.7 501.6 L879.1 501.6 L881.4 505.1 L885.1 506.5 L891.1 495 L902.7 492.4 L902.9 489.2 L904.6 487.3 L908.5 486.3 L910.3 484.1 L913.9 482.3 L918.5 476.9 L923.5 476.1 L927.7 470.5 L927.7 467.7 L925.3 464.4 L930.4 450.7 L928.5 441.6 L933.1 438.2 L932.8 435.3 L930.2 433.9 L930.3 431.6 L933 429.9 L930.3 429.7 L929 432 L925.4 433.2 L920.7 427.4 L920.9 426.2 L917.9 423.5 L915.7 418.3 L912.8 417 L910.1 417.3 L909.8 415.5 L904 412.1 L898.4 412.4 L895.4 406.2","labels":{"desktop":[740.8,510.4],"pin":[740.5,510.9],"phone":[811.4,457.6],"country":[731.9,528.3],"districts-phone":[741.9,510]}},"south-african-republic":{"fill":"M895.4 406.2 L898.4 412.4 L904 412.1 L909.8 415.5 L910.1 417.3 L912.8 417 L915.7 418.3 L917.9 423.5 L920.9 426.2 L920.7 427.4 L925.4 433.2 L929 432 L929.2 430.3 L931.3 429.2 L934 430.3 L936.6 425.6 L940 425.5 L940.5 434.5 L941.7 437.8 L945.4 443.1 L947.2 443.1 L949.4 445.7 L951.3 444.8 L956.2 445.7 L956.5 447.6 L955 448.7 L956.2 449.1 L955.5 450.7 L956.5 450 L959.9 450.8 L961 455 L960 458.1 L962.8 460.8 L962.1 462 L964.4 461 L965.8 462.1 L964.8 464.8 L967.7 466.9 L967.4 467.8 L969.9 468.5 L969.3 470.5 L971.9 472 L970.6 472.5 L971.7 475.2 L973.5 473.8 L973.8 472.2 L972.5 471.4 L974.1 469.1 L973.8 465.5 L975.8 464.5 L974.9 462.8 L976 459.7 L984.9 471.9 L992.4 479.1 L990.8 480.9 L991 484.5 L994.7 490.9 L996.5 492.5 L1006 491.8 L1009.1 496.4 L1014.3 499.4 L1018 499.5 L1021.1 494.6 L1021 489.9 L1016.9 484.3 L1015.4 479.6 L1014.1 462.6 L1015.2 462 L1013.5 456.3 L1022.3 449.3 L1041.2 438.3 L1050.8 437.1 L1050.2 426.9 L1049.4 422.6 L1048.3 421.7 L1025.1 421.7 L1005.7 415.6 L995.1 403.7 L995.1 397.3 L991.2 390.4 L988.9 392.3 L987.1 392.6 L986.8 391.2 L986.1 373 L987.2 368.7 L995.9 357.8 L1003.8 340.4 L1013.7 331.6 L1018.6 330.3 L1041.3 344.6 L1044.3 344.7 L1047.3 343.2 L1045.1 334.8 L1047.6 327.4 L1049.8 324.6 L1048.2 315.5 L1049.4 309.3 L1049.3 254.2 L1043.1 239.1 L1042.1 225.6 L1037.1 221.4 L1031.2 205.7 L1025.2 198.1 L1025.7 180.7 L1012.2 137.7 L1012.7 136.7 L1010.9 134.4 L1009.1 134.8 L1005.5 132 L1001.8 133.1 L989 130 L981.4 131.2 L978.2 132.8 L970.6 131.6 L962.6 133.6 L956.6 130.5 L952.1 130.7 L945.2 126.5 L932.3 121.2 L927.2 121 L921.4 122.1 L920.4 123.6 L916.5 122.9 L912.3 124.8 L905.5 124 L901.4 126.1 L895 126.4 L890.4 131.6 L890.8 135.7 L887.9 140 L884.4 139.7 L882.9 142.2 L872.8 146.3 L869.4 146.3 L867.4 147.6 L859.8 147 L855.8 148.7 L853.2 151.7 L850.3 152.6 L848.6 154.7 L848.1 158.4 L842.5 162.2 L842 166.5 L836.7 169.5 L837.2 173.3 L836.3 174.9 L830.3 177.7 L830.7 178.8 L828.1 178.9 L828.9 181.1 L827.1 184.4 L825.6 184.5 L824.2 182.9 L821.5 184.8 L819.4 184.2 L816.3 192.6 L811.3 194 L809.8 195.6 L809.1 194.2 L806.5 196.1 L805.9 194.4 L802.1 198.5 L798.1 200.2 L798.3 202 L794 202.6 L794.7 204.7 L793.5 204.4 L790.8 206.7 L791.2 209.7 L789.5 210.2 L788.2 208.7 L785.8 213.3 L779.1 245 L771.4 248.6 L762.9 256.2 L759.6 262.8 L756.2 266.3 L749.6 266.1 L735.7 270.5 L733.2 272.2 L728.1 273 L728.5 281 L726.3 288.6 L712.6 324.2 L724 336.8 L724.8 342.8 L723.8 346.8 L723 347.7 L716.5 347.3 L716.9 348.5 L711.8 352.7 L709.2 358.2 L706.5 359.3 L703.2 364.5 L702 365.3 L698.1 364.3 L694.3 368 L695.5 371.4 L691.5 375 L691.9 384 L685.6 400.9 L685.1 406.9 L677 414 L674.8 418.3 L670.7 422.4 L671.8 427.8 L676.8 426.6 L683.1 427.3 L683.3 435.9 L687.1 441.8 L673.5 457.6 L683.2 465.6 L685.3 465 L689.3 457.5 L693.4 455.5 L697.2 449.3 L700 448.8 L704.6 444.8 L710.5 443.5 L713 441.6 L716.9 442.4 L724.4 437.3 L728.4 439.7 L734.7 440.5 L736 444.9 L738.4 444.9 L737.8 442.1 L739.3 439.1 L746.9 432.4 L748.1 428.3 L750.8 427.3 L752 428.1 L753.4 426.2 L761.7 426.5 L758.6 424.1 L760.5 421.7 L760.5 418.4 L756.6 413.9 L757.6 412.6 L760.7 411.7 L762.9 409.4 L764.8 409.8 L767.3 404.5 L768.8 403.6 L771.5 404.6 L772 402.8 L776.7 399.5 L777.9 400.4 L780 398.6 L783.2 401 L783 397.3 L784 395.8 L787.5 399.2 L796.8 399.3 L797 401.3 L803.6 395.7 L805.1 395.4 L808.2 397.6 L812.2 396.6 L814.3 393.9 L814.8 390.9 L817.4 390 L818.1 388.4 L819.8 387.8 L821.3 390 L825.8 389.5 L827.4 390.7 L828.1 389.2 L833.8 387.6 L837.8 384.3 L839.8 386.1 L839 387 L842.3 393.1 L847.2 396.5 L848.9 395.6 L850.4 398.1 L853.4 397.5 L857 399.6 L860.2 399.8 L862.4 402.6 L865.2 401.5 L868.7 404.4 L868.4 406.9 L871.8 404.3 L874.2 404.1 L872.7 402.5 L874.2 401.1 L883.2 405.9 L886.4 406.2 L890.3 403.3 L892 403.4 Z","line":"M895.4 406.2 L898.4 412.4 L904 412.1 L909.8 415.5 L910.1 417.3 L912.8 417 L915.7 418.3 L917.9 423.5 L920.9 426.2 L920.7 427.4 L925.4 433.2 L929 432 L929.2 430.3 L931.3 429.2 L934 430.3 L936.6 425.6 L940 425.5 L940.5 434.5 L941.7 437.8 L945.4 443.1 L947.2 443.1 L949.4 445.7 L951.3 444.8 L956.2 445.7 L956.5 447.6 L955 448.7 L956.2 449.1 L955.5 450.7 L956.5 450 L959.9 450.8 L961 455 L960 458.1 L962.8 460.8 L962.1 462 L964.4 461 L965.8 462.1 L964.8 464.8 L967.7 466.9 L967.4 467.8 L969.9 468.5 L969.3 470.5 L971.9 472 L970.6 472.5 L971.7 475.2 L973.5 473.8 L973.8 472.2 L972.5 471.4 L974.1 469.1 L973.8 465.5 L975.8 464.5 L974.9 462.8 L976 459.7 L984.9 471.9 L992.4 479.1 L990.8 480.9 L991 484.5 L994.7 490.9 L996.5 492.5 L1006 491.8 L1009.1 496.4 L1014.3 499.4 L1018 499.5 L1021.1 494.6 L1021 489.9 L1016.9 484.3 L1015.4 479.6 L1014.1 462.6 L1015.2 462 L1013.5 456.3 L1022.3 449.3 L1041.2 438.3 L1050.8 437.1 L1050.2 426.9 L1049.4 422.6 L1048.3 421.7 L1025.1 421.7 L1005.7 415.6 L995.1 403.7 L995.1 397.3 L991.2 390.4 L988.9 392.3 L987.1 392.6 L986.8 391.2 L986.1 373 L987.2 368.7 L995.9 357.8 L1003.8 340.4 L1013.7 331.6 L1018.6 330.3 L1041.3 344.6 L1044.3 344.7 L1047.3 343.2 L1045.1 334.8 L1047.6 327.4 L1049.8 324.6 L1048.2 315.5 L1049.4 309.3 L1049.3 254.2 L1043.1 239.1 L1042.1 225.6 L1037.1 221.4 L1031.2 205.7 L1025.2 198.1 L1025.7 180.7 L1012.2 137.7 L1012.7 136.7 L1010.9 134.4 L1009.1 134.8 L1005.5 132 L1001.8 133.1 L989 130 L981.4 131.2 L978.2 132.8 L970.6 131.6 L962.6 133.6 L956.6 130.5 L952.1 130.7 L945.2 126.5 L932.3 121.2 L927.2 121 L921.4 122.1 L920.4 123.6 L916.5 122.9 L912.3 124.8 L905.5 124 L901.4 126.1 L895 126.4 L890.4 131.6 L890.8 135.7 L887.9 140 L884.4 139.7 L882.9 142.2 L872.8 146.3 L869.4 146.3 L867.4 147.6 L859.8 147 L855.8 148.7 L853.2 151.7 L850.3 152.6 L848.6 154.7 L848.1 158.4 L842.5 162.2 L842 166.5 L836.7 169.5 L837.2 173.3 L836.3 174.9 L830.3 177.7 L830.7 178.8 L828.1 178.9 L828.9 181.1 L827.1 184.4 L825.6 184.5 L824.2 182.9 L821.5 184.8 L819.4 184.2 L816.3 192.6 L811.3 194 L809.8 195.6 L809.1 194.2 L806.5 196.1 L805.9 194.4 L802.1 198.5 L798.1 200.2 L798.3 202 L794 202.6 L794.7 204.7 L793.5 204.4 L790.8 206.7 L791.2 209.7 L789.5 210.2 L788.2 208.7 L785.8 213.3 L779.1 245 L771.4 248.6 L762.9 256.2 L759.6 262.8 L756.2 266.3 L749.6 266.1 L735.7 270.5 L733.2 272.2 L728.1 273 L728.5 281 L726.3 288.6 L712.6 324.2 L724 336.8 L724.8 342.8 L723.8 346.8 L723 347.7 L716.5 347.3 L716.9 348.5 L711.8 352.7 L709.2 358.2 L706.5 359.3 L703.2 364.5 L702 365.3 L698.1 364.3 L694.3 368 L695.5 371.4 L691.5 375 L691.9 384 L685.6 400.9 L685.1 406.9 L677 414 L674.8 418.3 L670.7 422.4 L671.8 427.8 L676.8 426.6 L683.1 427.3 L683.3 435.9 L687.1 441.8 L673.5 457.6 L683.2 465.6 L685.3 465 L689.3 457.5 L693.4 455.5 L697.2 449.3 L700 448.8 L704.6 444.8 L710.5 443.5 L713 441.6 L716.9 442.4 L724.4 437.3 L728.4 439.7 L734.7 440.5 L736 444.9 L738.4 444.9 L737.8 442.1 L739.3 439.1 L746.9 432.4 L748.1 428.3 L750.8 427.3 L752 428.1 L753.4 426.2 L761.7 426.5 L758.6 424.1 L760.5 421.7 L760.5 418.4 L756.6 413.9 L757.6 412.6 L760.7 411.7 L762.9 409.4 L764.8 409.8 L767.3 404.5 L768.8 403.6 L771.5 404.6 L772 402.8 L776.7 399.5 L777.9 400.4 L780 398.6 L783.2 401 L783 397.3 L784 395.8 L787.5 399.2 L796.8 399.3 L797 401.3 L803.6 395.7 L805.1 395.4 L808.2 397.6 L812.2 396.6 L814.3 393.9 L814.8 390.9 L817.4 390 L818.1 388.4 L819.8 387.8 L821.3 390 L825.8 389.5 L827.4 390.7 L828.1 389.2 L833.8 387.6 L837.8 384.3 L839.8 386.1 L839 387 L842.3 393.1 L847.2 396.5 L848.9 395.6 L850.4 398.1 L853.4 397.5 L857 399.6 L860.2 399.8 L862.4 402.6 L865.2 401.5 L868.7 404.4 L868.4 406.9 L871.8 404.3 L874.2 404.1 L872.7 402.5 L874.2 401.1 L883.2 405.9 L886.4 406.2 L890.3 403.3 L892 403.4 L895.4 406.2","labels":{"desktop":[899.7,280.5],"pin":[702.1,425.9],"phone":[875,317],"country":[899.3,280.5]}}}
  };
  const lonLat = (lon, lat) => [52.5 * lon - 630, 805 - (33.92 + lat) * 58];
  // The three Pins of the desktop and country views: [longitude, latitude]. The last one has the halo.
  const PINS_1901 = [[24.9, -28.5], [30.1, -28.7], [26.6, -27.9]];
  // A view is a viewBox, as in VIEWS. `places` hold [name, longitude, latitude, anchor]. `pins` and `selected` hold [longitude, latitude]. `selected` is the Pin of the popup board.
  const CONTESTED_VIEWS = {
    desktop: {
      box: [330, 110, 900, 562.5], width: 1440, height: 900,
      ocean: [['INDIAN OCEAN', 1130, 640]],
      places: [['Durban', 31.02, -29.86, 'start'], ['Pietermaritzburg', 30.38, -29.6, 'start'], ['Bloemfontein', 26.2, -29.12, 'start'], ['Kimberley', 24.76, -28.74, 'end'], ['Johannesburg', 28.05, -26.2, 'end'], ['Pretoria', 28.19, -25.75, 'start']],
      pins: PINS_1901
    },
    pin: {
      box: [292.7, 405, 654.5, 409.1], width: 1440, height: 900,
      ocean: [],
      places: [['Kimberley', 24.76, -28.74, 'end'], ['Maseru', 27.48, -29.31, 'start']],
      pins: [[24.9, -28.5], [28.6, -28.2], [25.8, -30.2]],
      selected: [26.2, -29.12]
    },
    phone: {
      box: [745, 225, 280, 603], width: 392, height: 844,
      ocean: [],
      places: [['Johannesburg', 28.05, -26.2, 'end'], ['Pretoria', 28.19, -25.75, 'start'], ['Bloemfontein', 26.2, -29.12, 'start']],
      pins: [[29.2, -27.0]]
    },
    // The districts boards (M4.6.1). `country` is the whole country at about zoom 5, as the default Map board draws it. `districts-phone` is zoom 6: 392px show 226.1 units.
    // The label points of both views are in CONTESTED_SHAPES. Where the pole of a polity is under a district name, the point is the free spot with the most room.
    country: {
      box: [-289, 89, 1600, 1000], width: 1440, height: 900,
      ocean: [['ATLANTIC', 200, 690], ['OCEAN', 200, 707], ['INDIAN OCEAN', 1150, 760]],
      places: [['Cape Town', 18.42, -33.92, 'end'], ['Durban', 31.02, -29.86, 'start'], ['Kimberley', 24.76, -28.74, 'end'], ['Johannesburg', 28.05, -26.2, 'end'], ['Pretoria', 28.19, -25.75, 'start']],
      pins: PINS_1901
    },
    'districts-phone': {
      box: [615, 400, 226.1, 486.8], width: 392, height: 844,
      ocean: [],
      places: [['Kimberley', 24.76, -28.74, 'end']],
      pins: [[26.0, -30.2]]
    }
  };
  // The 15 districts of 1901 (BND-05, BND-11), drawn by hand in [longitude, latitude]. They are a drawing, not data: M4.6.2 finds the list.
  // `line` holds the edges that the district owns, as chains of points. A chain may cross the polity border or the coast. The drawing clips it to the `polity`.
  // An edge that two districts share belongs to one of them. `at` is the point of the name. A district with `low` confidence has a dashed line.
  const DISTRICTS_1901 = [
    { name: 'Cape District', polity: 'cape-colony', at: [18.2, -33.65], line: [[[17.4, -32.9], [18.8, -32.9], [18.9, -34], [18.8, -35.3], [17.4, -35.3], [17.4, -32.9]]] },
    { name: 'Stellenbosch', polity: 'cape-colony', at: [19.1, -33.75], line: [[[18.8, -32.9], [20.2, -32.8], [20.3, -34], [20.2, -35.3], [18.8, -35.3]]] },
    { name: 'Swellendam', polity: 'cape-colony', at: [20.5, -33.8], line: [[[20.2, -32.8], [22.6, -32.9], [22.8, -34], [22.6, -35.3], [20.2, -35.3]]] },
    { name: 'Graaff-Reinet', polity: 'cape-colony', at: [24.53, -32.25], line: [[[22.6, -32.9], [22, -31.3], [26.8, -31.3], [27.2, -32.6], [25.2, -33.8], [22.8, -34]]] },
    { name: 'Weenen', polity: 'colony-of-natal', low: true, at: [29.75, -28.95], line: [[[28.8, -28.2], [30.6, -28.2], [30.6, -29.4], [28.8, -29.4], [28.8, -28.2]]] },
    { name: 'Pietermaritzburg', polity: 'colony-of-natal', low: true, at: [30, -29.9], line: [[[30.6, -29.4], [30.9, -29.7], [30.3, -30.5], [28.8, -30.8], [28.8, -29.4]]] },
    { name: 'Durban', polity: 'colony-of-natal', low: true, at: [31, -29.9], line: [[[30.6, -29.4], [32.2, -28.6], [32.2, -31.2], [30.3, -30.5]]] },
    { name: 'Winburg', polity: 'orange-free-state-republic', low: true, at: [27, -28.5], line: [[[26.5, -26.4], [28, -26.4], [28, -29], [26.5, -29], [26.5, -26.4]]] },
    { name: 'Bloemfontein', polity: 'orange-free-state-republic', low: true, at: [26.2, -29.12], line: [[[26.5, -29], [26.9, -29.9], [24.5, -29.9], [24.5, -27], [26.5, -26.4]]] },
    { name: 'Smithfield', polity: 'orange-free-state-republic', low: true, at: [26.55, -30.5], line: [[[26.9, -29.9], [27.4, -31.2], [24.5, -31.2], [24.5, -29.9]]] },
    { name: 'Harrismith', polity: 'orange-free-state-republic', low: true, at: [28.8, -28.5], line: [[[28, -26.4], [30, -26.4], [30, -29], [28.6, -30], [28, -29]]] },
    { name: 'Zoutpansberg', polity: 'south-african-republic', low: true, at: [29.5, -22.9], line: [[[26, -22], [32, -22], [32, -24], [28.9, -24], [26, -24], [26, -22]]] },
    { name: 'Lydenburg', polity: 'south-african-republic', low: true, at: [30.45, -25.1], line: [[[32, -24], [32, -26], [28.9, -26], [28.9, -24]]] },
    { name: 'Rustenburg', polity: 'south-african-republic', low: true, at: [27.25, -25.67], line: [[[28.9, -26], [26, -26], [26, -24]]] },
    { name: 'Potchefstroom', polity: 'south-african-republic', low: true, at: [27.1, -26.7], line: [[[28.9, -26], [28.9, -28], [26, -28], [26, -26]]] }
  ];
  // The zoom from which a district name shows: `map.district-label.zoom-min`. The desktop view of 1.6px a unit is zoom 5.9.
  const DISTRICT_NAME_ZOOM = 6;
  // A point of a contested view, in px of its board.
  const toBoard = (form, lon, lat) => {
    const { box, height, width } = CONTESTED_VIEWS[form];
    const [x, y] = lonLat(lon, lat);
    return { x: Math.round((x - box[0]) / box[2] * width), y: Math.round((y - box[1]) / box[3] * height) };
  };
  // `districts` draws the district lines under the polity borders and, from zoom 6, the names (M4.6.1). Without it the map is the one of the other contested boards.
  const contestedSvg = (form, { districts = false } = {}) => {
    const view = CONTESTED_VIEWS[form];
    const { areas, pols } = CONTESTED_SHAPES;
    const { areaName, dot, filters, landHalo, marks, nameLines, pin, text, u } = mapParts(form, view, lonLat);
    const drawnAreas = areas.filter(area => area[form]);
    const polity = (id, token) => `<path d="${pols[id].fill}" style="fill: var(--map-polity-${token})"></path>`;
    const ring = ([lon, lat]) => { const [x, y] = lonLat(lon, lat); return `<circle cx="${x}" cy="${y}" r="${16 * u}" fill="none" stroke="#264F29" stroke-width="2.5" vector-effect="non-scaling-stroke"></circle><circle cx="${x}" cy="${y}" r="${20.5 * u}" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2" vector-effect="non-scaling-stroke"></circle>`; };
    // A polity label: its lines, centred on the label point. `second` is the contested note under the name.
    const polityName = (id, lines, second) => {
      const at = pols[id].labels[form];
      if (!at) return '';
      const spacing = `font-weight="600" ${landHalo}; fill: var(--map-polity-label-colour); letter-spacing: ${1.8 * u}px"`;
      const names = lines.map((line, index) => text(line, at[0], at[1] + (index - (lines.length - 1 + (second ? 1 : 0)) / 2) * 14 * u, 12, spacing)).join('');
      const note = second ? text(second, at[0], at[1] + (lines.length - (lines.length + 1) / 2 + 0.5) * 14 * u + 2 * u, 11, `font-style="italic" ${landHalo}; fill: var(--map-contested-label-colour)"`) : '';
      return names + note;
    };
    const polityNames = [['cape-colony', ['CAPE COLONY', '(BRITISH)']], ['colony-of-natal', ['COLONY OF', 'NATAL']], ['lesotho', ['BASUTOLAND']], ['eswatini', ['SWAZILAND']], ['orange-free-state-republic', ['ORANGE FREE STATE'], 'contested · Orange River Colony'], ['south-african-republic', ['SOUTH AFRICAN REPUBLIC'], 'contested · Transvaal Colony']];
    // The lines of each polity's districts, clipped to the polity: none lies on the coast or on a border. The border of the polity is drawn over them.
    const districtPolities = [...new Set(DISTRICTS_1901.map(district => district.polity))];
    const chain = points => `M${points.map(([lon, lat]) => lonLat(lon, lat).map(n => Math.round(n * 10) / 10).join(' ')).join(' L')}`;
    const districtClips = districts ? districtPolities.map(id => `<clipPath id="districtClip-${id}" clip-path="url(#contestedLandClip)"><path d="${pols[id].fill}"></path></clipPath>`).join('') : '';
    // On the districts board, no line goes into the sea. The land clip cuts each district line, border and area line at the coast.
    const onLand = markup => districts ? `<g clip-path="url(#contestedLandClip)">${markup}</g>` : markup;
    const districtLines = districts ? districtPolities.map(id => `<g clip-path="url(#districtClip-${id})" fill="none" stroke-width="0.8" stroke-linejoin="round" style="stroke: var(--map-district-colour)">${DISTRICTS_1901.filter(district => district.polity === id).map(district => `<path d="${district.line.map(chain).join(' ')}" ${district.low ? 'stroke-dasharray="4 2.6" ' : ''}vector-effect="non-scaling-stroke"></path>`).join('')}</g>`).join('') : '';
    // A district name shows at zoom 6 or more, if it lies in the view and touches no other label. A box is in px of the board, 4px wider on each side than its text.
    // The width of a letter, in px:
    // polity name 9.2, polity note 5.2, area name 8.7, place 6.4, ocean name 12.5, district name 6.2.
    const districtNames = () => {
      const box = (x, y, width, height) => { const a = (x - view.box[0]) / u; const b = (y - view.box[1]) / u; return [a - width / 2 - 4, b - height / 2 - 4, a + width / 2 + 4, b + height / 2 + 4]; };
      const taken = [
        ...view.ocean.map(([label, x, y]) => box(x, y, label.length * 12.5, 13)),
        ...view.places.map(([name, lon, lat, anchor]) => { const [x, y] = lonLat(lon, lat); const width = name.length * 6.4; return box(x + (anchor === 'end' ? -8 - width / 2 : 8 + width / 2) * u, y + ((anchor === 'end' ? -6 : 14) - 4) * u, width, 14); }),
        ...polityNames.flatMap(([id, lines, second]) => { const at = pols[id].labels[form]; return at ? [box(at[0], at[1], Math.max(...lines.map(line => line.length * 9.2), second ? second.length * 5.2 : 0), (lines.length + (second ? 1 : 0)) * 14)] : []; }),
        ...drawnAreas.flatMap(area => (area[form] ?? []).map(([x, y]) => { const lines = nameLines(area.name); return box(x, y, Math.max(...lines.map(line => line.length * 8.7)), lines.length * 13); }))
      ];
      const touches = other => taken.some(known => other[0] < known[2] && known[0] < other[2] && other[1] < known[3] && known[1] < other[3]);
      const inside = other => other[0] >= 0 && other[1] >= 0 && other[2] <= view.width && other[3] <= view.height;

      return DISTRICTS_1901.map(district => {
        const [x, y] = lonLat(...district.at);
        const own = box(x, y, district.name.length * 6.2, 13);
        if (!inside(own) || touches(own)) return '';
        taken.push(own);
        return text(district.name, x, y + 4 * u, 11, `font-weight="600" ${landHalo}; fill: var(--map-district-label-colour)"`);
      }).join('');
    };
    const zoom = 5.9 + Math.log2(view.width / view.box[2] / 1.6);
    const hatched = ['orange-free-state-republic', 'south-african-republic'];
    const landPath = `${LAND} L1202 -90 L63 -90 Z`;
    const selected = view.selected ? `${pin(view.selected)}${ring(view.selected)}` : '';

    return `<svg viewBox="${view.box.join(' ')}" width="${view.width}" height="${view.height}" style="position: absolute; left: 0; top: 0; display: block" role="img" aria-label="Map of South Africa on 14 June 1901: the Cape Colony, Natal, Basutoland and Swaziland, the Orange Free State and the South African Republic as contested claims, and the approximate areas of African polities">
      <defs>
        <clipPath id="contestedLandClip"><path d="${landPath}"></path></clipPath>
        ${filters('contested')}
        <pattern id="contestedHatch" patternUnits="userSpaceOnUse" width="${9 * u}" height="${9 * u}" patternTransform="rotate(45)"><rect width="${3 * u}" height="${9 * u}" fill-opacity="0.34" style="fill: var(--map-hatch-colour)"></rect></pattern>${districtClips}
      </defs>
      <rect x="-400" y="-100" width="2000" height="1300" fill="#C9D5D2"></rect>
      <path d="${landPath}" fill="#E9EBE2"></path>
      <g clip-path="url(#contestedLandClip)">
        ${drawnAreas.map(area => `<path d="${area.fill}" style="fill: var(--map-area-fill)"></path>`).join('')}
        ${polity('cape-colony', 'cape-colony')}${polity('colony-of-natal', 'colony-of-natal')}${polity('lesotho', 'lesotho')}${polity('eswatini', 'eswatini')}${polity('orange-free-state-republic', 'orange-free-state-republic')}${polity('south-african-republic', 'south-african-republic')}
        <g fill="url(#contestedHatch)">${hatched.map(id => `<path d="${pols[id].fill}"></path>`).join('')}</g>
        <rect x="-289" y="-100" width="1600" height="1200" filter="url(#contestedTexture)" style="mix-blend-mode: multiply" opacity="0.3"></rect>
      </g>
      <path d="${LAND}" fill="none" stroke="#7E9A98" stroke-width="0.9" stroke-linejoin="round" vector-effect="non-scaling-stroke"></path>${districtLines}${onLand(`
      <g fill="none" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke: var(--map-border-colour)">${Object.values(pols).map(shape => `<path d="${shape.line}" vector-effect="non-scaling-stroke"></path>`).join('')}</g>
      ${drawnAreas.map(area => `<path d="${area.line}" ${dot}></path>`).join('')}`)}
      <g font-family="Public Sans, sans-serif" data-own="drawing">${drawnAreas.map(areaName).join('')}</g>
      <g font-family="Public Sans, sans-serif" data-own="drawing">
        ${polityNames.map(names => polityName(...names)).join('\n        ')}${districts && zoom >= DISTRICT_NAME_ZOOM ? districtNames() : ''}
        ${marks('contested', view.selected ?? view.pins[view.pins.length - 1])}
      ${selected}
    </svg>`;
  };

  // The click point in Pretoria: [longitude, latitude].
  const CLICK = [28.1878, -25.7459];
  // A click or tap in Pretoria, where the Republic and the Colony both hold the point (MAP-07). The rows follow BND-04 step 7 of the Spec #1757.
  const contested = {
    chain: [{ name: 'South African Republic', type: 'Republic · contested claim' }, { name: 'Transvaal Colony', type: 'Colony · contested claim' }],
    legend: areaLegend,
    point: { latitude: CLICK[1], longitude: CLICK[0] },
    // The click point of the desktop view, in px of the board.
    pointAt: toBoard('desktop', ...CLICK),
    // The Pin of the popup board, in px of the `pin` view, and the rows of its popup (step 8).
    pinAt: toBoard('pin', ...CONTESTED_VIEWS.pin.selected),
    pinChain: [
      { days: '1 January 1899 – 23 May 1900', name: 'Orange Free State', type: 'Republic' },
      { days: '24 May 1900 – 30 May 1902', name: 'Orange Free State', type: 'Republic · contested claim' },
      { days: '24 May 1900 – 30 May 1902', name: 'Orange River Colony', type: 'Colony · contested claim' },
      { days: '31 May 1902 – 31 December 1905', name: 'Orange River Colony', type: 'Colony' }
    ],
    rows: AFRICAN_ROWS,
    // The rows of the districts board: the Districts row follows Polities (M4.6.1).
    districtRows: [AFRICAN_ROWS[0], DISTRICTS_ROW, AFRICAN_ROWS[1]],
    // The span of the slider: the days of the claims, 24 May 1900 to 30 May 1902, as CONTESTED_DAYS (lib/design/samples.mts). `validTo` is exclusive.
    days: [{ validFrom: 90723, validTo: 91460 }],
    svg: contestedSvg
  };

  // The header of a People or Person page: the back link, and the account look. A board without the bundle draws none.
  const pageHeader = (backHref, backLabel, avatar = (h, K) => h(K.Avatar, { initial: 'R' })) => {
    const { KinScape: K, React } = window;

    return React && K ? React.createElement(K.PageHeader, { avatar: avatar(React.createElement, K), backHref, backLabel }) : null;
  };

  // The heading of a page with one line under it. A line with the role `status` is read again when it changes.
  const pageHeading = (title, line, role) => window.React && window.KinScape ? mount(`<div style="display: flex; flex-direction: column; gap: var(--space-gap-2xs)">${TEXT('h1', 'h1', title)}<x-import component-from-global-scope="KinScape.Text" variant="small" as="p"${role ? ` role="${role}"` : ''}>${line}</x-import></div>`) : null;

  // The People page while its people load, on a computer or on a `phone`. A computer holds the heading in a row.
  const peopleLoading = phone => {
    const { KinScape: K, React } = window;
    const heading = TEXT('h1', 'h1', 'People');

    return React && K ? React.createElement('div', { 'data-own': 'frame', style: css(`width: ${phone ? 392 : 1440}px; height: ${phone ? 844 : 900}px; position: relative; overflow: hidden; background: var(${phone ? '--surface' : '--surface-2'}); font-family: var(--font-body); color: var(--ink)`) },
      React.createElement(K.ColumnLayout, { column: 'list', header: pageHeader(phone ? 'Map-phone.dc.html' : 'Map.dc.html', 'Map', () => undefined) }, mount([
        phone ? heading : `<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-gap-l)">${heading}</div>`,
        '<div style="display: flex; justify-content: center; padding-top: var(--space-inset-5xl)"><x-import component-from-global-scope="KinScape.NoticeCard" size="large" icon="people" title="Loading people">Your Tree is on its way.</x-import></div>'
      ].join('')))) : null;
  };

  // The people of the sample Tree, by surname and then by given names. Each date is a short text: "c. 1856".
  const TREE = [
    { born: '1832', died: '1899', givenNames: 'Hendrik Willem', id: 'botha-hendrik', surname: 'Botha', variants: ['Bota'] },
    { born: 'c. 1835', died: '1901', givenNames: 'Susanna', id: 'botha-susanna', maidenName: 'Fourie', surname: 'Botha' },
    { born: '1878', died: '1951', givenNames: 'Hendrik Willem', id: 'dutoit-hendrik', surname: 'du Toit' },
    { born: 'c. 1856', died: '1930', givenNames: 'Maria Magdalena', id: 'dutoit-maria', maidenName: 'Rossouw', surname: 'du Toit', variants: ['Du Toit', 'Dutoit', 'Du Tois'] },
    { born: '1881', died: '1948', givenNames: 'Susanna', id: 'dutoit-susanna', surname: 'du Toit' },
    { born: 'bef. 1840', deceased: true, died: '', givenNames: 'Pieter', id: 'fourie-pieter', surname: 'Fourie', variants: ['Fouri'] },
    { born: '1858', died: '1933', givenNames: 'Maria Elizabeth', id: 'foury-maria', surname: 'Foury', variants: ['Fourie'] },
    { born: '1871', died: '1948', givenNames: 'Anna Catharina', id: 'leroux-anna', surname: 'le Roux', variants: ['Leroux', 'Le Rous'] },
    { born: '1868', died: 'aft. 1920', givenNames: 'Cornelis Johannes', id: 'nel-cornelis', surname: 'Nel', variants: ['Nell'] },
    { born: 'c. 1828', died: '1901', givenNames: 'Johanna Petronella', id: 'nel-johanna', surname: 'Nel' },
    { born: '1822', died: '1889', givenNames: 'Jacobus', id: 'rossouw-jacobus', surname: 'Rossouw' },
    { born: '1845', died: '1910', givenNames: 'Gerrit', id: 'vanwyk-gerrit', surname: 'van Wyk', variants: ['Van Wijk', 'Vanwyk'] },
    { born: '1819', died: '1890', givenNames: 'Cornelis', id: 'visser-cornelis', surname: 'Visser' }
  ];
  const LEADS = { 'aft.': 'After', 'bef.': 'Before', 'c.': 'About' };
  // The words of a short date: "About 1856". An empty date has none.
  const shortReading = short => {
    const [lead, year] = short.split(' ');

    return year ? `${LEADS[lead]} ${year}` : short && `In ${short}`;
  };
  // A person of the Tree with the props that a row component takes.
  const personRow = person => ({ ...person, bornReading: shortReading(person.born), deceased: person.deceased === true, diedReading: shortReading(person.died) });
  // The rows of the people whose names match the query. A person that only a spelling variant finds has it as `matchedVariant`.
  const personRows = (query, people = TREE) => {
    const text = query.trim().toLowerCase();
    const has = name => name.toLowerCase().includes(text);

    return people.flatMap(person => {
      const { givenNames, maidenName = '', surname, variants = [] } = person;

      if ([`${givenNames} ${surname}`, `${surname}, ${givenNames}`, maidenName].some(has)) return [personRow(person)];

      const matchedVariant = variants.find(has);

      return matchedVariant ? [{ ...personRow(person), matchedVariant }] : [];
    });
  };
  // The bindings of a people filter: a board keeps the text in `state.query`.
  const personFilter = board => {
    const { query } = board.state;

    return {
      noMatchActions: [{ label: 'Clear the filter', onClick: () => board.setState({ query: '' }) }],
      noMatchTitle: `No one matches “${query.trim()}”`,
      onQuery: event => board.setState({ query: event.target.value }),
      query
    };
  };
  // The line under the heading of the People page.
  const peopleCount = (query, shown) => query.trim() ? `${shown} of ${TREE.length} people match` : `${TREE.length} people in this Tree, by surname`;

  // Puts a node from renderVals between the plain elements of a board: <x-import component-from-global-scope="KinScapeBoard.Slot" children="{{node}}">.
  const Slot = ({ children }) => children;

  // The hero of the sign-in page. Its pane is `desktop` with the copy and the caption, or `phone` with the map alone.
  const SIGN_IN_HERO = {
    desktop: `    <svg viewBox="180 40 1000 880" preserveAspectRatio="xMidYMid meet" style="position: absolute; inset: 0; width: 100%; height: 100%" aria-hidden="true">
      <defs>
        <clipPath id="landClipL"><path d="M63 0 L89 60 L126 114 L131 147 L136 210 L150 270 L163 348 L165 369 L173 408 L194 444 L220 474 L234 488 L256 525 L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 L814 765 L835 751 L866 726 L892 699 L921 668 L945 645 L955 635 L969 614 L987 582 L999 562 L1018 534 L1037 507 L1052 498 L1071 473 L1082 426 L1097 382 L1098 348 L1082 328 L1102 294 L1144 270 L1197 246 L1228 210 L1234 150 L1228 96 L1218 54 L1202 0 L1202 -90 L63 -90 Z"></path></clipPath>
        <filter id="hsL" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="5" seed="11"></feTurbulence>
          <feDiffuseLighting surfaceScale="4" diffuseConstant="1.1" style="lighting-color: var(--white)"><feDistantLight azimuth="315" elevation="38"></feDistantLight></feDiffuseLighting>
        </filter>
        <filter id="haloL" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"></feGaussianBlur></filter>
      </defs>
      <path d="M63 0 L89 60 L126 114 L131 147 L136 210 L150 270 L163 348 L165 369 L173 408 L194 444 L220 474 L234 488 L256 525 L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 L814 765 L835 751 L866 726 L892 699 L921 668 L945 645 L955 635 L969 614 L987 582 L999 562 L1018 534 L1037 507 L1052 498 L1071 473 L1082 426 L1097 382 L1098 348 L1082 328 L1102 294 L1144 270 L1197 246 L1228 210 L1234 150 L1228 96 L1218 54 L1202 0 L1202 -90 L63 -90 Z" style="fill: var(--map-land)"></path>
      <g clip-path="url(#landClipL)"><rect x="0" y="-100" width="1300" height="1000" filter="url(#hsL)" style="mix-blend-mode: multiply" opacity="0.28"></rect></g>
      <g fill="none" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" stroke-width="1.4" style="stroke: var(--map-river-colour)">
        <path d="M887 516 L877 546 L861 576 L835 600 L798 603 L772 611 L733 600 L706 608 L665 575 L634 547 L625 514 L598 534 L564 550 L525 504 L486 477 L438 486 L420 474 L399 486 L368 507 L325 504 L283 495 L234 488"></path>
        <path d="M950 369 L929 381 L905 387 L872 378 L836 370 L808 381 L770 389 L714 429 L691 445 L662 483 L625 514"></path>
        <path d="M703 684 L715 701 L735 732 L761 756 L794 779"></path>
        <path d="M887 495 L913 492 L935 495 L966 501 L992 510 L1020 523"></path>
        <path d="M756 255 L788 216 L824 174 L856 126 L892 102 L940 99 L1013 115 L1061 150 L1082 198 L1108 240 L1133 282"></path>
      </g>
      <g fill="none" stroke-opacity="0.42" stroke-linejoin="round" stroke-width="1" vector-effect="non-scaling-stroke" style="stroke: var(--map-border-colour)">
        <path d="M790 552 L811 531 L840 501 L872 484 L898 504 L916 534 L903 567 L877 594 L840 611 L808 600 L788 582 Z"></path>
        <path d="M1048 327 L1018 313 L998 324 L987 354 L990 378 L1005 402 L1024 408 L1050 408 L1057 378 L1050 348 Z"></path>
        <path d="M634 547 L684 500 L694 472 L691 445 L714 429 L770 389 L808 381 L836 370 L872 378 L905 387 L911 408 L900 450 L890 486 L872 484 L840 501 L811 531 L790 552 L788 582 L798 603 L772 611 L733 600 L706 608 L665 575 Z"></path>
        <path d="M691 445 L714 429 L770 389 L808 381 L836 370 L872 378 L905 387 L911 408 L935 438 L961 456 L987 447 L1005 402 L990 378 L987 354 L998 324 L1018 313 L1048 327 L1049 294 L1047 240 L1026 180 L1013 115 L940 99 L892 102 L856 126 L824 174 L788 216 L756 255 L714 312 L703 366 L690 414 Z"></path>
        <path d="M911 408 L935 438 L961 456 L987 447 L1005 402 L1024 408 L1050 408 L1057 381 L1097 382 M955 635 L924 594 L903 567"></path>
        <path d="M420 474 L420 256 L441 306 L456 383 L515 372 L567 330 L620 306 L672 318 L714 312" stroke-dasharray="5 4"></path>
      </g>
      <circle cx="640" cy="693" r="30" opacity="0.22" filter="url(#haloL)" style="fill: var(--pin)"></circle>
      <rect x="633" y="686" width="14" height="14" rx="2" stroke-width="2.5" vector-effect="non-scaling-stroke" style="fill: var(--pin); stroke: var(--white)"></rect>
      <text x="656" y="690" font-size="14" font-weight="600" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" style="font-family: var(--font-body); fill: var(--ink); stroke: var(--map-land)">Farm Rietfontein</text>
      <text x="656" y="707" font-size="12" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" style="font-family: var(--font-mono); fill: var(--map-muted-label); stroke: var(--map-land)">FROM 1872 TO 1910</text>
    </svg>

    <div style="position: relative; padding: var(--space-inset-3xl) var(--space-inset-3xl); display: flex; flex-direction: column; gap: var(--space-gap-m); max-width: var(--layout-sign-in-copy)">
      <h2 class="display" style="margin: 0; color: var(--ink)">Borders move.<br>Places don't.</h2>
      <p class="body" style="margin: 0; color: var(--ink-2); max-width: var(--layout-sign-in-tagline)">South Africa as it was on any date from 1652 to today, with your family where they were.</p>
    </div>
    <div class="mono-caption" style="position: absolute; left: var(--space-inset-3xl); bottom: var(--space-inset-2xl); display: flex; gap: var(--space-gap-xs); align-items: center; color: var(--ink-2)">
      <span data-own="drawing" style="display: inline-block; width: 24px; height: 0; border-top: 1px solid var(--map-border-colour)"></span>
      <span>Map date 1901-01-01 · borders as recorded</span>
      <span data-own="drawing" style="display: inline-block; width: 24px; height: 0; border-top: 1px dashed var(--map-border-colour); margin-left: var(--space-gap-xs)"></span>
      <span>approximate</span>
    </div>`,
    phone: `    <svg viewBox="126 0 1044 890" preserveAspectRatio="xMidYMin meet" style="position: absolute; inset: 0; width: 100%; height: 100%" aria-hidden="true">
      <path d="M63 0 L89 60 L126 114 L131 147 L136 210 L150 270 L163 348 L165 369 L173 408 L194 444 L220 474 L234 488 L256 525 L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 L814 765 L835 751 L866 726 L892 699 L921 668 L945 645 L955 635 L969 614 L987 582 L999 562 L1018 534 L1037 507 L1052 498 L1071 473 L1082 426 L1097 382 L1098 348 L1082 328 L1102 294 L1144 270 L1197 246 L1228 210 L1234 150 L1228 96 L1218 54 L1202 0 L1202 -90 L63 -90 Z" style="fill: var(--map-land)"></path>
      <g fill="none" stroke-width="1.2" vector-effect="non-scaling-stroke" stroke-linejoin="round" style="stroke: var(--map-river-colour)">
        <path d="M887 516 L877 546 L861 576 L835 600 L798 603 L772 611 L733 600 L706 608 L665 575 L634 547 L625 514 L598 534 L564 550 L525 504 L486 477 L438 486 L420 474 L399 486 L368 507 L325 504 L283 495 L234 488"></path>
        <path d="M950 369 L929 381 L905 387 L872 378 L836 370 L808 381 L770 389 L714 429 L691 445 L662 483 L625 514"></path>
        <path d="M756 255 L788 216 L824 174 L856 126 L892 102 L940 99 L1013 115 L1061 150 L1082 198 L1108 240 L1133 282"></path>
      </g>
      <g fill="none" stroke-opacity="0.42" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="round" style="stroke: var(--map-border-colour)">
        <path d="M634 547 L684 500 L694 472 L691 445 L714 429 L770 389 L808 381 L836 370 L872 378 L905 387 L911 408 L900 450 L890 486 L872 484 L840 501 L811 531 L790 552 L788 582 L798 603 L772 611 L733 600 L706 608 L665 575 Z"></path>
        <path d="M691 445 L714 429 L770 389 L808 381 L836 370 L872 378 L905 387 L911 408 L935 438 L961 456 L987 447 L1005 402 L990 378 L987 354 L998 324 L1018 313 L1048 327 L1049 294 L1047 240 L1026 180 L1013 115 L940 99 L892 102 L856 126 L824 174 L788 216 L756 255 L714 312 L703 366 L690 414 Z"></path>
        <path d="M790 552 L811 531 L840 501 L872 484 L898 504 L916 534 L903 567 L877 594 L840 611 L808 600 L788 582 Z"></path>
        <path d="M911 408 L935 438 L961 456 L987 447 L1005 402 L1024 408 L1050 408 L1057 381 L1097 382 M955 635 L924 594 L903 567"></path>
      </g>
      <rect x="624" y="677" width="32" height="32" rx="4.5" stroke-width="2.5" vector-effect="non-scaling-stroke" style="fill: var(--pin); stroke: var(--white)"></rect>
    </svg>`
  };
  // The fields of the sign-in form in each state. `mark` and `helper` are the look of a refused try.
  const SIGN_IN_FIELDS = {
    default: { password: 'example-password' },
    error: { alert: "That email and password don't match. Check them and try again.", email: 'researcher@example.com', helper: 'Password cleared after a failed attempt.', mark: 'error', password: '' },
    unavailable: { alert: "KinScape can't sign you in right now. Try again in a few minutes.", email: 'researcher@example.com', password: 'example-password' }
  };
  const signInHero = pane => window.React.createElement('div', { style: { display: 'contents', fontFamily: 'var(--font-body)' }, dangerouslySetInnerHTML: { __html: SIGN_IN_HERO[pane] } });
  const signInField = props => window.React.createElement(window.KinScape.TextField, { size: 'l', ...props });
  // The bindings of a sign-in board.
  const signIn = (pane, state = 'default') => {
    const { alert, email, helper, mark, password } = SIGN_IN_FIELDS[state];

    if (!window.React || !window.KinScape) return {};

    const fields = window.React.createElement(
      window.React.Fragment,
      null,
      signInField({ autocomplete: 'username', ...(email && { defaultValue: email }), label: 'Email', mark, placeholder: 'you@example.com', type: 'email' }),
      signInField({ autocomplete: 'current-password', defaultValue: password, helper, label: 'Password', mark, type: 'password' })
    );
    const intro = mount(`<div style="display: flex; flex-direction: column; gap: var(--space-gap-2xs)"><x-import component-from-global-scope="KinScape.Text" variant="h1" as="h1">Sign in</x-import><p class="body" style="margin: 0; color: var(--ink-3)">Your tree is private. Sign in to open the map.</p></div>${alert ? `<x-import component-from-global-scope="KinScape.Alert" tone="error">${alert}</x-import>` : ''}`);

    return {
      fields,
      hero: signInHero(pane),
      intro,
      // A phone board draws the two in one column.
      phoneFields: window.React.createElement(window.React.Fragment, null, intro, fields),
      submit: window.React.createElement(window.KinScape.Button, { full: true, size: 'l', type: 'submit', variant: 'primary' }, 'Sign in'),
      yes: true
    };
  };

  // The parts that the two map style boards share: the colours, the layers and the notes.
  const PIN_GLYPHS = { birth: 'M17.38 21.8 13.66 16.61Q13.37 16.2 13.08 15.75Q12.8 15.3 12.51 14.77Q12.23 14.24 11.96 13.68L13.03 12.95Q13.48 13.36 13.89 13.78Q14.3 14.2 14.66 14.62Q15.02 15.04 15.3 15.45L19.02 20.63ZM6.66 21.8 5.01 20.63 8.73 15.45Q9.02 15.04 9.38 14.61Q9.73 14.19 10.14 13.77Q10.56 13.36 11 12.95L12.08 13.68Q11.8 14.24 11.52 14.77Q11.24 15.3 10.95 15.75Q10.67 16.2 10.38 16.61ZM11.26 13.1Q10.65 12.99 10.07 12.88Q9.48 12.77 8.95 12.62Q8.42 12.46 7.97 12.3L2 10.13L2.69 8.23L8.66 10.4Q9.14 10.56 9.63 10.79Q10.12 11.01 10.65 11.29Q11.18 11.57 11.69 11.9ZM12 13.8Q11.55 13.8 11.24 13.49Q10.92 13.17 10.92 12.73Q10.92 12.24 11.24 11.95Q11.55 11.65 12 11.65Q12.48 11.65 12.78 11.95Q13.08 12.24 13.08 12.73Q13.08 13.17 12.78 13.49Q12.48 13.8 12 13.8ZM11.36 11.92Q11.18 10.99 11.09 10.18Q11 9.36 11 8.6V2.2H13V8.6Q13 9.33 12.92 10.16Q12.85 10.99 12.64 11.92ZM12.74 13.1 12.31 11.9Q12.83 11.57 13.35 11.29Q13.88 11.01 14.38 10.79Q14.89 10.56 15.34 10.4L21.31 8.23L22 10.13L16.03 12.3Q15.58 12.46 15.05 12.62Q14.52 12.77 13.95 12.88Q13.38 12.99 12.74 13.1Z', residence: 'M6 18V6H18V18Z', marriage: 'M6.84 18.64Q4.63 18.64 3.31 17.24Q2 15.84 2 13.44V10.56Q2 8.16 3.38 6.76Q4.76 5.36 7.07 5.36Q9.03 5.36 10.27 6.44Q11.5 7.53 12.16 9.38H12.27Q12.51 8.49 13.12 7.57Q13.73 6.65 14.75 6Q15.77 5.36 17.16 5.36Q19.37 5.36 20.69 6.76Q22 8.16 22 10.56V13.44Q22 15.84 20.63 17.24Q19.26 18.64 16.93 18.64Q14.97 18.64 13.78 17.56Q12.6 16.47 11.95 14.62H11.83Q11.59 15.47 10.94 16.41Q10.29 17.35 9.28 18Q8.26 18.64 6.84 18.64ZM7.19 16.75Q8.12 16.75 8.82 16.37Q9.52 15.99 10.01 15.37Q10.5 14.76 10.81 14.06Q11.13 13.36 11.25 12.7L10.08 9.67Q9.07 7.25 7.19 7.25Q5.85 7.25 5.01 8.15Q4.18 9.06 4.18 10.56V13.44Q4.18 14.94 5.01 15.85Q5.85 16.75 7.19 16.75ZM16.81 16.75Q18.17 16.75 19 15.85Q19.82 14.94 19.82 13.44V10.56Q19.82 9.06 19 8.15Q18.17 7.25 16.81 7.25Q15.9 7.25 15.19 7.63Q14.48 8.01 13.99 8.63Q13.5 9.24 13.19 9.94Q12.87 10.64 12.75 11.3L13.92 14.33Q14.41 15.52 15.14 16.13Q15.88 16.75 16.81 16.75Z', death: 'M11.01 22V8.64H7.31V6.87H11.01V2H12.99V6.87H16.69V8.64H12.99V22Z' };
  const pinGlyph = event => `<svg viewBox="0 0 24 24" width="16" height="16" fill="#9A3B12" stroke="#FFFFFF" stroke-width="4" vector-effect="non-scaling-stroke" stroke-linejoin="round" paint-order="stroke" aria-hidden="true"><path d="${PIN_GLYPHS[event]}"></path></svg>`;
  const TEXTURE = `<svg width="80" height="36" viewBox="0 0 80 36" aria-hidden="true" style="display: block"><filter id="texture" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="5" seed="11"></feTurbulence><feDiffuseLighting surfaceScale="4" lighting-color="#ffffff" diffuseConstant="1.1"><feDistantLight azimuth="315" elevation="38"></feDistantLight></feDiffuseLighting></filter><rect width="80" height="36" fill="#E9EBE2"></rect><rect width="80" height="36" filter="url(#texture)" style="mix-blend-mode: multiply" opacity="0.3"></rect></svg>`;
  // The id, type, source, properties, requirements, look and look text of each layer, from bottom to top. The last cell lists its Pin glyphs.
  const MAP_LAYERS = [
    ['background', 'background', '—', 'background-color #C9D5D2', 'MAP-02', 'background: #C9D5D2', ''],
    ['land', 'fill', 'Coastline polygon (land only)', 'fill-color #E9EBE2', 'MAP-01, MAP-02', 'background: #E9EBE2; border: 1px solid #D6DAD2', ''],
    ['area-fill', 'fill', 'areas.geojson · onDate', 'fill-color #E5DAD9 · opaque · under the Polity fills', 'BND-10, MAP-05', 'background: var(--map-area-fill)', ''],
    ['polity-fill', 'fill', 'boundaries.geojson · onDate', 'fill-color match polity_id → tint', 'MAP-04, MAP-05, BND-01', 'background: #D3DCC4', ''],
    ['polity-contested', 'fill', 'same · contested == true', 'fill-pattern "hatch-contested" (9 px tile)', 'BND-04', 'background: repeating-linear-gradient(45deg, rgba(139,74,28,0.34) 0 calc(var(--map-hatch-stripe) * 1px), #E3D2B2 calc(var(--map-hatch-stripe) * 1px) calc(var(--map-hatch-period) * 1px))', ''],
    ['land-texture', 'fill', 'Coastline polygon (land only)', 'fill-pattern "land-texture" · fill-opacity map.texture.opacity (0.3)', 'MAP-02', 'background: #E9EBE2; overflow: hidden', ''],
    ['coastline', 'line', 'Coastline line', 'line-color #7E9A98 · line-width 0.9', 'MAP-02', 'background: linear-gradient(to bottom, #E9EBE2 0 50%, #C9D5D2 50%)', ''],
    ['rivers', 'line', 'rivers.geojson', 'line-color #6E99A3 · line-width interpolate zoom 4→1, 9→3', 'MAP-02', 'background: linear-gradient(to bottom, #E9EBE2 0 44%, #6E99A3 44% 53%, #E9EBE2 53%)', ''],
    ['district-line', 'line', 'districts.geojson · onDate · high confidence · none on the coast · off by default', 'line-color #777265 · line-width 0.8', 'MAP-05', 'background: linear-gradient(to bottom, #E9EBE2 0 47%, var(--map-district-colour) 47% 50%, #E9EBE2 50%)', ''],
    ['district-line-approx', 'line', 'districts.geojson · onDate · low confidence · none on the coast · off by default', 'as above · line-dasharray [4, 2.6]', 'BND-05, MAP-05', 'background: repeating-linear-gradient(90deg, var(--map-district-colour) 0 10%, transparent 10% 16%) 0 50% / 100% 5% no-repeat, #E9EBE2', ''],
    ['district-label', 'symbol', 'districts.geojson · label points · onDate · off by default', 'text-font SemiBold · text-size 11 · text-color #3F4A42 · text-halo-width 1.5 · minzoom 6', 'BND-11, MAP-06', 'background: #E9EBE2; font: 600 11px Public Sans, sans-serif; color: var(--map-district-label-colour)', 'Graaff-Reinet'],
    ['area-line', 'line', 'Area edges · onDate · none on the coast', 'line-color #806377 · line-width 2 · line-dasharray [0, 2.5] · line-cap round', 'BND-10, NFR-06', 'background: radial-gradient(circle closest-side, var(--map-area-colour) 0 50%, transparent 60%) 0 50% / 6.25% 12% repeat-x, var(--map-area-fill)', ''],
    ['area-label', 'symbol', 'area-names.geojson · onDate', 'text-font Italic · uppercase · size and spacing of a context label · text-color #62445A · text-halo-width 1.5', 'BND-10, MAP-06', 'background: var(--map-area-fill); font: italic 11px Public Sans, sans-serif; letter-spacing: 1.3px; text-align: center; color: var(--map-area-label)', 'GAIKA (NGQIKA)'],
    ['polity-line', 'line', 'Border lines · onDate · a Polity on it has high confidence · none on the coast', 'line-color #6F7263 · line-width 1 · line-join round', 'BND-01', 'background: linear-gradient(to bottom, #E9EBE2 0 47%, var(--map-border-colour) 47% 53%, #E9EBE2 53%)', ''],
    ['polity-line-approx', 'line', 'Border lines · onDate · each Polity on it has low confidence · none on the coast', 'as above · line-dasharray [4, 2.6]', 'BND-05', 'background: repeating-linear-gradient(90deg, var(--map-border-colour) 0 10%, transparent 10% 16%) 0 50% / 100% 6% no-repeat, #E9EBE2', ''],
    ['boundary-changed', 'line', 'boundaries · id in changedIds', 'line-color #264F29 · line-width 4 · line-opacity faded in JS', 'MAP-11', 'background: linear-gradient(to bottom, #E9EBE2 0 42%, #264F29 42% 56%, #E9EBE2 56%)', ''],
    ['water-label', 'symbol', 'Ocean label points', 'text-font Italic · text-letter-spacing 0.2 · text-color #3F646C', 'MAP-06', 'background: #C9D5D2; font: italic 11px Public Sans, sans-serif; letter-spacing: 1.5px; color: #3F646C', 'OCEAN'],
    ['river-label', 'symbol', 'rivers.geojson', 'symbol-placement line · text-font Italic', 'MAP-06', 'background: #E9EBE2; font: italic 12px Public Sans, sans-serif; color: #3F646C', 'Vaal'],
    ['polity-label', 'symbol', 'polity-names.geojson · onDate', 'text-field format [upcase name, "\\n", note (italic, font-scale 0.85)] · text-letter-spacing 0.15 · text-halo-color #E9EBE2 · text-halo-width 1.5', 'MAP-06, BND-02', 'background: #E3D2B2; font: 600 10px Public Sans, sans-serif; letter-spacing: 1.2px; color: #2E2C22', 'NATAL'],
    ['place-dot', 'circle', 'place-names.geojson · onDate', 'circle-radius 3.4 · circle-color #18211B · circle-stroke #FFFFFF 1.6', 'BND-08', 'background: radial-gradient(circle, #18211B 0 8%, #FFFFFF 8% 11%, #E9EBE2 11%)', ''],
    ['place-label', 'symbol', 'place-names.geojson · onDate', 'text-variable-anchor [left, right, top] · text-radial-offset 0.6 · text-halo-width 1.5', 'MAP-06, BND-08', 'background: #E9EBE2; font: 500 12px Public Sans, sans-serif; color: #18211B', 'Kimberley'],
    ['pin-halo', 'circle', 'pins.geojson · pinsOn · fuzzy only', 'circle-radius from uncertainty_days · circle-color #9A3B12 · circle-opacity 0.24 · circle-blur 0.8', 'EXP-02', 'background: radial-gradient(circle, rgba(154,59,18,0.35) 0, rgba(154,59,18,0) 39%), #E9EBE2', ''],
    ['pins', 'symbol', 'pins.geojson · pinsOn · filters', 'icon-image match event_type → SDF · icon-color #9A3B12 · icon-halo #FFFFFF 2 · icon-opacity 0.6 when fuzzy', 'EXP-01, EXP-03, PIN-03', 'background: #E9EBE2; gap: var(--space-gap-2xs)', '', Object.keys(PIN_GLYPHS)],
    ['pin-cluster', 'HTML marker', 'Pins of the Map date closer than 40px · no MapLibre cluster', 'count marker · count of the group', 'EXP-08', 'background: radial-gradient(circle, #9A3B12 0 27%, #FFFFFF 27% 32%, #E9EBE2 32%); font: 600 12px Public Sans, sans-serif; color: #FFFFFF', '3'],
    ['selection', 'circle', 'One clicked point', 'circle-radius 17 · circle-opacity 0 · circle-stroke-color #264F29 · circle-stroke-width 2.5', 'MAP-07', 'background: radial-gradient(circle, #E9EBE2 0 25%, #264F29 25% 31%, #FFFFFF 31% 34%, #E9EBE2 34%)', '']
  ];
  const LAYER_LOOK = 'display: flex; align-items: center; justify-content: center; width: 80px; height: 36px; border-radius: 6px; box-sizing: border-box; ';
  const MAP_COLOURS = [['Brand #264F29', '#264F29'], ['Pins #9A3B12', '#9A3B12'], ['Borders #6F7263', 'var(--map-border-colour)']];
  const CODE = "font-family: 'JetBrains Mono', monospace; font-size: var(--type-mono-caption-size)";
  // `wrap` breaks a long line of code. A phone board scrolls it.
  const mapStyle = wrap => window.React ? {
    colours: drawn(MAP_COLOURS.map(([name, colour]) => `<span style="display: inline-flex; align-items: center; gap: var(--space-gap-xs)"><span style="width: var(--size-swatch); height: var(--size-swatch); border-radius: var(--radius-small); background: ${colour}"></span>${name}</span>`).join('')),
    notes: drawn(`<section style="display: flex; flex-direction: column; gap: var(--space-gap-s)"><h2 style="margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-weight: var(--type-h3-weight); font-size: var(--type-h3-size); line-height: var(--type-h3-line)">The date moves filters, not data</h2><p style="margin: 0; font-size: var(--type-title-size); line-height: var(--type-title-line); color: #2E3A33">Every dated feature carries <code style="${CODE}">from</code> and <code style="${CODE}">to</code> as day numbers since 1652-01-01 (open = 999999). Moving the slider calls <code style="${CODE}">setFilter</code> on each dated layer, so nothing is fetched while scrubbing (NFR-01).</p><pre style="margin: 0; padding: var(--space-inset-m); border-radius: var(--radius-control); background: #18211B; color: #E9EBE2; font-family: 'JetBrains Mono', monospace; font-size: var(--type-mono-caption-size); line-height: var(--type-mono-caption-line); ${wrap ? 'white-space: pre-wrap' : 'white-space: pre; overflow-x: auto'}; font-variant-ligatures: none">const onDate = ['all',
  ['&lt;=', ['get', 'from'], d],
  ['&gt;',  ['get', 'to'],   d]];
for (const id of DATED_LAYERS) map.setFilter(id, onDate);

// pins: range events by from/to, point events by a window
const pinsOn = ['all',
  ['&lt;=', ['get', 'earliest'], d + win],
  ['&gt;=', ['get', 'latest'],   d - win]];</pre></section><section style="display: flex; flex-direction: column; gap: var(--space-gap-s)"><h2 style="margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-weight: var(--type-h3-weight); font-size: var(--type-h3-size); line-height: var(--type-h3-line)">Kept to what MapLibre can draw</h2><ul style="margin: 0; padding-left: var(--space-inset-l); display: flex; flex-direction: column; gap: var(--space-gap-xs); font-size: var(--type-title-size); line-height: var(--type-title-line); color: #2E3A33"><li>Flat polygon fills only. No shadows, glows or gradient fills on polygons.</li><li>The contested hatch is a <code style="${CODE}">fill-pattern</code> image added with <code style="${CODE}">map.addImage</code>. Pattern colour is fixed in the image, so each hatch colour needs its own image.</li><li>Halos are blurred circles (<code style="${CODE}">circle-blur</code>), because circle strokes can't be dashed.</li><li>Labels use text halos, not background boxes. Contested names are one <code style="${CODE}">format</code> expression: the name, then a smaller italic line.</li><li>Pin glyphs are SDF icons, so <code style="${CODE}">icon-color</code> and <code style="${CODE}">icon-halo</code> restyle them. The shape shows the event type, so colour is never the only cue (NFR-06).</li><li>Map text needs glyph PBFs: Public Sans Regular, SemiBold and Italic, built once and served from <code style="${CODE}">/fonts/{fontstack}/{range}.pbf</code>.</li><li>Popup: <code style="${CODE}">maplibregl.Popup</code> with <code style="${CODE}">className: 'ks-popup'</code> and its own close button. Zoom and fit are a custom IControl.</li></ul></section>`),
    rows: MAP_LAYERS.map(([id, type, src, props, req, look, text, events = []], index) => ({
      id,
      look: drawn(id === 'land-texture' ? TEXTURE : text + events.map(pinGlyph).join('')),
      n: String(index + 1).padStart(2, '0'),
      props,
      req,
      src,
      style: LAYER_LOOK + look,
      type
    }))
  } : {};

  // The Sources dialog. A board cannot import data/sources.json, so this is a copy. design/__tests__/sources-boards.test.ts keeps the two in step.
  const SOURCES_DIALOG = {"footnote":"The line under the date control is built from this list. A source isn't used until its licence has been checked.","subtitle":"Where every layer on the map comes from, and the licence it's used under.","title":"Sources and attributions","sources":[{"attribution":"Made with Natural Earth","author":"Tom Patterson, Nathaniel Vaughn Kelso and contributors","dateChecked":"2026-10-19","id":"natural-earth-land","layer":"Land","licence":"Public domain","licenceLink":"https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md","processing":"Natural Earth 10m v5.1.2. Clipped to southern Africa, simplified to 500 m, coordinates rounded to 4 decimals.","title":"Natural Earth 10m land"},{"attribution":"Made with Natural Earth","author":"Tom Patterson, Nathaniel Vaughn Kelso and contributors","dateChecked":"2026-10-19","id":"natural-earth-coastline","layer":"Coastline","licence":"Public domain","licenceLink":"https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md","processing":"Natural Earth 10m v5.1.2. Clipped to southern Africa, simplified to 500 m, coordinates rounded to 4 decimals.","title":"Natural Earth 10m coastline"},{"attribution":"Made with Natural Earth","author":"Tom Patterson, Nathaniel Vaughn Kelso and contributors","dateChecked":"2026-10-19","id":"natural-earth-rivers","layer":"Rivers","licence":"Public domain","licenceLink":"https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md","processing":"Natural Earth 10m v5.1.2, scalerank 7 and lower. Clipped to southern Africa, simplified to 500 m, coordinates rounded to 4 decimals. Some borders follow a river of this file.","title":"Natural Earth 10m rivers and lake centerlines"},{"attribution":"Made with Natural Earth","author":"Tom Patterson, Nathaniel Vaughn Kelso and contributors","dateChecked":"2026-10-19","id":"natural-earth-admin-1","layer":"Polities","licence":"Public domain","licenceLink":"https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md","processing":"Natural Earth 10m v5.1.2 admin-1. South Africa's provinces, Lesotho and eSwatini, each dissolved to one shape, clipped, simplified to 500 m together with the basemap, coordinates rounded to 4 decimals. Lesotho and eSwatini from 1910-05-31, low confidence until 1994-04-27 (unverified). Provinces from 2006-03-01 (Twelfth Amendment, Proclamation R. 8 of 2006, Government Gazette 28568), low confidence until 2009-04-03 (Sixteenth Amendment, Proclamation R. 20 of 2009, Government Gazette 32091). Merafong moved to Gauteng on 2009-04-03, so Gauteng and North West before that date are hdx-cod-ab-zaf's.","title":"Natural Earth 10m admin-1 states and provinces"},{"attribution":"Made with Natural Earth","author":"Tom Patterson, Nathaniel Vaughn Kelso and contributors","dateChecked":"2026-10-25","id":"natural-earth-admin-1-v4","layer":"Polities","licence":"Public domain","licenceLink":"https://github.com/nvkelso/natural-earth-vector/blob/v4.1.0/LICENSE.md","processing":"Natural Earth 10m v4.1.0 admin-1 (2018-05-21). The Free State, dissolved to one shape, clipped to the v5.1.2 outline of South Africa, Lesotho and eSwatini erased, simplified to 500 m together with the basemap, coordinates rounded to 4 decimals. Its Vaal and Orange borders follow those rivers (B289). The Orange Free State from 1910-05-31 to 1994-04-27, low confidence. The Free State from 1994-04-27 to 2006-03-01, high confidence. The other provinces are afrith's (see afrith-provinces-1910 and afrith-provinces-1994).","title":"Natural Earth 10m admin-1 states and provinces, v4.1.0"},{"attribution":"afrith/historical-boundary-data (CC0-1.0)","author":"afrith","dateChecked":"2026-10-25","id":"afrith-provinces-1910","layer":"Polities","licence":"CC0-1.0","licenceLink":"https://github.com/afrith/historical-boundary-data/blob/fbdf94d8a561814510f5d62ec552d6d67f3488e6/LICENSE","processing":"provinces-1910.geojson at commit fbdf94d (2022-04-23). The build dissolves Cape of Good Hope, Natal and Transvaal each to one shape. The Orange Free State is Natural Earth v4.1.0's (see natural-earth-admin-1-v4). The build extends each shape by 5 km at its unshared edges and erases Natural Earth's Free State, Lesotho and eSwatini. It clips them to Natural Earth land and to Natural Earth's v5.1.2 outline of South Africa plus afrith's Walvis Bay part. So the outer edge on the Limpopo, lower Orange and Marico follows Natural Earth's. It fills the gaps up to 300 km² between them and the Free State, Lesotho and eSwatini into the neighbouring shape. So the 1910 Lesotho and eSwatini differ slightly from today's. It simplifies them to 500 m together with the basemap and rounds coordinates to 4 decimals. Low confidence. The Transvaal from 1910-05-31 to 1994-04-27. Natal from 1910-05-31 to 1978-04-01. The Cape from 1910-05-31 to 1978-04-01, then without Mount Currie (see afrith-provinces-1994) to 1994-03-01, then also without Walvis Bay to 1994-04-27. The author doesn't recall the sources: Free State and northern Natal equal current provincial lines, Cape–Natal current municipal ones, Cape–Transvaal probably from Trig Survey maps. Homelands are not drawn. Its own Free State is not used: its Vaal and Orange borders are off the rivers.","title":"Historical provinces of South Africa, 1910"},{"attribution":"afrith/historical-boundary-data (CC0-1.0)","author":"afrith","dateChecked":"2026-12-05","id":"afrith-provinces-1994","layer":"Polities","licence":"CC0-1.0","licenceLink":"https://github.com/afrith/historical-boundary-data/blob/fbdf94d8a561814510f5d62ec552d6d67f3488e6/LICENSE","processing":"provinces-1994.geojson at commit fbdf94d (2022-04-23). The eight provinces other than the Orange Free State, processed as afrith-provinces-1910 says, but clipped to Natural Earth's v5.1.2 outline of South Africa alone. The Free State is Natural Earth v4.1.0's (see natural-earth-admin-1-v4). Valid 1994-04-27 to 2006-03-01, high confidence. Also Natal from 1978-04-01 to 1994-04-27, low confidence: afrith's 1910 Natal plus Mount Currie. Mount Currie is this file's KwaZulu/Natal without afrith's 1910 Natal, cut to Natural Earth's v5.1.2 KwaZulu-Natal, with parts under 300 km² dropped. That line splits it from Matatiele, which stayed in the Cape. Mount Currie moved to Natal on 1978-04-01, when the Alteration of Provincial Boundaries Act 36 of 1978 (Government Gazette 5941) came into operation.","title":"Historical provinces of South Africa, 1994"},{"attribution":"OCHA ROSEA, MDB 2016 (CC BY-IGO)","author":"OCHA Regional Office for Southern and Eastern Africa (ROSEA)","dateChecked":"2026-12-25","id":"hdx-cod-ab-zaf","layer":"Polities","licence":"CC BY-IGO","licenceLink":"https://creativecommons.org/licenses/by/3.0/igo/","processing":"HDX COD-AB South Africa, admin level 3, from the shapefile resource 88ac22a2-113f-4e34-9859-bef1a9d068d9 (updated 2026-12-18). The repo holds the outline in data/outlines/merafong-city.geojson, so the command downloads nothing from HDX. Full credit: OCHA ROSEA, from the South African Municipal Demarcation Board (MDB), 2016 shapefiles. The Merafong City outline only. Gauteng from 2006-03-01 to 2009-04-03 is Natural Earth v5.1.2's Gauteng without Merafong. North West for those dates is Natural Earth's North West plus the rest of Natural Earth's Gauteng. The parts of Gauteng under 300 km² go to North West: they are slivers where the two sources draw the border apart. Simplified to 500 m together with the basemap, coordinates rounded to 4 decimals. Low confidence: the 2016 outline of Merafong is taken to equal its 2006 outline. The City of Cape Town outline is in data/outlines/city-of-cape-town.geojson. The line of a shape of the Cape from 2022 copies it, simplified to 500 m. The outlines of the eThekwini municipality and of the seven local municipalities of the uMgungundlovu district are in data/outlines/ethekwini.geojson and data/outlines/umgungundlovu.geojson. The lines of the shapes of those two districts from 2022 copy them, simplified to 500 m. The outline of the Mangaung municipality is in data/outlines/mangaung.geojson. The line of the shape of Bloemfontein from 2022 copies it, cut to the border of the province and simplified to 500 m. The outlines of the Ventersdorp/Tlokwe, Rustenburg, Thaba Chweu and Makhado municipalities, and of the Bojanala district municipality, are in data/outlines/ventersdorp-tlokwe.geojson, rustenburg.geojson, thaba-chweu.geojson, makhado.geojson and bojanala-platinum.geojson. The lines of the shapes of Potchefstroom, Lydenburg, Zoutpansberg and Rustenburg from 2014 copy them, cut to the border of the province and simplified to 500 m.","title":"South Africa - Subnational Administrative Boundaries"},{"attribution":"Theal (Public domain)","author":"George McCall Theal","dateChecked":"2026-12-26","id":"theal-history","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/historyethnograp03thea_0","processing":"Borders of the Cape and approximate areas of African polities, hand-drawn after volumes 2 (1907) and 3 of the first edition and their maps. The author died in 1919. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its volume and page, is in data/shapes/ of the project's repository.","title":"History and Ethnography of Africa South of the Zambesi"},{"attribution":"Theal (Public domain)","author":"George McCall Theal","dateChecked":"2026-12-26","id":"theal-history-1795","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/historyofsouthaf01thea_0","processing":"Borders of colonies and republics, and approximate areas of African polities, hand-drawn after volumes 1 to 5 of the 1908 edition and their maps. The author died in 1919. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its volume and page, is in data/shapes/ of the project's repository.","title":"History of South Africa since September 1795"},{"attribution":"Theal (Public domain)","author":"George McCall Theal","dateChecked":"2026-12-27","id":"theal-history-1873","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/historyofsouthaf02theauoft","processing":"Borders of colonies and republics, and approximate areas of African polities, hand-drawn after volumes 1 and 2 of the edition of 1919 and their maps. The author died in 1919. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its volume and page, is in data/shapes/ of the project's repository.","title":"History of South Africa from 1873 to 1884"},{"attribution":"Theal (Public domain)","author":"George McCall Theal","dateChecked":"2026-12-28","id":"basutoland-records","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/basutolandrecord01basu","processing":"Borders of the Cape, hand-drawn from the proclamations and letters in volumes 1 and 2. The author died in 1919. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its volume and page, is in data/shapes/ of the project's repository.","title":"Basutoland Records"},{"attribution":"Hertslet (Public domain)","author":"Edward Hertslet","dateChecked":"2026-12-27","id":"hertslet-africa","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/mapofafricabytr01hert","processing":"Borders of colonies, republics and protectorates, and limits of approximate areas, hand-drawn from the treaties and proclamations in volume 1 of the third edition (1909). The author died in 1902, and the editors in 1934 and 1946. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Map of Africa by Treaty"},{"attribution":"Eybers (Public domain)","author":"G. W. Eybers","dateChecked":"2026-12-28","id":"eybers-select-documents","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/selectconstituti00eybeiala","processing":"Dates of the annexations, the peace and the letters patent, read from the texts of the edition of 1918. The editor died in 1976, and the term of life and 50 years ended with 2026. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Select Constitutional Documents Illustrating South African History, 1795–1910"},{"attribution":"Natal handbook (Public domain)","author":"Not named","dateChecked":"2026-12-28","id":"natal-handbook-1911","layer":"Polities","licence":"Public domain","licenceLink":"https://brema.suub.uni-bremen.de/dsdk/content/pagetext/1821276","processing":"The day on which three districts moved in 1903, read from page 316 of the edition of 1911. The page names no author. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Natal handbook"},{"attribution":"Creswicke (Public domain)","author":"Louis Creswicke","dateChecked":"2026-12-28","id":"creswicke-transvaal-war","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/southafricatrans02cres","processing":"Notes on the annexation ceremonies and the proclamations of the war, read from volumes 2, 5 and 6 (1900–1901). No line comes from this work. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"South Africa and the Transvaal War"},{"attribution":"Encyclopaedia Britannica (Public domain)","author":"Various","dateChecked":"2026-12-28","id":"britannica-1911","layer":"Polities","licence":"Public domain","licenceLink":"https://en.wikisource.org/wiki/1911_Encyclop%C3%A6dia_Britannica","processing":"A note on the districts that London did not move in 1902, read from volume 19 on Wikisource. No line comes from this work. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Encyclopaedia Britannica, 11th edition"},{"attribution":"War Office (Public domain)","author":"War Office, General Staff, Great Britain","dateChecked":"2026-12-27","id":"war-office-native-tribes","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/nativetribesoftr00grea","processing":"Approximate areas of African polities, hand-drawn from the words of the edition of 1905. The copyright of this work of the Crown ended 50 years after its publication. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Native Tribes of the Transvaal"},{"attribution":"Leutwein (Public domain)","author":"Theodor Leutwein","dateChecked":"2026-12-29","id":"leutwein-elf-jahre","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/elf-jahre-gouverneur-in-deutsch-suedwestafrika","processing":"Approximate areas of African polities, hand-drawn from the words of the third edition of 1908. The author died in 1921. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Elf Jahre Gouverneur in Deutsch-Südwestafrika"},{"attribution":"Union of South Africa (Public domain)","author":"Administrator's Office, Union of South Africa","dateChecked":"2026-12-29","id":"south-west-africa-natives-1918","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/b32172266","processing":"Approximate areas of African polities and the years of their changes, hand-drawn from the words of the report of 1918 (Cd. 9146). The copyright of this work of the Crown ended 50 years after its publication. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Report on the Natives of South-West Africa and Their Treatment by Germany"},{"attribution":"Bartholomew (Public domain)","author":"John George Bartholomew","dateChecked":"2026-12-27","id":"bartholomew-1885","layer":"Polities","licence":"Public domain","licenceLink":"https://commons.wikimedia.org/wiki/File:SouthAfrica1885.jpg","processing":"Border lines that no text gives, traced by hand from the map of July 1885 in volume 1 of The Scottish Geographical Magazine. The author died in 1920. Each line is approximate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape names the lines from this map and is in data/shapes/ of the project's repository.","title":"Sketch Map of South Africa showing British Possessions"},{"attribution":"Stieler (Public domain)","author":"R. Lüddecke","dateChecked":"2026-12-27","id":"stieler-1891","layer":"Polities","licence":"Public domain","licenceLink":"https://commons.wikimedia.org/wiki/File:Stielers_Handatlas_1891_70.jpg","processing":"Border lines that no text gives, traced by hand from sheet 70 of the atlas of 1891, the fifth of six sheets of Africa. The author died in 1898. Each line is approximate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape names the lines from this map and is in data/shapes/ of the project's repository.","title":"Stielers Hand-Atlas, sheet 70"},{"attribution":"Cory (Public domain)","author":"George Edward Cory","dateChecked":"2026-12-26","id":"cory-rise","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/riseofsouthafric01cory","processing":"Approximate areas of African polities, hand-drawn from the words of volume 1. The author died in 1935. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Rise of South Africa"},{"attribution":"Stow (Public domain)","author":"George William Stow","dateChecked":"2026-12-26","id":"stow-native-races","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/nativeracesofsou00stow","processing":"Approximate areas of African polities, hand-drawn from the words of the first edition of 1905. The author died in 1882. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Native Races of South Africa"},{"attribution":"NIMA VMAP0 (Public domain)","author":"National Imagery and Mapping Agency (NIMA), United States","dateChecked":"2026-12-26","id":"vmap0-rivers","layer":"Polities","licence":"Public domain","licenceLink":"https://www.mapability.com/info/vmap0_copy.php","processing":"River lines of borders and of approximate areas, from the water courses of VMAP0 (about 1:1,000,000), zone South America and Africa. Copy: the file soa.7z of GIS-Lab. The build joins the segments of each river, simplifies them to 250 m and rounds coordinates to 4 decimals. Most segments have no name, so the build picks each river by its position. A straight line crosses a gap, such as a dam. The note of a line, in data/shapes/ of the project's repository, names each gap. NIMA asks for this text: this product was developed using materials from the United States National Imagery and Mapping Agency and are reproduced with permission. This product has neither been endorsed nor authorized by the United States National Imagery and Mapping Agency or the United States Department of Defense.","title":"Vector Map Level 0 (VMAP0)"},{"attribution":"Cape Government (Public domain)","author":"Colony of the Cape of Good Hope Government","dateChecked":"2026-12-30","id":"cape-gazette-1829","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/cape-good-hope-gazette-1829","processing":"Borders of districts and field-cornetcies, hand-drawn from the names in the proclamations of the Gazette of 1829. The text is a government text of before 1855, and the item page names no rights holder. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Cape of Good Hope Government Gazette 1829"},{"attribution":"Cape Government (Public domain)","author":"Colony of the Cape of Good Hope Government","dateChecked":"2026-12-30","id":"cape-gazette-1837","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/cape-good-hope-gazette-1837","processing":"Borders of districts and field-cornetcies, hand-drawn from the names in the proclamations of the Gazette of 1837. The text is a government text of before 1855, and the item page names no rights holder. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Cape of Good Hope Government Gazette 1837"},{"attribution":"Cape Government (Public domain)","author":"Colony of the Cape of Good Hope Government","dateChecked":"2026-12-30","id":"cape-gazette-1848","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/cape-good-hope-gazette-1848","processing":"Borders of districts and field-cornetcies, hand-drawn from the names in the proclamations of the Gazette of 1848. The text is a government text of before 1855, and the item page names no rights holder. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Cape of Good Hope Government Gazette 1848"},{"attribution":"Noble (Public domain)","author":"John Noble","dateChecked":"2026-12-30","id":"noble-descriptive-handbook-1875","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/descriptivehandb00nobl","processing":"Notes on the size of Graaff-Reinet (page 147) and on a division of four districts (page 111), read from the handbook of 1875. No line comes from this work. The author died in 1898. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Descriptive handbook of the Cape Colony: its condition and resources"},{"attribution":"Bird (Public domain)","author":"John Bird","dateChecked":"2026-12-30","id":"bird-annals-of-natal","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/annalsnatalto00johngoog","processing":"Notes on the three districts of the republic and on the landdrosts of the first years of the colony, read from volumes 1 and 2 of the edition of 1888. No line comes from this work. The author died in 1896. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Annals of Natal 1495 to 1845"},{"attribution":"Government of Natal (Public domain)","author":"Government of the Colony of Natal","dateChecked":"2026-12-30","id":"natal-blue-books","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/blue-book-natal-1863","processing":"Days of the commissions of magistrates and of the notices of magisterial divisions, read from the Blue Books of 1863, 1865, 1874 and 1877. The text is a government text of before 1900. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Blue Book of the Colony of Natal"},{"attribution":"Natal Almanac (Public domain)","author":"Not named","dateChecked":"2026-12-30","id":"natal-almanac-1897","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/natalalmanacdire00pietuoft","processing":"Lists of the magisterial divisions and their magistrates, read from the edition of 1897. It gives no day of a change and no line. The item page says NOT_IN_COPYRIGHT. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Natal Almanac, Directory and Yearly Register 1897"},{"attribution":"Borckenhagen (Public domain)","author":"C. Borckenhagen","dateChecked":"2026-12-30","id":"borckenhagen-oranjevrijstaat-1892","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/aardrijkskundeen00cbor","processing":"Districts of the republic and the months and years of their changes, read from the Dutch text of 1892, printed in the republic. The item page gives no rights statement and no death year of the author. Only facts, the districts and their dates, are read from it. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Aardrijkskunde en Geschiedenis van den Oranjevrijstaat"},{"attribution":"Orange River Colony Government (Public domain)","author":"Orange River Colony government","dateChecked":"2026-12-30","id":"orc-proclamations-1902","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/proclamationsis00cologoog","processing":"Districts and farms of the proclamations of 1902, read from the print of 1900 to 1902. The text is a government text of 1902. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Proclamations issued in the Orange River Colony, 1900 to 1902"},{"attribution":"Cape Government Printer (Public domain)","author":"Cape Government Printer","dateChecked":"2026-12-31","id":"cape-gazette-1910","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/cape-good-hope-gazette-1910jan","processing":"Districts and notices of the issues of January to May 1910. The text is a government text of 1910. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"The Cape of Good Hope Government Gazette, January to May 1910"},{"attribution":"Government of South Africa (Public domain)","author":"Government Printer of the Union and of the Republic; Department of Justice","dateChecked":"2026-12-31","id":"government-gazette-za","layer":"Polities","licence":"Public domain","licenceLink":"https://www.gov.za/sites/default/files/gcis_document/201504/act-98-1978.pdf","processing":"Districts of the proclamations and the Government Notices of 1920 to 1992, and the Government Notices of 2008 to 2025. The issues to 1992 are in the archive on lawlibrary.org.za. The build opened no page of that archive: it drew from the words of the plan of the notices. The notices from 2008 are on www.gov.za and www.justice.gov.za. A notice is an official text, and no copyright subsists in it (Copyright Act 98 of 1978, section 12(8)(a)). Where the words give no limit, or name farms that the build cannot place, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Government Gazette of the Union and of the Republic of South Africa, 1920 to 1992, and Government Notices of 2008 to 2025"},{"attribution":"Trigonometrical Survey (Public domain)","author":"Trigonometrical Survey","dateChecked":"2026-12-31","id":"tso-3124-middelburg-1960","layer":"Polities","licence":"Public domain","licenceLink":"https://digitalarchives.ru.ac.za/s/cory/item/10638","processing":"The districts as at 1960, from the plan of the shape. The rights holder is the Trigonometrical Survey. The sheet is a state map, first published in 1960, and its copyright ended in 2010. The repo keeps no image of it. The build did not trace the sheet: the line of a shape that cites it is drawn by hand from the words of the plan. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Sheet 3124 Middelburg, 1:250,000, T.S.O. 404/963, magisterial districts as at May 1960"},{"attribution":"Trigonometrical Survey (Public domain)","author":"Trigonometrical Survey","dateChecked":"2026-12-31","id":"tso-3420-riversdale-1961","layer":"Polities","licence":"Public domain","licenceLink":"https://digitalarchives.ru.ac.za/s/cory/item/10644","processing":"The districts as at 1960, from the plan of the shape. The rights holder is the Trigonometrical Survey. The sheet is a state map, first published in 1961, and its copyright ended in 2011. The repo keeps no image of it. The build did not trace the sheet: the line of a shape that cites it is drawn by hand from the words of the plan. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Sheet 3420 Riversdale, T.S.O. 404/978, magisterial districts as at November 1960"},{"attribution":"Union Office of Census and Statistics (Public domain)","author":"Union Office of Census and Statistics","dateChecked":"2026-12-31","id":"union-year-book-6","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/officialyearbook6192sout","processing":"The lists of districts and their areas in 1921, from the volume of 1923. The volume is a state work, first published in 1923, and its copyright ended in 1976. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Official Year Book of the Union, No. 6 (1923)"},{"attribution":"Union Office of Census and Statistics (Public domain)","author":"Union Office of Census and Statistics","dateChecked":"2026-12-31","id":"union-census-1918","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/censusofeuropean00sout","processing":"The list of districts and their towns in 1918, from the report of 1919. The report is a state work, first published in 1919, and its copyright ended in 1969. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Census of the European or White Races of the Union of South Africa, 1918 (U.G. 51-1919)"},{"attribution":"Union Government (Public domain)","author":"Natives Land Commission","dateChecked":"2026-12-31","id":"natives-land-commission-1916","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/reportofnativesl01sout","processing":"The districts of the locations in the first volume of the report of 1916. The report is a state work, first published in 1916, and its copyright ended in 1966. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Report of the Natives Land Commission, vol. 1 (U.G. 19-1916)"},{"attribution":"Union Office of Census and Statistics (Public domain)","author":"Union Office of Census and Statistics","dateChecked":"2026-12-31","id":"union-year-book-8","layer":"Polities","licence":"Public domain","licenceLink":"https://archive.org/details/officialyearbook8192sout","processing":"The lists of districts and their areas in 1925, from the volume of 1926. The volume is a state work, first published in 1926, and its copyright ended in 1976. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Official Year Book of the Union, No. 8 (1925)"},{"attribution":"Government of South Africa (Public domain)","author":"Parliament of South Africa","dateChecked":"2026-12-31","id":"za-acts-1993-2009","layer":"Polities","licence":"Public domain","licenceLink":"https://www.gov.za/documents/constitution/constitution-republic-south-africa-act-200-1993-repealed-28-jan-1994","processing":"The lists of districts of the provinces, from Schedule 1 of the Constitution of 1993, and the later Acts of 1993 to 2009. An Act is an official text, and no copyright subsists in it (Copyright Act 98 of 1978, section 12(8)(a)). A shape that cites an Act takes the line of the row before it, unless a notice moves it. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its page, is in data/shapes/ of the project's repository.","title":"Constitution Act 200 of 1993, Schedule 1; Acts 203 of 1993, 20 of 1995 and 23 of 2005; the Sixteenth Amendment Act of 2009"},{"attribution":"Public Sans © The Public Sans Project Authors","author":"The Public Sans Project Authors","dateChecked":"2026-12-26","id":"public-sans","layer":"Polities","licence":"SIL Open Font Licence 1.1","licenceLink":"https://github.com/uswds/public-sans/blob/v2.001/OFL.txt","processing":"Version 2.001, SemiBold and Italic, converted to map glyphs (characters 0 to 511) with fontnik.","title":"Public Sans"},{"attribution":"MapLibre","author":"MapLibre contributors","dateChecked":"2026-10-19","id":"maplibre-gl","layer":"Map renderer","licence":"BSD-3-Clause","licenceLink":"https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt","title":"MapLibre GL JS"},{"attribution":"© OpenStreetMap contributors","author":"Photon (komoot), data © OpenStreetMap contributors","dateChecked":"2026-12-18","id":"photon","layer":"Address lookup","licence":"ODbL 1.0","licenceLink":"https://opendatacommons.org/licenses/odbl/1-0/","title":"Photon geocoder"}]};

  // The marks of a Pin on a drawn map: the glyph in --pin with a white halo, the ring of a selected Pin, and the dashed ring of an inferred Place (D3 A).
  // MapLibre draws no dashed circle, so that ring is a second image under the glyph: r 13, a 2px dash of 14 in --pin, a white 4.5px halo.
  const eventPin = (event, x, y, scale = 0.9167, opacity = 1) => `<path transform="translate(${x - Math.round(12 * scale)} ${y - Math.round(12 * scale)}) scale(${scale})" d="${PIN_GLYPHS[event]}" fill="#9A3B12"${opacity < 1 ? ` opacity="${opacity}"` : ''} stroke="#ffffff" stroke-width="4" vector-effect="non-scaling-stroke" stroke-linejoin="round" paint-order="stroke"></path>`;
  const pinAt = (x, y) => eventPin('residence', x, y);
  const selectedRing = ({ x, y }) => `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="#264F29" stroke-width="2.5"></circle><circle cx="${x}" cy="${y}" r="20.5" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2"></circle>`;
  const inferredPin = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#ffffff" stroke-width="4.5"></circle><circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#9A3B12" stroke-width="2" stroke-dasharray="3.5 2.33"></circle>${pinAt(x, y)}`;

  // The map of 1901 between Kimberley and Bloemfontein, in the units of the Map.dc.html drawing.
  const FREE_STATE = 'M634 547 L684 500 L694 472 L691 445 L714 429 L770 389 L808 381 L836 370 L872 378 L905 387 L911 408 L900 450 L890 486 L872 484 L840 501 L811 531 L790 552 L788 582 L798 603 L772 611 L733 600 L706 608 L665 575 Z';
  const REPUBLIC = 'M691 445 L714 429 L770 389 L808 381 L836 370 L872 378 L905 387 L911 408 L935 438 L1005 402 L1048 327 L1047 240 L1013 115 L756 255 L714 312 L703 366 L690 414 Z';
  const NEAR_LAND = 'M234 488 L256 525 L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 L814 765 L835 751 L866 726 L892 699 L921 668 L945 645 L955 635 L969 614 L987 582 L999 562 L1018 534 L1037 507 L1052 498 L1071 473 L1082 426 L1097 382 L1098 348 L1082 328 L1102 294 L1144 270 L1197 246 L1228 210 L1234 150 L1228 96 L1218 54 L1202 0 L1202 -90 L63 -90 L63 0 L234 488 Z';
  // A form is the corner and the size of its viewBox, its size in px, the box of its ground, its texture and hatch, and its names.
  const CLOSEUPS = {
    desktop: {
      corner: [292.7, 363.2], span: [654.5, 409.1], width: 1440, height: 900, ground: [200, 300, 800, 560], frequency: 0.03, hatch: [1.4, 4.1], halo: 1.6,
      names: `<g font-size="5" font-style="italic" fill="#3F646C">
      <text dy="-2"><textPath href="#rvp-vaal" startOffset="50%" text-anchor="middle">Vaal</textPath></text>
      <text dy="-2"><textPath href="#rvp-orange" startOffset="50%" text-anchor="middle">Orange</textPath></text>
      </g>
      <g fill="#2E2C22" font-weight="600" font-size="5.9" data-own="drawing" style="letter-spacing: 0.9px">
      <text x="800" y="452" text-anchor="middle">ORANGE FREE STATE</text>
      <text x="520" y="650" text-anchor="middle">CAPE COLONY</text>
      </g>
      <text x="852" y="576" text-anchor="middle" fill="#2E2C22" font-weight="600" font-size="5.2" data-own="drawing" style="letter-spacing: 0.7px">BASUTOLAND</text>`
    },
    phone: {
      corner: [531, 323], span: [279, 603], width: 392, height: 844, ground: [500, 300, 360, 660], frequency: 0.02, hatch: [2.2, 6.5], halo: 3.5,
      names: `<g font-size="8" font-style="italic" fill="#3F646C">
      <text dy="-3"><textPath href="#rvp-vaal" startOffset="55%" text-anchor="middle">Vaal</textPath></text>
      </g>
      <g fill="#2E2C22" font-weight="600" font-size="8.6" data-own="drawing" style="letter-spacing: 1.2px">
      <text x="742" y="452" text-anchor="middle">ORANGE FREE STATE</text>
      <text x="585" y="600" text-anchor="middle">CAPE COLONY</text>
      </g>
      <text x="742" y="463" text-anchor="middle" fill="#6B3412" font-style="italic" font-size="7.9">contested · Orange River Colony</text>`
    }
  };
  // The towns of the phone form, and its two Pins.
  const TOWNS = `<g fill="#18211B" font-size="9.3" font-weight="500">
      <text x="680" y="511">Kimberley</text>
      <text x="738" y="534" text-anchor="end">Bloemfontein</text>
      </g>
      <circle cx="746" cy="517" r="2.4" fill="#18211B" stroke="#ffffff" stroke-width="1.2"></circle>`;
  const TOWN_PINS = `<circle cx="746" cy="517" r="30" fill="#9A3B12" opacity="0.24" filter="url(#haloP)"></circle>
    ${eventPin('birth', 746, 517, 0.6667, 0.6)}
    ${eventPin('marriage', 670, 494, 0.6667)}`;
  // `marks` are Pins in px of the board, and `drawing` is markup in units of the map. `corner` and `ground` move the view. A map that loads has only its ground.
  const closeupSvg = (form, { corner, drawing = '', ground, label, loading = false, marks = '', towns = false }) => {
    const view = CLOSEUPS[form];
    const [x, y] = corner ?? view.corner;
    const [width, height] = view.span;
    const [dash, pitch] = view.hatch;
    const [left, top, wide, high] = ground ?? view.ground;
    const box = `x="${left}" y="${top}" width="${wide}" height="${high}"`;

    return `<svg viewBox="${x} ${y} ${width} ${height}" width="${view.width}" height="${view.height}" style="position: absolute; left: 0; top: 0; display: block" role="img" aria-label="${label}">
    <defs>
      <filter id="hsP" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="${view.frequency}" numOctaves="5" seed="11"></feTurbulence>
        <feDiffuseLighting surfaceScale="3" lighting-color="#ffffff" diffuseConstant="1.1"><feDistantLight azimuth="315" elevation="38"></feDistantLight></feDiffuseLighting>
      </filter>
      <filter id="haloP" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="6"></feGaussianBlur></filter>
      <pattern id="hatchP" patternUnits="userSpaceOnUse" width="${pitch}" height="${pitch}" patternTransform="rotate(45)"><rect width="${dash}" height="${pitch}" fill="#8B4A1C" fill-opacity="0.34"></rect></pattern>
      <path id="rvp-vaal" d="M691 445 L714 429 L770 389 L808 381"></path>
      <path id="rvp-orange" d="M665 575 L706 608 L733 600 L772 611"></path>
      <clipPath id="landClipP"><path d="${NEAR_LAND}"></path></clipPath>
    </defs>
    <rect ${box} fill="#C9D5D2"></rect>
    ${loading ? '' : `<path d="${NEAR_LAND}" fill="#E9EBE2"></path>
    <path d="M234 488 L283 495 L325 504 L368 507 L399 486 L420 474 L420 256 L441 306 L456 383 L515 372 L567 330 L620 306 L672 318 L714 312 L703 366 L690 414 L691 445 L694 472 L684 500 L634 547 L665 575 L706 608 L733 600 L772 611 L798 603 L808 600 L840 611 L877 594 L903 567 L924 594 L955 635 L945 645 L921 668 L892 699 L866 726 L835 751 L814 765 L782 786 L761 795 L722 798 L714 808 L682 809 L674 822 L640 817 L598 813 L580 815 L557 812 L532 821 L504 833 L478 834 L446 837 L420 860 Z" fill="#D3DCC4"></path>
    <path d="${FREE_STATE}" fill="#E3D2B2"></path>
    <path d="${REPUBLIC}" fill="#D9CFBA"></path>
    <path d="M790 552 L811 531 L840 501 L872 484 L898 504 L916 534 L903 567 L877 594 L840 611 L808 600 L788 582 Z" fill="#D9CFD9"></path>
    <g fill="url(#hatchP)"><path d="${FREE_STATE}"></path><path d="${REPUBLIC}"></path></g>
    <g clip-path="url(#landClipP)"><rect ${box} filter="url(#hsP)" style="mix-blend-mode: multiply" opacity="0.28"></rect></g>
    <path d="M234 488 L256 525 L268 564 L278 594 L299 630 L318 666 L331 696 L328 726 L312 735 L315 753 L325 774 L339 804 L333 816 L340 831 L347 814 L360 816 L359 833 L381 835 L399 847 L420 860 L446 837 L478 834 L504 833 L532 821 L557 812 L580 815 L598 813 L640 817 L674 822 L682 809 L714 808 L722 798 L761 795 L782 786 L814 765 L835 751 L866 726 L892 699" fill="none" stroke="#7E9A98" stroke-width="1" vector-effect="non-scaling-stroke"></path>
    <g fill="none" stroke="#6E99A3" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round">
      <path d="M887 516 L877 546 L861 576 L835 600 L798 603 L772 611 L733 600 L706 608 L665 575 L634 547 L625 514 L598 534 L564 550 L525 504"></path>
      <path d="M950 369 L929 381 L905 387 L872 378 L836 370 L808 381 L770 389 L714 429 L691 445 L662 483 L625 514"></path>
    </g>
    <g fill="none" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="round" style="stroke: var(--map-border-colour)">
      <path d="${FREE_STATE}"></path>
      <path d="M690 414 L703 366 L714 312"></path>
      <path d="M790 552 L811 531 L840 501 L872 484 L898 504 L916 534"></path>
    </g>
    <g font-family="Public Sans, sans-serif" stroke="#E9EBE2" stroke-width="${view.halo}" stroke-linejoin="round" paint-order="stroke">
      ${view.names}
      ${towns ? TOWNS : ''}
    </g>`}
    ${drawing}
    <g transform="translate(${x} ${y}) scale(${width / view.width} ${height / view.height})">${marks}</g>
  </svg>`;
  };

  // A drawing, and a box of the size of its board that holds the parts over it.
  const overMap = (form, svg, ...parts) => {
    const { height, width } = CLOSEUPS[form];

    return window.React.createElement(window.React.Fragment, null, drawn(svg), window.React.createElement('div', { 'data-own': 'frame', style: { position: 'absolute', left: 0, top: 0, width, height } }, ...parts));
  };
  // A box that centres its parts on a point of the map, in px of the board.
  const atPoint = ({ x, y }, parts, style) => window.React.createElement('div', { 'data-own': 'drawing', style: { position: 'absolute', left: 'var(--point-x)', top: 'var(--point-y)', translate: '-50% -50%', '--point-x': `${x}px`, '--point-y': `${y}px`, ...style } }, parts);
  // The fan of a Place, drawn by KinScape.PinFan around the count marker: its rings, its lines and the Pins, the first below the Place.
  const pinFan = (at, looks) => atPoint(at, window.React.createElement(window.KinScape.PinFan, {
    looks,
    onOpen: noop,
    pins: [['marriage', 'In 1899'], ['residence', 'From 1890 to 1905'], ['birth', 'In 1901']].map(([event, reading]) => ({ event, id: event, reading }))
  }, window.React.createElement(window.KinScape.CountMarker, { count: 3 })));

  // The Pins with no known place on the Map date, as the list sorts them: by date, then by surname (GEO.10 D6). `more` is the rest of each row.
  const oceanRows = (count, more) => [
    ['baptism', 'Hester Botha', 1896],
    ['marriage', 'Johannes du Toit', 1897],
    ['death', 'Maria Joubert', 1897],
    ['residence', 'Pieter Rossouw', 1898],
    ['birth', 'Anna Rossouw', 1899],
    ['burial', 'Jan Botha', 1900],
    ['baptism', 'Sara du Toit', 1901],
    ['marriage', 'Willem Joubert', 1902],
    ['death', 'Elsie Botha', 1903],
    ['land', 'Hendrik Rossouw', 1904],
    ['occupation', 'Susanna du Toit', 1905],
    ['other', 'Gert Joubert', 1906]
  ].slice(0, count).map(([event, name, year], index) => ({ event, id: `ocean-${index}`, name, onName: noop, reading: `In ${year}`, recorded: String(year), ...more }));
  // The ocean label of the boards that pan to that group.
  const oceanNames = (size, spacing, names) => `<g data-own="drawing" font-family="Public Sans, sans-serif" font-style="italic" font-size="${size}" fill="#56615A" stroke="#C9D5D2" stroke-width="3" stroke-linejoin="round" paint-order="stroke" style="letter-spacing: ${spacing}px">${names.map(([name, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle">${name}</text>`).join('')}</g>`;

  // The props of the popup of a Pin with an inferred Place (PIN-10): the line names the Pin that gave the Place.
  const inferredPopup = () => ({ address: 'Farm Example, district Example', event: 'residence', inferred: { from: 'Birth, about 1850' }, name: personLink('Maria Rossouw'), onClose: noop, onRetry: noop, reading: 'In 1901', recorded: '1901', state: 'loaded' });

  // The parts around the map. The values are the samples of lib/design/samples.mts. A Day counts days since 1652-01-01: 91109 is 1901-06-14 and 136894 is 2026-10-21.
  const DATE = { day: 91109, lastDay: 136894, onChange: noop, onPlay: noop };
  const mapDock = more => window.React.createElement(window.KinScape.DateDock, {
    ...DATE,
    contestedCount: 2,
    contestedDays: contested.days,
    epochs: [1652, 1806, 1854, 1880, 1902, 1910, 1976, 1994].map(year => ({ year })).concat([{ label: 'Today', year: 2026 }]),
    ...more
  });
  const phoneDock = more => window.React.createElement(window.KinScape.DateDock, { ...DATE, sheet: { expanded: false, onExpandedChange: noop }, ...more });
  const searchPill = ({ expanded, ...more } = {}) => window.React.createElement(window.KinScape.SearchBar, { account: window.React.createElement(window.KinScape.Avatar, { expanded, initial: 'R' }), form: 'pill', ...more });
  // The whole phone board: the map, the Layers button, the search pill and the date sheet, in a frame of the size of the phone.
  const phoneLayout = ({ height = 844, map, width = 392, ...more }) => {
    const { KinScape: K, React } = window;

    return React.createElement('div', { 'data-own': 'frame', style: css(`width: ${width}px; height: ${height}px; position: relative; overflow: hidden; background: var(--map-sea); font-family: var(--font-body); color: var(--ink)`) },
      React.createElement(K.MapLayout, { layers: React.createElement(K.LayersButton), search: searchPill(), ...more }, map));
  };
  const mapCredits = more => window.React.createElement(window.KinScape.Credits, { collapsible: true, onOpenAttributions: noop, showPolities: true, sources: SOURCES_DIALOG.sources, ...more });

  // The three layer groups: [id, label, description, on]. `layers` holds the state of each row, for a board that a click changes.
  // Boundaries draws its rows 48 tall; Basemap and Pins pass 'm' for 44.
  const layerGroups = ({ boundaries = [['polities', 'Polities', 'Colonies, republics, provinces, homelands', true], [...DISTRICTS_ROW, false]], basemap = true, eventWindow, layers, onToggle = noop, shown = '8 of 214 shown on this date' } = {}) => {
    const { KinScape: K, React } = window;
    const group = (heading, items, size, end) => React.createElement(K.LayerGroup, { end, heading, key: heading, rows: items.map(([id, label, description, on = true]) => ({ checked: layers ? Boolean(layers[id]) : on, description, id, label, onChange: () => onToggle(id), size })) });

    return [
      boundaries && group('Boundaries', boundaries),
      basemap && group('Basemap', [['names', 'Place names', 'As they were on the map date'], ['rivers', 'Rivers', 'Many early borders follow them']], 'm'),
      group('Pins', [['pins', 'Pins', shown], ['halos', 'Uncertainty halos', 'Larger when a date is less sure']], 'm', React.createElement(K.EventWindowField, { onChange: noop, value: 5, ...eventWindow }))
    ].filter(Boolean);
  };
  // The Layers and Filters tabs of the panel and of the phone sheet. `count` is the badge of Filters.
  const panelTabs = (bodyId, count, more) => ({ bodyId, label: 'Layers and filters', onSelect: noop, selected: 'layers', tabs: [{ controls: bodyId, label: 'Layers', value: 'layers' }, { controls: bodyId, count, label: 'Filters', value: 'filters' }], ...more });
  const mapPanel = (parts, { count = 1, ...more } = {}) => window.React.createElement(window.KinScape.Panel, { ...panelTabs('map-panel-body', count), end: window.React.createElement(window.KinScape.Legend), gap: 'm', ...more }, ...parts);

  const EVENT_TYPES = ['birth', 'baptism', 'residence', 'marriage', 'divorce', 'death', 'burial', 'land', 'occupation', 'other'].map(value => ({ glyph: value, label: value[0].toUpperCase() + value.slice(1), value }));
  // The fields of the Filters tab with the Rossouw token and the descendants of a Person.
  const filterFields = more => keepSelected(window.React.createElement(window.KinScape.FilterFields, {
    branch: 'descendants',
    branches: [{ label: 'Everyone', value: '' }, { label: 'Ancestors of…', value: 'ancestors' }, { label: 'Descendants of…', value: 'descendants' }],
    events: EVENT_TYPES.map(type => type.value),
    eventTypes: EVENT_TYPES,
    onBranchChange: noop,
    onEventToggle: noop,
    onPersonChange: noop,
    onSurnamesChange: noop,
    people: [{ label: 'Anyone', value: '' }],
    person: '',
    surnameHelper: 'Matches spelling variants too (Rossouw, Rossau)',
    surnames: ['Rossouw'],
    ...more
  }));
  const BRANCH_PEOPLE = [{ label: 'Choose a person', value: '' }, { label: 'Rossouw, Pieter (1850–1901)', value: 'pieter' }];

  // The card over the map when it has no Pins to show, or loads.
  const NOTICES = {
    'empty-date': [{ actions: [{ label: 'Jump to 1898' }, { label: 'Clear filters' }], icon: 'place', onClose: noop, title: 'No pins in 1901' }, 'Nobody in your filters is pinned to this date.'],
    'empty-tree': [{ icon: 'place', size: 'large', title: 'No pins yet' }, 'Pins show up here on the dates they were true. Until then the map works as an atlas: move the date and watch the borders change.'],
    loading: [{ progress: 45, title: 'Loading the map' }, 'Every border loads once, up front, so the slider never has to wait.']
  };
  const mapNotice = state => NOTICES[state] && window.React.createElement(window.KinScape.NoticeCard, ...NOTICES[state]);

  const resultsList = name => window.React.createElement(window.KinScape.SearchResults, { activeId: searchResults[name].activeId, empty: SEARCH_EMPTY, groups: searchResults[name].groups, id: 'search-results', label: 'Search results', onPick: noop });
  // The menu of the account control. `place` is its CSS position, and `proposed` adds the backup line.
  const accountMenu = (groups, place, proposed) => window.React.createElement('div', { style: { zIndex: 'var(--z-menu)', position: 'absolute', ...place } }, window.React.createElement(window.KinScape.MenuPanel, { email: 'researcher@example.com', footer: proposed ? 'Last backup: today, 02:00' : undefined, groups, hovered: 'people' }));
  const sourcesDialog = (form, place) => {
    const { sources, ...words } = SOURCES_DIALOG;

    return window.React.createElement('div', { style: { zIndex: 'var(--z-modal)', willChange: 'transform', position: 'absolute', display: 'grid', gridTemplateRows: 'minmax(0, 1fr)', ...place } },
      window.React.createElement(window.KinScape.DialogPanel, { form, titleId: 'sources-dialog-title', ...words }, window.React.createElement(window.KinScape.SourcesList, { sources })));
  };

  const PAGES = { column, drawn, mapStyle, mount, pageHeader, pageHeading, people: PERSON_PINS, peopleCount, peopleLoading, personFilter, personPanel, personRow, personRows, sheetBody, signIn, Slot, text: TEXT, tree: TREE };
  const MARKS = { areas, atPoint, chainRows, clickPopup, closeupSvg, contested, eventPin, inferredPin, inferredPopup, mapTap, oceanNames, oceanRows, overMap, personLink, phoneTap, pinAt, pinFan, selectedRing, townPins: TOWN_PINS };
  const FURNITURE = { accountMenu, branchPeople: BRANCH_PEOPLE, DISTRICTS_ROW, eventTypes: EVENT_TYPES, filterFields, keepSelected, layerGroups, mapCredits, mapDock, mapNotice, mapPanel, panelTabs, phoneDock, phoneLayout, placeNamesBody, resultsList, searchPill, searchResults, sourcesDialog, toastBox };

  window.KinScapeBoard = { ...PAGES, ...MARKS, ...FURNITURE };
})();
