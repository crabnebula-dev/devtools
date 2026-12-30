import {
  Accessor,
  createMemo,
  createSignal,
  untrack,
  For,
  Setter,
  Show,
} from "solid-js";
import { FilterToggle } from "~/components/filter-toggle";
import { Toolbar } from "~/components/toolbar";
import { useMonitor } from "~/context/monitor-provider";
import { createStore } from "solid-js";
import { LogFilterObject } from "~/lib/console/filter-logs";
import { createIncrementalLogFilter } from "~/lib/console/incremental-log-filter";
import { LogLevelFilter } from "~/components/console/log-level-filter";
import { NoLogs } from "~/components/console/no-logs";
import { LogEvent } from "~/components/console/log-event";
import { VirtualList } from "~/components/virtual-list";

export default function Console() {
  const { monitorData } = useMonitor();
  const [showAttributes, toggleAttributes] = createSignal(false);
  const [showTimestamp, toggleTimeStamp] = createSignal(true);
  const [shouldAutoScroll, toggleAutoScroll] = createSignal<boolean>(true);

  const filterToggles: {
    label: string;
    getter: Accessor<boolean>;
    setter: Setter<boolean>;
  }[] = [
    {
      label: "Attributes",
      getter: showAttributes,
      setter: toggleAttributes,
    },
    {
      label: "Timestamps",
      getter: showTimestamp,
      setter: toggleTimeStamp,
    },
    {
      label: "Autoscroll",
      getter: shouldAutoScroll,
      setter: toggleAutoScroll,
    },
  ];

  const initialFilters = () => ({
    textContent: "",
    levels: [0, 1, 2, 3, 4],
  });

  const [filter, setFilter] = createStore<LogFilterObject>(initialFilters());

  const filterNewLogs = createIncrementalLogFilter();
  const filteredLogs = createMemo(() =>
    filterNewLogs(
      untrack(() => monitorData),
      filter,
      monitorData.logs,
    ),
  );

  const resetFilter = () => setFilter(initialFilters);

  return (
    <>
      <Toolbar>
        <div>({filteredLogs().length})</div>
        <input
          value={filter.textContent}
          onInput={(e) =>
            setFilter(() => ({ ...filter, textContent: e.currentTarget.value }))
          }
          type="text"
          placeholder="Filter..."
          class="bg-slate-900 px-1 rounded text-white focus:outline-none focus:border focus:border-slate-400"
        />
        <LogLevelFilter filter={filter} setFilter={setFilter} />
        <For each={filterToggles}>
          {(filterToggle) => (
            <FilterToggle
              defaultPressed={filterToggle.getter() || undefined}
              aria-label={filterToggle.label}
              changeHandler={() => filterToggle.setter((prev) => !prev)}
            >
              <span>{filterToggle.label}</span>
            </FilterToggle>
          )}
        </For>
      </Toolbar>

      <Show
        when={filteredLogs() && filteredLogs().length > 0}
        fallback={<NoLogs filter={filter} reset={resetFilter} />}
      >
        <VirtualList
          class="h-[calc(100%-var(--toolbar-height))]"
          dataStream={filteredLogs()}
          shouldAutoScroll={shouldAutoScroll()}
          estimateSize={28}
          overscan={25}
        >
          {(item, index) => (
            <LogEvent
              event={item}
              odd={Boolean(index() & 1)}
              showLinks={true}
              showAttributes={showAttributes()}
              showTimestamp={showTimestamp()}
            />
          )}
        </VirtualList>
      </Show>
    </>
  );
}
