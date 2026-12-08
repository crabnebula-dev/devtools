import type { ProcessedLogEvent } from "~/lib/console/process-log-event-for-view";
import {
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  Show,
  untrack,
} from "solid-js";
import { Tooltip } from "@kobalte/core/tooltip";
import MigrateAlt from "~/components/icons/migrate--alt";
import { useConnection } from "~/context/connection-provider";
import { makeBreakable } from "~/lib/formatters";

export function Message(props: {
  processedEvent: ProcessedLogEvent;
  showLinks: boolean | undefined;
}) {
  const [ref, setRef] = createSignal<HTMLSpanElement>();
  const [overflows, setOverflows] = createSignal(false);
  const [collapse, setCollapse] = createSignal(true);
  const [pre, setPre] = createSignal(false);

  const indentationLabel = () =>
    pre() ? "Hide indentation" : "Show indentation";
  const collapseLabel = () => (collapse() ? "Row expand" : "Row collapse");

  onSettled(() => {
    const measure = () =>
      setOverflows(
        (ref()?.offsetHeight || 0) > (ref()?.parentElement?.offsetHeight || 0),
      );
    measure();
    window.addEventListener("resize", measure);
    onCleanup(() => {
      window.removeEventListener("resize", measure);
    });
  });

  const { connectionStore } = useConnection();

  const message = createMemo(() => props.processedEvent.message);

  return (
    <Show when={props.processedEvent.message.length}>
      <span class="group-hover:text-white text-slate-300 transition-colors relative">
        <Show when={props.showLinks && props.processedEvent.parent}>
          <a
            href={`/dash/${connectionStore.host}/${connectionStore.port}/calls?span=${props.processedEvent.parent}`}
            class="text-slate-400 group-hover:text-white absolute -left-6 top-1/2 -translate-y-1/2"
          >
            <span class="size-4 hover:scale-125 inline-block">
              <MigrateAlt />
            </span>
          </a>
        </Show>
        <span
          class={{
            "group block max-h-[60px]": true,
            "overflow-hidden": collapse(),
          }}
        >
          <span
            class={{
              [`block relative z-50
                before:shadow-[0_0_1rem_rgba(255,255,255,0.2)]
                before:border-gray-800 before:border-2
                before:absolute before:rounded-lg
                before:bg-gray-950/90 before:left-[-1rem]
                before:-top-4 before:right-[-1rem]
                before:bottom-[-1rem] before:z-0 before:pointer-events-none`]:
                !collapse(),
              "whitespace-pre-wrap": pre(),
            }}
            ref={setRef}
          >
            <span
              class={{
                "block max-h-[50vh] overflow-auto relative": !collapse(),
              }}
            >
              <Show when={message().length > 40} fallback={message()}>
                {makeBreakable(message())}
              </Show>
            </span>

            <span class="flex flex-row absolute bg-gray-950/75 border-box -right-3 -top-2 z-10 p-1 opacity-0 group-hover:opacity-100">
              <Tooltip>
                <Tooltip.Trigger>
                  <button
                    onClick={() => navigator.clipboard.writeText(message())}
                    aria-label="Copy full message to clipboard"
                  >
                    <img
                      class="h-4 w-4"
                      src="/icons/copy.svg"
                      alt="Copy full message to clipboard"
                    />
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content>
                    <div class="rounded p-2 border border-slate-500 bg-black shadow relative z-50 pointer-events-none">
                      Copy full message to clipboard
                    </div>
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip>
              <Show when={untrack(() => /\r|\n|\t|\s\s+/.test(message()))}>
                <Tooltip>
                  <Tooltip.Trigger>
                    <button
                      class="mt-1"
                      onClick={() => setPre(!pre())}
                      aria-label={indentationLabel()}
                    >
                      <img
                        class="h-4 w-4"
                        src={
                          pre()
                            ? "/icons/text--align--justify.svg"
                            : "/icons/text--align--center.svg"
                        }
                        alt={indentationLabel()}
                      />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content>
                      <div class="rounded p-2 border border-slate-500 bg-black shadow z-50 pointer-events-none">
                        {indentationLabel()}
                      </div>
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip>
              </Show>
              <Show when={overflows()}>
                <Tooltip>
                  <Tooltip.Trigger>
                    <button
                      class="mt-1"
                      onClick={() => setCollapse(!collapse())}
                      aria-label={collapseLabel()}
                    >
                      <img
                        class="h-4 w-4"
                        src={
                          collapse()
                            ? "/icons/row--expand.svg"
                            : "/icons/row--collapse.svg"
                        }
                        alt={collapseLabel()}
                      />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content>
                      <div class="rounded p-2 border border-slate-500 bg-black shadow z-50 pointer-events-none">
                        {collapseLabel()}
                      </div>
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip>
              </Show>
            </span>
          </span>
        </span>
      </span>
    </Show>
  );
}
