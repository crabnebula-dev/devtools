import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
} from "solid-js";
import { createStore } from "solid-js";
import type { Span } from "~/lib/connection/monitor";
import { createVirtualList } from "@solid-primitives/virtual";
import { TableHeader } from "./list/table-header";
import { TableRow } from "./list/table-row";
import { type CurrentSort, sortCalls } from "~/lib/calls/calls-sorting";
import { useMonitor } from "~/context/monitor-provider";

export function CallsList(props: { calls: Span[] }) {
  const { monitorData } = useMonitor();

  const [currentSort, setCurrentSort] = createStore<CurrentSort>({
    column: {
      name: "initiated",
      isSortable: true,
    },
    direction: "asc",
  });

  /**  */
  let sortInterval: ReturnType<typeof setInterval> | undefined;
  const [sortSwitch, setSortSwitch] = createSignal(false);
  const anyOpenSpans = createMemo(() => monitorData.durations.openSpans > 0);
  createEffect(
    () => anyOpenSpans(),
    (hasOpenSpans) => {
      if (hasOpenSpans && !sortInterval) {
        sortInterval = setInterval(() => {
          setSortSwitch((prev) => !prev);
        }, 400);
      } else if (!hasOpenSpans && sortInterval) {
        clearInterval(sortInterval);
        sortInterval = undefined;
      }
    },
  );

  onCleanup(() => {
    if (sortInterval) {
      clearInterval(sortInterval);
    }
  });

  const sortedCalls = createMemo(() => {
    sortSwitch();
    return [...props.calls.sort((a, b) => sortCalls(a, b, currentSort))];
  });

  let virtualList: HTMLDivElement | undefined;
  const [rootHeight, setRootHeight] = createSignal(0);
  const [virtual, onScroll] = createVirtualList({
    items: () => sortedCalls(),
    rootHeight,
    rowHeight: 32,
    overscanCount: 5,
  });

  onSettled(() => {
    if (!virtualList) return;
    setRootHeight(virtualList.clientHeight);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRootHeight(entry.contentRect.height);
    });
    observer.observe(virtualList);
    return () => observer.disconnect();
  });

  return (
    <div
      ref={virtualList}
      class="overflow-auto max-h-full h-full relative"
      onScroll={onScroll}
    >
      <div
        style={{ height: `${virtual().containerHeight}px` }}
        class="min-w-[650px]"
      >
        <table class="w-full table-fixed">
          <TableHeader
            setCurrentSort={setCurrentSort}
            currentSort={currentSort}
          />
          <tbody>
            <For each={virtual().visibleItems} keyed={false}>
              {(call, index) => {
                return (
                  <Show when={call()}>
                    {(currentCall) => (
                      <TableRow
                        call={currentCall()}
                        height={32}
                        style={{
                          height: "32px",
                          transform: `translateY(${
                            virtual().offsets[index] - index * 32
                          }px)`,
                        }}
                      />
                    )}
                  </Show>
                );
              }}
            </For>
          </tbody>
        </table>
      </div>
    </div>
  );
}
