import { describe, expect, it } from 'vitest';

import { tintProblems } from '@ks/lib/design/tints.mts';

describe('tintProblems', () => {
  // BND-01
  it('gives no message when each drawn Polity has a tint and each tint has an id', () => {
    expect(
      tintProblems(
        ['default', 'natal', 'limpopo'],
        ['natal'],
        ['natal', 'limpopo', 'lesotho']
      )
    ).toEqual([]);
  });

  it('gives a message for a drawn Polity with no tint', () => {
    expect(
      tintProblems(['default', 'natal'], ['natal', 'winburg'], ['natal'])
    ).toEqual(['winburg is drawn and has no map.polity tint']);
  });

  it('gives a message for a tint with no id in data/polities.json', () => {
    expect(
      tintProblems(['default', 'natal', 'utrecht'], ['natal'], ['natal'])
    ).toEqual([
      'utrecht is a map.polity tint with no id in data/polities.json',
    ]);
  });

  it('wants no id for the tint default', () => {
    expect(tintProblems(['default'], [], [])).toEqual([]);
  });

  it('gives each message once for a Polity that several shapes draw', () => {
    expect(tintProblems(['default'], ['winburg', 'winburg'], [])).toEqual([
      'winburg is drawn and has no map.polity tint',
    ]);
  });

  it('gives both kinds of message together', () => {
    expect(tintProblems(['default', 'utrecht'], ['winburg'], [])).toEqual([
      'winburg is drawn and has no map.polity tint',
      'utrecht is a map.polity tint with no id in data/polities.json',
    ]);
  });
});
