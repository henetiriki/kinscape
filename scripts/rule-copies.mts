// A topic file owns each of its rules (plans/chores/C1314-rule-topic-files.md). A role file, a
// shared file, a skill or a people doc links the rule and holds no copy, because copies drift.
import type { Copy } from '#ks/scripts/types.ts';

// A shorter sentence, such as "Push the branch.", is a step that many files can hold.
const MIN_WORDS = 8;
const wordsIn = (sentence: string) =>
  sentence.split(' ').filter(token => /[\p{L}\p{N}]/u.test(token)).length;

// The sentences of a text, in lower case, with no anchors, link targets, Markdown marks or final
// stop. A list item, a table cell and each sentence of a line are separate.
export const sentences = (text: string): string[] =>
  text
    .replace(/<a id="[^"]*"><\/a>/g, '')
    .replace(/(?<!\[)\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/(^|[^\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu, '$1$2')
    .split(/[\n|]/)
    .flatMap(line =>
      line.replace(/^\s*(?:[-+]|\d+\.)\s+/, '').split(/(?<=[.!?])\s+/)
    )
    .map(sentence =>
      sentence
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/(?<![.!?])[.!?]+$/, '')
        .toLowerCase()
    )
    .filter(sentence => wordsIn(sentence) >= MIN_WORDS);

// Each sentence of a topic file that another file also holds.
export const copies = (
  topics: Record<string, string>,
  others: Record<string, string>
): Copy[] => {
  const owner = new Map<string, string>();

  for (const [topic, text] of Object.entries(topics)) {
    for (const sentence of sentences(text)) owner.set(sentence, topic);
  }

  return Object.entries(others).flatMap(([file, text]) =>
    [...new Set(sentences(text))].flatMap(sentence => {
      const topic = owner.get(sentence);

      return topic ? [{ file, sentence, topic }] : [];
    })
  );
};
