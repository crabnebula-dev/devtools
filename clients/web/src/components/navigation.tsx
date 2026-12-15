import { For, Show } from "solid-js";
import { useLocation, useParams } from "@solidjs/router";
import { useMonitor } from "~/context/monitor-provider";

import * as styles from "~/css/styles.ts";

const TABS = [
  {
    id: "console",
    url: (host: string, port: string) => `/dash/${host}/${port}/console`,
    title: "Console",
    icon: "terminal",
  },
  {
    id: "calls",
    url: (host: string, port: string) => `/dash/${host}/${port}/calls`,
    title: "Calls",
    icon: "page-scroll",
  },
  {
    id: "sources",
    url: (host: string, port: string) => `/dash/${host}/${port}/sources`,
    title: "Sources",
    icon: "code",
  },
  {
    id: "tauri",
    url: (host: string, port: string) => `/dash/${host}/${port}/tauri`,
    title: "Config",
    icon: "tauri",
  },
];

export function Navigation() {
  const params = useParams<Record<"host" | "port", string>>();
  const location = useLocation();
  const { monitorData } = useMonitor();
  return (
    <nav class="bg-gray-900 border-b border-b-gray-700 bg-opacity-50">
      <ul class="flex flex-start h-full">
        <For each={TABS}>
          {(tab) => {
            const isActive = () =>
              location.pathname === tab.url(params.host, params.port) ||
              location.pathname.startsWith(
                `${tab.url(params.host, params.port)}/`,
              );
            return (
              <Show
                when={
                  // hide the Sources tab when the app does not have embedded assets on mobile
                  tab.id !== "sources" ||
                  monitorData.appMetadata?.hasEmbeddedAssets ||
                  (monitorData.appMetadata?.os !== "android" &&
                    monitorData.appMetadata?.os !== "ios")
                }
              >
                <li class="h-full">
                  <a
                    // Maximum a11y: respond to both Enter _and_ Space
                    // Buttons natively do this, anchor links not but we
                    // want these to behave like buttons also.
                    // Ref: https://www.w3.org/WAI/ARIA/apg/patterns/button
                    onKeyDown={(e) => {
                      if (e.key !== " ") {
                        return;
                      }

                      e.preventDefault();
                      e.currentTarget.click();
                    }}
                    draggable={false}
                    href={tab.url(params.host, params.port)}
                    aria-current={isActive() ? "page" : undefined}
                    class={
                      styles.tab +
                      styles.genericHover +
                      styles.genericActive +
                      styles.genericTrans +
                      (isActive() ? styles.tabActive : styles.tabInactive)
                    }
                  >
                    <img
                      class="h-4"
                      alt={tab.title}
                      src={`/icons/${tab.icon ? tab.icon : "new-tab"}.svg`}
                    />
                    {tab.title}
                  </a>
                </li>
              </Show>
            );
          }}
        </For>
      </ul>
    </nav>
  );
}
