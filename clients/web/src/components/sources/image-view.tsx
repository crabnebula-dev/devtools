import { createMemo, Show } from "solid-js";
import { useConnection } from "~/context/connection-provider";
import { decodeFileName, getEntryBytes } from "~/lib/sources/file-entries.ts";

export function ImageView(props: { path: string; size: number; type: string }) {
  const { connectionStore } = useConnection();
  const bytes = createMemo(() =>
    getEntryBytes(
      connectionStore.client.sources,
      decodeFileName(props.path),
      props.size,
    ),
  );

  const url = () => {
    const b = bytes();

    if (!b) return;
    const buffer = new Uint8Array(b.byteLength);
    buffer.set(b);
    return URL.createObjectURL(new Blob([buffer.buffer], { type: props.type }));
  };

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
