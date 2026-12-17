import { useContext } from "react";
import { StageContext } from "./stageContextStore";

export default function useStage() {
  const context = useContext(StageContext);
  if (!context) {
    throw new Error("useStage must be used inside StageProvider");
  }
  return context;
}
