import { fireEvent, render, screen } from "@solidjs/testing-library";
import { TestTransport } from "@protobuf-ts/runtime-rpc";
import { ReactiveMap } from "@solid-primitives/map";
import { createStore, For, untrack, type Element } from "solid-js";
import { vi } from "vitest";
import { InstrumentClient } from "~/lib/proto/instrument.client";
import { InstrumentRequest, Update } from "~/lib/proto/instrument";
import { LogEvent } from "~/lib/proto/logs";
import {
  initialDurations,
  initialMonitorData,
  type MonitorData,
  type Span,
} from "~/lib/connection/monitor";
import { addStreamListeners } from "~/lib/connection/transport";
import Console from "./console";

const mocks = vi.hoisted(() => ({ useMonitor: vi.fn() }));
vi.mock("~/context/monitor-provider", () => ({ useMonitor: mocks.useMonitor }));
vi.mock("~/context/connection-provider", () => ({
  useConnection: () => ({
    connectionStore: { host: "localhost", port: "3033" },
  }),
}));
vi.mock("~/components/virtual-list", () => ({
  VirtualList: (props: {
    dataStream: LogEvent[];
    children: (item: LogEvent, index: number) => Element;
  }) => (
    <For each={props.dataStream}>
      {(item, index) => props.children(item, untrack(index))}
    </For>
  ),
}));

it("displays incoming logs that match an active filter", async () => {
  const [monitorData, setMonitorData] = createStore<MonitorData>({
    ...initialMonitorData,
    logs: [
      LogEvent.create({ message: "first", at: { seconds: 1n, nanos: 0 } }),
    ],
    spans: new ReactiveMap<bigint, Span>(),
    durations: initialDurations(),
  });
  mocks.useMonitor.mockReturnValue({ monitorData, setMonitorData });
  const view = render(() => <Console />);
  const stream = new InstrumentClient(
    new TestTransport({
      response: Update.create({
        logsUpdate: {
          logEvents: [
            { message: "matching request", at: { seconds: 2n, nanos: 0 } },
          ],
        },
      }),
    }),
  ).watchUpdates(InstrumentRequest.create());
  const unsubscribe = addStreamListeners(
    (listener) => stream.responses.onMessage(listener),
    setMonitorData,
    monitorData,
  );

  try {
    await vi.waitFor(() => expect(screen.getByText("first")).toBeTruthy());
    fireEvent.input(screen.getByPlaceholderText("Filter..."), {
      target: { value: "matching" },
    });
    await vi.waitFor(() =>
      expect(screen.getByText("matching request")).toBeTruthy(),
    );
    expect(screen.queryByText("first")).toBeNull();
  } finally {
    unsubscribe();
    view.unmount();
  }
});
