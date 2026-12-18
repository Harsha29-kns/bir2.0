import React from "react";
import { motion } from "framer-motion";

const WISHES = [
  {
    name: "Your Forever Bestie",
    sticker: "💖",
    message:
      "Happy Birthday, Padhu!! No matter how many years pass, you’ll always be my favorite person to laugh with till our stomachs hurt. Wishing you the brightest year ahead!",
    time: "Bestie Note",
  },
  {
    name: "From the 103 Memories",
    sticker: "👑",
    message:
      "Every single photo in your mosaic proves one thing: wherever you go, you bring warmth, grace, and pure sunshine. Shine on, birthday queen!",
    time: "Special Tribute",
  },
  {
    name: "Squad Love",
    sticker: "🎂",
    message:
      "Here’s to more spontaneous plans, great food, glowing photos, and zero dull moments this year. Happiest birthday, Padhu!",
    time: "Celebration",
  },
];

export default function WishesSection() {
  return (
    <section id="wishes" className="wishes-section">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
        >
          <span className="eyebrow">Spread the Love</span>
          <h2>
            Birthday Wishes for <span className="accent-text">Padhu</span>
          </h2>
          <p>Heartfelt birthday notes and tributes celebrating our forever bestie.</p>
        </motion.div>

        <div className="wishes-wall">
          {WISHES.map((w, idx) => (
            <motion.article
              key={w.name}
              className="wish-card"
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: idx * 0.1 }}
              whileHover={{ y: -6, scale: 1.02 }}
            >
              <div className="wish-card-head">
                <span className="wish-author">{w.name}</span>
                <span className="wish-sticker">{w.sticker}</span>
              </div>
              <p className="wish-body">{w.message}</p>
              <span className="wish-time">{w.time}</span>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
