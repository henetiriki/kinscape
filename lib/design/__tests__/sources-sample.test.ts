import { createHash } from 'node:crypto';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { CREDIT_SOURCES, SOURCES_SAMPLE } from '@ks/lib/design/samples.mts';

// NFR-08
describe('the sample of sources', () => {
  it('has each layer of data/sources.json', () => {
    const layers = new Set(sources.sources.map(({ layer }) => layer));

    expect(new Set(SOURCES_SAMPLE.map(({ layer }) => layer))).toEqual(layers);
  });

  it('has a row with no processing, and no row with no licence link', () => {
    expect(SOURCES_SAMPLE.some(({ processing }) => !processing)).toBe(true);
    expect(SOURCES_SAMPLE.every(({ licenceLink }) => licenceLink)).toBe(true);
  });

  it('gives Credits the layer and attribution of each row of data/sources.json', () => {
    expect(
      CREDIT_SOURCES.map(({ attribution, layer }) => ({ attribution, layer }))
    ).toEqual(
      sources.sources.map(({ attribution, layer }) => ({ attribution, layer }))
    );
    expect(new Set(CREDIT_SOURCES.map(({ id }) => id)).size).toBe(
      sources.sources.length
    );
  });
});

const SHA = (path: string) =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

const files = (dir: string, base = dir): Record<string, string> =>
  Object.fromEntries(
    readdirSync(dir).flatMap(name => {
      const path = join(dir, name);

      return statSync(path).isDirectory()
        ? Object.entries(files(path, base))
        : [[path.slice(base.length), SHA(path)]];
    })
  );

describe('the design system', () => {
  const made: string[] = [];
  const folder = () => {
    const dir = mkdtempSync(join(tmpdir(), 'sources-sample-'));

    made.push(dir);

    return dir;
  };

  afterAll(() => {
    for (const dir of made) {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('gives the same files when one processing text of data/sources.json changes', async () => {
    const edited = {
      sources: sources.sources.map((row, index) =>
        index === 0 ? { ...row, processing: 'An edited processing text.' } : row
      ),
    };
    const first = folder();
    const second = folder();

    vi.resetModules();
    await (await import('@ks/scripts/design-system.mts')).run('.', first);

    vi.resetModules();
    // `samples.mts` imports the file as `#ks/data/sources.json`: mock that specifier.
    vi.doMock('#ks/data/sources.json', () => ({ default: edited }));

    // The mock took effect for that specifier: the import reads the edited text, not the real file.
    const mocked = await import('#ks/data/sources.json');

    expect(mocked.default.sources[0].processing).toBe(
      'An edited processing text.'
    );
    await (await import('@ks/scripts/design-system.mts')).run('.', second);
    vi.doUnmock('#ks/data/sources.json');

    expect(files(second)).toEqual(files(first));
  }, 240_000);
});
