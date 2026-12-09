import { render } from "@solidjs/testing-library";
import { createStore, markRaw } from "solid-js";
import { vi } from "vitest";
import { addStreamListeners } from "~/lib/connection/transport";
import { MonitorProvider } from "./monitor-provider";

const { useConnectionMock } = vi.hoisted(() => ({
  useConnectionMock: vi.fn(),
}));

vi.mock("~/context/connection-provider", () => ({
  useConnection: useConnectionMock,
}));

vi.mock("~/lib/connection/getters", () => ({
  getTauriMetrics: () => [() => ({})],
  getMetadata: () => [() => undefined],
  getTauriConfig: () => [() => undefined],
  getVersions: () => [() => undefined],
}));

vi.mock("~/lib/connection/transport", () => ({
  addStreamListeners: vi.fn(() => vi.fn()),
}));

describe("MonitorProvider", () => {
  it("subscribes to each stream and removes the previous listener", async () => {
    const first = markRaw({ then: vi.fn() });
    const second = markRaw({ then: vi.fn() });
    const firstUpdates = vi.fn();
    const secondUpdates = vi.fn();
    const [connectionStore, setConnection] = createStore({
      client: { tauri: {}, meta: {}, sources: {} },
      stream: { update: first, updates: firstUpdates },
    });
    useConnectionMock.mockReturnValue({ connectionStore });
    const listeners = vi.mocked(addStreamListeners);
    listeners.mockClear();

    const view = render(() => <MonitorProvider>content</MonitorProvider>);
    try {
      await vi.waitFor(() => expect(listeners).toHaveBeenCalledTimes(1));
      expect(listeners.mock.calls[0][0]).toBe(firstUpdates);
      const unsubscribe = listeners.mock.results[0].value;

      setConnection((draft) => {
        draft.stream.update = second;
        draft.stream.updates = secondUpdates;
      });
      await vi.waitFor(() => expect(listeners).toHaveBeenCalledTimes(2));
      expect(unsubscribe).toHaveBeenCalledOnce();
      expect(listeners.mock.calls[1][0]).toBe(secondUpdates);
      expect(first.then).not.toHaveBeenCalled();
      expect(second.then).not.toHaveBeenCalled();
    } finally {
      view.unmount();
    }
    expect(listeners.mock.results[1].value).toHaveBeenCalledOnce();
  });
});
