import { AnimatePresence, motion } from "framer-motion";

const particles = [
  { left: "24%", top: "48%", x: -72, y: -76, rotate: -55, color: "#9676e8" },
  { left: "38%", top: "37%", x: -36, y: -112, rotate: 32, color: "#f28a48" },
  { left: "50%", top: "53%", x: 0, y: -89, rotate: 70, color: "#f5cc55" },
  { left: "61%", top: "42%", x: 48, y: -118, rotate: -24, color: "#56b9ad" },
  { left: "75%", top: "52%", x: 88, y: -72, rotate: 48, color: "#9676e8" },
  { left: "32%", top: "57%", x: -94, y: -28, rotate: 18, color: "#56b9ad" },
  { left: "68%", top: "56%", x: 95, y: -33, rotate: -64, color: "#f28a48" },
];

export default function Confetti({ active, reducedMotion }) {
  return (
    <AnimatePresence>
      {active && !reducedMotion && (
        <div className="cf-confetti" aria-hidden="true">
          {particles.map((particle, index) => (
            <motion.span
              key={index}
              style={{ left: particle.left, top: particle.top, color: particle.color }}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              animate={{
                x: particle.x,
                y: particle.y,
                rotate: particle.rotate,
                opacity: [0, 1, 0],
                scale: [0.4, 1, 0.65],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.82, ease: "easeOut" }}
            >
              ✦
            </motion.span>
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}
