import { For, Loading, Show } from "solid-js";
import { FileIcon } from "~/components/icons/ide-icons";
import { type ConfigurationObject } from "~/lib/tauri/config/retrieve-configurations";
import { Loader } from "~/components/loader";
import { getTauriTabBasePath } from "~/lib/tauri/get-tauri-tab-base-path";
import { useMonitor } from "~/context/monitor-provider";
import { TauriConfig } from "~/lib/tauri/config/tauri-conf";
import { useLocation } from "@solidjs/router";

import * as styles from "~/css/styles.ts";

export function Sidebar() {
  const { monitorData } = useMonitor();

  return (
    <>
      <Loading fallback={<Loader />}>
        <div class={"flex flex-col h-full" + styles.surface}>
          <For each={monitorData.tauriConfigStore?.configs}>
            {(child) => <Config config={child} />}
          </For>
        </div>
      </Loading>
    </>
  );
}

function Config(props: { config: ConfigurationObject }) {
  const basePath = getTauriTabBasePath();
  const location = useLocation();
  const configHref = () => `${basePath()}/${props.config.key}/`;
  const isConfigActive = () => location.pathname === configHref();

  return (
    <section
      class={
        "my-2 first:mt-0 filter hover:brightness-125 border-slate-400" +
        styles.hierarchy
      }
    >
      <div class="p-2 mb-2 flex flex-row gap-2 font-bold items-center bg-slate-800 bg-opacity-50 truncate">
        <div class="w-5 h-5">
          <FileIcon path="tauri.conf.json" />
        </div>
        {hasProductName(props.config.data) || "Untitled App"}
      </div>
      <a
        draggable={false}
        href={configHref()}
        aria-current={isConfigActive() ? "page" : undefined}
        class={isConfigActive() ? "text-white" : undefined}
      >
        <Show when={props.config.error}>⚠</Show>
      </a>
      <nav>
        <ul>
          <For each={Object.entries(props.config.data ?? {})}>
            {([name]) => {
              const href = () =>
                `${basePath()}/${props.config.key}/${name}?size=${props.config.size}`;
              const isActive = () => location.pathname === href().split("?")[0];
              return (
                <a
                  draggable={false}
                  href={href()}
                  aria-current={isActive() ? "page" : undefined}
                  class={
                    isActive()
                      ? "filter saturate-1" + styles.hierarchyActive
                      : "filter saturate-[0.1] opacity-70"
                  }
                >
                  <li class={styles.hierarchyItem}>
                    <div class={styles.hierarchyIcon}>
                      <FileIcon path=".json" />
                    </div>
                    {name}
                  </li>
                </a>
              );
            }}
          </For>
        </ul>
      </nav>
    </section>
  );
}

function hasProductName(config?: TauriConfig) {
  if (!config || !("productName" in config)) return false;

  return config.productName;
}
