import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { launchConfetti, midiToFreq, playChime } from "../utils/confetti";

const TRAITS = [
  {
    icon: "☀️",
    title: "Pure Sunshine",
    desc: "One smile from you instantly turns any dull day into a celebration.",
  },
  {
    icon: "👑",
    title: "Iconic Grace",
    desc: "Effortlessly stealing the spotlight—especially in red & gold!",
  },
  {
    icon: "🤍",
    title: "Ride or Die",
    desc: "Through every high, low, and chaotic plan—always my #1 person.",
  },
  {
    icon: "📸",
    title: "103+ Core Memories",
    desc: "Every single tile in your portrait holds a moment I’ll treasure forever.",
  },
];

export default function CakeSection() {
  const [blown, setBlown] = useState(false);
  const cakeRef = useRef(null);

  const handleBlow = () => {
    if (blown) return;
    setBlown(true);
    if (cakeRef.current) {
      const rect = cakeRef.current.getBoundingClientRect();
      launchConfetti(rect.left + rect.width / 2, rect.top + 40, 145);
    }
    [60, 64, 67, 72].forEach((n, idx) =>
      setTimeout(() => playChime(midiToFreq(n), 0.75), idx * 90)
    );
  };

  return (
    <section id="celebrate" className="celebrate-section">
      <div className="container celebrate-grid">
        <motion.div
          className="cake-card"
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
        >
          <span className="eyebrow">Birthday Ritual</span>
          <h3>Make a Wish, Bestie! 🎂</h3>
          <p className="cake-sub">
            Tap the cake or button below to blow out the candles.
          </p>

          <motion.div
            ref={cakeRef}
            className="cake-stage"
            role="button"
            tabIndex={0}
            aria-label="Blow out the birthday candles"
            onClick={handleBlow}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleBlow();
              }
            }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
          >
            <div className={`candles-row ${blown ? "blown" : ""}`}>
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="candle">
                  <span className="flame" />
                  <span className="smoke" />
                </div>
              ))}
            </div>
            <div className="cake-top-icing" />
            <div className="cake-tier cake-tier-top">
              <span className="cake-sprinkles">✨ 💖 ✨</span>
            </div>
            <div className="cake-tier cake-tier-bottom">
              <span className="cake-banner">PADHU</span>
            </div>
            <div className="cake-plate" />
          </motion.div>

          <div className="cake-actions">
            {!blown ? (
              <motion.button
                type="button"
                className="btn-primary"
                onClick={handleBlow}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
              >
                🕯️ Blow Out Candles!
              </motion.button>
            ) : (
              <motion.button
                type="button"
                className="btn-secondary"
                onClick={() => setBlown(false)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                🔥 Relight Candles
              </motion.button>
            )}
          </div>

          <p className="wish-status" aria-live="polite">
            {blown
              ? "🎉 Wish sent to the stars! Happy Birthday, Bestie Padhu! 💖✨"
              : ""}
          </p>
        </motion.div>

        <motion.div
          className="letter-card"
          initial={{ opacity: 0, x: 24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
        >
          <div className="letter-ribbon">To My Bestie 💖</div>
          <h3>Dear Padhu,</h3>
          <p className="handwriting-lead">
            “Some people make life ordinary—and then there’s you, turning every
            single day into a story worth remembering.”
          </p>
          <p>
            From our spontaneous laughs and endless chats to every picture
            tucked inside this mosaic, thank you for being my constant
            cheerleader, my safe place, and the brightest spark in every room.
          </p>
          <p>
            May this year bring you big dreams coming true, peaceful sunsets,
            unforgettable adventures, and every ounce of happiness you
            effortlessly give to everyone around you.
          </p>
          <div className="letter-signoff">
            <span>Always rooting for you,</span>
            <strong>Your Forever Bestie ✨</strong>
          </div>
        </motion.div>
      </div>

      <div className="container traits-grid">
        {TRAITS.map((t, idx) => (
          <motion.article
            key={t.title}
            className="trait-card"
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: idx * 0.08 }}
            whileHover={{ y: -7, scale: 1.02 }}
          >
            <div className="trait-icon">{t.icon}</div>
            <h4>{t.title}</h4>
            <p>{t.desc}</p>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
