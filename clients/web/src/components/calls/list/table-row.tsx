import type { Span } from "~/lib/connection/monitor";
import clsx from "clsx";
import { Show, For, createSignal, onCleanup, createEffect } from "solid-js";
import { getTime } from "~/lib/formatters";
import type { JSX } from "@solidjs/web";
import { computeSlices } from "~/lib/span/normalize-spans";
import {
  computeColorClassName,
  computeWaterfallStyle,
} from "~/lib/span/normalize-spans";
import { useSearchParams } from "@solidjs/router";
import { useMonitor } from "~/context/monitor-provider";
import { determineCallColor } from "~/lib/calls/determine-call-color";
import { TableCell } from "./table-cell";

export function TableRow(props: {
  call: Span;
  style: string | JSX.CSSProperties | undefined;
  height: number;
}) {
  const { monitorData } = useMonitor();
  const [, setSearchParams] = useSearchParams();
  const [timePassed, setTimePassed] = createSignal(0);

  let lastRequest: number | undefined;

  function updateTimePassed() {
    if (props.call.closedAt < 0) {
      setTimePassed(Date.now() - props.call.createdAt / 1e6);
      lastRequest = window.requestAnimationFrame(updateTimePassed);
      return;
    }

    lastRequest = undefined;
  }

  function triggerAnimation() {
    if (monitorData.health === 0 || props.call.aborted) {
      setTimePassed(-1);
      return "";
    }

    if (lastRequest) cancelAnimationFrame(lastRequest);
    lastRequest = requestAnimationFrame(updateTimePassed);
    return "";
  }

  onCleanup(() => {
    if (lastRequest) cancelAnimationFrame(lastRequest);
  });

  createEffect(
    () => monitorData.health,
    (health) => {
      if (health === 0 && lastRequest) {
        setTimePassed(-1);
        cancelAnimationFrame(lastRequest);
      }
    },
  );

  return (
    <tr
      onClick={() => {
        setSearchParams({ span: String(props.call.id) });
      }}
      class={clsx(
        "even:bg-nearly-invisible cursor-pointer hover:bg-[#ffffff05] even:hover:bg-[#ffffff10] h-3",
        determineCallColor(props.call),
      )}
      style={props.style}
    >
      <TableCell
        title={props.call.displayName ?? props.call.name}
        height={props.height}
      >
        {/*
          Note: we might show spans that are not root spans, based on kind.
          This could be confusing so we display them as slightly indented.
        */}
        <Show when={props.call.parentId}>
          <span class="text-slate-800 text-s">{"| "}</span>
        </Show>
        {props.call.displayName ?? props.call.name}
      </TableCell>
      <TableCell
        title={getTime(new Date(props.call.initiated))}
        height={props.height}
      />
      <TableCell
        title={`${props.call.time.toFixed(2)} ms`}
        height={props.height}
      >
        <Show
          when={props.call.closedAt > -1}
          fallback={(triggerAnimation(), timePassed().toFixed(2) + "ms")}
        >
          {props.call.time.toFixed(2)}ms
        </Show>
      </TableCell>
      <TableCell title="" height={props.height}>
        <div class="relative w-[90%]">
          <div class="bg-gray-800 w-full absolute rounded-sm h-2" />
          <div
            class={clsx(
              "relative rounded-sm h-2",
              computeColorClassName(
                props.call.duration === -1
                  ? Date.now() * 1e6 - props.call.createdAt
                  : props.call.duration,
                monitorData.durations.average,
              ),
            )}
            style={computeWaterfallStyle(
              props.call,
              monitorData.durations.start ?? Date.now() * 1e6,
              monitorData.durations.openSpans > 0
                ? Date.now() * 1e6
                : monitorData.durations.end,
            )}
          >
            <For each={computeSlices(props.call)}>
              {(slice) => (
                <div
                  class="absolute top-0 left-0 bg-black bg-opacity-10 h-full"
                  style={{
                    width: `${slice.width}%`,
                    "margin-left": `${slice.marginLeft}%`,
                  }}
                />
              )}
            </For>
          </div>
        </div>
      </TableCell>
    </tr>
  );
}
