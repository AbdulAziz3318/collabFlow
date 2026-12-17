import { useEffect, useState } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import useStage from "../../context/useStage";
import useBlink from "../../hooks/useBlink";
import useIdle from "../../hooks/useIdle";
import Eye from "./Eye";
import CharacterShape from "./CharacterShape";

export default function Character({
  id,
  label,
  color,
  height,
  width,
  shape,
  eyeSize,
  eyeGap,
  mouthType,
  leanStrength,
  blinkInterval,
  slotIndex,
  slotCenter,
  dragPosition,
  isDragging,
  isLanded,
  isCelebrating,
  introDelay,
  onDragStart,
  onDragMove,
  onDragEnd,
  onKeyDown,
}) {
  const {
    position,
    activityVersion,
    stageRect,
    focusedField,
    showPassword,
    authStatus,
    draggingId,
    prefersReducedMotion,
  } = useStage();
  const isAnyDragging = Boolean(draggingId);
  const isIdle = useIdle(activityVersion, 5000, !prefersReducedMotion && !isAnyDragging);
  const blink = useBlink(blinkInterval, !isAnyDragging);
  const [wanderDirection, setWanderDirection] = useState({ x: 0.3, y: -0.2 });
  const leanX = useSpring(useMotionValue(0), { stiffness: 110, damping: 18 });
  const leanY = useSpring(useMotionValue(0), { stiffness: 110, damping: 18 });
  const rotation = useSpring(useMotionValue(0), { stiffness: 110, damping: 18 });
  const jump = useSpring(useMotionValue(0), { stiffness: 170, damping: 12 });
  const shake = useSpring(useMotionValue(0), { stiffness: 260, damping: 12 });
  const squashX = useSpring(useMotionValue(1), { stiffness: 240, damping: 18 });
  const squashY = useSpring(useMotionValue(1), { stiffness: 240, damping: 18 });
  const bodyY = useTransform([leanY, jump], ([lean, jumpOffset]) => lean + jumpOffset);
  const bodyRotation = useTransform([rotation, shake], ([lean, shakeOffset]) => lean + shakeOffset);

  useEffect(() => {
    if (prefersReducedMotion || isDragging || !position || !stageRect) {
      leanX.set(0);
      leanY.set(0);
      rotation.set(0);
      return;
    }

    const centerX = stageRect.left + stageRect.width / 2;
    const centerY = stageRect.top + stageRect.height / 2;
    const horizontal = Math.max(-1, Math.min(1, (position.x - centerX) / (stageRect.width / 2)));
    const vertical = Math.max(-1, Math.min(1, (position.y - centerY) / (stageRect.height / 2)));
    leanX.set(horizontal * 6 * leanStrength);
    leanY.set(vertical * 3 * leanStrength);
    rotation.set(horizontal * 3 * leanStrength);
  }, [position, stageRect, prefersReducedMotion, isDragging, leanStrength, leanX, leanY, rotation]);

  useEffect(() => {
    if (prefersReducedMotion || authStatus !== "success") return undefined;
    jump.set(-17);
    const timeout = window.setTimeout(() => jump.set(0), 180);
    return () => window.clearTimeout(timeout);
  }, [authStatus, prefersReducedMotion, jump]);

  useEffect(() => {
    if (prefersReducedMotion || authStatus !== "error") return undefined;
    shake.set(-4 * leanStrength);
    const first = window.setTimeout(() => shake.set(4 * leanStrength), 70);
    const second = window.setTimeout(() => shake.set(-2 * leanStrength), 140);
    const last = window.setTimeout(() => shake.set(0), 210);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.clearTimeout(last);
    };
  }, [authStatus, prefersReducedMotion, leanStrength, shake]);

  useEffect(() => {
    if (prefersReducedMotion || !isCelebrating) return undefined;
    jump.set(-14);
    const timeout = window.setTimeout(() => jump.set(0), 240);
    return () => window.clearTimeout(timeout);
  }, [isCelebrating, prefersReducedMotion, jump]);

  useEffect(() => {
    if (prefersReducedMotion || !isLanded) {
      squashX.set(1);
      squashY.set(1);
      return undefined;
    }

    squashX.set(1.05);
    squashY.set(0.92);
    const timeout = window.setTimeout(() => {
      squashX.set(1);
      squashY.set(1);
    }, 90);
    return () => window.clearTimeout(timeout);
  }, [isLanded, prefersReducedMotion, squashX, squashY]);

  useEffect(() => {
    if (prefersReducedMotion || isAnyDragging) return undefined;
    let timeout;
    const wander = () => {
      setWanderDirection({
        x: Math.random() * 1.4 - 0.7,
        y: Math.random() * 1.2 - 0.6,
      });
      timeout = window.setTimeout(wander, 1800 + Math.random() * 1800);
    };
    timeout = window.setTimeout(wander, 1200 + Math.random() * 1200);
    return () => window.clearTimeout(timeout);
  }, [prefersReducedMotion, isAnyDragging]);

  const eyesClosed = focusedField === "password" && !showPassword;
  const peeking = focusedField === "password" && showPassword;
  const wrapperStyle = {
    "--character-color": color,
    "--eye-gap": `${eyeGap}px`,
    width,
    height,
    left: isDragging && dragPosition ? `${dragPosition.x}px` : `${slotCenter}%`,
    top: isDragging && dragPosition ? `${dragPosition.y}px` : undefined,
    bottom: isDragging ? "auto" : "0%",
    zIndex: isDragging ? 20 : [1, 2, 4, 3, 5][slotIndex],
  };
  const characterTransition = {
    layout: prefersReducedMotion
      ? { duration: 0.12 }
      : { type: "spring", stiffness: 300, damping: 25 },
    rotate: { duration: 0.22 },
  };

  return (
    <motion.div
      className={`cf-character-wrap${isDragging ? " is-dragging" : ""}${isLanded ? " is-landed" : ""}`}
      style={wrapperStyle}
      layout={!isDragging}
      transition={characterTransition}
      whileHover={!prefersReducedMotion && !isDragging ? { rotate: [0, -1.2, 1.2, 0] } : undefined}
      role="button"
      tabIndex={0}
      aria-label={`${label} toy, position ${slotIndex + 1} of 5`}
      aria-pressed={isDragging}
      onPointerDown={(event) => onDragStart(id, event)}
      onPointerMove={(event) => onDragMove(id, event)}
      onPointerUp={(event) => onDragEnd(id, event)}
      onPointerCancel={(event) => onDragEnd(id, event, true)}
      onKeyDown={(event) => onKeyDown(id, event)}
    >
      <motion.div
        className="cf-character-intro"
        initial={prefersReducedMotion ? false : { y: -260, opacity: 0.25 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{
          y: { type: "spring", stiffness: 240, damping: 16, delay: introDelay },
          opacity: { duration: 0.18, delay: introDelay },
        }}
      >
        <motion.span
          className="cf-character-shadow"
          animate={isLanded && !prefersReducedMotion
            ? { scaleX: [1, 1.35, 1], opacity: [0.2, 0.36, 0.2] }
            : { scaleX: 1, opacity: 0.2 }}
          transition={{ duration: 0.28 }}
        />
        <motion.div
          className="cf-character"
          style={{
            x: leanX,
            y: bodyY,
            rotate: bodyRotation,
            scale: isDragging ? 1.05 : 1,
            scaleX: squashX,
            scaleY: squashY,
          }}
        >
          <CharacterShape shape={shape} />
          <div className="cf-character-face">
            <div className="cf-character-eyes">
              <Eye
                size={eyeSize}
                closed={eyesClosed}
                blinking={blink}
                peek={peeking}
                surprised={isDragging}
                isDragging={isAnyDragging}
                isIdle={isIdle}
                wanderDirection={wanderDirection}
              />
              <Eye
                size={eyeSize}
                closed={eyesClosed}
                blinking={blink}
                peek={peeking}
                surprised={isDragging}
                isDragging={isAnyDragging}
                isIdle={isIdle}
                wanderDirection={wanderDirection}
              />
            </div>
            {(mouthType !== "none" || isDragging) && (
              <span className={`cf-mouth cf-mouth--${isDragging ? "o" : mouthType}`} />
            )}
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
