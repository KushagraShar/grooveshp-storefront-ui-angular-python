import type { FormError, FormErrorWithId } from '../core/form-field';

type SchemaResult<Output> = { readonly value: Output; readonly issues?: undefined } | { readonly issues: readonly SchemaIssue[] };

interface SchemaIssue {
  readonly message: string;
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;
}

/** What checks the state of a form: any schema that follows Standard Schema, zod's among them. */
export interface FormSchema<Output = unknown> {
  readonly '~standard': { readonly validate: (value: unknown) => SchemaResult<Output> | Promise<SchemaResult<Output>> };
}

type IsAny<T> = 0 extends 1 & T ? true : false;

/** What a form hands over once it is valid: what its schema makes of the state, or the state itself without a schema. */
export type FormOutput<Schema, State> = IsAny<Schema> extends true ? State : Schema extends FormSchema<infer Output> ? Output : State;

export type FormSubmitEvent<Data> = SubmitEvent & { data: Data };
export type FormErrorEvent = SubmitEvent & { errors: FormErrorWithId[] };

/** Thrown by `validate()` for a form that is not valid. */
export class FormValidationException extends Error {
  constructor(readonly errors: readonly FormErrorWithId[]) {
    super('Form validation exception');
    this.name = 'FormValidationException';
  }
}

export interface Checked<Output> {
  errors: FormErrorWithId[];
  /** Meaningful only without errors. */
  output: Output;
}

export async function checkSchema<Output>(schema: FormSchema<Output>, state: unknown): Promise<Checked<Output>> {
  const result = await schema['~standard'].validate(state);
  if (!result.issues) return { errors: [], output: result.value };
  const errors = result.issues.map(({ message, path = [] }) => ({
    name: path.map(step => String(typeof step === 'object' ? step.key : step)).join('.'),
    message,
  }));
  return { errors, output: state as Output };
}

/** Whether an error is about the field `target`, or one that `target` matches. */
export function isAbout({ name }: FormError, target: string | RegExp): boolean {
  return !!name && (target instanceof RegExp ? target.test(name) : name === target);
}

/** What stands at a dotted path (`items.0.size`). */
export function valueAt(data: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => (value as Record<string, unknown> | null | undefined)?.[key], data);
}

/** `data` with `value` at a dotted path; what is around it is kept. */
export function withValueAt<T>(data: T, path: string, value: unknown): T {
  const [key = '', ...rest] = path.split('.');
  const inner = rest.length ? withValueAt((data as Record<string, unknown> | undefined)?.[key] ?? {}, rest.join('.'), value) : value;
  if (Array.isArray(data)) return data.with(Number(key), inner) as T;
  return { ...data, [key]: inner };
}

/** A path of the whole form as the part of it at `prefix` knows it; `undefined` for one outside that part. */
export function pathWithin(prefix: string | undefined, path: string): string | undefined {
  if (!prefix) return path;
  return path.startsWith(`${prefix}.`) ? path.slice(prefix.length + 1) : undefined;
}
