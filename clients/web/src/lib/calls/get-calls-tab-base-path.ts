import { useLocation } from "@solidjs/router";
import { getRootPathByUrlSegment } from "../formatters";

export function getCallsTabBasePath() {
  const location = useLocation();
  return () => getRootPathByUrlSegment(location.pathname, "calls");
}
