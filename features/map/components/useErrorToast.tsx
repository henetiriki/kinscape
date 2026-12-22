'use client';

import { useState } from 'react';

import { Toast } from '@ks/app/components/feedback/Toast';

/**
 * The error toast of a failed load, with "Try again". It stays hidden once dismissed. A new failure
 * has a new `key`, so the toast shows again.
 */
export const useErrorToast = (
  failure: { failed: boolean; key: number; retry: () => void },
  text: string,
  placed: boolean
) => {
  const [dismissed, setDismissed] = useState<number>();

  return (
    failure.failed &&
    failure.key !== dismissed && (
      <Toast
        action='Try again'
        onAction={failure.retry}
        onDismiss={() => setDismissed(failure.key)}
        placed={placed}
        tone='error'>
        {text}
      </Toast>
    )
  );
};
