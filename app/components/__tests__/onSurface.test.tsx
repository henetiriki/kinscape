import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const rule = (file: string, selector: string) => {
  const css = `\n${readFileSync(join(process.cwd(), file), 'utf8')}`;
  const start = css.indexOf(`\n${selector} {`);

  return css.slice(start, css.indexOf('}', start));
};

// NFR-06: Vitest doesn't resolve `composes:`, so the rules are read as text.
it.each([
  ['features/map/components/Panel.module.css', '.panel', 'raised'],
  ['features/map/components/DateDock.module.css', '.dock', 'raised'],
  ['app/components/feedback/Toast.module.css', '.toast', 'floating'],
])(
  '%s sets %s at the %s level and draws no background, radius or shadow',
  (file, selector, level) => {
    const body = rule(file, selector);

    expect(body).toContain(
      `composes: ${level} from '@ks/app/components/foundation/Surface.module.css'`
    );
    expect(body).not.toMatch(/background|border-radius|box-shadow/);
  }
);

// NFR-06 (SC.14): a nested part takes the outer rounding minus the gap.
it.each([
  ['app/components/actions/Segmented.module.css', '.segItem', 'segment'],
  ['app/components/overlays/Menu.module.css', '.item', 'panel'],
  [
    'features/map/components/Panel.module.css',
    ".panel .head [role='tab']",
    'panel',
  ],
])('%s rounds %s as %s minus the inset gap', (file, selector, outer) => {
  expect(rule(file, selector)).toContain(
    `border-radius: calc(var(--radius-${outer}) - var(--space-inset-2xs));`
  );
});

it('draws the Checkbox border at the hairline width', () => {
  expect(
    rule('app/components/forms/Checkbox.module.css', '.checkbox')
  ).toContain('border: var(--border-hairline) solid');
});

it('keeps the shared Toast shape free of its own radius', () => {
  expect(
    rule('app/components/feedback/Toast.module.css', '.shape')
  ).not.toContain('border-radius');
});
