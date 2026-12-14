import { describe, expect, it } from 'vitest';

import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';
import { idField } from '@ks/lib/domain/ids/schemas.mts';

const ID = '01900000-0000-7000-9000-0000000000d1';

// PPL-02
describe('idField', () => {
  const field = idField(parsePersonId);

  it('gives the branded id for a UUID', () => {
    expect(field.parse(ID)).toBe(parsePersonId(ID));
  });

  it('gives one issue "not a UUID" for text that is not a UUID', () => {
    const result = field.safeParse('x');

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        code: 'custom',
        message: 'not a UUID',
        path: [],
      }),
    ]);
  });

  it('refuses a value that is not text', () => {
    expect(field.safeParse(5).success).toBe(false);
  });
});
