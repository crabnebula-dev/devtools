import {
  Element,
  createContext,
  createEffect,
  useContext,
  createMemo,
  Show,
  Loading,
} from "solid-js";
import { ErrorRoot } from "~/components/errors/error-root";
import { setup, checkConnection } from "~/lib/connection/transport";
import { Loader } from "~/components/loader";

type ProviderProps = {
  host: string;
  port: string;
  children: Element;
};

const ConnectionContext = createContext<ReturnType<typeof setup>>();

export function useConnection() {
  const ctx = useContext(ConnectionContext);

  if (!ctx) throw new Error("can not find ConnectionContext");
  return ctx;
}

export function ConnectionProvider(props: ProviderProps) {
  const fetchConnection = async () => {
    const host = props.host;
    const port = props.port;
    const url = `http://${host}:${port}`;
    const ping = (await checkConnection(url)).status;

    if (!(ping === "success")) {
      return undefined;
    }

    return setup(url, host, port);
  };

  const connection = createMemo(fetchConnection);

  createEffect(connection, (value) => () => {
    value?.connectionStore.abortController.abort();
  });

  return (
    <Loading fallback={<Loader />}>
      <Show
        keyed
        when={connection()}
        fallback={
          <ErrorRoot
            error={"Connection could not be established"}
            type="connectionFailedError"
          />
        }
      >
        {(resolvedConnection) => (
          <ConnectionContext value={resolvedConnection}>
            {props.children}
          </ConnectionContext>
        )}
      </Show>
    </Loading>
  );
}
