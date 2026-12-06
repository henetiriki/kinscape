// gh writes "(HTTP 404)" to stderr. The error message also holds the command line, and a number or
// a path in it can contain 404, so only stderr counts.
export const notFound = (error: unknown): boolean => {
  const stderr: unknown = Object(error).stderr;

  return typeof stderr === 'string' && stderr.includes('(HTTP 404)');
};
