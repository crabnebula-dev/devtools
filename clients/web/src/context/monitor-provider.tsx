import {
  type Element,
  createEffect,
  createMemo,
  Show,
  createContext,
  useContext,
} from "solid-js";
import { StoreSetter, createStore } from "solid-js";
import {
  getMetadata,
  getTauriConfig,
  getTauriMetrics,
  getVersions,
} from "~/lib/connection/getters";
import { MonitorData, initialMonitorData } from "~/lib/connection/monitor";
import { addStreamListeners } from "~/lib/connection/transport";
import { useConnection } from "~/context/connection-provider";
import { jsonSchemaForVersion } from "~/lib/tauri/config/json-schema-for-version";
import { initialDurations } from "~/lib/connection/monitor";
import { loadConfigurations } from "~/lib/tauri/config/retrieve-configurations";

type ProviderProps = {
  children: Element;
};

const MonitorContext = createContext<{
  monitorData: MonitorData;
  setMonitorData: StoreSetter<MonitorData>;
  resetCalls: () => void;
}>();

export function useMonitor() {
  const ctx = useContext(MonitorContext);

  if (!ctx) throw new Error("can not find context");
  return ctx;
}

export function MonitorProvider(props: ProviderProps) {
  const { connectionStore } = useConnection();
  const [monitorData, setMonitorData] = createStore(initialMonitorData);
  const [tauriMetrics] = getTauriMetrics(() => connectionStore.client.tauri);
  const [appMetadata] = getMetadata(() => connectionStore.client.meta);
  const [tauriConfig] = getTauriConfig(() => connectionStore.client.tauri);
  const [tauriVersions] = getVersions(() => connectionStore.client.tauri);
  const tauriConfigStore = createMemo(async () => {
    const sources = connectionStore.client.sources;
    const [config, versions] = await Promise.all([
      tauriConfig(),
      tauriVersions(),
    ]);
    return config && versions
      ? loadConfigurations(config, versions, sources)
      : undefined;
  });

  createEffect(
    () => tauriConfig(),
    (config) => {
      setMonitorData((draft) => {
        draft.tauriConfig = config;
      });
    },
  );

  createEffect(
    () => tauriVersions(),
    (versions) => {
      if (versions) {
        const schema = jsonSchemaForVersion(versions.tauri);
        setMonitorData((draft) => {
          draft.schema = schema;
        });
      }
      setMonitorData((draft) => {
        draft.tauriVersions = versions;
      });
    },
  );

  createEffect(
    () => tauriConfigStore(),
    (configs) => {
      setMonitorData((draft) => {
        draft.tauriConfigStore = { configs };
      });
    },
  );

  createEffect(
    () => appMetadata(),
    (metadata) => {
      setMonitorData((draft) => {
        draft.appMetadata = metadata;
      });
    },
  );

  createEffect(
    () => tauriMetrics(),
    (metrics) => {
      if (metrics) {
        setMonitorData((draft) => {
          draft.perf = metrics;
        });
      }
    },
  );

  createEffect(
    () => connectionStore.stream.updates,
    (subscribe) => addStreamListeners(subscribe, setMonitorData, monitorData),
  );

  const resetCalls = () => {
    setMonitorData((draft) => {
      Object.assign(draft.durations, initialDurations());
    });

    monitorData.spans.clear();
  };

  return (
    <Show when={tauriMetrics()}>
      <MonitorContext value={{ monitorData, setMonitorData, resetCalls }}>
        {props.children}
      </MonitorContext>
    </Show>
  );
}
