import { vi } from "vitest";
import { TestTransport } from "@protobuf-ts/runtime-rpc";
import { SourcesClient } from "~/lib/proto/sources.client";
import { loadConfigurations } from "../config/retrieve-configurations";

vi.mock("~/lib/sources/file-entries", () => ({
  getEntryBytes: vi.fn().mockRejectedValue(new Error("not found")),
}));

describe("loadConfigurations", () => {
  it("loads the current config without requiring a reactive owner", async () => {
    const configs = await loadConfigurations(
      undefined,
      { tauri: "2.0.0" },
      new SourcesClient(new TestTransport()),
    );

    expect(configs).toHaveLength(1);
    expect(configs[0].key).toBe("loaded");
  });
});
