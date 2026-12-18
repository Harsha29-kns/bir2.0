import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";

export default function Lightbox({
  photo,
  index,
  total,
  subtitle,
  onClose,
  onPrev,
  onNext,
}) {
  useEffect(() => {
    if (!photo) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onPrev();
      if (e.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photo, onClose, onPrev, onNext]);

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="lightbox-backdrop" onClick={onClose} />
          <motion.div
            className="lightbox-card"
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
          >
            <button
              type="button"
              className="lightbox-close"
              onClick={onClose}
              aria-label="Close memory"
            >
              ✕
            </button>
            <button
              type="button"
              className="lightbox-nav prev"
              onClick={onPrev}
              aria-label="Previous memory"
            >
              ‹
            </button>

            <div className="lightbox-media">
              <motion.img
                key={photo.id}
                src={photo.full}
                alt={`Memory ${index + 1} of Padhu`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22 }}
              />
            </div>

            <button
              type="button"
              className="lightbox-nav next"
              onClick={onNext}
              aria-label="Next memory"
            >
              ›
            </button>

            <div className="lightbox-info">
              <span>
                Memory #{index + 1} of {total}
              </span>
              <span className="lightbox-sub">{subtitle || photo.name}</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
