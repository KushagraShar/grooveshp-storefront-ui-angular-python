import type { ApiRoutes } from './api-routes';

/** Whether `Segment` of an address fits that of a route: `:id` takes anything. */
type FitsSegment<Segment extends string, Route extends string> = Route extends `:${string}` ? true : Segment extends Route ? true : false;

type FitsRoute<Path extends string, Route extends string> =
  Path extends `${infer Head}/${infer Rest}`
    ? Route extends `${infer RouteHead}/${infer RouteRest}`
      ? FitsSegment<Head, RouteHead> extends true ? FitsRoute<Rest, RouteRest> : false
      : false
    : Route extends `${string}/${string}` ? false : FitsSegment<Path, Route>;

type WithoutQuery<Url extends string> = Url extends `${infer Path}?${string}` ? Path : Url;

type RouteOf<Path extends string> = Path extends keyof ApiRoutes
  ? Path
  : { [Route in keyof ApiRoutes]: FitsRoute<Path, Route> extends true ? Route : never }[keyof ApiRoutes];

/** What the storefront's API answers at `Url` with `Method`. `unknown` for an address the types cannot tell. */
export type ApiAnswer<Url extends string, Method extends string = 'get'> =
  string extends Url ? unknown
    : [RouteOf<WithoutQuery<Url>>] extends [never] ? unknown
        : ApiRoutes[RouteOf<WithoutQuery<Url>>] extends infer Answers
          ? Lowercase<Method> extends keyof Answers ? Answers[Lowercase<Method>] : unknown
          : unknown;
