import { describe, expect, it } from 'vitest';
import { markDegradedRender } from '@shared/utils/degraded-render';

describe('markDegradedRender', () => {
  // An error page's status is read from the response: a status written here
  // would become it.
  it('records the fallback and leaves the response alone', () => {
    const event = { context: {} as { degradedRender?: boolean }, node: { res: { statusCode: 200 } } };

    markDegradedRender(event);
    markDegradedRender(event);

    expect(event.context.degradedRender).toBe(true);
    expect(event.node.res.statusCode).toBe(200);
  });
});
