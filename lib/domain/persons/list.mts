import type { PersonSummary } from '#ks/lib/domain/persons/types.ts';

type NameOf = Pick<PersonSummary, 'givenNames' | 'surname'>;

const collator = new Intl.Collator('en', { sensitivity: 'base' });

/** Lower case, no accents, one space between words. */
const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Orders Persons by surname, then given names, ignoring case and accents. */
export const byName = (a: NameOf, b: NameOf): number =>
  collator.compare(a.surname, b.surname) ||
  collator.compare(a.givenNames, b.givenNames);

/**
 * Whether a Person matches what the user typed, on part of the given names, surname, "given
 * surname", "surname, given", the maiden name or a variant. `undefined` is no match. A `variant`
 * is set when no name matched and that spelling did.
 */
export const matchesQuery = (
  person: PersonSummary,
  query: string
): { variant?: string } | undefined => {
  const wanted = plain(query);
  const { givenNames, maidenName, surname } = person;
  const names = [
    givenNames,
    surname,
    `${givenNames} ${surname}`,
    `${surname}, ${givenNames}`,
    maidenName,
  ];

  if (wanted === '' || names.some(name => plain(name).includes(wanted))) {
    return {};
  }

  const variant = person.variants.find(text => plain(text).includes(wanted));

  return variant === undefined ? undefined : { variant };
};

/** The spellings of a Person that a surname token can match: surname, maiden name and variants. */
const spellingsOf = ({
  maidenName,
  surname,
  variants,
}: PersonSummary): string[] =>
  [surname, maidenName, ...variants].filter(text => plain(text) !== '');

/**
 * The Persons that the surname tokens keep, and the spellings to show under the field (EXP-03).
 * A token equals the surname, the maiden name or a variant of a Person, with no case and no
 * accents. The spellings are those of the kept Persons, each once. The ones that equal a token
 * come first, in token order. The others follow in collation order.
 */
export const surnameMatch = (
  people: readonly PersonSummary[],
  tokens: readonly string[]
): { ids: Set<string>; spellings: string[] } => {
  const wanted = tokens.map(plain).filter(token => token !== '');
  const kept = people.filter(person =>
    spellingsOf(person).some(text => wanted.includes(plain(text)))
  );
  const shown = new Map<string, string>();

  for (const text of kept.flatMap(spellingsOf)) {
    if (!shown.has(plain(text))) shown.set(plain(text), text);
  }

  const first = wanted.flatMap(token => {
    const text = shown.get(token);

    return text === undefined ? [] : [text];
  });
  const rest = [...shown.entries()]
    .filter(([key]) => !wanted.includes(key))
    .map(([, text]) => text)
    .toSorted(collator.compare);

  return {
    ids: new Set(kept.map(({ id }) => id)),
    spellings: [...new Set([...first, ...rest])],
  };
};

/**
 * How a Person shows in the Person field: "Surname, Given names (born–died)". The dates are the
 * short texts. An unknown birth is "?", and so is the missing death of a deceased Person. A Person
 * with no dates and no deceased mark has no brackets.
 */
export const personLabel = ({
  born,
  deceased,
  died,
  givenNames,
  surname,
}: PersonSummary): string => {
  const name = [surname, givenNames].filter(text => text !== '').join(', ');

  if (born === '' && died === '' && !deceased) return name;

  const end = died === '' && deceased ? '?' : died;

  return `${name} (${born === '' ? '?' : born}–${end})`;
};

/**
 * The choices of a Person field: `first` with the empty value ("Anyone" for Person, "Choose a
 * person" for the Person of Branch), then each Person in the order of the names (D1).
 */
export const peopleChoices = (
  people: readonly PersonSummary[],
  first = 'Anyone'
): { label: string; value: string }[] => [
  { label: first, value: '' },
  ...people
    .toSorted(byName)
    .map(person => ({ label: personLabel(person), value: person.id })),
];

const SPELLINGS = 'Matches spelling variants too';

/** The line under Surname: what it matches, and the spellings of the Persons that the tokens keep (D5). */
export const surnameLine = (
  people: readonly PersonSummary[],
  tokens: readonly string[]
): string => {
  const { spellings } = surnameMatch(people, tokens);

  return spellings.length > 0
    ? `${SPELLINGS} (${spellings.join(', ')})`
    : SPELLINGS;
};

/** The Persons that match the query, sorted by name, each with its match. The input keeps its order. */
export const findPeople = <T extends PersonSummary>(
  people: readonly T[],
  query: string
): { match: { variant?: string }; person: T }[] =>
  people.toSorted(byName).flatMap(person => {
    const match = matchesQuery(person, query);

    return match === undefined ? [] : [{ match, person }];
  });
