import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import useStage from "../../context/useStage";
import useDragSwap from "../../hooks/useDragSwap";
import Character from "./Character";
import Confetti from "./Confetti";
import Doodles from "./Doodles";
import DragHint from "./DragHint";

const slotCenters = [13, 32, 50, 68, 87];

const characters = [
  {
    id: "purple",
    label: "Purple",
    color: "#9676e8",
    height: "80%",
    width: "24%",
    shape: "rectangle",
    eyeSize: 15,
    eyeGap: 18,
    mouthType: "smile",
    leanStrength: 0.56,
    blinkInterval: 3600,
  },
  {
    id: "orange",
    label: "Orange",
    color: "#f28a48",
    height: "60%",
    width: "28%",
    shape: "rectangle",
    eyeSize: 11,
    eyeGap: 24,
    mouthType: "straight",
    leanStrength: 0.82,
    blinkInterval: 4200,
  },
  {
    id: "yellow",
    label: "Yellow",
    color: "#f5cc55",
    height: "40%",
    width: "22%",
    shape: "rectangle",
    eyeSize: 17,
    eyeGap: 12,
    mouthType: "o",
    leanStrength: 0.48,
    blinkInterval: 5100,
  },
  {
    id: "charcoal",
    label: "Charcoal",
    color: "#282638",
    height: "70%",
    width: "21%",
    shape: "rectangle",
    eyeSize: 12,
    eyeGap: 21,
    mouthType: "none",
    leanStrength: 1,
    blinkInterval: 3300,
  },
  {
    id: "teal",
    label: "Teal",
    color: "#56b9ad",
    height: "30%",
    width: "26%",
    shape: "rectangle",
    eyeSize: 9,
    eyeGap: 16,
    mouthType: "smile",
    leanStrength: 0.68,
    blinkInterval: 5800,
  },
];

export default function CharacterStage() {
  const stageRef = useRef(null);
  const slotRefs = useRef([]);
  const {
    layoutVersion,
    setStageRect,
    hasDragged,
    prefersReducedMotion,
  } = useStage();
  const game = useDragSwap({ stageRef, slotRefs, characters });
  const [introComplete, setIntroComplete] = useState(prefersReducedMotion);
  const orderedCharacters = game.order
    .map((id) => characters.find((character) => character.id === id))
    .filter(Boolean);

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    setStageRect({
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    });
  }, [layoutVersion, setStageRect]);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    const timeout = window.setTimeout(() => setIntroComplete(true), 1550);
    return () => window.clearTimeout(timeout);
  }, [prefersReducedMotion]);

  return (
    <section className="cf-stage" ref={stageRef} aria-label="Collab Flow team">
      <div className="cf-stage-top">
        <a className="cf-brand" href="/" aria-label="Collab Flow home">
          <span className="cf-brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>collab<span>flow</span></span>
        </a>
        <span className="cf-stage-caption">Better work, together.</span>
      </div>
      <Doodles />
      <div className="cf-characters">
        {slotCenters.map((center, index) => (
          <div
            key={`slot-${index}`}
            ref={(element) => { slotRefs.current[index] = element; }}
            className={`cf-stage-slot${game.targetIndex === index && game.draggingId ? " is-target" : ""}`}
            style={{ left: `${center}%` }}
            aria-hidden="true"
          />
        ))}
        {orderedCharacters.map((character, slotIndex) => (
          <Character
            key={character.id}
            {...character}
            slotIndex={slotIndex}
            slotCenter={slotCenters[slotIndex]}
            dragPosition={game.draggingId === character.id ? game.dragPosition : null}
            isDragging={game.draggingId === character.id}
            isLanded={game.landedId === character.id}
            isCelebrating={game.celebrating}
            introDelay={slotIndex * 0.12}
            onDragStart={game.onDragStart}
            onDragMove={game.onDragMove}
            onDragEnd={game.onDragEnd}
            onKeyDown={game.onKeyDown}
          />
        ))}
      </div>
      <DragHint visible={(introComplete || prefersReducedMotion) && !hasDragged} />
      <Confetti active={game.celebrating} reducedMotion={prefersReducedMotion} />
      <AnimatePresence>
        {game.showToast && (
          <motion.div
            className="cf-sort-toast"
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18 }}
          >
            ✦ Nice! Sorted by height
          </motion.div>
        )}
      </AnimatePresence>
      <span className="cf-sr-only" aria-live="polite" aria-atomic="true">
        {game.liveMessage}
      </span>
      <div className="cf-stage-note">
        <span className="cf-note-dot" />
        Your next great idea starts here
      </div>
    </section>
  );
}
