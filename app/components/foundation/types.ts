import type { ComponentPropsWithoutRef, ComponentType } from 'react';

import type { MARKS, PATHS } from '@ks/app/components/foundation/Icon';
import type { OTHERS } from '@ks/app/components/foundation/roles.mts';

/** A state that a component card shows without the pointer or keyboard; the real states come from the browser. */
export type ControlState = 'active' | 'focus' | 'hover';

export type FilledIconName = keyof typeof MARKS;

export type Heading = 'display' | 'h1' | 'h2' | 'h3';
export type IconName = keyof typeof PATHS;

/** An icon step: `size.icon-s`, `-m` and `-l`, the line heights of 16, 20 and 24px at a 16px root. */
export type IconSize = 'l' | 'm' | 's';

/** What a kit link renders: a plain anchor, or a component that takes the anchor props. */
export type LinkComponent =
  'a' | ComponentType<{ href: string } & ComponentPropsWithoutRef<'a'>>;

export type Other = (typeof OTHERS)[number];
export type SurfaceLevel = 'floating' | 'modal' | 'raised' | 'sheet';

export type Tone = 'error' | 'info' | 'warning';

/** A Wordmark step: `size.wordmark-s`, `-m` and `-l`. */
export type WordmarkSize = 'l' | 'm' | 's';
