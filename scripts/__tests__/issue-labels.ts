// What `gh issue view --json labels` prints for an issue with these labels.
export const labelsJson = (labels: string[]) =>
  JSON.stringify({ labels: labels.map(name => ({ name })) });
