import { createSignal } from "solid-js";
import { Metadata } from "../proto/common";
import type { Span } from "../connection/monitor";
import type { SpanEvent_Span } from "../proto/spans";
import { convertTimestampToNanoseconds } from "../formatters";
import { IpcData } from "../connection/monitor";
import { detectKind } from "./update/kinds/detectKind";

export function formatSpan(
  spanEvent: SpanEvent_Span,
  metadata: Map<bigint, Metadata>,
) {
  const createdAt = spanEvent.at
    ? convertTimestampToNanoseconds(spanEvent.at)
    : -1;

  const spanMetadata = metadata.get(spanEvent.metadataId);

  let children: Span[] = [];
  const [childrenVersion, setChildrenVersion] = createSignal(0);
  const [ipcData, setIpcData] = createSignal<IpcData>();
  const span: Span = {
    id: spanEvent.id,
    name: spanMetadata?.name ?? "-", // NOTE: this is a fallback
    parentId: spanEvent.parent,
    metadataId: spanEvent.metadataId,
    metadata: spanMetadata,
    fields: spanEvent.fields,
    createdAt: createdAt,
    enters: [],
    exits: [],
    initiated: createdAt / 1000000,
    time: -1,
    duration: -1,
    isProcessing: true,
    get children() {
      childrenVersion();
      return children;
    },
    set children(spans: Span[]) {
      if (children === spans) return;
      // The tree is updated synchronously; the signal only notifies readers.
      children = spans;
      setChildrenVersion((version) => version + 1);
    },
    get ipcData(): IpcData | undefined {
      return ipcData();
    },
    set ipcData(data: IpcData) {
      setIpcData(data);
    },
    closedAt: -1,
    aborted: false,
    hasError: null,
  };

  span.kind = detectKind(span);
  return span;
}
