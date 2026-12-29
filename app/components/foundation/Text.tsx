import type { ComponentProps } from 'react';

import type { Heading, Other, Tone } from '@ks/app/components/foundation/types';

import styles from '@ks/app/components/foundation/Text.module.css';
import roles from '@ks/app/components/foundation/type-face.module.css';

type Tag =
  'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'label' | 'p' | 'span';

// Body text is a paragraph; every other style that isn't a heading is inline.
export const DEFAULT_TAG: Record<Other, Tag> = {
  body: 'p',
  chip: 'span',
  chipOff: 'span',
  control: 'span',
  controlSmall: 'span',
  credits: 'span',
  label: 'span',
  link: 'span',
  linkSmall: 'span',
  mono: 'span',
  monoCaption: 'span',
  monoTitle: 'span',
  overline: 'span',
  small: 'span',
  title: 'span',
};

type Props = {
  /** For `as='label'`. */
  htmlFor?: string;
  /** The colour of a message; the style's own colour without it. */
  tone?: Tone;
} & ({ as: Tag; variant: Heading } | { as?: Tag; variant: Other }) &
  Omit<ComponentProps<'span'>, 'className' | 'ref'>;

/** Text in one style of the type scale. A heading needs `as`; `tone` colours a message. */
export const Text = ({ as, tone, variant, ...rest }: Props) => {
  const Element = as ?? DEFAULT_TAG[variant as Other];

  return (
    <Element
      className={[
        roles[`${variant}Text`],
        styles[variant],
        tone && styles[tone],
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  );
};
