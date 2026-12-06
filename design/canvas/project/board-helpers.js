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

  window.KinScapeBoard = { chainRows, drawn, mount, phoneTap, text: TEXT };
})();
