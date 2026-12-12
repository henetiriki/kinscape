/** Orders text with no case and no accents. Persons and Places sort with it. */
export const collator = new Intl.Collator('en', { sensitivity: 'base' });
