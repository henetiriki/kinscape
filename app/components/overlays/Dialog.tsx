'use client';

import type { ComponentProps, ReactNode } from 'react';

import { useId } from 'react';

import { Text } from '@ks/app/components/foundation/Text';
import { usePhone } from '@ks/app/components/foundation/usePhone';
import { Modal, ModalClose } from '@ks/app/components/overlays/Modal';

import styles from '@ks/app/components/overlays/Dialog.module.css';

type DialogForm = 'centred' | 'sheet';

type DialogPanelArgs = {
  children: ReactNode;
  /** A line under the body. */
  footnote?: string;
  form: DialogForm;
  /** No board passes it: a board only draws the panel. */
  onClose?: () => void;
  subtitle?: string;
  title: string;
  titleId: string;
};

/** The Dialog as drawn: a modal Surface with a fixed head and a body that scrolls. */
export const DialogPanel = ({
  children,
  footnote,
  form,
  onClose,
  subtitle,
  title,
  titleId,
}: DialogPanelArgs) => (
  <div className={styles.panel} data-form={form} data-testid='dialog-panel'>
    <span aria-hidden='true' className={styles.handle} />
    <div className={styles.head}>
      <div className={styles.titles}>
        <Text as='h2' id={titleId} variant='h2'>
          {title}
        </Text>
        {subtitle && <Text variant='body'>{subtitle}</Text>}
      </div>
      <ModalClose onClick={onClose} />
    </div>
    <div className={styles.body}>
      {children}
      {footnote && <Text variant='small'>{footnote}</Text>}
    </div>
  </div>
);

type DialogArgs = Omit<DialogPanelArgs, 'form' | 'onClose' | 'titleId'> & {
  /** Forces a form; without it a phone gets the sheet and anything else the centred dialog. */
  form?: DialogForm;
  /**
   * Called when Esc asks the browser to close the dialog. `event.preventDefault()` keeps it open, so
   * a caller with rows to lose can ask first.
   */
  onCancel?: ComponentProps<'dialog'>['onCancel'];
  /** Called when the Close button, the scrim or Esc dismisses the dialog. */
  onClose: () => void;
  open: boolean;
};

/** A modal for a task or a long read: centred over the scrim, or a bottom sheet on a phone. */
export const Dialog = ({
  form,
  onCancel,
  onClose,
  open,
  ...panel
}: DialogArgs) => {
  const titleId = useId();
  const phone = usePhone();
  const shape = form ?? (phone ? 'sheet' : 'centred');

  return (
    <Modal
      aria-labelledby={titleId}
      className={styles.dialog}
      data-form={shape}
      onCancel={onCancel}
      onClose={onClose}
      open={open}>
      <DialogPanel
        {...panel}
        form={shape}
        onClose={onClose}
        titleId={titleId}
      />
    </Modal>
  );
};
