import { useEffect, useMemo, useState } from "react";

export default function useBlink(blinkInterval = 4500, enabled = true) {
  const [blinkToken, setBlinkToken] = useState(null);
  const activeToken = useMemo(() => (enabled ? {} : null), [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    let nextBlinkTimeout;
    let blinkTimeout;

    const scheduleBlink = () => {
      nextBlinkTimeout = window.setTimeout(() => {
        setBlinkToken(activeToken);
        blinkTimeout = window.setTimeout(() => {
          setBlinkToken(null);
          scheduleBlink();
        }, 140);
      }, Math.max(3000, blinkInterval - 500) + Math.random() * 1000);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(nextBlinkTimeout);
      window.clearTimeout(blinkTimeout);
    };
  }, [activeToken, blinkInterval, enabled]);

  return enabled && blinkToken === activeToken;
}
