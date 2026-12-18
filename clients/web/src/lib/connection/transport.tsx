import { GrpcWebFetchTransport } from "@protobuf-ts/grpcweb-transport";
import { HealthClient } from "~/lib/proto/health.client";
import { InstrumentClient } from "~/lib/proto/instrument.client";
import { TauriClient } from "~/lib/proto/tauri.client";
import { SourcesClient } from "~/lib/proto/sources.client.ts";
import { MetadataClient } from "../proto/meta.client";
import { StoreSetter, createStore, markRaw, untrack } from "solid-js";
import {
  HealthCheckRequest,
  HealthCheckResponse_ServingStatus,
} from "../proto/health";
import { InstrumentRequest, type Update } from "../proto/instrument";
import { updateSpanMetadata } from "../span/update/update-span-metadata";
import { updatedSpans } from "../span/update/update-spans";
import { MonitorData } from "./monitor";
import * as Sentry from "@sentry/browser";
import { Metadata_Level } from "../proto/common";
import { updateLogs } from "../span/update/update-logs";

export async function checkConnection(url: string) {
  const abortController = new AbortController();
  const transport = new GrpcWebFetchTransport({
    format: "binary",
    baseUrl: url,
    abort: abortController.signal,
  });

  try {
    const healthClient = new HealthClient(transport);
    const healthCheck = await healthClient.check(
      HealthCheckRequest.create({ service: "" }),
    );

    const statusCode = healthCheck.response.status;
    if (statusCode === 1) {
      return {
        status: "success",
        message: `server status is: ${HealthCheckResponse_ServingStatus[statusCode]}`,
      };
    } else {
      return {
        status: "error",
        message: `server status is: ${HealthCheckResponse_ServingStatus[statusCode]}. Try again...`,
      };
    }
  } catch (_e) {
    return { status: "error", message: `failed to connect to ${url}` };
  } finally {
    abortController.abort();
  }
}

export function connect(url: string) {
  const abortController = new AbortController();
  const transport = new GrpcWebFetchTransport({
    format: "binary",
    baseUrl: url,
    abort: abortController.signal,
  });

  const instrumentClient = new InstrumentClient(transport);
  const tauriClient = new TauriClient(transport);
  const healthClient = new HealthClient(transport);
  const sourcesClient = new SourcesClient(transport);
  const metaClient = new MetadataClient(transport);

  const updateStream = instrumentClient.watchUpdates(
    InstrumentRequest.create({}),
  );
  const updates = bufferUpdates(updateStream, abortController.signal);

  const connectionStore = {
    serviceUrl: url,
    abortController,
    client: markRaw({
      tauri: tauriClient,
      health: healthClient,
      instrument: instrumentClient,
      sources: sourcesClient,
      meta: metaClient,
    }),
    stream: markRaw({
      update: updateStream,
      updates,
    }),
  };

  return connectionStore;
}

export function setup(url: string, host: string, port: string) {
  const connection = { ...connect(url), host, port };
  const [connectionStore, setConnection] = createStore(connection);

  return { connectionStore, setConnection };
}

type UpdateStream = ReturnType<typeof connect>["stream"]["update"];

export function bufferUpdates(stream: UpdateStream, signal: AbortSignal) {
  let pending: Update[] = [];
  const stopBuffering = stream.responses.onMessage((update) => {
    pending.push(update);
  });
  const stop = () => {
    stopBuffering();
    pending = [];
  };
  signal.addEventListener("abort", stop, { once: true });

  return (listener: (update: Update) => void) => {
    const unsubscribe = stream.responses.onMessage(listener);
    stopBuffering();
    signal.removeEventListener("abort", stop);
    const buffered = pending;
    pending = [];
    try {
      for (const update of buffered) untrack(() => listener(update));
    } catch (error) {
      unsubscribe();
      throw error;
    }
    return unsubscribe;
  };
}

export function addStreamListeners(
  subscribe: (listener: (update: Update) => void) => () => void,
  setMonitorData: StoreSetter<MonitorData>,
  monitorData: MonitorData,
) {
  return subscribe((update) => {
    let metadata = monitorData.metadata;
    setMonitorData((draft) => {
      draft.health = 1;
      metadata = draft.metadata;
      if (update.newMetadata.length > 0) {
        metadata = updateSpanMetadata(draft.metadata, update);
        draft.metadata = metadata;
      }
    });

    const errorMetadata = new Set(
      update.newMetadata
        .filter(
          (m) => m.id != null && m.metadata?.level === Metadata_Level.ERROR,
        )
        .map((m) => m.id ?? BigInt(-1)),
    );

    const logsUpdate = update.logsUpdate;
    const activeSpan = Sentry.getActiveSpan();
    const rootSpan = activeSpan && Sentry.getRootSpan(activeSpan);

    const errorEventParents = new Set(
      update.logsUpdate?.logEvents
        .filter((ev) => ev.parent != null && errorMetadata.has(ev.metadataId))
        .map((ev) => ev.parent ?? BigInt(-1)),
    );

    if (logsUpdate && logsUpdate.logEvents.length > 0) {
      setMonitorData((draft) => {
        updateLogs(draft.logs, logsUpdate.logEvents);
      });
      rootSpan?.setAttribute(
        "droppedLogEvents",
        Number(logsUpdate.droppedEvents),
      );
    }

    const spansUpdate = update.spansUpdate;

    if (spansUpdate && spansUpdate.spanEvents.length > 0) {
      setMonitorData((draft) => {
        const durations = updatedSpans(
          errorMetadata,
          errorEventParents,
          monitorData.spans,
          spansUpdate.spanEvents,
          metadata,
          draft.durations,
        );
        Object.assign(draft.durations, durations);
      });
      rootSpan?.setAttribute(
        "droppedSpanEvents",
        Number(spansUpdate.droppedEvents),
      );
    }
  });
}
