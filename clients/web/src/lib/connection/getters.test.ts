import { createEffect, createRoot, createSignal } from "solid-js";
import { TestTransport } from "@protobuf-ts/runtime-rpc";
import { vi } from "vitest";
import { TauriClient } from "~/lib/proto/tauri.client";
import { getTauriConfig } from "./getters";

function clientWithConfig(name: string) {
  const transport = new TestTransport({
    response: { raw: JSON.stringify({ name }) },
  });
  return new TauriClient(transport);
}

describe("connection getters", () => {
  it("reloads the config when the client changes", async () => {
    const values: string[] = [];
    const state = createRoot((dispose) => {
      const [client, setClient] = createSignal(clientWithConfig("first"));
      const [config] = getTauriConfig(() => client());
      createEffect(config, (value) => {
        values.push(value.name);
      });
      return { dispose, setClient };
    });

    try {
      await vi.waitFor(() => expect(values).toEqual(["first"]));
      state.setClient(clientWithConfig("second"));
      await vi.waitFor(() => expect(values).toEqual(["first", "second"]));
    } finally {
      state.dispose();
    }
  });
});
