import { useParams } from "@solidjs/router";
import { useConfiguration } from "~/components/tauri/configuration-context";
import { findLineNumberByNestedKeyInSource } from "./find-line-number-by-nested-key-in-source";
import { retrieveConfigurationByKey } from "./config/retrieve-configurations";

export function getDescriptionByKey(key: string) {
  const {
    descriptions: { descriptions },
  } = useConfiguration();
  return descriptions().has(key) ? descriptions().get(key) : undefined;
}

export function findLineNumberByKey(key: string) {
  const params = useParams<{ config: string }>();
  const config = retrieveConfigurationByKey(params.config);
  return findLineNumberByNestedKeyInSource(config?.raw ?? "", key);
}
