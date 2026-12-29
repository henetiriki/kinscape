/** Runs an export, and gives the chunks that it writes and the JSON file that they make. */
export const written = async (
  run: (write: (chunk: string) => void) => Promise<void>
) => {
  const chunks: string[] = [];

  await run(chunk => chunks.push(chunk));

  return { chunks, file: JSON.parse(chunks.join('')) };
};
