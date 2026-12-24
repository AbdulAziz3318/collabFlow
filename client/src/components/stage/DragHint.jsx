import { AnimatePresence, motion } from "framer-motion";

export default function DragHint({ visible }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="cf-drag-hint"
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          aria-hidden="true"
        >
          <span>Drag me around!</span>
          <svg viewBox="0 0 110 72" fill="none">
            <path d="M5 8C43 5 80 17 89 53" />
            <path d="m76 48 13 8 6-14" />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
