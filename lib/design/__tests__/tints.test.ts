import { describe, expect, it } from 'vitest';

import { neighbourProblems, tintProblems } from '@ks/lib/design/tints.mts';

// MAP-01
describe('neighbourProblems', () => {
  const tints = {
    'cape-colony': '#d3dcc4',
    'colony-of-natal': '#d4d9c0',
    default: '#dcd3bd',
    far: '#cbd6da',
  };
  const span = (
    polity: string,
    from: string,
    to: null | string,
    lines = ['border'],
    contested = false
  ) => ({ contested, from, lines, polity, to });
  const BEFORE = '1910-05-31';

  it('names two neighbours, the first day of their border and the distance', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1652-04-06', '1910-05-31'),
          span('colony-of-natal', '1879-10-01', '1910-05-31'),
        ],
        tints,
        BEFORE
      )
    ).toEqual([
      'cape-colony and colony-of-natal share a border from 1879-10-01, with a colour distance of 1.8',
    ]);
  });

  // BND-01
  it('counts a span with no end as open: it overlaps each later span', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1652-04-06', null),
          span('colony-of-natal', '1879-10-01', null),
        ],
        tints,
        BEFORE
      )
    ).toEqual([
      'cape-colony and colony-of-natal share a border from 1879-10-01, with a colour distance of 1.8',
    ]);
  });

  it('gives one message for a pair that shares several lines and shapes', () => {
    expect(
      neighbourProblems(
        [
          span('colony-of-natal', '1879-10-01', '1900-01-01', ['a', 'b']),
          span('cape-colony', '1652-04-06', '1890-01-01', ['b', 'a']),
          span('cape-colony', '1890-01-01', '1910-05-31', ['a']),
        ],
        tints,
        BEFORE
      )
    ).toEqual([
      'cape-colony and colony-of-natal share a border from 1879-10-01, with a colour distance of 1.8',
    ]);
  });

  it('gives no message for two tints that are 6 or more apart', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1800-01-01', '1900-01-01'),
          span('far', '1800-01-01', '1900-01-01'),
        ],
        tints,
        BEFORE
      )
    ).toEqual([]);
  });

  it('gives no message when the days do not overlap, also when one ends on the day the other starts', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1800-01-01', '1850-01-01'),
          span('colony-of-natal', '1850-01-01', '1900-01-01'),
        ],
        tints,
        BEFORE
      )
    ).toEqual([]);
  });

  it('gives no message when the shapes share no line', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1800-01-01', '1900-01-01', ['a']),
          span('colony-of-natal', '1800-01-01', '1900-01-01', ['b']),
        ],
        tints,
        BEFORE
      )
    ).toEqual([]);
  });

  it('gives no message for two shapes of one Polity', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1800-01-01', '1900-01-01'),
          span('cape-colony', '1850-01-01', '1900-01-01'),
        ],
        tints,
        BEFORE
      )
    ).toEqual([]);
  });

  it('counts no border from the day `before` on', () => {
    expect(
      neighbourProblems(
        [
          span('cape-colony', '1910-05-31', '1920-01-01'),
          span('colony-of-natal', '1910-05-31', '1920-01-01'),
        ],
        tints,
        BEFORE
      )
    ).toEqual([]);
  });

  it('gives a Polity with no tint the tint default', () => {
    expect(
      neighbourProblems(
        [
          span('british-kaffraria', '1800-01-01', '1900-01-01'),
          span('queen-adelaide-province', '1800-01-01', '1900-01-01'),
        ],
        tints,
        BEFORE
      )
    ).toEqual([
      'british-kaffraria and queen-adelaide-province share a border from 1800-01-01, with a colour distance of 0.0',
    ]);
  });

  // BND-04
  it('skips two contested shapes with the same days and lines', () => {
    expect(
      neighbourProblems(
        [
          span(
            'british-kaffraria',
            '1800-01-01',
            '1900-01-01',
            ['a', 'b'],
            true
          ),
          span(
            'queen-adelaide-province',
            '1800-01-01',
            '1900-01-01',
            ['b', 'a'],
            true
          ),
        ],
        tints,
        BEFORE
      )
    ).toEqual([]);
  });

  // BND-04
  it('checks two shapes with the same lines if one is not contested', () => {
    expect(
      neighbourProblems(
        [
          span('british-kaffraria', '1800-01-01', '1900-01-01', ['a'], true),
          span('queen-adelaide-province', '1800-01-01', '1900-01-01', ['a']),
        ],
        tints,
        BEFORE
      )
    ).toEqual([
      'british-kaffraria and queen-adelaide-province share a border from 1800-01-01, with a colour distance of 0.0',
    ]);
  });

  // BND-04
  it('checks a contested shape against another neighbour', () => {
    expect(
      neighbourProblems(
        [
          span('british-kaffraria', '1800-01-01', '1900-01-01', ['a'], true),
          span(
            'queen-adelaide-province',
            '1800-01-01',
            '1900-01-01',
            ['a'],
            true
          ),
          span('cape-colony', '1800-01-01', '1900-01-01', ['a']),
        ],
        {
          ...tints,
          'british-kaffraria': '#d3dcc4',
          'queen-adelaide-province': '#d3dcc4',
        },
        BEFORE
      )
    ).toEqual([
      'british-kaffraria and cape-colony share a border from 1800-01-01, with a colour distance of 0.0',
      'cape-colony and queen-adelaide-province share a border from 1800-01-01, with a colour distance of 0.0',
    ]);
  });
});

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
