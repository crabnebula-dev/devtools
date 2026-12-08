import { type Element, Show } from "solid-js";
import { encodeFileName } from "~/lib/sources/file-entries";
import { useConnection } from "~/context/connection-provider";

export function MaybeLinkedSource(props: {
  maybeRelativePath?: string;
  lineNumber?: number;
  class: string;
  children: Element;
}) {
  const {
    connectionStore: { host, port },
  } = useConnection();

  const baseSources = `/dash/${host}/${port}/sources/`;

  return (
    <Show
      when={props.maybeRelativePath}
      fallback={<span class={props.class}>{props.children}</span>}
    >
      {(path) => (
        <a
          href={
            baseSources +
            encodeFileName(path()) +
            (props.lineNumber ? `#${props.lineNumber}` : "")
          }
          class={props.class}
        >
          {props.children}
        </a>
      )}
    </Show>
  );
}
