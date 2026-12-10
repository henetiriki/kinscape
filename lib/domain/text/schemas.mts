import { z } from 'zod';

/** Postgres `text` refuses a NUL character, so the schema refuses it for both stores. */
export const textField = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(value => !value.includes('\0'), 'contains a NUL character');

/** A text field that may not be empty. The `required` message is the key that the forms match. */
export const requiredText = <Field extends z.ZodType<string>>(field: Field) =>
  field.refine(value => value !== '', 'required');
