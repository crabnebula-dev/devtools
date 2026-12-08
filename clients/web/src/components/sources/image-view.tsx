import { createMemo, onCleanup, Show } from "solid-js";
import { useConnection } from "~/context/connection-provider";
import { getEntryBytes } from "~/lib/sources/file-entries.ts";

export function ImageView(props: { path: string; size: number; type: string }) {
  const { connectionStore } = useConnection();
  const bytes = createMemo(() =>
    getEntryBytes(
      connectionStore.client.sources,
      props.path,
      props.size,
    ),
  );

  const url = createMemo(() => {
    const b = bytes();

    if (!b) return;
    const buffer = new Uint8Array(b.byteLength);
    buffer.set(b);
    const objectUrl = URL.createObjectURL(
      new Blob([buffer.buffer], { type: props.type }),
    );
    onCleanup(() => URL.revokeObjectURL(objectUrl));
    return objectUrl;
  });

  return (
    <Show when={url()}>
      <img
        class="max-w-full max-h-full"
        src={url()}
        alt={`image for ${props.path}`}
      />
    </Show>
  );
}
