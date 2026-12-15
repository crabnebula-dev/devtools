import { For, createEffect, deep, snapshot, Switch, Match } from "solid-js";
import { ConfigurationValue } from "./configuration-value";
import { buildSchemaMap } from "~/lib/tauri/build-schema-map";
import { retrieveConfigurationByKey } from "~/lib/tauri/config/retrieve-configurations";
import { useMonitor } from "~/context/monitor-provider";
import { useConfiguration } from "./configuration-context";
import { useParams } from "@solidjs/router";
import { ConfigurationErrors } from "./configuration-errors";
import { MissingConfigurationParameterDialog } from "./dialogs/missing-configuration-parameter-dialog";
import { MissingConfigurationDialog } from "./dialogs/missing-configuration-dialog";
import { Heading } from "../heading";
import { TauriConfig } from "~/lib/tauri/config/tauri-conf";
import { createMemo } from "solid-js";

export function ConfigurationView() {
  const { monitorData } = useMonitor();
  const {
    descriptions: { setDescriptions },
  } = useConfiguration();
  const params = useParams<{
    config:
      | "loaded"
      | "tauri.conf.json"
      | "tauri.windows.conf"
      | "tauri.linux.conf"
      | "tauri.macos.conf";
    selected: keyof TauriConfig;
  }>();

  const config = () => retrieveConfigurationByKey(params.config);

  const tab = createMemo(() => {
    const config = retrieveConfigurationByKey(params.config);
    if (
      config &&
      config.data &&
      (config.data[params.selected] ||
        typeof config.data[params.selected] === "string")
    )
      return config.data[params.selected];
    return undefined;
  });

  const tabWithKeys = createMemo(() => {
    const currentTab = tab();
    if (typeof currentTab === "string" && currentTab === "") return "empty";
    if (!currentTab || !(Object.keys(currentTab).length > 0)) return undefined;
    return currentTab;
  });

  createEffect(
    // Schemas are immutable and replaced as a whole when the Tauri version changes.
    () => [params.selected, deep(tab()), snapshot(monitorData.schema)] as const,
    ([selected, data, schema]) => {
      if (data) {
        setDescriptions(buildSchemaMap(schema ?? {}, { [selected]: data }));
      }
    },
  );

  return (
    <div class="h-full w-full">
      <Switch
        fallback={
          <div class="h-full grid gap-4 text-center content-center justify-center items-center p-4">
            <Heading>No Configuration Selected</Heading>
            &larr; Use the sidebar to get started.
          </div>
        }
      >
        <Match when={params.config && !params.selected && config()}>
          <h1 class="text-3xl">{config()?.label}</h1>
          <ConfigurationErrors error={config()?.error} />
        </Match>
        <Match when={tabWithKeys()}>
          {(t) => (
            <>
              <Switch
                fallback={
                  <ConfigurationValue
                    parentKey=""
                    key={params.selected}
                    value={t()}
                  />
                }
              >
                <Match when={typeof tab() === "object"}>
                  <For each={Object.entries(t())}>
                    {([key, value]) => (
                      <ConfigurationValue
                        parentKey={params.selected}
                        key={key}
                        value={value}
                      />
                    )}
                  </For>
                </Match>
              </Switch>
            </>
          )}
        </Match>
        <Match when={params.config && !config()}>
          <MissingConfigurationDialog config={params.config} />
        </Match>
        <Match when={params.config && config() && params.selected && !tab()}>
          <MissingConfigurationParameterDialog
            config={params.config}
            selectedParameter={params.selected}
          />
        </Match>
      </Switch>
    </div>
  );
}
