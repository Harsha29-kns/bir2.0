import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import IntroOverlay from "./components/IntroOverlay";
import MosaicViewer from "./components/MosaicViewer";
import CakeSection from "./components/CakeSection";
import WishesSection from "./components/WishesSection";
import Lightbox from "./components/Lightbox";
import {
  createMelodyPlayer,
  launchConfetti,
  registerConfettiCanvas,
} from "./utils/confetti";

const FLOATING_SPARKLES = [
  { left: "8%", top: "14%", size: 8, delay: "0s", dur: "7s" },
  { left: "22%", top: "68%", size: 10, delay: "1.1s", dur: "9s" },
  { left: "36%", top: "24%", size: 6, delay: "2.2s", dur: "8s" },
  { left: "52%", top: "82%", size: 9, delay: "0.7s", dur: "10s" },
  { left: "68%", top: "18%", size: 11, delay: "1.8s", dur: "8.5s" },
  { left: "84%", top: "55%", size: 7, delay: "0.4s", dur: "7.5s" },
  { left: "91%", top: "25%", size: 9, delay: "2.7s", dur: "9.5s" },
  { left: "14%", top: "42%", size: 7, delay: "3.1s", dur: "8.2s" },
  { left: "76%", top: "78%", size: 8, delay: "1.4s", dur: "9.2s" },
  { left: "44%", top: "48%", size: 6, delay: "2.5s", dur: "7.8s" },
];

export default function App() {
  const confettiRef = useRef(null);
  const melodyRef = useRef(null);

  const [introOpen, setIntroOpen] = useState(true);
  const [hasEntered, setHasEntered] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [heroImgLoaded, setHeroImgLoaded] = useState(false);
  const [visitCount, setVisitCount] = useState(() => {
    try {
      const cached = Number(localStorage.getItem("padhu_visit_count"));
      return Number.isFinite(cached) && cached > 0 ? cached : null;
    } catch (_) {
      return null;
    }
  });
  const [mosaicMeta, setMosaicMeta] = useState(null);
  const [lightboxState, setLightboxState] = useState({
    open: false,
    index: 0,
    subtitle: "",
  });

  useEffect(() => {
    registerConfettiCanvas(confettiRef.current);
    melodyRef.current = createMelodyPlayer();
    const t = setTimeout(
      () => launchConfetti(window.innerWidth * 0.5, window.innerHeight * 0.28, 70),
      400
    );
    return () => {
      clearTimeout(t);
      melodyRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    fetch("assets/mosaic_data.json")
      .then((r) => r.json())
      .then((data) => setMosaicMeta(data))
      .catch((err) => console.error("Failed to load mosaic metadata:", err));
  }, []);

  // Global shared visit counter + localStorage cache fallback
  useEffect(() => {
    let cancelled = false;
    const NAMESPACE = "harsha29-kns-padhu-birthday";
    const KEY = "visits";

    async function syncVisitCount() {
      const alreadyCounted = sessionStorage.getItem("padhu_visit_counted") === "1";
      const endpoint = alreadyCounted
        ? `https://abacus.jasoncameron.dev/get/${NAMESPACE}/${KEY}`
        : `https://abacus.jasoncameron.dev/hit/${NAMESPACE}/${KEY}`;

      try {
        let res = await fetch(endpoint);
        if (!res.ok && alreadyCounted) {
          res = await fetch(`https://abacus.jasoncameron.dev/hit/${NAMESPACE}/${KEY}`);
        }
        if (!res.ok) throw new Error("Counter unavailable");
        const data = await res.json();
        if (!cancelled && typeof data?.value === "number") {
          setVisitCount(data.value);
          localStorage.setItem("padhu_visit_count", String(data.value));
          sessionStorage.setItem("padhu_visit_counted", "1");
        }
      } catch (_) {
        // Offline / blocked fallback using browser cache
        try {
          const prev = Number(localStorage.getItem("padhu_visit_count")) || 0;
          const next = alreadyCounted ? Math.max(1, prev) : prev + 1;
          localStorage.setItem("padhu_visit_count", String(next));
          sessionStorage.setItem("padhu_visit_counted", "1");
          if (!cancelled) setVisitCount(next);
        } catch (_) {}
      }
    }

    syncVisitCount();
    return () => {
      cancelled = true;
    };
  }, []);

  const cellMap = useMemo(() => {
    const map = new Map();
    if (!mosaicMeta) return map;
    for (const [r, c, pid] of mosaicMeta.cells) {
      map.set(`${r},${c}`, pid);
    }
    return map;
  }, [mosaicMeta]);

  useEffect(() => {
    document.body.style.overflow =
      introOpen || lightboxState.open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [introOpen, lightboxState.open]);

  const handleEnterSite = useCallback(() => {
    setIntroOpen(false);
    setHasEntered(true);
    launchConfetti(window.innerWidth * 0.5, window.innerHeight * 0.35, 115);
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicPlaying((prev) => {
      const next = !prev;
      if (next) melodyRef.current?.start();
      else melodyRef.current?.stop();
      return next;
    });
  }, []);

  const openPhoto = useCallback((photoIdx, subtitle = "") => {
    if (!mosaicMeta) return;
    const total = mosaicMeta.photos.length;
    const index = ((photoIdx % total) + total) % total;
    setLightboxState({ open: true, index, subtitle });
  }, [mosaicMeta]);

  const closeLightbox = useCallback(() => {
    setLightboxState((s) => ({ ...s, open: false }));
  }, []);

  const activePhoto =
    lightboxState.open && mosaicMeta
      ? mosaicMeta.photos[lightboxState.index]
      : null;

  return (
    <>
      {/* GPU CSS Ambient Bokeh Particles (zero JS frame loop) */}
      <div className="ambient-sparkles" aria-hidden="true">
        {FLOATING_SPARKLES.map((sp, i) => (
          <span
            key={i}
            className="sparkle-orb"
            style={{
              left: sp.left,
              top: sp.top,
              width: sp.size,
              height: sp.size,
              animationDelay: sp.delay,
              animationDuration: sp.dur,
            }}
          />
        ))}
      </div>

      {/* On-demand Confetti Canvas */}
      <canvas id="confetti-canvas" ref={confettiRef} aria-hidden="true" />

      {/* Welcome / How-to-View Intro Overlay */}
      <IntroOverlay open={introOpen} onEnter={handleEnterSite} />

      {/* Floating Navigation */}
      <header className="site-header">
        <nav className="nav-pill">
          <a href="#hero" className="brand">
            <span className="brand-dot">✨</span>
            <span>Padhu’s Day</span>
          </a>
          <div className="nav-links">
            <a href="#mosaic">Photo Mosaic</a>
            <a href="#celebrate">Cake &amp; Wish</a>
            <a href="#wishes">Wishes Wall</a>
          </div>
          <div className="nav-actions">
            <button
              type="button"
              className="btn-icon"
              onClick={() => setIntroOpen(true)}
              title="How to View Mosaic"
            >
              <span>❔</span>
              <span className="music-label">How to View</span>
            </button>
            <button
              type="button"
              className={`btn-icon ${musicPlaying ? "playing" : ""}`}
              onClick={toggleMusic}
              aria-pressed={musicPlaying}
              title="Play Birthday Chime"
            >
              <span>🎵</span>
              <span className="music-label">
                {musicPlaying ? "Pause Tune" : "Play Tune"}
              </span>
            </button>
            <div className="nav-visitors" title="Total Visitors">
              <span aria-hidden="true">👁️</span>
              <span className="visitors-label">Visitors:</span>
              <strong>{visitCount !== null ? visitCount.toLocaleString() : "…"}</strong>
            </div>
            <motion.button
              type="button"
              className="btn-celebrate"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                launchConfetti(rect.left + rect.width / 2, rect.bottom + 10, 105);
                launchConfetti(window.innerWidth * 0.5, window.innerHeight * 0.4, 85);
              }}
            >
              🎉 Celebrate!
            </motion.button>
          </div>
        </nav>
      </header>

      <main>
        {/* HERO SECTION */}
        <section id="hero" className="hero-section">
          <div className="hero-glow hero-glow-1" aria-hidden="true" />
          <div className="hero-glow hero-glow-2" aria-hidden="true" />

          <div className="container hero-grid">
            <motion.div
              className="hero-copy"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65 }}
            >
              <div className="bestie-pill">
                <span className="pulse-heart">💖</span>
                <span>For My Forever Bestie</span>
              </div>

              <h1 className="hero-title">
                Happy Birthday,
                <br />
                <span className="shimmer-name">Padhu!</span>
              </h1>

              <p className="hero-subtitle">
                Every laugh, every candid snapshot, and every golden
                memory—woven together into{" "}
                <strong>one portrait made of 103 photos</strong> and{" "}
                <strong>6,577 tiny tiles</strong>. Zoom in to see your own
                story inside your smile.
              </p>

              <div className="hero-cta-row">
                <motion.a
                  href="#mosaic"
                  className="btn-primary"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <span>Explore the Mosaic</span>
                  <span>→</span>
                </motion.a>
                <motion.a
                  href="#celebrate"
                  className="btn-secondary"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <span>🎂 Blow the Candles</span>
                </motion.a>
              </div>

              <div className="hero-stats">
                <div className="stat-chip">
                  <span className="stat-num">103</span>
                  <span className="stat-label">Bestie Photos</span>
                </div>
                <div className="stat-chip">
                  <span className="stat-num">6,577</span>
                  <span className="stat-label">Mosaic Tiles</span>
                </div>
                <div className="stat-chip">
                  <span className="stat-num">∞</span>
                  <span className="stat-label">Bestie Vibes</span>
                </div>
                <div className="stat-chip stat-chip-visits">
                  <span className="stat-num">
                    {visitCount !== null ? visitCount.toLocaleString() : "…"}
                  </span>
                  <span className="stat-label">Total Visits 👀</span>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="hero-visual"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.12 }}
            >
              <div className="hero-frame-wrap">
                <div className="orbit-ring" aria-hidden="true" />
                <span className="float-badge float-badge-1" aria-hidden="true">
                  ✨
                </span>
                <span className="float-badge float-badge-2" aria-hidden="true">
                  🌸
                </span>
                <span className="float-badge float-badge-3" aria-hidden="true">
                  👑
                </span>
                <motion.a
                  href="#mosaic"
                  className={`hero-portrait-card ${heroImgLoaded ? "loaded" : "loading"}`}
                  title="Click to explore interactive mosaic"
                  whileHover={{ y: -6, rotate: -0.6 }}
                  transition={{ type: "spring", stiffness: 250, damping: 18 }}
                >
                  {!heroImgLoaded && (
                    <div className="hero-skeleton" aria-hidden="true">
                      <div className="loader-ring small" />
                      <span>Loading portrait...</span>
                    </div>
                  )}
                  <img
                    src="assets/mosaic_web.webp"
                    alt="Photo mosaic portrait of Padhu"
                    decoding="async"
                    onLoad={() => setHeroImgLoaded(true)}
                  />
                  <div className="portrait-caption">
                    <span>Tap to Zoom &amp; Click Any Memory</span>
                    <span>🔍</span>
                  </div>
                </motion.a>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SMOOTH GPU INTERACTIVE MOSAIC */}
        <MosaicViewer
          mosaicMeta={mosaicMeta}
          cellMap={cellMap}
          hasEntered={hasEntered}
          onOpenPhoto={openPhoto}
        />

        {/* CAKE, BESTIE LETTER & TRAITS */}
        <CakeSection />

        {/* BIRTHDAY WISHES */}
        <WishesSection />
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p className="footer-title">Happy Birthday, Padhu! 🎂💖</p>
          <p className="footer-sub">
            Crafted with 103 memories, 6,577 photo tiles, and endless bestie love.
          </p>
          {visitCount !== null && (
            <p className="footer-visits">
              🎉 <strong>{visitCount.toLocaleString()}</strong> total birthday visits
            </p>
          )}
        </div>
      </footer>

      {/* MEMORY LIGHTBOX */}
      <Lightbox
        photo={activePhoto}
        index={lightboxState.index}
        total={mosaicMeta ? mosaicMeta.photos.length : 103}
        subtitle={lightboxState.subtitle}
        onClose={closeLightbox}
        onPrev={() => openPhoto(lightboxState.index - 1)}
        onNext={() => openPhoto(lightboxState.index + 1)}
      />
    </>
  );
}
