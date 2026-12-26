import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { layoutPx, map, size } from '@ks/design/tokens.generated.ts';
import { hitsControl } from '@ks/e2e/hits';
import { GALLERY, OUTPUT, PREVIEW_PAD } from '@ks/lib/design/cards.mts';
import { REM_PX } from '@ks/lib/design/groups.mts';
import { PLACED_X, PLACED_Y } from '@ks/lib/design/samples.mts';
import { CARDS } from '@ks/lib/design/states.mts';
import { HATCH_LINE } from '@ks/lib/ui/hatch';

// NFR-05, NFR-06: the look of the shared controls, read from the gallery files in
// .design-system/gallery/. Like e2e/design-gallery.spec.ts, each test opens files from disk, with no app.
// No test compares an image, so each runs on any machine, not only in the pinned image.

const gallery = join(process.cwd(), OUTPUT, GALLERY);

const open = (page: Page, name: string) =>
  page.goto(pathToFileURL(join(gallery, `${name}.html`)).href);

// A case is a figure that its caption names.
const state = (page: Page, label: string) =>
  page.getByRole('figure', { exact: true, name: label });

// The height in px of one button in one case. The caller opens the file first.
const buttonHeight = async (page: Page, label: string, name: string) =>
  Math.round(
    (await state(page, label).getByRole('button', { name }).boundingBox())!
      .height
  );

// The px from the box top of `node` to the top of its first line of text. It runs in the browser.
// With `last`, the text is the last child: an icon, if any, comes first.
const firstLineOffset = (node: Element, last: boolean) => {
  const range = document.createRange();

  range.selectNodeContents(last ? node.lastChild! : node);

  const text = range.getBoundingClientRect();
  const line = parseFloat(getComputedStyle(node).lineHeight);

  // The range is the font box. The line box starts half the leading above it.
  return Math.round(
    text.top - (line - text.height) / 2 - node.getBoundingClientRect().top
  );
};

// The --ink token, as the browser computes it.
const INK = 'rgb(24, 33, 27)';

// What the browser computes for `property: value`, set on a probe. A token or a colour then compares in px and `rgb()`.
const computed = (
  page: Page,
  tag: 'div' | 'path',
  property: string,
  value: string
) =>
  page.evaluate(
    ([name, prop, text]) => {
      const probe =
        name === 'path'
          ? document.createElementNS('http://www.w3.org/2000/svg', 'path')
          : document.createElement('div');

      probe.style.setProperty(prop, text);
      document.body.append(probe);

      const result = getComputedStyle(probe).getPropertyValue(prop);

      probe.remove();

      return result;
    },
    [tag, property, value]
  );

// The focus ring's offset, and its reach past the box (width + offset), as the browser computes the `:root` tokens.
const ringOffset = (page: Page) =>
  computed(page, 'div', 'width', 'var(--focus-offset)');

const ringReach = async (page: Page) =>
  Number.parseFloat(
    await computed(page, 'div', 'width', 'var(--focus-width)')
  ) + Number.parseFloat(await ringOffset(page));

const style = (node: Locator, property: string) =>
  node.evaluate(
    (element, name) => getComputedStyle(element).getPropertyValue(name),
    property
  );

// The root of a card state: the last child of its figure.
const root = (page: Page, label: string) =>
  state(page, label).locator(':scope > :last-child');

const round = async (node: Locator) => {
  const box = (await node.boundingBox())!;

  return { height: Math.round(box.height), width: Math.round(box.width) };
};

// The slots of a layout, in DOM order, as "name:text".
const slots = (layout: Locator) =>
  layout
    .locator('[data-slot]')
    .evaluateAll(nodes =>
      nodes.map(
        node => `${(node as HTMLElement).dataset.slot}:${node.textContent}`
      )
    );

// The banner of "Banner · offline": its background, shadow and height, and the gaps from Retry to its top, bottom and right edge.
// The caller opens the file first.
const bannerLook = async (page: Page) => {
  const banner = state(page, 'Banner · offline').getByRole('status');
  const box = (await banner.boundingBox())!;
  const retry = (await banner
    .getByRole('button', { name: 'Retry' })
    .boundingBox())!;

  return {
    background: await banner.evaluate(
      node => getComputedStyle(node).backgroundColor
    ),
    bottom: Math.round(box.y + box.height - (retry.y + retry.height)),
    height: Math.round(box.height),
    retry: Math.round(retry.height),
    right: Math.round(box.x + box.width - (retry.x + retry.width)),
    shadow: await banner.evaluate(node => getComputedStyle(node).boxShadow),
    top: Math.round(retry.y - box.y),
  };
};

// Each control in one card state: the file, the figure, the role and the name.
const HIT_CASES = [
  ['Checkbox', 'Checkbox off · default', 'checkbox', 'Deceased'],
  ['Chip', 'Chip · default', 'button', 'Birth'],
  ['Segmented', 'Segmented · default', undefined, 'List'],
  ['Tabs', 'Tabs · default', 'tab', 'Filters'],
  ['IconButton', 'IconButton · default', 'button', 'Zoom in'],
] as const;

// Each point 21px above, below and (for the checkbox) left of the centre that is not on the
// control, as "<label> <dx>,<dy>".
const hitAreaMisses = async (
  page: Page,
  cases: readonly (typeof HIT_CASES)[number][]
) => {
  const misses: string[] = [];

  for (const [file, label, role, name] of cases) {
    await open(page, file);

    const figure = state(page, label);
    const control = role
      ? figure.getByRole(role, { name })
      : figure.locator('label', { hasText: name });
    const points: [number, number][] = [
      [0, 21],
      [0, -21],
      ...(file === 'Checkbox' ? [[-21, 0] as [number, number]] : []),
    ];

    for (const [dx, dy] of points) {
      if (!(await hitsControl(control, dx, dy))) {
        misses.push(`${label} ${dx},${dy}`);
      }
    }
  }

  return misses;
};

// Each side of a control under 44px tall or wide where a point 21px from the centre misses it, as
// "<card>, <caption>, <kind> <w>x<h> <side>".
const hitMisses = async (input: Locator, name: string): Promise<string[]> => {
  // A radio is hidden: its label holds the hit area. So does the label box of a field.
  const radio = (await input.getAttribute('type')) === 'radio';
  const field = input.locator(
    'xpath=ancestor::label[@data-testid="field-box"][1]'
  );
  const boxed = (await field.count()) > 0 ? field : input;
  const control = radio ? input.locator('xpath=ancestor::label[1]') : boxed;
  const box = (await control.boundingBox())!;
  const [caption, kind] = await (radio ? control : input).evaluate(node => [
    node.closest('figure')?.querySelector('figcaption')?.textContent ?? '',
    `${node.tagName.toLowerCase()} ${node.getAttribute('type') ?? ''} ${
      node.getAttribute('aria-label') ?? node.textContent?.trim() ?? ''
    }`.trim(),
  ]);
  const where = `${name}, ${caption}, ${kind} ${Math.round(box.width)}x${Math.round(box.height)}`;
  const points: [string, number, number][] = [];
  const misses: string[] = [];

  if (box.height < 44) {
    points.push(['below', 0, 21], ['above', 0, -21]);
  }

  if (box.width < 44) {
    points.push(['right', 21, 0], ['left', -21, 0]);
  }

  for (const [side, dx, dy] of points) {
    if (!(await hitsControl(control, dx, dy))) {
      misses.push(`${where} ${side}`);
    }
  }

  return misses;
};

test('the tick shows on a checked checkbox and not on an unchecked one', async ({
  page,
}) => {
  await open(page, 'Checkbox');

  const tick = (label: string) =>
    state(page, label)
      .getByRole('checkbox')
      .locator('xpath=following-sibling::*[1]');

  await expect(tick('Checkbox on · default')).toBeVisible();
  await expect(tick('Checkbox off · default')).toBeHidden();

  // The card stretches the box. The tick still lies inside the 20px input.
  const input = (await state(page, 'Checkbox on · default')
    .getByRole('checkbox')
    .boundingBox())!;
  const mark = (await tick('Checkbox on · default').boundingBox())!;

  expect(mark.x).toBeGreaterThanOrEqual(input.x);
  expect(mark.y).toBeGreaterThanOrEqual(input.y);
  expect(mark.x + mark.width).toBeLessThanOrEqual(input.x + input.width);
  expect(mark.y + mark.height).toBeLessThanOrEqual(input.y + input.height);
});

// EXP-01, NFR-05: the Event window field's line looks as a Layer row description does, and it sits in the group under the last row.
test('the Event window field sits under the last Layer row, with a description line', async ({
  page,
}) => {
  await open(page, 'LayerGroup');

  const group = state(
    page,
    'LayerGroup · Pins, with the Event window'
  ).getByRole('group', { name: 'Pins' });
  const line = group.getByText(
    'Years before and after a birth, death or other point event'
  );
  const last = (await group
    .getByRole('checkbox', { name: 'Uncertainty halos' })
    .boundingBox())!;
  const field = (await group
    .getByRole('radiogroup', { name: 'Event window' })
    .boundingBox())!;

  expect(await style(line, 'color')).toBe(
    await computed(page, 'div', 'color', 'var(--ink-3)')
  );
  expect(await style(line, 'font-size')).toBe(
    await computed(page, 'div', 'font-size', 'var(--type-small-size)')
  );
  expect(field.y).toBeGreaterThan(last.y + last.height);
});

// NFR-06 (SC.14): a nested part is its outer rounding (12px) minus the 4px gap.
test.describe('a nested part rounds at 8px', () => {
  const corner = (locator: Locator) =>
    locator
      .first()
      .evaluate(node => getComputedStyle(node).borderTopLeftRadius);

  test('the Segmented item', async ({ page }) => {
    await open(page, 'Segmented');

    expect(
      await corner(state(page, 'Segmented · default').locator('label'))
    ).toBe('8px');
  });

  test('the Menu item', async ({ page }) => {
    await open(page, 'MenuPanel');

    expect(
      await corner(state(page, 'MenuPanel · open').getByRole('menuitem'))
    ).toBe('8px');
  });

  test('the Panel tab', async ({ page }) => {
    await open(page, 'Panel');

    expect(
      await corner(state(page, 'Panel · Filters tab').getByRole('tab'))
    ).toBe('8px');
  });
});

test.describe('on a phone', () => {
  // Reduced motion keeps the toast still while the test measures its box.
  test.use({ reducedMotion: 'reduce', viewport: { height: 844, width: 392 } });

  const fontSize = (field: Locator) =>
    field.evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize));

  // A phone browser zooms the page when the text of a focused field is under 16px (NFR-05).
  // The floor is that browser rule, so it is a fixed 16px and not a token.
  test('each field has text of at least 16px', async ({ page }) => {
    for (const [file, label, role] of [
      ['TextField', 'TextField · focus', 'textbox'],
      ['DateField', 'DateField · default', 'textbox'],
      ['TextAreaField', 'TextAreaField · default', 'textbox'],
      ['FuzzyDateField', 'FuzzyDateField · empty', 'textbox'],
      ['SelectField', 'SelectField · error', 'combobox'],
      ['TokenField', 'TokenField · empty', 'textbox'],
      ['SearchBar', 'SearchBar · bar', 'searchbox'],
    ] as const) {
      await open(page, file);

      const field = state(page, label).getByRole(role);

      await field.focus();
      expect(await fontSize(field), label).toBeGreaterThanOrEqual(16);
    }
  });

  // MAP-03: the app's sheet has no Play, so the card measures the row.
  test('the date row of the phone sheet has 4px gaps, and 8px before Play', async ({
    page,
  }) => {
    await open(page, 'DateDock');

    const figure = state(page, 'DateDock · phone sheet');
    const [back, date, forward, play] = await Promise.all(
      [
        figure.getByRole('button', { name: 'Back' }),
        // The parent of the input draws the border of the field.
        figure.getByRole('textbox', { name: 'Date shown' }).locator('xpath=..'),
        figure.getByRole('button', { name: 'Forward' }),
        figure.getByRole('button', { name: 'Play through time' }),
      ].map(async control => (await control.boundingBox())!)
    );

    expect(date.x - (back.x + back.width)).toBeCloseTo(4, 1);
    expect(forward.x - (date.x + date.width)).toBeCloseTo(4, 1);
    expect(play.x - (forward.x + forward.width)).toBeCloseTo(8, 1);
  });

  test('a checkbox, chip, segment, tab and icon button each have a 44 x 44px hit area', async ({
    page,
  }) => {
    expect(await hitAreaMisses(page, HIT_CASES)).toEqual([]);
  });

  test('the search pill and the layers button are at least 44px tall and wide', async ({
    page,
  }) => {
    for (const [file, label, target] of [
      [
        'SearchBar',
        'SearchBar · pill',
        (figure: Locator) => figure.getByRole('searchbox'),
      ],
      [
        'LayersButton',
        'LayersButton · default',
        (figure: Locator) =>
          figure.getByRole('button', { name: 'Layers and filters' }),
      ],
    ] as const) {
      await open(page, file);

      const box = (await target(state(page, label)).boundingBox())!;

      expect(box.height, label).toBeGreaterThanOrEqual(44);
      expect(box.width, label).toBeGreaterThanOrEqual(44);
    }
  });

  test('an event chip is 44px tall and a removable chip 28px', async ({
    page,
  }) => {
    await open(page, 'Chip');
    expect(await buttonHeight(page, 'Chip · default', 'Birth')).toBe(44);

    await open(page, 'RemovableChip');
    expect(
      await buttonHeight(page, 'RemovableChip · default', 'Remove Birth')
    ).toBe(28);
  });

  test('each control under 44px tall or wide keeps a 44px hit area', async ({
    page,
  }) => {
    // The test opens every card. It takes up to 28 s on a CI runner, against a 30 s limit.
    test.slow();

    const failures: string[] = [];

    for (const { name } of CARDS) {
      await open(page, name);

      const controls = page
        .locator(
          ':is(button, input, select, a, [role="tab"]):not(:disabled):not([inert] *)'
        )
        .filter({ visible: true });
      const count = await controls.count();

      for (let i = 0; i < count; i += 1) {
        failures.push(...(await hitMisses(controls.nth(i), name)));
      }
    }

    expect(failures).toEqual([]);
  });

  // NFR-05: the phone box keeps its 60px, and Retry its 44px.
  test('the banner has the floating shadow, a 60px box and a 44px Retry 8px from its top, bottom and right edge', async ({
    page,
  }) => {
    await open(page, 'Banner');

    expect(await bannerLook(page)).toEqual({
      background: INK,
      bottom: 8,
      height: 60,
      retry: 44,
      right: 8,
      shadow: await computed(
        page,
        'div',
        'box-shadow',
        'var(--shadow-floating)'
      ),
      top: 8,
    });
  });

  test('a placed banner sits at layout.phone.banner-top and a placed toast 140px from the bottom, size.gutter-phone from each side', async ({
    page,
  }) => {
    const place = async (
      file: string,
      label: string,
      role: 'alert' | 'status'
    ) => {
      await open(page, file);

      const control = state(page, label).getByRole(role);

      await control.evaluate(node => node.setAttribute('data-placed', ''));

      return (await control.boundingBox())!;
    };

    const top = await place('Banner', 'Banner · offline', 'status');
    const bottom = await place('Toast', 'Toast · success', 'status');

    // The gutter is a rem token, so it is 16px at the 16px root of the gallery.
    const gutter = Number.parseFloat(size['gutter-phone']) * REM_PX;

    expect(top.y).toBe(layoutPx.phone['banner-top']);
    expect(844 - (bottom.y + bottom.height)).toBe(
      layoutPx.phone['date-message-bottom']
    );

    for (const box of [top, bottom]) {
      expect(box.x).toBe(gutter);
      expect(box.x + box.width).toBe(392 - gutter);
    }
  });

  // NFR-05
  test('the hero of the sign-in layout has a 36px wordmark', async ({
    page,
  }) => {
    await open(page, 'SignInLayout');

    const hero = state(page, 'SignInLayout · hero and form').locator(
      '[data-slot="hero"] img:visible'
    );

    expect((await round(hero)).height).toBe(36);
  });
});

// PIN-01: the Person field list and the Add a pin button, from their cards.
test.describe('the Person field list and the Add a pin button', () => {
  test('the list is 512px wide, the no-match notice 264px, and three rows fit with no scroll', async ({
    page,
  }) => {
    await open(page, 'PersonFieldList');

    const list = (label: string) =>
      state(page, label).getByRole('listbox', { name: 'People' });

    expect(
      Math.round(
        (await list('PersonFieldList · three rows').boundingBox())!.width
      )
    ).toBe(512);
    expect(
      Math.round(
        (await list('PersonFieldList · no match').boundingBox())!.width
      )
    ).toBe(264);

    const fit = await list('PersonFieldList · three rows').evaluate(node => ({
      client: node.clientHeight,
      scroll: node.scrollHeight,
    }));

    expect(fit.scroll).toBeLessThanOrEqual(fit.client);

    const four = await list('PersonFieldList · four rows, scrolls').evaluate(
      node => {
        const rows = [...node.querySelectorAll('[role="option"]')];
        const third = rows[2].getBoundingClientRect();

        return {
          client: node.clientHeight,
          scroll: node.scrollHeight,
          // The third row ends inside the list.
          thirdFits: third.bottom <= node.getBoundingClientRect().bottom + 0.5,
        };
      }
    );

    expect(four.scroll).toBeGreaterThan(four.client);
    expect(four.thirdFits).toBe(true);
  });

  test('the button is 40px high in each look', async ({ page }) => {
    await open(page, 'AddPinButton');

    for (const look of ['default', 'hover', 'active', 'focus']) {
      expect(
        await buttonHeight(page, `AddPinButton · ${look}`, 'Add a pin'),
        look
      ).toBe(40);
    }
  });
});

// EXP-04: the results list of the search, from its cards.
test.describe('the results list of the search bar', () => {
  test('hangs 4px under the form, on its left edge, as wide as the form in the bar and in the pill', async ({
    page,
  }) => {
    await open(page, 'SearchBar');

    for (const form of ['bar', 'pill'] as const) {
      const figure = state(page, `SearchBar · ${form} with results`);
      const box = (await figure.getByRole('search').boundingBox())!;
      const list = (await figure.getByRole('listbox').boundingBox())!;

      expect(list.x, form).toBeCloseTo(box.x, 0);
      expect(list.y - (box.y + box.height), form).toBeCloseTo(4, 0);
      expect(list.width, form).toBeCloseTo(box.width, 0);
    }
  });
});

test.describe('the row cards at their width', () => {
  for (const name of ['PersonRow', 'RelationshipRow', 'PickerRow']) {
    const card = CARDS.find(item => item.name === name)!;

    test.describe(name, () => {
      // The card `width` is the whole frame, so the viewport is as wide as the card.
      test.use({ viewport: { height: 900, width: card.width! } });

      test('shows each name on one line, where no text overlaps other text, inside the frame', async ({
        page,
      }) => {
        await open(page, name);

        const reach = await ringReach(page);
        const rows = await page.getByRole('figure').evaluateAll(figures =>
          figures.map(figure => {
            const row = figure.lastElementChild!;
            // The text parts: each visible element with its own text. A 1px clipped part is hidden text.
            const parts = [row, ...row.querySelectorAll('*')]
              .filter(
                node =>
                  node.checkVisibility() &&
                  [...node.childNodes].some(
                    child => child.nodeType === 3 && child.textContent!.trim()
                  )
              )
              .map(node => ({
                box: node.getBoundingClientRect(),
                line: Number.parseFloat(getComputedStyle(node).lineHeight),
                text: node.textContent!.trim(),
              }))
              .filter(part => part.box.width > 1 && part.box.height > 1);

            return {
              box: row.getBoundingClientRect(),
              caption: figure.querySelector('figcaption')!.textContent!,
              parts,
            };
          })
        );

        expect(rows.length).toBeGreaterThan(0);

        for (const { box, caption, parts } of rows) {
          const [name] = parts;

          expect(name.box.height, `${caption}: ${name.text}`).toBeLessThan(
            2 * name.line
          );

          for (const [i, a] of parts.entries()) {
            for (const b of parts.slice(i + 1)) {
              const apart =
                a.box.right <= b.box.left + 0.5 ||
                b.box.right <= a.box.left + 0.5 ||
                a.box.bottom <= b.box.top + 0.5 ||
                b.box.bottom <= a.box.top + 0.5;

              expect(apart, `${caption}: "${a.text}" and "${b.text}"`).toBe(
                true
              );
            }
          }

          // The row stays inside the preview padding, and its focus ring stays inside the card.
          expect(box.left, caption).toBeGreaterThanOrEqual(PREVIEW_PAD);
          expect(box.right, caption).toBeLessThanOrEqual(
            card.width! - PREVIEW_PAD
          );
          expect(box.left - reach, caption).toBeGreaterThanOrEqual(0);
          expect(box.right + reach, caption).toBeLessThanOrEqual(card.width!);
          expect(box.bottom + reach, caption).toBeLessThanOrEqual(card.height);
        }

        const scroll = await page.evaluate(
          pad => ({
            // The page is at least as tall as the viewport, so measure to the end of the last case.
            height: Math.ceil(
              [...document.querySelectorAll('figure')]
                .at(-1)!
                .getBoundingClientRect().bottom +
                scrollY +
                pad
            ),
            width: document.documentElement.scrollWidth,
          }),
          PREVIEW_PAD
        );

        expect(scroll.width).toBeLessThanOrEqual(card.width!);
        expect(scroll.height).toBeLessThanOrEqual(card.height);
      });
    });
  }
});

test.describe('hover', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  const background = (button: Locator) =>
    button.evaluate(node => getComputedStyle(node).backgroundColor);

  const copyChain = (page: Page) =>
    state(page, 'Button secondary · default').getByRole('button', {
      name: 'Copy chain',
    });

  test.describe('on a touch screen', () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { height: 844, width: 392 },
    });

    test('a tap leaves the background unchanged', async ({ page }) => {
      await open(page, 'Button');
      expect(
        await page.evaluate(() => matchMedia('(hover: hover)').matches)
      ).toBe(false);

      const button = copyChain(page);

      await button.scrollIntoViewIfNeeded();

      const rest = await background(button);
      const box = (await button.boundingBox())!;

      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      // The press colour returns to the rest colour over the button's transition.
      await expect.poll(() => background(button)).toBe(rest);
    });
  });

  test('a mouse over a button tints it', async ({ page }) => {
    await open(page, 'Button');

    const button = copyChain(page);

    await button.scrollIntoViewIfNeeded();

    const rest = await background(button);

    await button.hover();
    // The tint appears over the button's transition.
    await expect.poll(() => background(button)).not.toBe(rest);
  });
});

test.describe('a busy Button', () => {
  const busy = (page: Page, label: string) =>
    state(page, label).getByRole('button', { name: 'Saving…' });

  test('its spinner turns once a second at a constant speed', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open(page, 'Button');

    const spinner = busy(page, 'Button · busy').locator('svg');

    await expect(spinner).toHaveCSS('animation-duration', '1s');
    await expect(spinner).toHaveCSS('animation-timing-function', 'linear');
    await expect(spinner).toHaveCSS('animation-iteration-count', 'infinite');
  });

  test('with reduced motion, its spinner does not turn', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'Button');
    await expect(busy(page, 'Button · busy').locator('svg')).toHaveCSS(
      'animation-name',
      'none'
    );
  });

  for (const [busyLabel, disabledLabel] of [
    ['Button · busy', 'Button · disabled'],
    ['Button secondary · busy', 'Button secondary · disabled'],
  ]) {
    test(`${busyLabel} has the disabled colours of its variant`, async ({
      page,
    }) => {
      await open(page, 'Button');

      const look = (node: Locator) =>
        node.evaluate(element => {
          const style = getComputedStyle(element);

          return [
            style.backgroundColor,
            style.borderTopColor,
            style.color,
          ].join(' ');
        });
      const disabled = state(page, disabledLabel).getByRole('button');

      expect(await look(busy(page, busyLabel))).toBe(await look(disabled));
    });
  }
});

test.describe('at 1440px', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  const BRAND = 'rgb(38, 79, 41)';
  // A field shows focus as a 2px border on its box. These two states draw it in their tone.
  const BORDER = new Map([
    ['TextField · error', 'rgb(180, 65, 47)'],
    ['TextField · warning', 'rgb(183, 121, 31)'],
  ]);

  test('Tab visits each enabled control with a 2px brand ring, and skips the disabled ones', async ({
    page,
  }) => {
    for (const file of [
      'Button',
      'IconButton',
      'TextLink',
      'ArrowLink',
      'TextField',
      'Checkbox',
      'Chip',
      'Segmented',
      'Tabs',
    ]) {
      await open(page, file);

      const offset = await ringOffset(page);
      // A radio group is one tab stop: the radios of one name in one form.
      const stops = await page
        .locator(':is(button, input, a)')
        .evaluateAll(nodes => {
          const enabled = nodes.filter(
            node =>
              !(node as HTMLButtonElement).disabled &&
              node.checkVisibility() &&
              // Only the selected tab of a tab list is in the tab order.
              (node as HTMLElement).tabIndex >= 0
          ) as HTMLInputElement[];
          const radios = enabled.filter(node => node.type === 'radio');

          return (
            enabled.length -
            radios.length +
            new Set(
              radios.map(
                radio =>
                  `${[...document.forms].findIndex(form => form === radio.form)} ${radio.name}`
              )
            ).size
          );
        });

      await page.locator('body').click({ position: { x: 1, y: 1 } });

      for (let i = 0; i < stops; i++) {
        await page.keyboard.press('Tab');

        const focused = page.locator(':focus');
        const label = await focused.evaluate(
          node =>
            node.closest('figure')?.querySelector('figcaption')?.textContent ??
            ''
        );
        const where = `${file} stop ${i + 1}, ${label}`;

        if (
          await focused.evaluate(
            node =>
              node instanceof HTMLInputElement &&
              ['password', 'search', 'text'].includes(node.type)
          )
        ) {
          expect(
            await focused.evaluate(node => {
              const box = getComputedStyle(node.parentElement!);

              return [
                box.borderTopWidth,
                box.borderTopColor,
                getComputedStyle(node).outlineStyle,
              ];
            }),
            where
          ).toEqual(['2px', BORDER.get(label) ?? BRAND, 'none']);

          continue;
        }

        const ring = await focused.evaluate(node => {
          // A TextLink anchor has no outline: its first child holds the ring, so the hit-area padding does not enlarge it.
          const inner =
            node instanceof HTMLAnchorElement &&
            getComputedStyle(node).outlineStyle === 'none'
              ? node.firstElementChild
              : null;
          // A field box is a label too, but the eye button inside it has its own ring.
          const style = getComputedStyle(
            node.closest('label:not([data-testid="field-box"])') ??
              inner ??
              node
          );

          return {
            colour: style.outlineColor,
            disabled: (node as HTMLButtonElement).disabled === true,
            offset: style.outlineOffset,
            style: style.outlineStyle,
            width: style.outlineWidth,
          };
        });

        expect({ ...ring, colour: undefined }, where).toEqual({
          colour: undefined,
          disabled: false,
          offset,
          style: 'solid',
          width: '2px',
        });
        expect(ring.colour, where).toBe(BRAND);
      }
    }
  });

  // NFR-06
  test('each Text sample has the type tokens of its variant', async ({
    page,
  }) => {
    const states = CARDS.find(({ name }) => name === 'Text')!.states.filter(
      ({ props }) => 'variant' in props
    );

    await open(page, 'Text');
    await expect(page.getByText('Sample', { exact: true })).toHaveCount(
      states.length
    );

    for (const { label, props } of states) {
      const token = String(props.variant).replace(
        /[A-Z]/g,
        letter => `-${letter.toLowerCase()}`
      );
      // A probe that the same variables style, as the sample is.
      const { actual, expected } = await state(page, label)
        .getByText('Sample', { exact: true })
        .evaluate((node, name) => {
          const probe = document.createElement('div');

          probe.style.cssText = [
            ['font-family', 'font'],
            ['font-size', 'size'],
            ['font-weight', 'weight'],
            ['letter-spacing', 'tracking'],
            ['line-height', 'line'],
          ]
            .map(
              ([property, part]) => `${property}: var(--type-${name}-${part})`
            )
            .join(';');
          document.body.append(probe);

          const read = (element: Element) => {
            const style = getComputedStyle(element);

            return [
              style.fontFamily,
              style.fontSize,
              style.fontWeight,
              style.letterSpacing,
              style.lineHeight,
            ];
          };
          const result = { actual: read(node), expected: read(probe) };

          probe.remove();

          return result;
        }, token);

      expect(actual, label).toEqual(expected);
    }
  });

  test('the Wordmark icons are 44, 36 and 32px square on the l, m and s steps', async ({
    page,
  }) => {
    await open(page, 'Wordmark');

    for (const [step, size] of [
      ['l', 44],
      ['m', 36],
      ['s', 32],
    ] as const) {
      const icon = state(page, `Wordmark · ${step}`).locator('img');

      expect(
        await icon.evaluate(node => [
          node.getBoundingClientRect().width,
          node.getBoundingClientRect().height,
        ]),
        `Wordmark · ${step}`
      ).toEqual([size, size]);
    }
  });

  test('a button is 48, 40, 28 or 28px tall by size', async ({ page }) => {
    await open(page, 'Button');

    const height = (label: string) => buttonHeight(page, label, 'Copy chain');

    expect(await height('Button · size l')).toBe(48);
    expect(await height('Button secondary · default')).toBe(40);
    expect(await height('Button · size s')).toBe(28);
    expect(await height('Button · size xs')).toBe(28);
  });

  // NFR-05: the text of a control starts 12, 8 or 4px below the box top, on the 4px grid.
  test('the text of a button starts 12, 8 or 4px below the box top by size', async ({
    page,
  }) => {
    await open(page, 'Button');

    const offset = async (label: string) =>
      state(page, label)
        .getByRole('button', { name: 'Copy chain' })
        .evaluate(firstLineOffset, true);

    expect(await offset('Button · size l')).toBe(12);
    expect(await offset('Button secondary · default')).toBe(8);
    expect(await offset('Button · size s')).toBe(4);
  });

  // NFR-05, NFR-06
  test('a text area of two rows is 64px tall, with its first line on the 4px grid', async ({
    page,
  }) => {
    await open(page, 'TextAreaField');

    const area = state(page, 'TextAreaField · default').getByRole('textbox', {
      name: 'Notes',
    });

    await area.evaluate(node => {
      (node as HTMLTextAreaElement).rows = 2;
    });

    const wrap = area.locator('xpath=..');

    expect(Math.round((await wrap.boundingBox())!.height)).toBe(64);
    // The first line starts 8px below the box top: the border and the padding.
    expect(
      await area.evaluate(node => {
        const style = getComputedStyle(node);
        const box = node.parentElement!.getBoundingClientRect();

        return Math.round(
          node.getBoundingClientRect().top -
            box.top +
            parseFloat(style.paddingTop)
        );
      })
    ).toBe(8);
  });

  // NFR-06: a loading row is as high as the field that replaces it, so no field moves (#1141).
  test('a loading row is as high as its field: one bar 40px, two bars 64px', async ({
    page,
  }) => {
    await open(page, 'LoadingField');

    const rows = async (label: string) =>
      Math.round(
        (await state(page, label).getByTestId('loading-bars').boundingBox())!
          .height
      );

    expect(await rows('LoadingField · one bar')).toBe(40);
    expect(await rows('LoadingField · two bars')).toBe(64);
  });

  // NFR-05, NFR-06
  test('a medium button at 200% text is its line and two insets', async ({
    page,
  }) => {
    await open(page, 'Button');

    const copy = state(page, 'Button secondary · default').getByRole('button', {
      name: 'Copy chain',
    });

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });

    // 2 × 24 + 2 × 2 × 8 at 200%.
    expect(Math.round((await copy.boundingBox())!.height)).toBe(80);
  });

  // PIN-02
  test('a select in error stays 40px tall, with the icon 8px after the chevron', async ({
    page,
  }) => {
    await open(page, 'SelectField');

    const figure = state(page, 'SelectField · error');
    const wrap = figure.getByRole('combobox').locator('xpath=..');
    const chevron = (await wrap.locator('span').boundingBox())!;
    const icon = (await wrap.locator('> svg').boundingBox())!;

    expect(Math.round((await wrap.boundingBox())!.height)).toBe(40);
    expect(Math.round(icon.x - (chevron.x + chevron.width))).toBe(8);
  });

  // PIN-02
  test('a text area in error has the icon at the top right, keeps its height, and ends 8px before the icon', async ({
    page,
  }) => {
    await open(page, 'TextAreaField');

    const figure = state(page, 'TextAreaField · error');
    const area = figure.getByRole('textbox', { name: 'Notes' });
    const wrap = area.locator('xpath=..');
    const icon = (await wrap.locator('> svg').boundingBox())!;
    const outer = (await wrap.boundingBox())!;
    const text = (await area.boundingBox())!;
    const rest = (await state(page, 'TextAreaField · default')
      .getByRole('textbox', { name: 'Notes' })
      .locator('xpath=..')
      .boundingBox())!;

    expect(Math.round(outer.x + outer.width - (icon.x + icon.width))).toBe(13);
    expect(Math.round(icon.y - outer.y)).toBe(10);
    // The icon does not cover the textarea or its scrollbar.
    expect(Math.round(icon.x - (text.x + text.width))).toBe(8);
    // The 2px border takes 1px more on each side than at rest, so the height can differ by 2px.
    expect(Math.abs(outer.height - rest.height)).toBeLessThanOrEqual(2);
  });

  test('"Clear filters" on the Panel is 40px tall and narrower than the body', async ({
    page,
  }) => {
    await open(page, 'Panel');

    const figure = state(page, 'Panel · Filters tab');
    const clear = (await figure
      .getByRole('button', { name: 'Clear filters' })
      .boundingBox())!;
    const body = (await figure.getByRole('tabpanel').boundingBox())!;

    expect(Math.round(clear.height)).toBe(40);
    expect(clear.width).toBeLessThan(body.width);
  });

  test('the 28px button and the chip × keep a 44px hit area', async ({
    page,
  }) => {
    await open(page, 'Button');

    const copy = state(page, 'Button · size xs').getByRole('button', {
      name: 'Copy chain',
    });

    expect(await hitsControl(copy, 0, 21)).toBe(true);
    expect(await hitsControl(copy, 0, -21)).toBe(true);

    await open(page, 'RemovableChip');

    const remove = state(page, 'RemovableChip · default').getByRole('button', {
      name: 'Remove Birth',
    });

    expect(await hitsControl(remove, 21, 0)).toBe(true);
    expect(await hitsControl(remove, 0, -21)).toBe(true);
  });

  test('a small control has a 44px hit area', async ({ page }) => {
    expect(
      await hitAreaMisses(
        page,
        HIT_CASES.filter(([file]) => file !== 'IconButton')
      )
    ).toEqual([]);
  });

  test('the banner has the floating shadow, is 48px tall, and has Retry 10px from its top and bottom and 8px from its right edge', async ({
    page,
  }) => {
    await open(page, 'Banner');

    expect(await bannerLook(page)).toEqual({
      background: INK,
      bottom: 10,
      height: 48,
      retry: 28,
      right: 8,
      shadow: await computed(
        page,
        'div',
        'box-shadow',
        'var(--shadow-floating)'
      ),
      top: 10,
    });
  });

  test('the banner action takes a white focus ring', async ({ page }) => {
    await open(page, 'Banner');

    const retry = state(page, 'Banner · offline').getByRole('button', {
      name: 'Retry',
    });

    await retry.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(retry).toBeFocused();
    await expect(retry).toHaveCSS('outline-color', 'rgb(255, 255, 255)');
    await expect(retry).toHaveCSS('outline-width', '2px');
  });

  const notice = (page: Page, label: string) =>
    state(page, label).getByRole('status');

  test('a notice card has 28px buttons and is 360 wide, and 360 when large', async ({
    page,
  }) => {
    await open(page, 'NoticeCard');

    const first = notice(page, 'NoticeCard · one action');
    const button = first.getByRole('button').first();

    expect(Math.round((await button.boundingBox())!.height)).toBe(28);
    // The first line starts a multiple of 4px below the box top.
    expect(await button.evaluate(firstLineOffset, false)).toBe(4);
    expect(Math.round((await first.boundingBox())!.width)).toBe(360);
    expect(
      Math.round(
        (await notice(page, 'NoticeCard · large').boundingBox())!.width
      )
    ).toBe(360);
  });

  // MAP-03
  test('the Close of a notice card has a 44 x 44 hit area and covers no text', async ({
    page,
  }) => {
    await open(page, 'NoticeCard');

    const card = notice(page, 'NoticeCard · close');
    const close = card.getByRole('button', { name: 'Close' });

    expect(await hitsControl(close, 21, 0)).toBe(true);
    expect(await hitsControl(close, 0, 21)).toBe(true);
    expect(await hitsControl(close, -21, 0)).toBe(true);
    expect(await hitsControl(close, 0, -21)).toBe(true);

    const closeBox = (await close.boundingBox())!;
    const lineBox = (await card
      .getByText('Nobody in your tree')
      .boundingBox())!;

    expect(lineBox.x + lineBox.width).toBeLessThanOrEqual(closeBox.x);
  });

  // NFR-05: the field compensations are calc() values of tokens. At the default text size they keep their px values.
  test('a field keeps its px compensations, and the TextAreaField gutter is 39px', async ({
    page,
  }) => {
    await open(page, 'TextField');

    const error = state(page, 'TextField · error').locator('input');

    expect(await style(error.locator('..'), 'padding-left')).toBe('11px');
    expect(await style(error, 'margin-top')).toBe('-2px');
    expect(
      await style(
        state(page, 'TextField · default').locator('input'),
        'margin-top'
      )
    ).toBe('-1px');
    expect(
      await style(
        state(page, 'TextField · password').getByRole('button'),
        'margin-right'
      )
    ).toBe('-10px');

    await open(page, 'TextAreaField');
    expect(
      await style(
        state(page, 'TextAreaField · error').locator('textarea').locator('..'),
        'padding-right'
      )
    ).toBe('39px');
  });

  // NFR-05: the maximum, calc(100dvh - var(--layout-phone-sheet-top)), is 768px on an 844px phone.
  test('a Sheet at 392 × 844 takes the height of its content, at most 768px', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 392 });
    await open(page, 'Sheet');

    const dialog = state(page, 'Sheet · open').locator('dialog');
    const body = dialog.getByText('Content');

    expect((await dialog.boundingBox())!.height).toBeLessThan(200);

    await body.evaluate(node => {
      const tall = document.createElement('div');

      tall.style.height = '1000px';
      node.append(tall);
    });

    expect(await style(dialog, 'height')).toBe('768px');
    expect(
      await body.evaluate(node => node.scrollHeight > node.clientHeight)
    ).toBe(true);
  });

  // EXP-05, NFR-05 (M3.4.10)
  test('the Person sheet at 392 × 844 is at most 768px tall, with the name and dates in its head and no "Edit"', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 392 });
    await open(page, 'PersonSheet');

    const dialogOf = (label: string) => state(page, label).locator('dialog');
    const loaded = dialogOf('PersonSheet · Maria, five pins');
    const box = (await loaded.boundingBox())!;

    await expect(
      loaded.getByRole('heading', { name: 'Maria Rossouw' })
    ).toBeVisible();
    await expect(loaded.getByText('1850 – 1921')).toBeVisible();
    await expect(loaded.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
    expect(Math.round(box.height)).toBeLessThanOrEqual(768);

    // No name yet: the title is "Person" and there are no dates.
    const loading = dialogOf('PersonSheet · loading');

    await expect(
      loading.getByRole('heading', { name: 'Person' })
    ).toBeVisible();
    await expect(loading.locator('[aria-busy="true"]')).toBeVisible();

    const unknown = dialogOf('PersonSheet · unknown person');

    await expect(
      unknown.getByRole('heading', { name: 'Person' })
    ).toBeVisible();
    await expect(
      unknown.getByText("This person isn't in the tree.")
    ).toBeVisible();
  });

  test('a large notice card is no wider than a 320px container', async ({
    page,
  }) => {
    await open(page, 'NoticeCard');

    const card = notice(page, 'NoticeCard · large');

    // A block parent: a flex or grid parent would shrink the card by itself.
    await card.evaluate(node => {
      const parent = document.createElement('div');

      parent.style.width = '320px';
      node.replaceWith(parent);
      parent.append(node);
    });

    expect((await card.boundingBox())!.width).toBeLessThanOrEqual(320);
  });

  test('the progress bar fill eases over 0.17s', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open(page, 'ProgressBar');
    await expect(
      state(page, 'ProgressBar · 40').getByRole('progressbar').locator('span')
    ).toHaveCSS('transition-duration', '0.17s');
  });

  test('with reduced motion, the progress bar fill does not ease', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'ProgressBar');
    await expect(
      state(page, 'ProgressBar · 40').getByRole('progressbar').locator('span')
    ).toHaveCSS('transition-duration', '0s');
  });

  test('the callout has 12px padding and the floating shadow', async ({
    page,
  }) => {
    await open(page, 'Callout');

    const callout = state(page, 'Callout · error').getByRole('alert');

    await expect(callout).toHaveCSS('padding', '12px');
    await expect(callout).toHaveCSS(
      'box-shadow',
      await computed(page, 'div', 'box-shadow', 'var(--shadow-floating)')
    );
  });

  test('Close and Copy chain keep a 44 x 44px hit area', async ({ page }) => {
    await open(page, 'Popup');

    const popup = state(page, 'Popup · floating');

    for (const name of ['Close', 'Copy chain']) {
      const button = popup.getByRole('button', { name });

      for (const [dx, dy] of [
        [21, 0],
        [-21, 0],
        [0, 21],
        [0, -21],
      ]) {
        expect(
          await hitsControl(button, dx, dy),
          `${name} at ${dx},${dy}`
        ).toBe(true);
      }
    }
  });

  // NFR-06
  test('the icon of a button is 16px wide on the xs size and 20px on a round button', async ({
    page,
  }) => {
    await open(page, 'Button');

    const icon = (label: string, name: string) =>
      state(page, label).getByRole('button', { name }).locator('svg');

    expect((await round(icon('Button · size xs', 'Copy chain'))).width).toBe(
      16
    );
    expect((await round(icon('Button · round', 'Play'))).width).toBe(20);
  });

  // NFR-06
  test('an icon is 16, 20 or 24px wide on the s, m or l step', async ({
    page,
  }) => {
    await open(page, 'Icon');

    for (const [step, size] of [
      ['s', 16],
      ['m', 20],
      ['l', 24],
    ] as const) {
      expect(
        (await round(state(page, `Icon · search · ${step}`).locator('svg')))
          .width,
        `Icon · search · ${step}`
      ).toBe(size);
    }
  });

  // NFR-05: the steps are rem, so they follow the reader's text size.
  test('at 200% text an icon, the Wordmark and the Legend swatches are twice their size', async ({
    page,
  }) => {
    const wide = async (label: string, tag: 'img' | 'svg') =>
      (await round(state(page, label).locator(tag))).width;

    await open(page, 'Icon');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    expect(await wide('Icon · search · m', 'svg')).toBe(40);

    await open(page, 'Wordmark');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    expect(await wide('Wordmark · l', 'img')).toBe(88);

    await open(page, 'Legend');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });

    const legend = state(page, 'Legend · default');
    const sizes = (selector: string) =>
      legend.locator(selector).evaluateAll(svgs =>
        svgs.map(svg => {
          const { height, width } = svg.getBoundingClientRect();

          return [Math.round(width), Math.round(height)];
        })
      );

    expect(await sizes('svg:has(line)')).toEqual([
      [64, 24],
      [64, 24],
    ]);
    expect(await sizes('svg:has(circle)')).toEqual([[64, 48]]);
  });

  // NFR-06
  test('a checkbox row of size m is 44px tall', async ({ page }) => {
    await open(page, 'CheckboxField');

    const row = state(page, 'CheckboxField · size m')
      .getByRole('checkbox', { name: 'Pins' })
      .locator('xpath=ancestor::*[@data-size][1]');

    expect((await round(row)).height).toBe(44);
  });

  // NFR-06
  test('a large text field is as tall as the large field token', async ({
    page,
  }) => {
    await open(page, 'TextField');

    // The parent of the input draws the border of the field.
    const box = state(page, 'TextField · size l')
      .getByRole('textbox', { name: 'Name' })
      .locator('xpath=..');

    expect(await style(box, 'height')).toBe(
      await computed(page, 'div', 'height', 'var(--size-field-l)')
    );
  });

  // NFR-05
  test('the sign-in layout has the hero before the form, a 44px wordmark in the form and the sea background', async ({
    page,
  }) => {
    await open(page, 'SignInLayout');

    const layout = root(page, 'SignInLayout · hero and form');

    expect(
      (await slots(layout)).map(slot => slot.slice(0, slot.indexOf(':')))
    ).toEqual(['hero', 'form']);
    await expect(layout.locator('[data-slot="hero"]')).toContainText(
      'Your family, where they were.'
    );
    await expect(layout.locator('[data-slot="form"]')).toContainText(
      'Sign in to see your family on the map.'
    );
    expect(
      (await round(layout.locator('[data-slot="form"] img:visible'))).height
    ).toBe(44);
    expect(
      await style(layout.locator('[data-slot="hero"]'), 'background-color')
    ).toBe(await computed(page, 'div', 'background-color', map.sea));
  });

  // MAP-05
  test('a placed popup and a placed Pin popup have their right edge a gap left of x and their top a point-y above y', async ({
    page,
  }) => {
    for (const [file, label, gap] of [
      ['PlacedPopup', 'PlacedPopup · placed', 'popup-gap'],
      ['PlacedPinPopup', 'PlacedPinPopup · placed', 'pin-popup-gap'],
    ] as const) {
      await open(page, file);

      const figure = (await state(page, label).boundingBox())!;
      const popup = (await root(page, label).boundingBox())!;
      const px = async (token: string) =>
        Number.parseFloat(
          await computed(page, 'div', 'width', `var(--layout-${token})`)
        );

      expect(Math.round(popup.x + popup.width - figure.x), label).toBe(
        PLACED_X - (await px(gap))
      );
      expect(Math.round(popup.y - figure.y), label).toBe(
        PLACED_Y - (await px('popup-point-y'))
      );
    }
  });

  // EXP-04
  test('the Pin popup Place line sits between the dates and the address, and its span is --ink-3', async ({
    page,
  }) => {
    await open(page, 'PinPopup');

    const popup = root(page, 'PinPopup · place');
    const box = async (text: string) =>
      (await popup.getByText(text, { exact: true }).boundingBox())!;
    const dates = await box('FROM 1890 TO 1905');
    const name = await popup
      .getByRole('button', { name: 'Port Elizabeth' })
      .boundingBox();
    const address = await box('Address as recorded');

    expect(name!.y).toBeGreaterThan(dates.y);
    expect(name!.y).toBeLessThan(address.y);
    expect(await style(popup.getByText('1820–2021'), 'color')).toBe(
      await computed(page, 'div', 'color', 'var(--ink-3)')
    );
  });

  // MAP-05, NFR-05
  test('each swatch of the legend has the value of its map token', async ({
    page,
  }) => {
    await open(page, 'Legend');

    const legend = state(page, 'Legend · default');
    const [solid, dashed] = [0, 1].map(index =>
      legend.locator('line').nth(index)
    );
    const [halo, pin] = [0, 1].map(index =>
      legend.locator('circle').nth(index)
    );
    const hatch = legend.locator('span[aria-hidden="true"]').first();
    const paint = (property: string, value: string) =>
      computed(page, 'path', property, value);

    for (const line of [solid, dashed]) {
      expect(await style(line, 'stroke')).toBe(
        await paint('stroke', map.border.colour)
      );
      expect(await style(line, 'stroke-width')).toBe(
        await paint('stroke-width', `${map.border.width}px`)
      );
    }

    expect(await style(solid, 'stroke-dasharray')).toBe('none');
    expect(await style(dashed, 'stroke-dasharray')).toBe(
      await paint(
        'stroke-dasharray',
        `${map.border['dash-on']} ${map.border['dash-off']}`
      )
    );
    expect(await style(halo, 'fill')).toBe(
      await paint('fill', map['pin-halo'].colour)
    );
    expect(await style(halo, 'opacity')).toBe(String(map['pin-halo'].opacity));
    expect(await style(pin, 'fill')).toBe(await paint('fill', map.pin.colour));
    expect(await style(pin, 'fill-opacity')).toBe(
      String(map.pin['fuzzy-opacity'])
    );
    expect(await style(pin, 'stroke')).toBe(
      await paint('stroke', map.pin.halo)
    );
    expect(await style(pin, 'stroke-width')).toBe(
      await paint('stroke-width', `${map.pin['halo-width']}px`)
    );
    expect(await style(hatch, 'background-image')).toBe(
      await computed(
        page,
        'div',
        'background-image',
        `repeating-linear-gradient(45deg, ${HATCH_LINE} 0 3px, ${map.polity['free-state']} 3px 9px)`
      )
    );
  });

  // MAP-05
  test('the drawn marks state draws no hatch and one halo', async ({
    page,
  }) => {
    await open(page, 'Legend');

    const legend = state(page, 'Legend · drawn marks');

    // The uncertain row draws the halo and the pin, and the inferred row the ring and the pin: four circles.
    await expect(legend.locator('circle')).toHaveCount(4);
    // The two decorated spans are the swatch of "Approximate area" and the pill of "No known place": no hatch.
    await expect(legend.locator('span[aria-hidden="true"]')).toHaveCount(2);

    // BND-10: the swatch has the tint and the dotted line of an area on the map.
    const area = legend
      .getByText('Approximate area')
      .locator('span[aria-hidden="true"]');

    for (const [property, value] of [
      ['background-color', map.area.fill],
      ['border-top-color', map.area.colour],
    ]) {
      expect(await style(area, property), property).toBe(
        await computed(page, 'div', property, value)
      );
    }
    expect(await style(area, 'border-top-style')).toBe('dotted');
    await expect(
      legend.getByText('No known place').locator('span[aria-hidden="true"]')
    ).toHaveCount(1);
    // The two line swatches are 32 × 12px. The event glyphs are 1em square.
    await expect
      .poll(() =>
        legend.locator('svg:has(line)').evaluateAll(
          svgs =>
            svgs.filter(svg => {
              const { height, width } = svg.getBoundingClientRect();

              return width === 32 && height === 12;
            }).length
        )
      )
      .toBe(2);
    await expect(legend.getByText('Contested claim')).toHaveCount(0);
  });

  // PIN-10
  test('the ocean group pill is 32px high, 36px on hover and 28px pressed, and the legend swatch is a 32 × 16 pill', async ({
    page,
  }) => {
    await open(page, 'OceanGroup');

    const pill = (label: string) =>
      state(page, label).getByRole('button').locator('span').last();

    expect((await round(pill('OceanGroup · default'))).height).toBe(32);
    expect((await round(pill('OceanGroup · hover'))).height).toBe(36);
    expect((await round(pill('OceanGroup · active'))).height).toBe(28);
    await expect(
      state(page, 'OceanGroup · 1 Pin').getByRole('button', {
        name: 'No known place · 1 Pin',
      })
    ).toBeVisible();
    // The halo of the selected ring ends 4px past the ring, so a gap shows between the two, as the
    // Pin ring has. A browser can snap the 2.5px ring border to 2px, which adds 0.5px.
    const halo = await state(page, 'OceanGroup · selected')
      .getByTestId('ring')
      .evaluate(
        element =>
          -Number.parseFloat(getComputedStyle(element, '::after').top) -
          Number.parseFloat(getComputedStyle(element).borderTopWidth)
      );

    expect(halo).toBeGreaterThanOrEqual(4);
    expect(halo).toBeLessThanOrEqual(4.5);
    await open(page, 'Legend');
    expect(
      await round(
        state(page, 'Legend · drawn marks')
          .getByText('No known place')
          .locator('span[aria-hidden="true"]')
      )
    ).toEqual({ height: 16, width: 32 });
  });

  // NFR-06
  test('an SVG with role img stays out of the accessibility tree', async ({
    page,
  }) => {
    for (const file of ['Icon', 'Legend']) {
      await open(page, file);

      const drawn = page.locator('svg[role="img"][aria-hidden="true"]');

      expect(await drawn.count(), file).toBeGreaterThan(0);
      await expect(
        page.locator('svg[role="img"]:not([aria-hidden])')
      ).toHaveCount(0);
      expect(await page.locator('body').ariaSnapshot(), file).not.toMatch(
        /^[ \t]*- img/m
      );
    }
  });

  // PIN-06
  test('a fan of twelve Pins is 252px wide and tall, twice its 126px reach', async ({
    page,
  }) => {
    await open(page, 'PinFan');

    expect(await round(root(page, 'PinFan · twelve Pins'))).toEqual({
      height: 252,
      width: 252,
    });
  });

  // EXP-05
  test('a Pin row has the fills and the ring of a pick row, and a row with a reason has no look', async ({
    page,
  }) => {
    await open(page, 'PinRow');

    const fill = (label: string) =>
      style(
        root(page, label).locator('[class*="row"]').first(),
        'background-color'
      );
    const ring = (label: string) =>
      style(
        root(page, label).locator('[class*="row"]').first(),
        'outline-style'
      );

    expect(await fill('PinRow · hover')).toBe(
      await computed(page, 'div', 'background-color', 'var(--surface-2)')
    );
    expect(await fill('PinRow · pressed')).toBe(
      await computed(page, 'div', 'background-color', 'var(--segment)')
    );
    expect(await ring('PinRow · focus')).toBe('solid');
    expect(await ring('PinRow · default')).toBe('none');

    for (const label of ['PinRow · before 1652', 'PinRow · outside the map']) {
      expect(await fill(label), label).toBe(
        await computed(page, 'div', 'background-color', 'transparent')
      );
      expect(
        await style(state(page, label).getByText(/^Not on the map/), 'color'),
        label
      ).toBe(await computed(page, 'div', 'color', 'var(--ink-3)'));
    }
  });

  // EXP-05
  test('"Edit" sits at the end of the overline line of a Pin row, and the other lines use the width of the row', async ({
    page,
  }) => {
    await open(page, 'PinRow');

    const item = root(page, 'PinRow · with Edit');
    const row = (await item
      .getByRole('button', {
        exact: true,
        name: 'Residence, from 1870 to 1885',
      })
      .boundingBox())!;
    const link = item.getByRole('button', { name: /^Edit/ });
    const edit = (await link.boundingBox())!;
    const days = item.getByText('18 October 1880 – 31 December 1885');

    expect(edit.y).toBeLessThan(row.y + row.height / 4);
    expect(edit.x).toBeGreaterThan(row.x + row.width / 2);
    expect(edit.x + edit.width).toBeLessThanOrEqual(row.x + row.width);
    // A trial click fails if the row button covers "Edit".
    await link.click({ trial: true });
    // The days of the last chain row are one line, as long as "Edit" does not narrow the column.
    expect((await days.boundingBox())!.height).toBeLessThanOrEqual(
      Number.parseFloat(await style(days, 'line-height'))
    );
  });

  // EXP-05
  test('a Pin row takes Enter and Space as a click', async ({ page }) => {
    await open(page, 'PinRow');

    const row = root(page, 'PinRow · default').getByRole('button', {
      exact: true,
      name: 'Birth, about 1850',
    });

    // jsdom does not turn a key into a click. `PinRow.test.tsx` proves that a click runs `onSelect`.
    await row.evaluate(button => {
      button.dataset.clicks = '0';
      button.addEventListener('click', () => {
        button.dataset.clicks = String(Number(button.dataset.clicks) + 1);
      });
    });
    await row.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');

    await expect(row).toHaveAttribute('data-clicks', '2');
  });

  // EXP-05
  test('the body of the Person panel scrolls, the header stays, and the body takes the board padding', async ({
    page,
  }) => {
    await open(page, 'PersonPanel');

    const panel = root(page, 'PersonPanel · Maria, five pins');
    const body = panel.locator('[tabindex="0"]');
    const title = panel.getByRole('heading', { level: 3 });

    // The card shows the whole panel. The slot of the map caps its height, so cap it here too.
    await panel.evaluate(element => {
      element.style.maxHeight = '400px';
    });
    const before = (await title.boundingBox())!;

    // `jsdom` has no layout, so only a browser shows that the five rows pass the box.
    expect(
      await body.evaluate(
        element => element.scrollHeight - element.clientHeight
      )
    ).toBeGreaterThan(0);
    expect(await style(body, 'overflow-y')).toBe('auto');
    await body.evaluate(element => element.scrollTo(0, element.scrollHeight));
    expect(await body.evaluate(element => element.scrollTop)).toBeGreaterThan(
      0
    );
    expect((await title.boundingBox())!.y).toBe(before.y);
    // The override must win over the composed `body` rule of `Panel.module.css`.
    expect(await style(body, 'padding-top')).toBe(
      await computed(page, 'div', 'padding-top', 'var(--space-inset-xs)')
    );
  });

  // MAP-05
  test('the "Place names" row of the Layers tab is 44px tall', async ({
    page,
  }) => {
    await open(page, 'Panel');

    const row = state(page, 'Panel · Layers tab')
      .getByRole('checkbox', { name: 'Place names' })
      .locator('xpath=ancestor::*[@data-size][1]');

    expect((await round(row)).height).toBe(44);
  });

  // BND-03
  test('the type of a chain row is a small line right under its name', async ({
    page,
  }) => {
    await open(page, 'ChainRows');

    const row = state(page, 'ChainRows · names').getByRole('listitem').first();
    const name = row.getByText('Transvaal', { exact: true });
    const type = row.getByText('Province', { exact: true });

    expect(await style(type, 'font-size')).toBe(
      await computed(page, 'div', 'font-size', 'var(--type-small-size)')
    );
    const nameBox = (await name.boundingBox())!;

    expect((await type.boundingBox())!.y).toBeCloseTo(
      nameBox.y + nameBox.height,
      0
    );
  });

  // NFR-05
  test('a column layout has the header, the column and the action bar in slots, in that order', async ({
    page,
  }) => {
    await open(page, 'ColumnLayout');

    const layout = root(page, 'ColumnLayout · form with an action bar');
    const children = layout.locator(':scope > *');

    expect(
      await children.evaluateAll(nodes => nodes.map(node => node.tagName))
    ).toEqual(['HEADER', 'MAIN', 'DIV']);
    await expect(children.first()).toContainText('People');
  });

  // NFR-05
  test('a map layout has its nine slots in order', async ({ page }) => {
    await open(page, 'MapLayout');

    expect(await slots(root(page, 'MapLayout · text in each slot'))).toEqual([
      'search:search',
      'action:action',
      'account:account',
      'zoom:zoom',
      'layers:layers',
      'panel:panel',
      'dock:dock',
      'credits:credits',
      'overlay:overlay',
    ]);
  });

  // NFR-05
  test('the overlay text of a map layout is at the top of its slot only with overlayAt top', async ({
    page,
  }) => {
    await open(page, 'MapLayout');

    const gap = async (label: string) => {
      const layout = root(page, label);
      const slot = (await layout
        .locator('[data-slot="overlay"]')
        .boundingBox())!;
      const text = (await layout
        .locator('[data-slot="overlay"]')
        .getByText('overlay', { exact: true })
        .boundingBox())!;

      return Math.round(text.y - slot.y);
    };

    expect(await gap('MapLayout · overlay at the top')).toBe(0);
    expect(await gap('MapLayout · text in each slot')).toBeGreaterThan(0);
  });

  test('an info toast has an --info-border icon and a --line border', async ({
    page,
  }) => {
    await open(page, 'Toast');

    const toast = state(page, 'Toast · info').getByRole('status');
    const info = await computed(page, 'div', 'color', 'var(--info-border)');
    const line = await computed(page, 'div', 'border-color', 'var(--line)');

    await expect(toast.locator('svg')).toHaveCSS('color', info);
    await expect(toast).toHaveCSS('border-top-color', line);
  });

  test.describe('a toast rises in', () => {
    const toast = (page: Page) =>
      state(page, 'Toast · success').getByRole('status');

    test('with motion allowed', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await open(page, 'Toast');
      await expect(toast(page)).not.toHaveCSS('animation-name', 'none');
    });

    test('not when reduced motion is on', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, 'Toast');
      await expect(toast(page)).toHaveCSS('animation-name', 'none');
    });
  });
});
