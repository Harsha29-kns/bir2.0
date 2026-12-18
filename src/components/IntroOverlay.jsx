import React from "react";
import { AnimatePresence, motion } from "framer-motion";

const STEPS = [
  {
    icon: "🔍",
    title: "1. Zoom In Deep",
    desc: "Scroll, pinch, double-tap, or tap + to zoom smoothly into her face & saree.",
  },
  {
    icon: "👆",
    title: "2. Click Any Tiny Photo",
    desc: "Tap any small tile inside the mosaic portrait to pop open that full memory!",
  },
  {
    icon: "🎚️",
    title: "3. Slide & Celebrate",
    desc: "Use the Original ↔ Mosaic slider and blow out Padhu’s birthday cake candles.",
  },
];

export default function IntroOverlay({ open, onEnter }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="intro-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="intro-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <motion.div
            className="intro-card"
            initial={{ opacity: 0, y: 28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 220, damping: 22 }}
          >
            <motion.div
              className="bestie-pill"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <span className="pulse-heart">💖</span>
              <span>Happy Birthday, Bestie!</span>
            </motion.div>

            <h1 id="intro-title" className="intro-title">
              Welcome, <span className="shimmer-name">Padhu!</span>
            </h1>
            <p className="intro-sub">
              Your portrait on the next screen isn’t an ordinary photo—it’s a{" "}
              <strong>Photo Mosaic</strong> crafted from{" "}
              <strong>103 memories</strong> and{" "}
              <strong>6,577 tiny tiles</strong>. Here’s how to explore it:
            </p>

            <div className="intro-steps">
              {STEPS.map((s, idx) => (
                <motion.div
                  key={s.title}
                  className="intro-step"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.22 + idx * 0.1,
                    type: "spring",
                    stiffness: 240,
                    damping: 20,
                  }}
                  whileHover={{ y: -5, scale: 1.02 }}
                >
                  <div className="intro-step-icon">{s.icon}</div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </motion.div>
              ))}
            </div>

            <motion.button
              type="button"
              className="btn-primary intro-cta"
              onClick={onEnter}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
            >
              <span>✨ Open Padhu’s Birthday Surprise</span>
              <span>→</span>
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
