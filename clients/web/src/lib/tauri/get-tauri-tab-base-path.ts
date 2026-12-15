import { useLocation } from "@solidjs/router";
import { getRootPathByUrlSegment } from "../formatters";

export function getTauriTabBasePath() {
  const location = useLocation();
  return () => getRootPathByUrlSegment(location.pathname, "tauri");
}
