import { describe, expect, it } from 'vitest';

import { ruleLines, section } from '@ks/scripts/__tests__/markdown';

const DOC = [
  '# Doc',
  '',
  '## One',
  '',
  '- a rule',
  '',
  '| What | Where |',
  '| ---- | ----- |',
  '| row  | here  |',
  '',
  '## Two',
  '',
  'Text.',
].join('\n');

describe('section', () => {
  it('gives the text under a heading, up to the next one', () => {
    expect(section(DOC, 'One').split('\n')[0]).toBe('One');
    expect(section(DOC, 'One')).not.toContain('Text.');
    expect(section(DOC, 'Two')).toContain('Text.');
  });

  it('gives an empty text for a heading that the doc lacks', () => {
    expect(section(DOC, 'Three')).toBe('');
  });
});

describe('ruleLines', () => {
  // A renamed header row must not count as a rule.
  it('counts list items and table body rows, not the header or separator', () => {
    expect(ruleLines(section(DOC, 'One'))).toEqual([
      '- a rule',
      '| row  | here  |',
    ]);
  });

  it('counts no rule in a table with no body row', () => {
    expect(ruleLines('| What | Where |\n| ---- | ----- |\n')).toEqual([]);
  });
});
