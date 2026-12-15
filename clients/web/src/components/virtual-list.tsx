import {
  type Accessor,
  type Element,
  Show,
  For,
  createEffect,
  createSignal,
  onCleanup,
  onSettled,
} from "solid-js";
import { createVirtualList } from "@solid-primitives/virtual";
import clsx from "clsx";

export function VirtualList<VirtualItem>(props: {
  dataStream: VirtualItem[];
  class?: string;
  estimateSize: number;
  overscan: number;
  children: (item: VirtualItem, index: Accessor<number>) => Element;
  shouldAutoScroll?: boolean;
}) {
  let virtualScrollElement: HTMLDivElement | undefined;
  const [rootHeight, setRootHeight] = createSignal(0);
  const [virtual, onScroll, { measureElement, unmeasureElement }] =
    createVirtualList({
      items: () => props.dataStream,
      rootHeight,
      estimatedRowHeight: () => props.estimateSize,
      overscanCount: () => props.overscan,
    });

  onSettled(() => {
    if (!virtualScrollElement) return;
    setRootHeight(virtualScrollElement.clientHeight);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRootHeight(entry.contentRect.height);
    });
    observer.observe(virtualScrollElement);
    return () => observer.disconnect();
  });

  let autoScrollStarted: number | undefined;
  let scrolledBack: number | undefined;

  const autoScroll = (timestamp: number) => {
    if (!autoScrollStarted) autoScrollStarted = timestamp;
    const elapsed = timestamp - autoScrollStarted;
    const justScrolledBack = Date.now() - (scrolledBack ?? 0);
    if (
      !props.shouldAutoScroll ||
      justScrolledBack < 500 ||
      elapsed > 750 ||
      !virtualScrollElement?.scrollHeight
    ) {
      autoScrollStarted = undefined;
      return;
    }

    virtualScrollElement.scrollTop = virtualScrollElement.scrollHeight;

    requestAnimationFrame(autoScroll);
  };

  const checkScrollDirection = (event: WheelEvent) => {
    if (event.deltaY < 0) scrolledBack = Date.now();
  };

  const initAutoScroll = (
    shouldAutoScroll: boolean | undefined,
    length: number,
  ) => {
    if (!shouldAutoScroll || !length || autoScrollStarted) return;
    requestAnimationFrame(autoScroll);
  };

  createEffect(
    () => [props.shouldAutoScroll, props.dataStream.length] as const,
    ([shouldAutoScroll, length]) => initAutoScroll(shouldAutoScroll, length),
  );

  return (
    <div
      ref={virtualScrollElement}
      class={clsx("overflow-y-auto relative", props.class)}
      onScroll={onScroll}
      onWheel={checkScrollDirection}
    >
      <div
        style={{
          height: `${virtual().containerHeight}px`,
          width: "100%",
          position: "relative",
        }}
      >
        <ul
          class=""
          style={{
            position: "absolute",
            top: `${virtual().viewerTop}px`,
            left: 0,
            width: "100%",
          }}
        >
          <For each={virtual().visibleItems}>
            {(item, index) => {
              let row: HTMLLIElement | undefined;
              const itemIndex = () => virtual().firstIndex + index();
              createEffect(itemIndex, (currentIndex) =>
                measureElement(row, currentIndex),
              );
              onCleanup(() => unmeasureElement(row));
              return (
                <li data-index={itemIndex()} ref={row}>
                  <Show when={item}>{props.children(item, itemIndex)}</Show>
                </li>
              );
            }}
          </For>
        </ul>
      </div>
    </div>
  );
}
