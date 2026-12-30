import { untrack } from "solid-js";
import { MonitorData } from "../connection/monitor";
import { filterLogs, LogFilterObject } from "./filter-logs";

/**
 * Logs are only ever appended, so logs that already went through the filter
 * are not looked at again until the filter or the metadata changes.
 */
export function createIncrementalLogFilter() {
  let seen = 0;
  let filtered: MonitorData["logs"] = [];
  let filterKey: string | undefined;
  let metadata: MonitorData["metadata"] | undefined;

  return (
    monitorData: MonitorData,
    filter: LogFilterObject,
    logs: MonitorData["logs"],
  ) => {
    if (
      !filter.textContent &&
      (!filter.levels.length || filter.levels.length === 5)
    ) {
      filterKey = undefined;
      metadata = undefined;
      seen = 0;
      filtered = [];
      return logs;
    }

    const key = JSON.stringify([filter.textContent, filter.levels]);
    if (
      key !== filterKey ||
      monitorData.metadata !== metadata ||
      logs.length < seen
    ) {
      filterKey = key;
      metadata = monitorData.metadata;
      seen = 0;
      filtered = [];
    }

    const length = logs.length;
    if (length > seen) {
      const added = untrack(() =>
        filterLogs(monitorData, filter, logs.slice(seen)),
      );
      if (added.length > 0) {
        filtered = filtered.concat(added);
      }
      seen = length;
    }
    return filtered;
  };
}
