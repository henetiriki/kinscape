import { Text } from '@ks/app/components/foundation/Text';

/** The label over a field, or nothing if the field hides it. */
export const FieldLabel = ({
  hidden,
  id,
  label,
}: {
  hidden?: boolean;
  id: string;
  label: string;
}) =>
  hidden ? undefined : (
    <Text as='label' htmlFor={id} variant='label'>
      {label}
    </Text>
  );
