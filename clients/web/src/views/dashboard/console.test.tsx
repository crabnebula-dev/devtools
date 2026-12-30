import { createStore, flush, type StoreSetter } from "solid-js";
import { render } from "@solidjs/web";
import Console from "./console";
import { getLogMetadata } from "~/lib/console/get-log-metadata";
import { createIncrementalLogFilter } from "~/lib/console/incremental-log-filter";
import { initialMonitorData, type MonitorData } from "~/lib/connection/monitor";
import type { LogEvent } from "~/lib/proto/logs";
import type { Metadata } from "~/lib/proto/common";

type MonitorContextValue = {
  monitorData: MonitorData;
  setMonitorData: StoreSetter<MonitorData>;
  resetCalls: () => void;
};

const h = vi.hoisted(() => ({
  ctx: undefined as unknown as MonitorContextValue,
}));

vi.mock("~/context/monitor-provider", () => ({ useMonitor: () => h.ctx }));
vi.mock("~/lib/console/get-log-metadata", async (orig) => {
  const m = await orig<typeof import("~/lib/console/get-log-metadata")>();
  return { getLogMetadata: vi.fn(m.getLogMetadata) };
});
vi.mock("~/components/console/log-event", () => ({ LogEvent: () => null }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const log = (i: number): LogEvent => ({
  at: { seconds: BigInt(i + 1), nanos: 0 },
  metadataId: BigInt(i % 2 ? 1 : 2),
  message: `log ${i}`,
  fields: [],
});

const meta = (level: number): Metadata => ({
  level,
  target: "t",
  name: "n",
  location: { file: "a.rs" },
  fieldNames: [],
  kind: 1,
});

function setup(initialCount = 1000) {
  const [monitorData, setMonitorData] = createStore<MonitorData>({
    ...initialMonitorData,
    metadata: new Map([
      [1n, meta(2)],
      [2n, meta(3)],
    ]),
    logs: Array.from({ length: initialCount }, (_, i) => log(i)),
  });
  h.ctx = { monitorData, setMonitorData, resetCalls: () => {} };
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <Console />, root);
  flush();
  const input = root.querySelector("input")!;
  const type = (v: string) => {
    input.value = v;
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    flush();
  };
  return { setMonitorData, root, type, dispose };
}

it("does not filter old logs again when a log arrives", () => {
  const t = setup();
  t.type("log");
  expect(t.root.textContent).toContain("(1000)");
  vi.mocked(getLogMetadata).mockClear();
  t.setMonitorData((d) => {
    d.logs.push(log(1000));
  });
  flush();
  expect(t.root.textContent).toContain("(1001)");
  expect(vi.mocked(getLogMetadata).mock.calls.length).toBeLessThan(100);
  t.dispose();
});

it("keeps every match over many batches, filter changes and metadata", () => {
  const t = setup();
  t.type("log 1");
  const n = (c: number) =>
    Array.from({ length: c }, (_, i) => `log ${i}`).filter((m) =>
      m.includes("log 1"),
    ).length;
  expect(t.root.textContent).toContain(`(${n(1000)})`);
  for (let i = 1000; i < 1050; i++) {
    t.setMonitorData((d) => {
      d.logs.push(log(i));
    });
    flush();
    // Guard against #315 off-by-one: each matching log must appear immediately
    expect(t.root.textContent).toContain(`(${n(i + 1)})`);
  }
  t.type("");
  expect(t.root.textContent).toContain("(1050)");
  t.type("late");
  expect(t.root.textContent).toContain("(0)");
  t.setMonitorData((d) => {
    d.metadata = new Map([...d.metadata, [1n, { ...meta(2), target: "late" }]]);
  });
  flush();
  expect(t.root.textContent).toContain("(525)");
  t.dispose();
});

it("handles empty logs and default unfiltered state", () => {
  const t = setup(0);
  expect(t.root.textContent).toContain("(0)");
  t.setMonitorData((d) => {
    d.logs.push(log(0));
  });
  flush();
  expect(t.root.textContent).toContain("(1)");
  t.dispose();
});

it("returns logs directly when unfiltered and preserves reference on 0 new matches", () => {
  const filterNewLogs = createIncrementalLogFilter();
  const logs = [log(0), log(1)];
  const data: MonitorData = {
    ...initialMonitorData,
    metadata: new Map([
      [1n, meta(2)],
      [2n, meta(3)],
    ]),
    logs,
  };

  // Unfiltered fast-path returns the logs array directly without copying
  const unfiltered = filterNewLogs(
    data,
    { textContent: "", levels: [0, 1, 2, 3, 4] },
    logs,
  );
  expect(unfiltered).toBe(logs);

  // Active filter: appending non-matching logs keeps the same array reference
  const activeFilter = { textContent: "log 0", levels: [0, 1, 2, 3, 4] };
  const firstMatch = filterNewLogs(data, activeFilter, logs);
  expect(firstMatch).toHaveLength(1);
  logs.push(log(2), log(3));
  const afterNonMatching = filterNewLogs(data, activeFilter, logs);
  expect(afterNonMatching).toBe(firstMatch);

  // Returning to unfiltered clears the cache and returns logs directly
  const backToUnfiltered = filterNewLogs(
    data,
    { textContent: "", levels: [] },
    logs,
  );
  expect(backToUnfiltered).toBe(logs);
});
