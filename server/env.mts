import { z } from 'zod';

/** Connection-string parameters that change how the server's certificate is checked. */
const TLS_KEYS = ['ssl', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat'];

/**
 * A database URL whose TLS the code alone decides (`server/db/database.mts`): it may name
 * `sslmode=verify-full` and no other TLS parameter.
 */
const databaseUrl = z.url().pipe(
  z.string().refine(value => {
    const { searchParams } = new URL(value);

    return (
      TLS_KEYS.every(key => !searchParams.has(key)) &&
      searchParams.getAll('sslmode').every(mode => mode === 'verify-full')
    );
  })
);

// Server variables only: none starts with NEXT_PUBLIC_, so none reaches the browser.
const serverEnv = z.object({
  /** Used by `npm run db:migrate`; the app never needs it. */
  KINSCAPE_DATABASE_DIRECT_URL: databaseUrl.optional(),
  /** The app's connection, through the transaction pooler. */
  KINSCAPE_DATABASE_URL: databaseUrl,
  /** The project's publishable key; it signs users in but can't manage them. */
  KINSCAPE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  /** The project's API URL. */
  KINSCAPE_SUPABASE_URL: z.url(),
});

const fail = (issues: readonly { path: PropertyKey[] }[]): never => {
  const names = [...new Set(issues.map(({ path }) => String(path[0])))];

  throw new Error(
    `Missing or invalid environment variable: ${names.join(', ')}`
  );
};

/** The parsed variables. A failure names each variable at fault. */
const dataOf = <Data,>(parsed: z.ZodSafeParseResult<Data>): Data =>
  parsed.success ? parsed.data : fail(parsed.error.issues);

const isOnVercel = (source: Record<string, string | undefined>) =>
  source.VERCEL !== undefined || source.VERCEL_ENV !== undefined;

/**
 * The path of the CA file that replaces `server/db/root-ca.crt`, or `undefined` for the default.
 * Test-only: CI names the self-signed certificate of its Postgres container. It stops the server
 * if `VERCEL` or `VERCEL_ENV` is defined, even empty, because a CA of the caller's choice weakens TLS.
 */
export const parseCaFile = (source: Record<string, string | undefined>) => {
  if (source.KINSCAPE_DATABASE_CA_FILE === undefined) {
    return undefined;
  }

  if (isOnVercel(source)) {
    throw new Error('KINSCAPE_DATABASE_CA_FILE must never be set on Vercel');
  }

  return source.KINSCAPE_DATABASE_CA_FILE === ''
    ? undefined
    : source.KINSCAPE_DATABASE_CA_FILE;
};

/**
 * Parses the server variables. A failure names each variable at fault, never its value.
 * `KINSCAPE_MEMORY_ADAPTERS=1` is test-only. It swaps in memory adapters and needs no database or
 * Supabase variable. The server stops if `VERCEL` or `VERCEL_ENV` is defined, even empty.
 * `KINSCAPE_MEMORY_SIGN_IN=1` is test-only too. It swaps in only the sign-in and needs the database
 * variable. The server stops on Vercel in the same way.
 * Test-only `KINSCAPE_DEV_PAGES` shows the screens (`dev-pages.mts`).
 * `KINSCAPE_DATABASE_CA_FILE` (`parseCaFile`) follows the same Vercel rule.
 */
export const parseEnv = (source: Record<string, string | undefined>) => {
  refuseOnVercel(source);
  parseCaFile(source);

  if (source.KINSCAPE_MEMORY_ADAPTERS === '1') {
    return memoryEnv();
  }

  return source.KINSCAPE_MEMORY_SIGN_IN === '1'
    ? signInEnv(source)
    : fullEnv(source);
};

// A test-only variable that must never reach Vercel.
const refuseOnVercel = (source: Record<string, string | undefined>): void => {
  if (!isOnVercel(source)) {
    return;
  }

  if (source.KINSCAPE_DEV_PAGES !== undefined) {
    throw new Error('KINSCAPE_DEV_PAGES must never be set on Vercel');
  }

  if (source.KINSCAPE_MEMORY_ADAPTERS === '1') {
    throw new Error('KINSCAPE_MEMORY_ADAPTERS must never be set on Vercel');
  }

  if (source.KINSCAPE_MEMORY_SIGN_IN === '1') {
    throw new Error('KINSCAPE_MEMORY_SIGN_IN must never be set on Vercel');
  }
};

const memoryEnv = () => ({
  databaseDirectUrl: undefined,
  databaseUrl: undefined,
  memoryAdapters: true as const,
  memorySignIn: false as const,
  supabasePublishableKey: undefined,
  supabaseUrl: undefined,
});

const databaseUrls = (
  data: Pick<
    z.output<typeof serverEnv>,
    'KINSCAPE_DATABASE_DIRECT_URL' | 'KINSCAPE_DATABASE_URL'
  >
) => ({
  databaseDirectUrl: data.KINSCAPE_DATABASE_DIRECT_URL,
  databaseUrl: data.KINSCAPE_DATABASE_URL,
});

const signInEnv = (source: Record<string, string | undefined>) => {
  const data = dataOf(
    serverEnv
      .pick({
        KINSCAPE_DATABASE_DIRECT_URL: true,
        KINSCAPE_DATABASE_URL: true,
      })
      .safeParse({
        KINSCAPE_DATABASE_DIRECT_URL: source.KINSCAPE_DATABASE_DIRECT_URL,
        KINSCAPE_DATABASE_URL: source.KINSCAPE_DATABASE_URL,
      })
  );

  return {
    ...databaseUrls(data),
    memoryAdapters: false as const,
    memorySignIn: true as const,
    supabasePublishableKey: undefined,
    supabaseUrl: undefined,
  };
};

const fullEnv = (source: Record<string, string | undefined>) => {
  const data = dataOf(
    serverEnv.safeParse({
      KINSCAPE_DATABASE_DIRECT_URL: source.KINSCAPE_DATABASE_DIRECT_URL,
      KINSCAPE_DATABASE_URL: source.KINSCAPE_DATABASE_URL,
      KINSCAPE_SUPABASE_PUBLISHABLE_KEY:
        source.KINSCAPE_SUPABASE_PUBLISHABLE_KEY,
      KINSCAPE_SUPABASE_URL: source.KINSCAPE_SUPABASE_URL,
    })
  );

  return {
    ...databaseUrls(data),
    memoryAdapters: false as const,
    memorySignIn: false as const,
    supabasePublishableKey: data.KINSCAPE_SUPABASE_PUBLISHABLE_KEY,
    supabaseUrl: data.KINSCAPE_SUPABASE_URL,
  };
};

/** Parses only the direct URL, for `db:migrate`, which never needs the app's URL. */
export const parseDirectUrl = (source: Record<string, string | undefined>) => {
  const data = dataOf(
    serverEnv.pick({ KINSCAPE_DATABASE_DIRECT_URL: true }).safeParse({
      KINSCAPE_DATABASE_DIRECT_URL: source.KINSCAPE_DATABASE_DIRECT_URL,
    })
  );

  return data.KINSCAPE_DATABASE_DIRECT_URL;
};
