import type { InputSignalWithTransform } from '@angular/core';

/** The inputs of a component as an object: what is handed on to it, or kept in a table of fields. */
export type InputsOf<Component> = {
  readonly [Name in keyof Component as Component[Name] extends InputSignalWithTransform<any, any> ? Name : never]?:
  Component[Name] extends InputSignalWithTransform<any, infer Value> ? Value : never;
};
