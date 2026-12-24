import { useEffect, useRef } from "react";
import "./WorkspaceEyes.css";

const WorkspaceEyes = () => {
  const rootsRef = useRef([]);

  useEffect(() => {
    if (
      window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const handlePointerMove = (event) => {
      rootsRef.current.forEach((root) => {
        if (!root) return;
        const rect = root.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const angle = Math.atan2(
          event.clientY - centerY,
          event.clientX - centerX
        );
        const distance = Math.min(
          5,
          Math.hypot(
            event.clientX - centerX,
            event.clientY - centerY
          ) / 18
        );
        root.style.setProperty(
          "--eye-x",
          `${Math.cos(angle) * distance}px`
        );
        root.style.setProperty(
          "--eye-y",
          `${Math.sin(angle) * distance}px`
        );
      });
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  return (
    <div
      className="workspace-eyes"
      ref={(node) => {
        rootsRef.current[0] = node;
      }}
      aria-label="CollabFlow workspace assistant"
      role="img"
    >
      <span className="workspace-eye">
        <span />
      </span>
      <span className="workspace-eye">
        <span />
      </span>
    </div>
  );
};

export default WorkspaceEyes;
