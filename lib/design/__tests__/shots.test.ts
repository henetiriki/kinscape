import { afterEach, describe, expect, it, vi } from 'vitest';

import { settleSnapshot, shotFor } from '@ks/lib/design/shots.mts';

describe('settleSnapshot', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'fonts');
  });

  // PIN-10
  it('asks for the fonts, then calculates each select again and keeps its display', async () => {
    document.body.innerHTML =
      '<select style="display: block"></select><select></select>';

    let loaded = false;

    // jsdom has no font set. The fonts load only when the function awaits `ready`.
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        ready: {
          then: (resolve: () => void) => {
            loaded = true;
            resolve();
          },
        },
      },
    });

    const layouts: [string, boolean][] = [];

    vi.spyOn(document.body, 'getBoundingClientRect').mockImplementation(() => {
      layouts.push(['body', loaded]);

      return new DOMRect();
    });

    for (const select of document.querySelectorAll('select')) {
      vi.spyOn(select, 'getBoundingClientRect').mockImplementation(() => {
        layouts.push([select.style.display, loaded]);

        return new DOMRect();
      });
    }

    await settleSnapshot();

    expect(layouts).toEqual([
      ['body', false],
      ['none', true],
      ['none', true],
    ]);
    expect(
      Array.from(
        document.querySelectorAll('select'),
        select => select.style.display
      )
    ).toEqual(['block', '']);
  });
});

describe('shotFor', () => {
  it.each([
    ['map-phone', 392, 844, 2, false],
    ['sign-in-phone-error', 392, 844, 2, false],
    ['map-style-phone', 392, 844, 2, true],
    ['map-phone-landscape', 844, 392, 2, false],
    ['map-style', 1440, 900, 1, true],
    ['fuzzy-date-readings', 1440, 900, 1, true],
    ['map-desktop', 1440, 900, 1, false],
  ])('%s', (name, width, height, scale, fullPage) => {
    expect(shotFor(name)).toEqual({ fullPage, height, scale, width });
  });
});
