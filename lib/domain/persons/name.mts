import type { PersonSummary } from '#ks/lib/domain/persons/types.ts';

/** The text of a Person: "Given names Surname". */
export const nameOf = ({
  givenNames,
  surname,
}: Pick<PersonSummary, 'givenNames' | 'surname'>) =>
  `${givenNames} ${surname}`.trim();
