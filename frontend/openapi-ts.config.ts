import { defineConfig } from '@hey-api/openapi-ts';
import type { Plugins } from '@hey-api/openapi-ts';

// `droppable-schemas.mjs` lets the build leave out the schemas nothing uses.
const postProcess = [{ command: 'node', args: ['scripts/droppable-schemas.mjs', '{{path}}'] }];

const zodPlugin = {
  name: 'zod' as const,
  requests: true,
  responses: true,
  definitions: true,
  // Off on purpose: it adds a `.register(z.globalRegistry, …)` call to every
  // schema, a side effect that keeps the build from dropping the unused ones.
  metadata: false,
  dates: {
    offset: true,
  },
  // drf-spectacular writes an optional choice as `oneOf: [<its enum>, NullEnum]`,
  // `NullEnum` being `enum: [null]`. The plugin writes no literal for a null and
  // `unknown` for an enum left without one, which let any value through and took
  // the choice's type with it.
  $resolvers: {
    enum: ctx => ctx.nodes.items(ctx).literalSchemas.length
      ? undefined
      : ctx.$(ctx.symbols.z).attr('null').call(),
  } satisfies Plugins.Zod.Resolvers,
};

const COMPONENT_PREFIX: Record<string, string> = {
  requestBodies: 'AllAuthRequest',
  parameters: 'AllAuthParameter',
  responses: 'AllAuthReply',
};

// The names of the allauth document's own definitions, one prefix per kind of
// component (`components.schemas` are prefixed by the parser below); the
// generator's `ClientOptions` is exported by both documents.
function allAuthName({ name, meta }: { name: string, meta?: { path?: readonly string[] } }): string | undefined {
  if (name === 'ClientOptions') return 'AllAuthClientOptions';
  const prefix = COMPONENT_PREFIX[meta?.path?.[1] ?? ''];
  return prefix ? `${prefix}${name}` : undefined;
}

// Two documents, two outputs: Django's own API (`schema.json`, fetched from
// Django) and allauth's headless API (`allauth-schema.yml`, the file Django
// commits at its repo root). The allauth one prefixes everything it names, so
// the two never share a name.
export default defineConfig([
  {
    input: '../backend/openapi/schema.json',
    output: { indexFile: false, path: './src/app/shared/openapi', postProcess },
    plugins: ['@hey-api/typescript', zodPlugin],
  },
  {
    input: '../backend/openapi/allauth-schema.yml',
    output: { indexFile: false, path: './src/app/shared/openapi-allauth', postProcess },
    // Everything the document names is prefixed so nothing can collide with a
    // Django schema (both documents have an `ErrorResponse`, and this one's
    // request bodies are called `Login`, `Email`, `Phone`, ...). Operation
    // names already say `Allauth`.
    parser: { transforms: { schemaName: (name: string) => `AllAuth${name}` } },
    plugins: [
      { name: '@hey-api/typescript', $hooks: { symbols: { getName: allAuthName } } },
      { ...zodPlugin, $hooks: { symbols: { getName: allAuthName } } },
    ],
  },
]);
