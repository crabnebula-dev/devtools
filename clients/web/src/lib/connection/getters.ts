import { createMemo } from "solid-js";
import { TauriClient } from "~/lib/proto/tauri.client";
import { MetadataClient } from "~/lib/proto/meta.client";
import {
  HealthCheckResponse,
  HealthCheckResponse_ServingStatus,
} from "~/lib/proto/health";

export function getTauriConfig(client: TauriClient) {
  const config = createMemo(async () => {
    const buffer = await client.getConfig({});
    try {
      return JSON.parse(buffer.response.raw);
    } catch (e) {
      throw new Error("failed parsing Tauri config", { cause: e });
    }
  });
  return [config] as const;
}

export function getTauriMetrics(client: TauriClient) {
  const metrics = createMemo(async () => {
    try {
      const a = await client.getMetrics({});
      return a.response;
    } catch (e) {
      throw new Error("failed parsing Tauri metrics", { cause: e });
    }
  });
  return [metrics] as const;
}

export function getVersions(client: TauriClient) {
  const versions = createMemo(async () => {
    try {
      const a = await client.getVersions({});
      return a.response;
    } catch (e) {
      throw new Error("failed parsing Tauri versions", { cause: e });
    }
  });
  return [versions] as const;
}

export function getMetadata(client: MetadataClient) {
  const metadata = createMemo(async () => {
    try {
      const a = await client.getAppMetadata({});
      return a.response;
    } catch (e) {
      throw new Error("failed parsing app metadata", { cause: e });
    }
  });
  return [metadata] as const;
}

export function getHealthStatus(res: HealthCheckResponse) {
  if (res.status === HealthCheckResponse_ServingStatus.NOT_SERVING) {
    console.error("Instrumentation server is in trouble");
  }
  return res.status;
}
