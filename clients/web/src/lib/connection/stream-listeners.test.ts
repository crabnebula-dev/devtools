import { TestTransport } from "@protobuf-ts/runtime-rpc";
import { ReactiveMap } from "@solid-primitives/map";
import { createEffect, createRoot, createStore, untrack } from "solid-js";
import { InstrumentClient } from "~/lib/proto/instrument.client";
import { InstrumentRequest, Update } from "~/lib/proto/instrument";
import { Metadata, NewMetadata } from "~/lib/proto/common";
import {
  initialDurations,
  initialMonitorData,
  type MonitorData,
  type Span,
} from "./monitor";
import { addStreamListeners, bufferUpdates } from "./transport";

it("retains updates received before subscription and uses their metadata", async () => {
  const metadata = Metadata.create({
    name: "wry::ipc::handle",
    target: "example",
  });
  const previousMetadata = Metadata.create({ name: "previous" });
  const newSpan = (id: bigint) => ({
    event: {
      oneofKind: "newSpan" as const,
      newSpan: {
        id,
        metadataId: 7n,
        fields: [],
        at: { seconds: id, nanos: 0 },
      },
    },
  });
  const stream = new InstrumentClient(
    new TestTransport({
      response: [
        Update.create({
          newMetadata: [NewMetadata.create({ id: 7n, metadata })],
          spansUpdate: { spanEvents: [newSpan(1n)] },
        }),
        Update.create({ spansUpdate: { spanEvents: [newSpan(2n)] } }),
      ],
    }),
  ).watchUpdates(InstrumentRequest.create());
  const subscribe = bufferUpdates(stream, new AbortController().signal);
  const firstReceived = new Promise<void>((resolve) => {
    stream.responses.onMessage(() => resolve());
  });
  const [monitorData, setMonitorData] = createStore<MonitorData>({
    ...initialMonitorData,
    metadata: new Map([[8n, previousMetadata]]),
    spans: new ReactiveMap<bigint, Span>(),
    durations: initialDurations(),
  });
  await firstReceived;
  const unsubscribe = addStreamListeners(
    subscribe,
    setMonitorData,
    monitorData,
  );

  try {
    await vi.waitFor(() =>
      untrack(() => expect(monitorData.spans.size).toBe(2)),
    );
    untrack(() => {
      expect(monitorData.metadata.get(7n)).toEqual(metadata);
      expect(monitorData.metadata.get(8n)).toEqual(previousMetadata);
      expect(monitorData.spans.get(2n)?.name).toBe("wry::ipc::handle");
      expect(monitorData.spans.get(1n)?.name).toBe("wry::ipc::handle");
      expect(monitorData.spans.get(1n)?.metadata).toEqual(metadata);
      expect(monitorData.spans.get(1n)?.kind).toBe("ipc");
    });
  } finally {
    unsubscribe();
  }
});

it("replays buffered span updates from an effect without untracked-read warnings", async () => {
  const stream = new InstrumentClient(
    new TestTransport({
      response: Update.create({
        newMetadata: [
          NewMetadata.create({
            id: 7n,
            metadata: Metadata.create({ name: "request" }),
          }),
        ],
        spansUpdate: {
          spanEvents: [1n, 2n].map((id) => ({
            event: {
              oneofKind: "newSpan" as const,
              newSpan: {
                id,
                metadataId: 7n,
                fields: [],
                parent: id === 2n ? 1n : undefined,
              },
            },
          })),
        },
      }),
    }),
  ).watchUpdates(InstrumentRequest.create());
  const subscribe = bufferUpdates(stream, new AbortController().signal);
  const complete = new Promise<void>((resolve) => {
    stream.responses.onComplete(resolve);
  });
  const [monitorData, setMonitorData] = createStore<MonitorData>({
    ...initialMonitorData,
    metadata: new Map(),
    spans: new ReactiveMap<bigint, Span>(),
    durations: initialDurations(),
  });

  await complete;
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const dispose = createRoot((dispose) => {
    createEffect(
      () => subscribe,
      (listen) => addStreamListeners(listen, setMonitorData, monitorData),
    );
    return dispose;
  });
  try {
    await vi.waitFor(() =>
      untrack(() => expect(monitorData.spans.size).toBe(2)),
    );
    untrack(() => {
      expect(monitorData.spans.get(1n)?.name).toBe("request");
      expect(monitorData.spans.get(1n)?.children[0]?.id).toBe(2n);
    });
    expect(
      warn.mock.calls.some((args) =>
        String(args[0]).includes("STRICT_READ_UNTRACKED"),
      ),
    ).toBe(false);
  } finally {
    dispose();
    warn.mockRestore();
  }
});

it("replays multiple buffered span updates in order", async () => {
  const stream = new InstrumentClient(
    new TestTransport({
      response: [
        Update.create({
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
      ],
    }),
  ).watchUpdates(InstrumentRequest.create());
  const subscribe = bufferUpdates(stream, new AbortController().signal);
  const complete = new Promise<void>((resolve) => {
    stream.responses.onComplete(resolve);
  });
  const [monitorData, setMonitorData] = createStore<MonitorData>({
    ...initialMonitorData,
    spans: new ReactiveMap<bigint, Span>(),
    durations: initialDurations(),
  });

  await complete;
  const unsubscribe = addStreamListeners(
    subscribe,
    setMonitorData,
    monitorData,
  );
  try {
    await vi.waitFor(() =>
      untrack(() => expect(monitorData.durations.counted).toBe(1)),
    );
    untrack(() => {
      expect(monitorData.durations.openSpans).toBe(0);
      expect(monitorData.durations.average).toBe(1e9);
    });
  } finally {
    unsubscribe();
  }
});

it("stops forwarding updates after the subscriber unsubscribes", async () => {
  const first = Update.create();
  const second = Update.create();
  const stream = new InstrumentClient(
    new TestTransport({ response: [first, second] }),
  ).watchUpdates(InstrumentRequest.create());
  const subscribe = bufferUpdates(stream, new AbortController().signal);
  const firstReceived = new Promise<void>((resolve) => {
    stream.responses.onMessage(() => resolve());
  });
  const complete = new Promise<void>((resolve) => {
    stream.responses.onComplete(resolve);
  });

  await firstReceived;
  const listener = vi.fn();
  const unsubscribe = subscribe(listener);
  expect(listener).toHaveBeenCalledExactlyOnceWith(first);
  unsubscribe();
  await complete;
  expect(listener).toHaveBeenCalledOnce();
});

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
  const unsubscribe = addStreamListeners(
    (listener) => stream.responses.onMessage(listener),
    setMonitorData,
    monitorData,
  );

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
