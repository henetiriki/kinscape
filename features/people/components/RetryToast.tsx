import { Toast } from '@ks/app/components/feedback/Toast';

/** The error toast of a failed save. `className` places it: each form sets its own spot. */
export const RetryToast = ({
  children,
  className,
  onDismiss,
  onRetry,
}: {
  children: string;
  className: string;
  onDismiss: () => void;
  onRetry: () => void;
}) => (
  <div className={className}>
    <Toast
      action='Try again'
      onAction={onRetry}
      onDismiss={onDismiss}
      tone='error'>
      {children}
    </Toast>
  </div>
);
