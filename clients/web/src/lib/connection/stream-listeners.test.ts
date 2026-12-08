import { TestTransport } from "@protobuf-ts/runtime-rpc";
import { ReactiveMap } from "@solid-primitives/map";
import { createEffect, createRoot, createStore, untrack } from "solid-js";
import { InstrumentClient } from "~/lib/proto/instrument.client";
import { InstrumentRequest, Update } from "~/lib/proto/instrument";
import {
  initialDurations,
  initialMonitorData,
  type MonitorData,
  type Span,
} from "./monitor";
import { addStreamListeners } from "./transport";

it("updates logs and durations in place as stream events arrive", async () => {
  const response = [
    Update.create({
      logsUpdate: {
        logEvents: [{ message: "first", at: { seconds: 1n, nanos: 0 } }],
      },
      spansUpdate: {
        spanEvents: [
          {
            event: {
              oneofKind: "newSpan",
              newSpan: {
                id: 1n,
                metadataId: 0n,
                fields: [],
                at: { seconds: 1n, nanos: 0 },
              },
            },
          },
        ],
      },
    }),
    Update.create({
      logsUpdate: {
        logEvents: [
          { message: "duplicate", at: { seconds: 1n, nanos: 0 } },
          { message: "second", at: { seconds: 2n, nanos: 0 } },
          { message: "missing timestamp" },
        ],
      },
      spansUpdate: {
        spanEvents: [
          {
            event: {
              oneofKind: "closeSpan",
              closeSpan: { spanId: 1n, at: { seconds: 2n, nanos: 0 } },
            },
          },
        ],
      },
    }),
  ];
  const stream = new InstrumentClient(
    new TestTransport({ response }),
  ).watchUpdates(InstrumentRequest.create());
  const [monitorData, setMonitorData] = createStore<MonitorData>({
    ...initialMonitorData,
    logs: [],
    spans: new ReactiveMap<bigint, Span>(),
    durations: initialDurations(),
  });
  const [logs, durations] = untrack(() => [
    monitorData.logs,
    monitorData.durations,
  ]);
  const observed: Array<[number, number]> = [];
  const dispose = createRoot((dispose) => {
    createEffect(
      () => [monitorData.logs.length, monitorData.durations.openSpans] as const,
      ([count, open]) => {
        observed.push([count, open]);
      },
    );
    return dispose;
  });
  const unsubscribe = addStreamListeners(stream, setMonitorData, monitorData);

  try {
    await vi.waitFor(() =>
      untrack(() => expect(monitorData.logs.length).toBe(2)),
    );
    untrack(() => {
      expect(monitorData.logs.map((log) => log.message)).toEqual([
        "first",
        "second",
      ]);
      expect(monitorData.logs).toBe(logs);
      expect(monitorData.durations).toBe(durations);
      expect(monitorData.durations.openSpans).toBe(0);
      expect(monitorData.durations.average).toBe(1e9);
    });
    expect(observed).toContainEqual([1, 1]);
    expect(observed).toContainEqual([2, 0]);
  } finally {
    unsubscribe();
    dispose();
  }
});
