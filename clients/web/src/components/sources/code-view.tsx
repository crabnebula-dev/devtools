import {
  type Element,
  Loading,
  createEffect,
  createMemo,
} from "solid-js";
import { Loader } from "~/components/loader";
import { useConnection } from "~/context/connection-provider";
import { SupportedLanguages, getText } from "~/lib/code-highlight";
import { CodeHighlighter } from "../code-highlighter";

type CodeViewProps = {
  path: string;
  size: number;
  lang: SupportedLanguages;
  highlightedLine?: number;
};

export default function CodeView(props: CodeViewProps) {
  const { connectionStore } = useConnection();

  const text = createMemo(
    () =>
      getText(
        connectionStore.client.sources,
        props.path,
        props.size,
      ),
  );

  return (
    <div class="min-h-full h-max min-w-full w-max">
      <Loading fallback={<Loader />}>
        <ScrollToLine line={props.highlightedLine}>
          <CodeHighlighter
            text={text()}
            lang={props.lang}
            highlightedLine={props.highlightedLine}
          />
        </ScrollToLine>
      </Loading>
    </div>
  );
}

function ScrollToLine(props: { children: Element; line?: number }) {
  createEffect(
    () => props.line,
    (line) => {
      if (line) {
      const elements = document.getElementsByClassName(`line`);

      if (elements.length < line) return;
      const element = elements[line - 1];
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      }
    },
  );
  return <>{props.children}</>;
}
