import type { Span } from "~/lib/connection/monitor";
import { Show } from "solid-js";
import { getCallsTabBasePath } from "~/lib/calls/get-calls-tab-base-path";

export function RootLink(props: { rootSpan?: Span }) {
  const basePath = getCallsTabBasePath();
  return (
    <Show when={props.rootSpan}>
      {(rootSpan) => (
        <a href={`${basePath()}?span=${rootSpan().id}`}>
          ↑ parent: {rootSpan().displayName ?? rootSpan().name}
        </a>
      )}
    </Show>
  );
}
