import { useCallback, useEffect, useRef, useState } from "react";
import useStage from "../context/useStage";

function swapItems(items, firstIndex, secondIndex) {
  if (firstIndex < 0 || secondIndex < 0 || firstIndex === secondIndex) return items;
  // Swap IDs rather than character data so each toy keeps its own dimensions and face.
  const next = [...items];
  [next[firstIndex], next[secondIndex]] = [next[secondIndex], next[firstIndex]];
  return next;
}

function readCelebrationState() {
  try {
    return window.sessionStorage.getItem("collabflow-auth-sort-celebrated") === "true";
  } catch (error) {
    console.warn("Could not read the stage celebration preference.", error);
    return false;
  }
}

function isSortedByHeight(order, characters) {
  const heights = order.map((id) => Number.parseFloat(
    characters.find((character) => character.id === id)?.height || "0",
  ));
  const ascending = heights.every((height, index) => index === 0 || heights[index - 1] <= height);
  const descending = heights.every((height, index) => index === 0 || heights[index - 1] >= height);
  return ascending || descending;
}

export default function useDragSwap({ stageRef, slotRefs, characters }) {
  const {
    order,
    setOrder,
    draggingId,
    setDraggingId,
    setHasDragged,
    prefersReducedMotion,
  } = useStage();
  const [dragPosition, setDragPosition] = useState(null);
  const [targetIndex, setTargetIndex] = useState(null);
  const [landedId, setLandedId] = useState(null);
  const [liveMessage, setLiveMessage] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const pointerDrag = useRef(null);
  const keyboardDrag = useRef(null);
  const celebrationDone = useRef();
  const timers = useRef([]);
  if (celebrationDone.current === undefined) {
    celebrationDone.current = readCelebrationState();
  }

  const schedule = useCallback((callback, delay) => {
    const timer = window.setTimeout(callback, delay);
    timers.current.push(timer);
  }, []);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    if (keyboardDrag.current) setOrder(keyboardDrag.current.startOrder);
    if (pointerDrag.current || keyboardDrag.current) setDraggingId(null);
  }, [setDraggingId, setOrder]);

  const getTargetIndex = useCallback((clientX, clientY) => {
    const index = slotRefs.current.findIndex((slot) => {
      if (!slot) return false;
      const rect = slot.getBoundingClientRect();
      return clientX >= rect.left
        && clientX <= rect.right
        && clientY >= rect.top
        && clientY <= rect.bottom;
    });
    return index < 0 ? null : index;
  }, [slotRefs]);

  const finishDrag = useCallback((id, nextOrder) => {
    setDraggingId(null);
    setDragPosition(null);
    setTargetIndex(null);
    setLandedId(id);
    schedule(() => setLandedId(null), 420);

    if (!prefersReducedMotion && !celebrationDone.current && isSortedByHeight(nextOrder, characters)) {
      celebrationDone.current = true;
      try {
        window.sessionStorage.setItem("collabflow-auth-sort-celebrated", "true");
      } catch (error) {
        console.warn("Could not save the stage celebration preference.", error);
      }
      setCelebrating(true);
      setShowToast(true);
      schedule(() => setCelebrating(false), 900);
      schedule(() => setShowToast(false), 2000);
    }
  }, [characters, prefersReducedMotion, schedule, setDraggingId]);

  const onDragStart = useCallback((id, event) => {
    if (pointerDrag.current || keyboardDrag.current || event.button !== 0) return;
    const stage = stageRef.current;
    const toy = event.currentTarget;
    if (!stage || !toy) return;

    const stageBounds = stage.getBoundingClientRect();
    const toyBounds = toy.getBoundingClientRect();
    const centerX = toyBounds.left + toyBounds.width / 2;
    const centerY = toyBounds.top + toyBounds.height / 2;
    pointerDrag.current = {
      id,
      pointerId: event.pointerId,
      offsetX: event.clientX - centerX,
      offsetY: event.clientY - centerY,
      startClientX: event.clientX,
      startClientY: event.clientY,
      width: toyBounds.width,
      height: toyBounds.height,
      moved: false,
    };
    toy.focus();
    toy.setPointerCapture(event.pointerId);
    event.preventDefault();
    setDraggingId(id);
    setDragPosition({
      x: centerX - stageBounds.left,
      y: centerY - stageBounds.top - 12,
    });
    setTargetIndex(order.indexOf(id));
  }, [order, setDraggingId, stageRef]);

  const onDragMove = useCallback((id, event) => {
    const drag = pointerDrag.current;
    const stage = stageRef.current;
    if (!drag || drag.id !== id || drag.pointerId !== event.pointerId || !stage) return;

    const stageBounds = stage.getBoundingClientRect();
    const centerX = event.clientX - drag.offsetX;
    const centerY = event.clientY - drag.offsetY - 12;
    const x = Math.max(drag.width / 2, Math.min(stageBounds.width - drag.width / 2, centerX - stageBounds.left));
    const floorMargin = stageBounds.height * 0.085;
    const y = Math.max(drag.height / 2, Math.min(stageBounds.height - floorMargin - drag.height / 2, centerY - stageBounds.top));

    if (!drag.moved && Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY) > 6) {
      drag.moved = true;
      setHasDragged(true);
    }

    setDragPosition({ x, y });
    setTargetIndex(getTargetIndex(x + stageBounds.left, y + stageBounds.top));
  }, [getTargetIndex, setHasDragged, stageRef]);

  const onDragEnd = useCallback((id, event, cancelled = false) => {
    const drag = pointerDrag.current;
    if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) return;

    const stageBounds = stageRef.current?.getBoundingClientRect();
    const centerX = event.clientX - drag.offsetX;
    const centerY = event.clientY - drag.offsetY - 12;
    const insideStage = stageBounds
      && event.clientX >= stageBounds.left
      && event.clientX <= stageBounds.right
      && event.clientY >= stageBounds.top
      && event.clientY <= stageBounds.bottom;
    const destination = !cancelled && insideStage
      ? getTargetIndex(centerX, centerY)
      : null;
    const sourceIndex = order.indexOf(id);
    const nextOrder = destination === null
      ? order
      : swapItems(order, sourceIndex, destination);

    pointerDrag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (nextOrder !== order) setOrder(nextOrder);
    finishDrag(id, nextOrder);
  }, [finishDrag, getTargetIndex, order, setOrder, stageRef]);

  const onKeyDown = useCallback((id, event) => {
    const isActionKey = event.key === " " || event.key === "Enter";
    const activeDrag = keyboardDrag.current;

    if (!activeDrag && isActionKey) {
      if (draggingId) return;
      event.preventDefault();
      keyboardDrag.current = {
        id,
        startOrder: [...order],
        targetIndex: order.indexOf(id),
      };
      setDraggingId(id);
      setTargetIndex(order.indexOf(id));
      setHasDragged(true);
      setLiveMessage(`${characters.find((character) => character.id === id)?.label} toy picked up.`);
      return;
    }

    if (!activeDrag || activeDrag.id !== id) return;

    if (event.key === "Escape") {
      event.preventDefault();
      setOrder(activeDrag.startOrder);
      keyboardDrag.current = null;
      setDraggingId(null);
      setTargetIndex(null);
      setLiveMessage("Move cancelled.");
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = Math.max(0, Math.min(order.length - 1, activeDrag.targetIndex + direction));
      if (nextIndex === activeDrag.targetIndex) return;

      const nextOrder = swapItems(order, activeDrag.targetIndex, nextIndex);
      activeDrag.targetIndex = nextIndex;
      setOrder(nextOrder);
      setTargetIndex(nextIndex);
      setLiveMessage(`${characters.find((character) => character.id === id)?.label} toy moved to position ${nextIndex + 1}.`);
      return;
    }

    if (isActionKey) {
      event.preventDefault();
      const nextOrder = order;
      keyboardDrag.current = null;
      finishDrag(id, nextOrder);
      setLiveMessage(`${characters.find((character) => character.id === id)?.label} toy placed in position ${activeDrag.targetIndex + 1}.`);
    }
  }, [characters, draggingId, finishDrag, order, setDraggingId, setHasDragged, setOrder]);

  return {
    order,
    draggingId,
    dragPosition,
    targetIndex,
    landedId,
    liveMessage,
    celebrating,
    showToast,
    onDragStart,
    onDragMove,
    onDragEnd,
    onKeyDown,
  };
}
