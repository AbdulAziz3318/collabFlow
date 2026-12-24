import { useEffect, useState } from "react";

export default function useIdle(activityVersion, delay = 5000, enabled = true) {
  const [idleVersion, setIdleVersion] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;

    const timeout = window.setTimeout(() => setIdleVersion(activityVersion), delay);

    return () => window.clearTimeout(timeout);
  }, [activityVersion, delay, enabled]);

  return enabled && idleVersion === activityVersion;
}
