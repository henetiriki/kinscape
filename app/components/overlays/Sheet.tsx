'use client';

import type { ComponentProps, ReactNode } from 'react';

import { useId } from 'react';

import type { Tab } from '@ks/app/components/actions/types';

import { Tabs } from '@ks/app/components/actions/Tabs';
import { Text } from '@ks/app/components/foundation/Text';
import { Modal, ModalClose } from '@ks/app/components/overlays/Modal';

import styles from '@ks/app/components/overlays/Sheet.module.css';

type SheetHead =
  | { subtitle?: string; tabs?: undefined; title: string }
  | {
      subtitle?: undefined;
      tabs: {
        /** The sheet's name, whichever tab is selected. */
        label: string;
        onSelect?: (value: string) => void;
        selected: string;
        tabs: Tab[];
      };
      title?: undefined;
    };

type SheetPanelArgs = SheetHead & {
  children: ReactNode;
  onClose?: () => void;
  titleId: string;
};

const headKind = ({
  subtitle,
  tabs,
}: Pick<SheetPanelArgs, 'subtitle' | 'tabs'>) => {
  if (tabs) {
    return 'tabs';
  }

  return subtitle ? 'subtitle' : 'title';
};

/** The handle, one of three heads (title, title and subtitle, or tabs) and the content. A Sheet puts it on a dialog. */
export const SheetPanel = ({
  children,
  onClose,
  subtitle,
  tabs,
  title,
  titleId,
}: SheetPanelArgs) => (
  <div className={styles.content} data-head={headKind({ subtitle, tabs })}>
    <span aria-hidden='true' className={styles.handle} />
    <div className={styles.head}>
      {tabs ? (
        <Tabs fill {...tabs} />
      ) : (
        <div className={styles.titles}>
          <Text as='h2' id={titleId} variant='h2'>
            {title}
          </Text>
          {subtitle && <Text variant='body'>{subtitle}</Text>}
        </div>
      )}
      <ModalClose onClick={onClose} />
    </div>
    {children}
  </div>
);

type SheetArgs = SheetHead &
  Pick<ComponentProps<typeof SheetPanel>, 'children'> & {
    /** Called when the Close button, the scrim or Esc dismisses the sheet. */
    onClose: () => void;
    open: boolean;
  };

/** A modal bottom sheet on a native `<dialog>`. */
export const Sheet = ({ children, onClose, open, ...head }: SheetArgs) => {
  const titleId = useId();

  return (
    <Modal
      aria-label={head.tabs?.label}
      aria-labelledby={head.tabs ? undefined : titleId}
      className={styles.sheet}
      onClose={onClose}
      open={open}>
      <SheetPanel {...head} onClose={onClose} titleId={titleId}>
        {children}
      </SheetPanel>
    </Modal>
  );
};
