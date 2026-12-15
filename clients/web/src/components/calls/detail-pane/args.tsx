import { For, Show } from "solid-js";
import { Span } from "~/lib/connection/monitor";
import { spanFieldsToObject } from "~/lib/span/span-fields-to-object";

export function Args(props: { call: Span }) {
  const valuesSectionTitle = () => {
    if (props.call.ipcData?.inputs) {
      return "Inputs";
    }

    switch (props.call.kind) {
      case "ipc":
        return "Inputs";
      case "event":
        return "Args";
      default:
        return "Fields";
    }
  };

  const values = () => {
    return [
      props.call.ipcData?.tauriInputs ?? {},
      props.call.ipcData?.inputs ?? {},
      spanFieldsToObject(props.call),
    ];
  };
  return (
    <div class="grid gap-2">
      <h2 class="text-xl p-4">{valuesSectionTitle()}</h2>
      <table>
        <tbody>
          {" "}
          <For each={values()} keyed={false}>
            {(arg) => {
              const entries = () => {
                const value = arg();
                return Object.entries(
                  typeof value === "string" ? JSON.parse(value) : value,
                );
              };
              return (
                <For each={entries()} keyed={([key]) => key}>
                  {(entry) => (
                    <Show
                      when={
                        !["cmd", "callback", "error", "__tauriModule"].includes(
                          entry()[0],
                        )
                      }
                    >
                      <tr class="even:bg-nearly-invisible">
                        <Show when={entry()[0]}>
                          <td class="py-1 px-4 font-bold">{entry()[0]}</td>
                        </Show>
                        <td class="py-1 px-4">
                          {typeof entry()[1] === "object"
                            ? JSON.stringify(entry()[1])
                            : String(entry()[1])}
                        </td>
                      </tr>
                    </Show>
                  )}
                </For>
              );
            }}
          </For>
        </tbody>
      </table>
    </div>
  );
}
