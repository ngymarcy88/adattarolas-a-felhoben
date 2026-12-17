import * as bytes from '../src/format-bytes';
import { afterEach, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import * as quota from '../src/storage-quota';
import { clientComponent, hostNode, renderer, type HostNode } from './helpers/client-renderer';

const readUsage = vi.fn();
const panel = clientComponent('StorageUsage', {
  '../format-bytes': bytes,
  '../api/file-lifecycle': { fileLifecycleClient: { usage: readUsage } },
  '../storage-quota': quota,
});

function descendants(node: HostNode): HostNode[] {
  return [node, ...node.children.flatMap(descendants)];
}

afterEach(() => {
  vi.unstubAllGlobals();
  readUsage.mockReset();
});

it.each([
  ['empty', 0, 0, 100, 100, ['0%', '0%']],
  ['full', 75, 25, 100, 0, ['75%', '25%']],
  ['zero quota', 0, 0, 0, 0, []],
  ['reservations exceed the limit', 75, 50, 100, 0, ['75%', '25%']],
  ['usage exceeds the limit', 125, 10, 100, 0, ['100%', '0%']],
] as const)(
  'shows server counters and safe segment widths when storage is %s',
  async (_case, used, reserved, limit, free, widths) => {
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} });
    readUsage.mockResolvedValue({
      usedStorageBytes: used,
      reservedStorageBytes: reserved,
      storageLimitBytes: limit,
      availableStorageBytes: free,
    });
    const root = hostNode();
    const app = renderer.createApp(panel, { refreshVersion: 0, busy: false });
    app.mount(root);

    try {
      await Promise.resolve();
      await nextTick();
      const nodes = descendants(root);
      const segments = nodes.flatMap((node) => {
        const style = node.props.style as { width?: string } | undefined;
        return style?.width === undefined ? [] : [style.width];
      });
      expect(segments).toEqual(widths);
      expect(nodes.filter((node) => node.tag === 'dd').map((node) => node.text)).toEqual(
        [used, reserved, limit, free].map((bytes) => `${bytes} B`),
      );
      expect(nodes.some((node) => node.tag === 'dt' && node.text === 'Szabad tárhely')).toBe(true);
    } finally {
      app.unmount();
    }
  },
);
