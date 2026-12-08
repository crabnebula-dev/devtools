import { fireEvent, render, screen } from "@solidjs/testing-library";
import { ReactiveMap } from "@solid-primitives/map";
import { For, type Element } from "solid-js";
import { vi } from "vitest";
import { initialDurations, type Span } from "~/lib/connection/monitor";
import { formatSpan } from "~/lib/span/format-span";
import Calls from "./calls";

const mocks = vi.hoisted(() => ({ useMonitor: vi.fn() }));
// Vitest resolves the server export, which disables reactive map notifications.
vi.mock("@solidjs/web", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@solidjs/web")>()),
  isServer: false,
}));
vi.mock("~/context/monitor-provider", () => ({ useMonitor: mocks.useMonitor }));
vi.mock("~/components/split-pane", () => ({
  SplitPane: (props: { children: Element }) => <div>{props.children}</div>,
}));
vi.mock("~/components/calls/calls-list", () => ({
  CallsList: (props: { calls: Span[] }) => (
    <For each={props.calls}>{(call) => <div>{call.name}</div>}</For>
  ),
}));
vi.mock("~/components/calls/call-detail-pane", () => ({
  CallDetailPane: () => null,
}));
vi.mock("~/components/calls/tool-bar/calls-scale-slider", () => ({
  CallsScaleSlider: () => null,
}));

function span(id: bigint, name: string) {
  const result = formatSpan(
    { id, metadataId: 0n, fields: [], at: { seconds: 1n, nanos: 0 } },
    new Map(),
  );
  result.name = name;
  return result;
}

it("displays existing calls, new calls, and clears them", async () => {
  const first = span(1n, "first");
  const second = span(2n, "second");
  const child = span(3n, "child");
  child.parent = first;
  const event = span(5n, "event");
  event.parent = first;
  event.kind = "event";
  const spans = new ReactiveMap([
    [first.id, first],
    [second.id, second],
    [child.id, child],
    [event.id, event],
  ]);
  mocks.useMonitor.mockReturnValue({
    monitorData: { spans, durations: initialDurations() },
    resetCalls: () => spans.clear(),
  });
  const view = render(() => <Calls />);

  try {
    await vi.waitFor(() =>
      expect(screen.getByText("Displayed calls: 3")).toBeTruthy(),
    );
    expect(screen.getByText("first")).toBeTruthy();
    expect(screen.getByText("second")).toBeTruthy();
    expect(screen.getByText("event")).toBeTruthy();
    expect(screen.queryByText("child")).toBeNull();

    const third = span(4n, "third");
    spans.set(third.id, third);
    await vi.waitFor(() =>
      expect(screen.getByText("Displayed calls: 4")).toBeTruthy(),
    );
    expect(screen.getByText("third")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Clear calls/ }));
    await vi.waitFor(() =>
      expect(screen.getByText("Displayed calls: 0")).toBeTruthy(),
    );
    spans.set(first.id, first);
    await vi.waitFor(() =>
      expect(screen.getByText("Displayed calls: 1")).toBeTruthy(),
    );
    expect(screen.getByText("first")).toBeTruthy();
  } finally {
    view.unmount();
  }
});

it("displays the first call received while the list is empty", async () => {
  const spans = new ReactiveMap<bigint, Span>();
  mocks.useMonitor.mockReturnValue({
    monitorData: { spans, durations: initialDurations() },
    resetCalls: () => spans.clear(),
  });
  const view = render(() => <Calls />);

  try {
    await vi.waitFor(() =>
      expect(screen.getByText("Displayed calls: 0")).toBeTruthy(),
    );
    const first = span(1n, "first");
    spans.set(first.id, first);
    await vi.waitFor(() =>
      expect(screen.getByText("Displayed calls: 1")).toBeTruthy(),
    );
    expect(screen.getByText("first")).toBeTruthy();
  } finally {
    view.unmount();
  }
});
