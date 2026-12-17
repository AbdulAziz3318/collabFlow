import { useEffect, useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import useStage from "../../context/useStage";

export default function Eye({
  size,
  closed,
  blinking,
  peek,
  wanderDirection,
  isDragging,
  isIdle,
  surprised,
}) {
  const eyeRef = useRef(null);
  const pupilX = useSpring(useMotionValue(0), {
    stiffness: 150,
    damping: 15,
  });
  const pupilY = useSpring(useMotionValue(0), {
    stiffness: 150,
    damping: 15,
  });
  const eyeScaleY = useSpring(useMotionValue(1), {
    stiffness: 240,
    damping: 22,
  });
  const {
    position,
    layoutVersion,
    focusedField,
    stageRect,
    prefersReducedMotion,
  } = useStage();

  useEffect(() => {
    if (closed || blinking) {
      eyeScaleY.set(0.08);
    } else {
      eyeScaleY.set(peek ? 0.52 : 1);
    }
  }, [closed, blinking, peek, eyeScaleY]);

  useEffect(() => {
    const eye = eyeRef.current;
    if (!eye) return;

    const bounds = eye.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    let target = position;

    if (focusedField === "identifier" && stageRect) {
      target = {
        x: stageRect.left + stageRect.width * 1.08,
        y: stageRect.top + stageRect.height * 0.45,
      };
    } else if (isIdle && !isDragging && !prefersReducedMotion) {
      target = {
        x: centerX + wanderDirection.x * 90,
        y: centerY + wanderDirection.y * 70,
      };
    }

    if (!target || closed || blinking || prefersReducedMotion) {
      pupilX.set(0);
      pupilY.set(0);
      return;
    }

    const dx = target.x - centerX;
    const dy = target.y - centerY;
    const angle = Math.atan2(dy, dx);
    const maxRadius = Math.max(1, bounds.width * 0.22);
    const distance = Math.min(maxRadius, Math.hypot(dx, dy));

    pupilX.set(Math.cos(angle) * distance);
    pupilY.set(Math.sin(angle) * distance);
  }, [
    position,
    layoutVersion,
    isIdle,
    isDragging,
    focusedField,
    stageRect,
    prefersReducedMotion,
    wanderDirection.x,
    wanderDirection.y,
    closed,
    blinking,
    pupilX,
    pupilY,
  ]);

  return (
    <motion.span
      ref={eyeRef}
      className="cf-eye"
      aria-hidden="true"
      style={{ width: size, height: size, scaleY: eyeScaleY }}
    >
      <motion.span
        className={`cf-pupil${surprised ? " is-surprised" : ""}`}
        style={{ x: pupilX, y: pupilY }}
      />
    </motion.span>
  );
}
