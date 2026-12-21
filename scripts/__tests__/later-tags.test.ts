import { describe, expect, it } from 'vitest';

import { linesWhere, readAll, tracked } from '@ks/scripts/__tests__/tracked';

// The test builds the tag from parts, so this file does not match itself.
const TAG = ['@', 'later'].join('');

/** Each `path:line` where the tag has no ` #<number>` after it. */
const untagged = (files: Record<string, string>): string[] =>
  linesWhere(files, line => new RegExp(`${TAG}(?! #\\d)`).test(line));

describe('untagged', () => {
  it('flags the tag with no number', () => {
    expect(untagged({ 'a.ts': `/** ${TAG} */` })).toEqual(['a.ts:1']);
  });

  it('flags the tag on its own line, with the line number', () => {
    expect(untagged({ 'a.ts': `x\n * ${TAG} soon\ny` })).toEqual(['a.ts:2']);
  });

  it('accepts the tag with an issue number', () => {
    expect(untagged({ 'a.ts': `/** ${TAG} #884 */` })).toEqual([]);
  });
});

describe('the tracked source', () => {
  it('tags each unused export with an issue number', () => {
    const files = readAll(tracked());

    expect(Object.keys(files)).toContain('app/@map/actions.ts');
    expect(untagged(files)).toEqual([]);
  });
});
