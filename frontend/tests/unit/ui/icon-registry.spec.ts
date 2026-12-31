// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { IconRegistry } from '@ui/icon/icon-registry';
import { browserApp } from '@tests/helpers/browser-app';

const rules = () => document.getElementById('ui-icons')?.textContent ?? '';

describe('an icon a store chose', () => {
  it('is drawn from what came with its page, without a request', async () => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    const { app, injector, settle } = await browserApp();
    app.payload.data['lucide:stamp'] = { body: '<path d="M1 1h2" stroke="currentColor"/>', width: 24, height: 24 };

    expect(injector.get(IconRegistry).use('i-lucide-stamp')).toBe('iconify i-lucide:stamp');
    await settle();

    expect(rules()).toContain('.i-lucide\\:stamp');
    expect(rules()).toContain('M1 1h2');
    expect(fetched).not.toHaveBeenCalled();
  });
});
