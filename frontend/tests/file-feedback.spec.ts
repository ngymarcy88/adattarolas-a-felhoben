import { expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { formatBytes } from '../src/format-bytes';
import { clientComponent, hostNode, renderer, type HostNode } from './helpers/client-renderer';

it('keeps bytes exact and uses Hungarian decimal units without rounding up to the next KiB', () => {
  expect([0, 48, 1023, 1024, 2560, 4081190, 2 ** 30].map(formatBytes)).toEqual([
    '0 B',
    '48 B',
    '1023 B',
    '1 KiB',
    '2,5 KiB',
    '3,89 MiB',
    '1 GiB',
  ]);
});

function text(node: HostNode): string {
  return node.text + node.children.map(text).join('');
}
it('shows a lower bound while trash is paginated, then a deduplicated count, and hides stale counts on errors', async () => {
  const item = { id: 'a', originalName: 'a.jpg', purgeAfter: '2026-12-30T00:00:00Z' };
  const trash = vi
    .fn()
    .mockResolvedValueOnce({ items: [item], nextCursor: 'more' })
    .mockResolvedValueOnce({ items: [item, { ...item, id: 'b' }], nextCursor: null })
    .mockRejectedValueOnce(new Error());
  const panel = clientComponent('TrashPanel', {
    '../api/file-lifecycle': { fileLifecycleClient: { trash }, FileLifecycleError: class extends Error {} },
  });
  const root = hostNode();
  const app = renderer.createApp(panel, { refreshVersion: 0 });
  app.mount(root);
  try {
    const panelNode = root.children[0];
    const heading = () => text(panelNode.children.find((n) => n.tag === 'summary')!).trim();
    expect(heading()).toBe('Kuka');
    await vi.waitFor(() => expect(heading()).toContain('(1+)'));
    const click = async (label: string) => {
      const node = panelNode.children.find((n) => n.tag === 'button' && text(n).includes(label))!;
      await (node.props.onClick as () => void)();
      await nextTick();
    };
    await click('További');
    await vi.waitFor(() => expect(heading()).toContain('(2)'));
    await click('frissítése');
    await vi.waitFor(() => expect(text(root)).toContain('A Kuka most nem érhető el.'));
    expect(heading()).toBe('Kuka');
  } finally {
    app.unmount();
  }
});
