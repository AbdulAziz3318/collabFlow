import { useEffect, useState } from "react";

export default function useMousePosition(enabled = true) {
  const [position, setPosition] = useState(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [activityVersion, setActivityVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;

    const onMouseMove = (event) => {
      setPosition({ x: event.clientX, y: event.clientY });
      setActivityVersion((version) => version + 1);
    };
    const onTouch = (event) => {
      const touch = event.touches[0] || event.changedTouches[0];
      if (!touch) return;

      setPosition({ x: touch.clientX, y: touch.clientY });
      setActivityVersion((version) => version + 1);
    };
    const onResize = () => setLayoutVersion((version) => version + 1);

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("resize", onResize);
    };
  }, [enabled]);

  return {
    position: enabled ? position : null,
    layoutVersion,
    activityVersion,
  };
}
