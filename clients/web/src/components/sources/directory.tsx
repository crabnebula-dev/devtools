import {
  createEffect,
  createSignal,
  For,
  merge,
  Show,
  Loading,
  untrack,
  Element,
} from "solid-js";
import { Entry } from "~/lib/proto/sources.ts";
import { Collapsible } from "@kobalte/core/collapsible";
import { useLocation } from "@solidjs/router";
import CaretDown from "~/components/icons/caret-down.tsx";
import CaretRight from "~/components/icons/caret-right.tsx";
import { FileIcon, FolderIcon } from "~/components/icons/ide-icons";
import {
  awaitEntries,
  isDirectory,
  sortByPath,
  isAssetOrResource,
  encodeFileName,
} from "~/lib/sources/file-entries";
import { Loader } from "~/components/loader";
import { useMonitor } from "~/context/monitor-provider";
import { useConnection } from "~/context/connection-provider";
import * as styles from "~/css/styles.ts";

type DirectoryProps = {
  parent?: Entry["path"];
  defaultPath: Entry["path"];
  defaultSize: Entry["size"];
  defaultFileType: Entry["fileType"];
  class?: string;
};

export function Directory(props: DirectoryProps) {
  const { monitorData } = useMonitor();
  const { connectionStore } = useConnection();
  const location = useLocation();
  const path = untrack(() =>
    props.parent ? `${props.parent}/${props.defaultPath}` : props.defaultPath,
  );
  const [entries, { refetch }] = awaitEntries(path);
  createEffect(
    () => monitorData.health,
    (currentHealth, previousHealth) => {
      if (previousHealth === 0 && currentHealth === 1) {
        refetch();
      }
    },
  );
  const sortedEntries = () => entries()?.sort(sortByPath);

  return (
    <Loading fallback={<Loader />}>
      <ul class={props.class + styles.hierarchy}>
        <For each={sortedEntries()} fallback={<li>Empty</li>}>
          {(child) => {
            const absolutePath = [path, child.path]
              .filter((e) => !!e)
              .join("/");
            const [isOpen, setIsOpen] = createSignal(false);

            if (isDirectory(child)) {
              const defaultProps = {
                path,
                size: props.defaultSize,
                fileType: props.defaultFileType,
              };
              const childProps = merge(defaultProps, child);

              return (
                <Collapsible
                  as="li"
                  onOpenChange={(isOpen) => setIsOpen(isOpen)}
                >
                  <Collapsible.Trigger class={`w-full`}>
                    <TreeEntry
                      caret={isOpen() ? <CaretDown /> : <CaretRight />}
                      icon={<FolderIcon path={child.path} />}
                      isAssetOrResource={isAssetOrResource(child)}
                    >
                      {child.path}
                    </TreeEntry>
                  </Collapsible.Trigger>
                  <Collapsible.Content>
                    <div class={styles.hierarchySubDir}>
                      <Directory
                        parent={path}
                        defaultPath={childProps.path}
                        defaultSize={childProps.size}
                        defaultFileType={childProps.fileType}
                      />
                    </div>
                  </Collapsible.Content>
                </Collapsible>
              );
            } else {
              const href = () =>
                `/dash/${connectionStore.host}/${connectionStore.port}/sources/${encodeFileName(
                  absolutePath,
                )}?sizeHint=${child.size}`;
              const isActive = () => location.pathname === href().split("?")[0];
              return (
                <a
                  draggable={false}
                  href={href()}
                  aria-current={isActive() ? "page" : undefined}
                  class={
                    isActive()
                      ? "filter saturate-1" + styles.hierarchyActive
                      : "filter saturate-[0.6] opacity-70"
                  }
                >
                  <TreeEntry
                    icon={<FileIcon path={child.path} />}
                    isAssetOrResource={isAssetOrResource(child)}
                  >
                    {child.path}
                  </TreeEntry>
                </a>
              );
            }
          }}
        </For>
      </ul>
    </Loading>
  );
}

type TreeEntryProps = {
  caret?: Element;
  icon: Element;
  isAssetOrResource: boolean;
  children: Element;
};

function TreeEntry(props: TreeEntryProps) {
  return (
    <>
      <li class={styles.hierarchyItem}>
        <div class={styles.hierarchyItemCaret}>
          <Show when={Boolean(props.caret)}>{props.caret}</Show>
        </div>
        <div class={styles.hierarchyIcon}>{props.icon}</div>
        {props.children}
      </li>
    </>
  );
}
