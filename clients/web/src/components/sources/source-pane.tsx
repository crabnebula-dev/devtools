import { UnknownView } from "~/components/sources/unknown-view.tsx";
import { ImageView } from "~/components/sources/image-view.tsx";
import { Match, Show, Loading, Switch, createMemo } from "solid-js";
import { useLocation, useParams } from "@solidjs/router";
import { decodeFileName, guessContentType } from "~/lib/sources/file-entries";
import CodeView from "./code-view";
import { Loader } from "~/components/loader";
import type { SupportedLanguages } from "~/lib/code-highlight";
import { Heading } from "../heading";

export function SourcePane() {
  const params = useParams<Record<"source", string>>();
  const filePath = () => decodeFileName(params.source);
  const location = useLocation();

  const contentType = () => guessContentType(filePath());
  const sizeHint = () => {
    const value = new URLSearchParams(location.search).get("sizeHint");
    return parseInt(value ?? "0");
  };

  const highlightedLine = createMemo(() =>
    parseInt(location.hash.replace("#", "")),
  );

  return (
    <Show
      when={params.source}
      keyed
      fallback={
        <div class="h-full grid gap-4 text-center content-center justify-center items-center border-l p-4 border-gray-800">
          <Heading>No File Selected</Heading>
          &larr; Use the sidebar to get started.
        </div>
      }
    >
      <Loading fallback={<Loader />}>
        <Show when={contentType()} fallback={<UnknownView path={filePath()} />}>
          {(resolvedContentType) => (
            <Switch fallback={<UnknownView path={filePath()} />}>
              <Match when={resolvedContentType().startsWith("code/")} keyed>
                <CodeView
                  path={filePath()}
                  size={sizeHint()}
                  lang={
                    resolvedContentType().replace(
                      "code/",
                      "",
                    ) as SupportedLanguages
                  }
                  highlightedLine={highlightedLine()}
                />
              </Match>
              <Match when={resolvedContentType().startsWith("image/")} keyed>
                <ImageView
                  path={filePath()}
                  size={sizeHint()}
                  type={resolvedContentType()}
                />
              </Match>
            </Switch>
          )}
        </Show>
      </Loading>
    </Show>
  );
}
