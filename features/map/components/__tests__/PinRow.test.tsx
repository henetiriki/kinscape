import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ListedPin, UnmappedPin } from '@ks/lib/domain/pins/types';

import { PinRow } from '@ks/features/map/components/PinRow';
import { LISTED_PINS, polityPart } from '@ks/lib/design/samples.mts';

// A Birth, about 1850, at Wynberg, in the Cape Colony.
const PIN = LISTED_PINS[0];

describe('PinRow', () => {
  // EXP-05
  it('shows the overline, the reading, the recorded date, the Place and the chain', () => {
    render(<PinRow pin={PIN} />);

    expect(screen.getByRole('button').textContent).toBe(
      'BirthAbout 1850ABT 1850WynbergCape ColonyColony'
    );
  });

  // EXP-05
  it('shows a row with its type, then its parent with its type', () => {
    render(<PinRow pin={LISTED_PINS[4]} />);

    expect(
      screen.getAllByRole('listitem').map(({ textContent }) => textContent)
    ).toEqual([
      'Cape of Good Hope/Cape ProvinceProvince',
      'Union of South AfricaCountry',
    ]);
  });

  // EXP-05
  it('shows the district first, with "District", then the colony', () => {
    render(
      <PinRow
        pin={{
          ...PIN,
          chain: [
            {
              parents: [],
              rows: [
                { name: 'Zeerust', polity: 'z', type: 'district' },
                { name: 'Cape Colony', polity: 'c', type: 'colony' },
              ],
              validFrom: PIN.chain[0].validFrom,
              validTo: PIN.chain[0].validTo,
            },
          ],
        }}
      />
    );

    expect(
      screen.getAllByRole('listitem').map(({ textContent }) => textContent)
    ).toEqual(['ZeerustDistrict', 'Cape ColonyColony']);
  });

  // PIN-05
  it('shows both polities with their days for a chain of two parts', () => {
    render(
      <PinRow
        pin={{
          ...PIN,
          chain: [
            polityPart('1652-01-01', '1652-01-11', 'Cape Colony'),
            polityPart('1652-01-11', null, 'Union'),
          ],
        }}
      />
    );

    expect(
      screen.getAllByRole('listitem').map(({ textContent }) => textContent)
    ).toEqual([
      'Cape Colony1 January 1652 – 10 January 1652',
      'UnionFrom 11 January 1652',
    ]);
  });

  // PIN-05
  it('reads "No boundary known on this date" for an empty chain', () => {
    render(<PinRow pin={{ ...PIN, chain: [] }} />);

    expect(screen.getAllByText('No boundary known on this date')).toHaveLength(
      1
    );
  });

  // EXP-05
  it('has no Place line for a Place with no name', () => {
    render(<PinRow pin={{ ...PIN, placeName: undefined }} />);

    expect(screen.queryByText('Wynberg')).toBeNull();
  });

  // EXP-05
  it('names the button and "Edit" with the fan name (D3)', () => {
    render(<PinRow onEdit={() => {}} onSelect={() => {}} pin={PIN} />);

    expect(
      screen.getAllByRole('button', { name: 'Birth, about 1850' })
    ).toHaveLength(1);
    expect(
      screen.getAllByRole('button', { name: 'Edit, Birth, about 1850' })
    ).toHaveLength(1);
  });

  // EXP-05
  it('describes the button with the Place and the chain (D5)', () => {
    render(<PinRow onSelect={() => {}} pin={PIN} />);

    expect(
      screen.getAllByRole('button', { description: /Wynberg.*Cape Colony/ })
    ).toHaveLength(1);
  });

  // EXP-05
  it('runs onSelect with the Pin on a click of a native button', () => {
    const onSelect = vi.fn();

    render(<PinRow onSelect={onSelect} pin={PIN} />);
    const row = screen.getByRole('button');

    // A native button turns Enter and Space into this click, so the browser covers the keys.
    expect(row.tagName).toBe('BUTTON');
    fireEvent.click(row);

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(PIN);
  });

  // EXP-05
  it('runs onEdit and not onSelect on "Edit"', () => {
    const onEdit = vi.fn();
    const onSelect = vi.fn();

    render(<PinRow onEdit={onEdit} onSelect={onSelect} pin={PIN} />);
    fireEvent.click(screen.getByRole('button', { name: /^Edit/ }));

    expect(onEdit).toHaveBeenCalledWith(PIN);
    expect(onSelect).not.toHaveBeenCalled();
  });

  // EXP-05
  it('has no "Edit" with no onEdit', () => {
    render(<PinRow onSelect={() => {}} pin={PIN} />);

    expect(screen.queryByText('Edit')).toBeNull();
  });

  // PIN-05
  it.each([
    ['before-map', 'Not on the map: it starts in 1652.', false],
    ['outside-map', 'Not on the map: this place is outside it.', false],
    [
      'outside-life',
      "Not on the map: its date is outside the person's life.",
      true,
    ],
  ] as const)(
    'with the reason %s: the line, no button, chain %s',
    (reason, text, chain) => {
      render(
        <PinRow
          onEdit={() => {}}
          onSelect={() => {}}
          pin={PIN}
          reason={reason}
        />
      );

      screen.getByText(text);
      expect(screen.queryByText('Cape Colony') !== null).toBe(chain);
      expect(
        screen.queryByRole('button', { name: 'Birth, about 1850' })
      ).toBeNull();
      screen.getByRole('button', { name: 'Edit, Birth, about 1850' });
    }
  );

  describe('with an inferred Place', () => {
    const inferred: ListedPin = { ...PIN, chain: [], inferredFrom: PIN.id };

    // PIN-10, PIN-05
    it('names the Place and the giver, with no chain', () => {
      render(<PinRow giver={PIN} onSelect={() => {}} pin={inferred} />);

      expect(screen.getByRole('button').textContent).toBe(
        'BirthAbout 1850ABT 1850WynbergPlace inferred from Birth, about 1850'
      );
      expect(screen.queryByText('Cape Colony')).toBeNull();
    });

    // PIN-10
    it('has no Place name for an unnamed Place', () => {
      render(
        <PinRow giver={PIN} pin={{ ...inferred, placeName: undefined }} />
      );

      screen.getByText('Place inferred from Birth, about 1850');
      expect(screen.queryByText('Wynberg')).toBeNull();
    });

    // PIN-10
    it('describes the button with the Place and the note', () => {
      render(<PinRow giver={PIN} onSelect={() => {}} pin={inferred} />);

      expect(
        screen.getAllByRole('button', {
          description: 'Wynberg Place inferred from Birth, about 1850',
        })
      ).toHaveLength(1);
    });

    // PIN-10
    it('shows the note and no chain with a reason', () => {
      render(<PinRow giver={PIN} pin={inferred} reason='outside-map' />);

      screen.getByText('Place inferred from Birth, about 1850');
      screen.getByText('Not on the map: this place is outside it.');
      expect(screen.queryByRole('button')).toBeNull();
    });

    // PIN-10, PIN-05
    it('shows the note and the reason, and no chain, for a date outside the life', () => {
      render(
        <PinRow
          giver={PIN}
          onSelect={() => {}}
          pin={{ ...inferred, chain: PIN.chain, eventType: 'residence' }}
          reason='outside-life'
        />
      );

      screen.getByText('Place inferred from Birth, about 1850');
      screen.getByText(
        "Not on the map: its date is outside the person's life."
      );
      expect(screen.queryByRole('listitem')).toBeNull();
      expect(screen.queryByText('Cape Colony')).toBeNull();
      expect(screen.queryByRole('button')).toBeNull();
    });

    // PIN-10
    it('shows no note without the giver', () => {
      render(<PinRow pin={inferred} />);

      expect(screen.queryByText(/Place inferred from/)).toBeNull();
    });
  });

  describe('with an Unmapped pin', () => {
    const unmapped: UnmappedPin = {
      date1: PIN.date1,
      eventType: PIN.eventType,
      id: PIN.id,
      personId: PIN.personId,
      qualifier: PIN.qualifier,
      span: PIN.span,
    };

    // PIN-10
    it('reads "No known place: shown off the coast", with no Place and no chain', () => {
      render(<PinRow onSelect={() => {}} pin={unmapped} />);

      expect(screen.getByRole('button').textContent).toBe(
        'BirthAbout 1850ABT 1850No known place: shown off the coast'
      );
    });

    // PIN-10
    it('describes the button with the note', () => {
      render(<PinRow onSelect={() => {}} pin={unmapped} />);

      expect(
        screen.getAllByRole('button', {
          description: 'No known place: shown off the coast',
        })
      ).toHaveLength(1);
    });

    // PIN-10, EXP-05
    it('reads "No known place" and the reason, and is not a button', () => {
      render(<PinRow pin={unmapped} reason='before-map' />);

      screen.getByText('No known place');
      screen.getByText('Not on the map: it starts in 1652.');
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  // EXP-05
  it('has no button with a reason and no onEdit', () => {
    render(<PinRow pin={PIN} reason='before-map' />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
