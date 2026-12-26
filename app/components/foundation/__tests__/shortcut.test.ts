// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';

import { takesShortcut } from '@ks/app/components/foundation/shortcut';

afterEach(() => {
  document.body.innerHTML = '';
});

const press = (
  target: Element,
  init: KeyboardEventInit = {}
): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });

  target.dispatchEvent(event);

  return event;
};

const make = (html: string) => {
  document.body.innerHTML = html;

  return document.body.firstElementChild as Element;
};

// EXP-04, NFR-06, PPL-01
test('takes the key from a button', () => {
  const button = make('<button>x</button>');

  expect(takesShortcut(press(button), button)).toBe(true);
});

// EXP-04, NFR-06, PPL-01
test.each(['range', 'radio', 'checkbox', 'button', 'submit'])(
  'takes the key from an input of type %s',
  type => {
    const input = make(`<input type="${type}">`);

    expect(takesShortcut(press(input), input)).toBe(true);
  }
);

// EXP-04, NFR-06, PPL-01
test.each(['text', 'search', 'email', 'password'])(
  'leaves the key in an input of type %s',
  type => {
    const input = make(`<input type="${type}">`);

    expect(takesShortcut(press(input), input)).toBe(false);
  }
);

// EXP-04, NFR-06, PPL-01
test.each([
  '<select></select>',
  '<textarea></textarea>',
  '<div contenteditable="true"></div>',
])('leaves the key in %s', html => {
  const field = make(html);

  expect(takesShortcut(press(field), field)).toBe(false);
});

// EXP-04, NFR-06, PPL-01
test.each([{ altKey: true }, { ctrlKey: true }, { metaKey: true }])(
  'leaves a modified key %j',
  init => {
    const button = make('<button>x</button>');

    expect(takesShortcut(press(button, init), button)).toBe(false);
  }
);

// EXP-04, NFR-06, PPL-01
test('leaves a key that another handler cancelled', () => {
  const button = make('<button>x</button>');

  button.addEventListener('keydown', e => e.preventDefault());

  expect(takesShortcut(press(button), button)).toBe(false);
});

// EXP-04, NFR-06, PPL-01
test('leaves the key when the owner is inert', () => {
  const host = make('<div inert><input type="search"></div>');
  const owner = host.querySelector('input') as Element;
  const other = document.createElement('button');

  document.body.append(other);

  expect(takesShortcut(press(other), owner)).toBe(false);
});
