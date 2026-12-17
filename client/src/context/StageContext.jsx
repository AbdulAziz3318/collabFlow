import {
  useCallback,
  useMemo,
  useState,
} from "react";
import { useReducedMotion } from "framer-motion";
import useMousePosition from "../hooks/useMousePosition";
import { StageContext } from "./stageContextStore";

const initialHasDragged = () => {
  try {
    return window.sessionStorage.getItem("collabflow-auth-has-dragged") === "true";
  } catch (error) {
    console.warn("Could not read the stage hint preference.", error);
    return false;
  }
};

export default function StageProvider({ children, isStageVisible }) {
  const {
    position,
    layoutVersion,
    activityVersion,
  } = useMousePosition(isStageVisible);
  const prefersReducedMotion = useReducedMotion();
  const [focusedField, setFocusedField] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [authStatus, setAuthStatus] = useState("idle");
  const [stageRect, setStageRect] = useState(null);
  const [order, setOrder] = useState(["purple", "orange", "yellow", "charcoal", "teal"]);
  const [draggingId, setDraggingId] = useState(null);
  const [hasDraggedState, setHasDraggedState] = useState(initialHasDragged);

  const setHasDragged = useCallback((value) => {
    setHasDraggedState(value);
    if (value) {
      try {
        window.sessionStorage.setItem("collabflow-auth-has-dragged", "true");
      } catch (error) {
        console.warn("Could not save the stage hint preference.", error);
      }
    }
  }, []);

  const value = useMemo(() => ({
    position,
    layoutVersion,
    activityVersion,
    focusedField,
    setFocusedField,
    showPassword,
    setShowPassword,
    authStatus,
    setAuthStatus,
    stageRect,
    setStageRect,
    order,
    setOrder,
    draggingId,
    setDraggingId,
    hasDragged: hasDraggedState,
    setHasDragged,
    prefersReducedMotion: Boolean(prefersReducedMotion),
  }), [
    position,
    layoutVersion,
    activityVersion,
    focusedField,
    showPassword,
    authStatus,
    stageRect,
    order,
    draggingId,
    hasDraggedState,
    prefersReducedMotion,
    setHasDragged,
  ]);

  return (
    <StageContext.Provider value={value}>
      {children}
    </StageContext.Provider>
  );
}
