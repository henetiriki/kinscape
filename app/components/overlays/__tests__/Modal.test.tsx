import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { Modal, ModalClose } from '@ks/app/components/overlays/Modal';

const renderModal = (open: boolean, onClose = vi.fn()) =>
  render(
    <Modal aria-label='Example' onClose={onClose} open={open}>
      <p>Content</p>
    </Modal>
  );

const modal = () => screen.getByRole('dialog', { hidden: true });

// NFR-05
it('opens and closes the native dialog with open', () => {
  const { rerender } = renderModal(false);

  expect(modal().hasAttribute('open')).toBe(false);
  rerender(
    <Modal aria-label='Example' onClose={vi.fn()} open>
      <p>Content</p>
    </Modal>
  );
  expect(modal().hasAttribute('open')).toBe(true);
  rerender(
    <Modal aria-label='Example' onClose={vi.fn()} open={false}>
      <p>Content</p>
    </Modal>
  );
  expect(modal().hasAttribute('open')).toBe(false);
});

it('asks to close on the scrim but not on its content', () => {
  const onClose = vi.fn();

  renderModal(true, onClose);
  fireEvent.click(screen.getByText('Content'));
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(modal());
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('asks to close when the browser closes the dialog (Esc)', () => {
  const onClose = vi.fn();

  renderModal(true, onClose);
  fireEvent(modal(), new Event('close'));

  expect(onClose).toHaveBeenCalledTimes(1);
});

// EXP-04: the browser can close a dialog that the page has not closed, as a third Esc does.
it('opens the dialog again when the browser closes it and the page still says open', () => {
  const onClose = vi.fn();
  const { rerender } = renderModal(true, onClose);

  modal().removeAttribute('open');
  fireEvent(modal(), new Event('close'));

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(modal().hasAttribute('open')).toBe(true);

  // A page that answers the close with open false keeps it closed.
  modal().removeAttribute('open');
  rerender(
    <Modal aria-label='Example' onClose={onClose} open={false}>
      <p>Content</p>
    </Modal>
  );
  fireEvent(modal(), new Event('close'));

  expect(modal().hasAttribute('open')).toBe(false);
});

// EXP-04
it('keeps an open dialog open when it asks to close and the page says open', () => {
  const onClose = vi.fn();

  renderModal(true, onClose);
  // The dialog stays open here, so only the effect's own check can tell it to stay.
  fireEvent(modal(), new Event('close'));

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(modal().hasAttribute('open')).toBe(true);
});

it('has a Close button that clicks through, and one that only draws', () => {
  const onClick = vi.fn();
  const { rerender } = render(<ModalClose onClick={onClick} />);

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClick).toHaveBeenCalledTimes(1);

  rerender(<ModalClose />);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClick).toHaveBeenCalledTimes(1);
});
