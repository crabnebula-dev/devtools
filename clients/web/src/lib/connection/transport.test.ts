import { vi } from "vitest";
import { flush } from "solid-js";
import { connect, setup } from "./transport";

vi.mock("../proto/instrument.client", () => ({
  InstrumentClient: class {
    watchUpdates() {
      return { responses: { onMessage: vi.fn() } };
    }
  },
}));

describe("connection store", () => {
  it("preserves protobuf clients when created and replaced", async () => {
    const raw = '{"productName":"test"}';
    const payload = new TextEncoder().encode(raw);
    const message = new Uint8Array([10, payload.length, ...payload]);
    const trailers = new TextEncoder().encode("grpc-status: 0\r\n");
    const frame = (type: number, bytes: Uint8Array) =>
      new Uint8Array([type, 0, 0, 0, bytes.length, ...bytes]);
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        new Response(
          new Uint8Array([...frame(0, message), ...frame(128, trailers)]),
          { headers: { "content-type": "application/grpc-web+proto" } },
        ),
      ),
    );

    try {
      const { connectionStore, setConnection } = setup(
        "http://localhost:3033",
        "localhost",
        "3033",
      );
      expect(
        (await connectionStore.client.tauri.getConfig({})).response.raw,
      ).toBe(raw);

      const replacement = {
        ...connect("http://localhost:3033"),
        host: "localhost",
        port: "3033",
      };
      setConnection(() => replacement);
      flush();
      expect(connectionStore.stream).toBe(replacement.stream);
      expect(
        (await connectionStore.client.tauri.getConfig({})).response.raw,
      ).toBe(raw);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
