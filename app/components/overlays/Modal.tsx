'use client';

import type { ComponentProps } from 'react';

import { useEffect, useRef, useState } from 'react';

import { Icon } from '@ks/app/components/foundation/Icon';

import styles from '@ks/app/components/overlays/Modal.module.css';

type ModalArgs = {
  /** Called when the scrim or Esc dismisses the modal. */
  onClose: () => void;
  open: boolean;
} & Omit<ComponentProps<'dialog'>, 'onClick' | 'onClose'>;

/**
 * A modal on a native `<dialog>`: the browser handles Esc, the inert page and focus return. If the
 * browser closes the dialog and the page still says `open`, the dialog opens again. Chrome lets a
 * page cancel an Esc only after a key press or a click, so a page that keeps its rows has no other way
 * to keep the dialog.
 */
export const Modal = ({ children, onClose, open, ...rest }: ModalArgs) => {
  const dialog = useRef<HTMLDialogElement>(null);
  // Each close of the browser runs the effect again, after `onClose` had its turn to set `open`.
  const [closes, setCloses] = useState(0);

  useEffect(() => {
    const element = dialog.current!;

    if (open && !element.open) {
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open, closes]);

  return (
    // The dialog is filled by its content, so a click on the dialog itself is a click on the scrim.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the scrim is a pointer shortcut: Esc and Close are the keyboard's
    <dialog
      onClick={event => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      onClose={() => {
        setCloses(count => count + 1);
        onClose();
      }}
      ref={dialog}
      {...rest}>
      {children}
    </dialog>
  );
};

/** The round 44 × 44 Close button that ends every Dialog and Sheet head. */
export const ModalClose = ({
  onClick,
}: {
  /** No board passes it: a board only draws the head. */
  onClick?: () => void;
}) => (
  <button
    aria-label='Close'
    className={styles.close}
    onClick={onClick}
    type='button'>
    <Icon name='close' size='m' />
  </button>
);
