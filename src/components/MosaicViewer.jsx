import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const BASE_W = 2160;
const BASE_H = 3038;

const TOUR_STOPS = [
  { label: "Sparkling Eyes ✨", fx: 0.535, fy: 0.215, zoomFactor: 0.44 },
  { label: "That Iconic Smile 💖", fx: 0.535, fy: 0.275, zoomFactor: 0.5 },
  { label: "Golden Necklace 👑", fx: 0.525, fy: 0.405, zoomFactor: 0.44 },
  { label: "Blue & Gold Details 🌸", fx: 0.345, fy: 0.485, zoomFactor: 0.42 },
  { label: "Crimson Saree Glow ❤️", fx: 0.625, fy: 0.665, zoomFactor: 0.42 },
];

export default function MosaicViewer({ mosaicMeta, cellMap, hasEntered, onOpenPhoto }) {
  const viewportRef = useRef(null);
  const canvasRef = useRef(null);
  const tooltipRef = useRef(null);
  const tooltipImgRef = useRef(null);
  const tooltipTitleRef = useRef(null);
  const zoomLabelRef = useRef(null);

  const [reveal, setReveal] = useState(100);
  const [isDragging, setIsDragging] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(-1);
  const [autoPreviewLabel, setAutoPreviewLabel] = useState("");
  const [mosaicLoaded, setMosaicLoaded] = useState(false);
  const [atlasLoaded, setAtlasLoaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const tourTimerRef = useRef(null);
  const previewTimersRef = useRef([]);
  const autoPreviewDoneRef = useRef(false);

  // Loaded image textures for GPU canvas rendering
  const imgsRef = useRef({
    mosaic: null,
    target: null,
    atlas: null,
    ready: false,
  });

  const st = useRef({
    vw: 0,
    vh: 0,
    dpr: 1,
    fitScale: 1,
    maxZoom: 28,
    zoom: 1,
    tx: 0,
    ty: 0,
    targetZoom: 1,
    targetTx: 0,
    targetTy: 0,
    reveal: 100,
    animating: false,
    animEase: 0.24,
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    pinchDist: 0,
    pinchCx: 0,
    pinchCy: 0,
    hoverCell: null,
    renderRaf: 0,
    animRaf: 0,
    lastTipSrc: "",
  });

  const clampPosition = useCallback((tx, ty, zoom) => {
    const s = st.current;
    const scale = s.fitScale * zoom;
    const imgW = BASE_W * scale;
    const imgH = BASE_H * scale;
    const pad = 40;

    let clampedTx;
    if (imgW <= s.vw) {
      const centerX = (s.vw - imgW) / 2;
      clampedTx = Math.min(centerX + pad, Math.max(centerX - pad, tx));
    } else {
      clampedTx = Math.min(pad, Math.max(s.vw - imgW - pad, tx));
    }

    let clampedTy;
    if (imgH <= s.vh) {
      const centerY = (s.vh - imgH) / 2;
      clampedTy = Math.min(centerY + pad, Math.max(centerY - pad, ty));
    } else {
      clampedTy = Math.min(pad, Math.max(s.vh - imgH - pad, ty));
    }

    return { tx: clampedTx, ty: clampedTy };
  }, []);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const s = st.current;
    const { vw, vh, dpr } = s;
    if (!vw || !vh) return;

    if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#faf6f0";
    ctx.fillRect(0, 0, vw, vh);

    const scale = s.fitScale * s.zoom;
    const { mosaic, target, atlas } = imgsRef.current;
    const rev = s.reveal / 100;

    ctx.save();
    ctx.translate(s.tx, s.ty);
    ctx.scale(scale, scale);

    // 1. Original portrait when slider < 100%
    if (rev < 1 && target) {
      ctx.globalAlpha = 1;
      ctx.drawImage(target, 0, 0, BASE_W, BASE_H);
    }

    // 2. Mosaic base layer
    if (rev > 0 && mosaic) {
      ctx.globalAlpha = rev;
      ctx.drawImage(mosaic, 0, 0, BASE_W, BASE_H);
    }

    // 3. Sharp 128px Tile Atlas LOD when zoomed in deep (so mobile zoomed pics are crystal clear!)
    if (rev > 0.1 && scale > 1.05 && atlas && mosaicMeta && cellMap) {
      const lodAlpha = Math.min(1, (scale - 1.05) / 1.25) * rev;
      const tileW = BASE_W / mosaicMeta.cols;
      const tileH = BASE_H / mosaicMeta.rows;

      // Only draw tiles currently visible inside the viewport
      const vx0 = -s.tx / scale;
      const vy0 = -s.ty / scale;
      const vx1 = (vw - s.tx) / scale;
      const vy1 = (vh - s.ty) / scale;

      const cStart = Math.max(0, Math.floor(vx0 / tileW));
      const cEnd = Math.min(mosaicMeta.cols - 1, Math.ceil(vx1 / tileW));
      const rStart = Math.max(0, Math.floor(vy0 / tileH));
      const rEnd = Math.min(mosaicMeta.rows - 1, Math.ceil(vy1 / tileH));

      const atlasCols = mosaicMeta.atlas?.cols || 11;
      const cellPx = mosaicMeta.atlas?.cellPx || 128;

      // Draw crisp atlas photos onto visible mosaic tiles
      ctx.globalAlpha = lodAlpha * 0.92;
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const pid = cellMap.get(`${r},${c}`);
          if (pid === undefined) continue;
          const ar = Math.floor(pid / atlasCols);
          const ac = pid % atlasCols;
          ctx.drawImage(
            atlas,
            ac * cellPx,
            ar * cellPx,
            cellPx,
            cellPx,
            c * tileW,
            r * tileH,
            tileW,
            tileH
          );
        }
      }

      // Subtle target portrait shading on top so facial details stay cohesive at medium-high zoom
      if (target) {
        const shadeAlpha = lodAlpha * 0.24;
        if (shadeAlpha > 0.01) {
          ctx.globalAlpha = shadeAlpha;
          const sx = Math.max(0, cStart * tileW);
          const sy = Math.max(0, rStart * tileH);
          const sw = Math.min(BASE_W - sx, (cEnd - cStart + 1) * tileW);
          const sh = Math.min(BASE_H - sy, (rEnd - rStart + 1) * tileH);
          if (sw > 0 && sh > 0) {
            ctx.drawImage(target, sx, sy, sw, sh, sx, sy, sw, sh);
          }
        }
      }
    }

    // 4. Hovered tile highlight border
    if (s.hoverCell && mosaicMeta) {
      const tileW = BASE_W / mosaicMeta.cols;
      const tileH = BASE_H / mosaicMeta.rows;
      ctx.globalAlpha = 1;
      ctx.lineWidth = Math.max(1.5, 2.5 / scale);
      ctx.strokeStyle = "#f6d57a";
      ctx.strokeRect(
        s.hoverCell.col * tileW,
        s.hoverCell.row * tileH,
        tileW,
        tileH
      );
    }

    ctx.restore();

    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(s.zoom * 100)}%`;
    }
  }, [mosaicMeta, cellMap]);

  const scheduleDraw = useCallback(() => {
    const s = st.current;
    if (s.renderRaf) return;
    s.renderRaf = requestAnimationFrame(() => {
      s.renderRaf = 0;
      drawCanvas();
    });
  }, [drawCanvas]);

  const stopAnim = useCallback(() => {
    const s = st.current;
    s.animating = false;
    if (s.animRaf) {
      cancelAnimationFrame(s.animRaf);
      s.animRaf = 0;
    }
  }, []);

  const animateStep = useCallback(() => {
    const s = st.current;
    if (!s.animating) return;
    const ease = s.animEase || 0.24;
    s.zoom += (s.targetZoom - s.zoom) * ease;
    s.tx += (s.targetTx - s.tx) * ease;
    s.ty += (s.targetTy - s.ty) * ease;

    if (
      Math.abs(s.targetZoom - s.zoom) < 0.003 &&
      Math.abs(s.targetTx - s.tx) < 0.3 &&
      Math.abs(s.targetTy - s.ty) < 0.3
    ) {
      s.zoom = s.targetZoom;
      s.tx = s.targetTx;
      s.ty = s.targetTy;
      s.animating = false;
      drawCanvas();
      return;
    }
    drawCanvas();
    s.animRaf = requestAnimationFrame(animateStep);
  }, [drawCanvas]);

  const smoothZoomTo = useCallback(
    (nextZoom, cx, cy, immediate = false) => {
      const s = st.current;
      const clamped = Math.min(s.maxZoom, Math.max(0.85, nextZoom));
      const baseZoom = immediate ? s.zoom : s.targetZoom;
      const baseTx = immediate ? s.tx : s.targetTx;
      const baseTy = immediate ? s.ty : s.targetTy;
      const ratio = clamped / baseZoom;
      const rawTx = cx - (cx - baseTx) * ratio;
      const rawTy = cy - (cy - baseTy) * ratio;
      const { tx: nTx, ty: nTy } = clampPosition(rawTx, rawTy, clamped);

      if (immediate) {
        stopAnim();
        s.zoom = clamped;
        s.tx = nTx;
        s.ty = nTy;
        s.targetZoom = clamped;
        s.targetTx = nTx;
        s.targetTy = nTy;
        scheduleDraw();
      } else {
        s.targetZoom = clamped;
        s.targetTx = nTx;
        s.targetTy = nTy;
        if (!s.animating) {
          s.animating = true;
          s.animRaf = requestAnimationFrame(animateStep);
        }
      }
    },
    [animateStep, clampPosition, scheduleDraw, stopAnim]
  );

  const resetView = useCallback(
    (animate = false) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      if (!vw || !vh) return;
      const s = st.current;
      s.vw = vw;
      s.vh = vh;
      s.dpr = Math.min(window.devicePixelRatio || 1, 2);
      s.fitScale = Math.min(vw / BASE_W, vh / BASE_H) * 0.96;
      // Allow zooming until a single photo tile reaches ~150 CSS pixels wide on ANY device (mobile & desktop)
      const tileBaseW = BASE_W / (mosaicMeta?.cols || 96);
      s.maxZoom = Math.max(20, Math.round(150 / (tileBaseW * s.fitScale)));

      const fitTx = (vw - BASE_W * s.fitScale) / 2;
      const fitTy = (vh - BASE_H * s.fitScale) / 2;

      if (!animate) {
        stopAnim();
        s.zoom = 1;
        s.tx = fitTx;
        s.ty = fitTy;
        s.targetZoom = 1;
        s.targetTx = fitTx;
        s.targetTy = fitTy;
        scheduleDraw();
      } else {
        s.animEase = 0.10;
        s.targetZoom = 1;
        s.targetTx = fitTx;
        s.targetTy = fitTy;
        if (!s.animating) {
          s.animating = true;
          s.animRaf = requestAnimationFrame(animateStep);
        }
      }
    },
    [animateStep, mosaicMeta, scheduleDraw, stopAnim]
  );

  const cancelAutoPreview = useCallback(() => {
    previewTimersRef.current.forEach((id) => clearTimeout(id));
    previewTimersRef.current = [];
    setAutoPreviewLabel("");
  }, []);

  const stopTour = useCallback(() => {
    cancelAutoPreview();
    if (tourTimerRef.current) {
      clearTimeout(tourTimerRef.current);
      tourTimerRef.current = null;
    }
    st.current.animEase = 0.24;
    setTourActive(false);
    setTourStep(-1);
  }, [cancelAutoPreview]);

  const focusFeaturePoint = useCallback(
    (fx, fy, targetZoom, ease = 0.11, highlight = true) => {
      const s = st.current;
      if (!s.vw || !s.vh) return;
      const clamped = Math.min(s.maxZoom, Math.max(1, targetZoom));
      const scale = s.fitScale * clamped;
      const rawTx = s.vw / 2 - fx * BASE_W * scale;
      const rawTy = s.vh / 2 - fy * BASE_H * scale;
      const { tx, ty } = clampPosition(rawTx, rawTy, clamped);

      s.animEase = ease;
      s.targetZoom = clamped;
      s.targetTx = tx;
      s.targetTy = ty;

      if (highlight && mosaicMeta && cellMap) {
        const col = Math.min(mosaicMeta.cols - 1, Math.max(0, Math.floor(fx * mosaicMeta.cols)));
        const row = Math.min(mosaicMeta.rows - 1, Math.max(0, Math.floor(fy * mosaicMeta.rows)));
        if (cellMap.has(`${row},${col}`)) {
          s.hoverCell = { row, col };
        }
      } else if (!highlight) {
        s.hoverCell = null;
      }

      if (!s.animating) {
        s.animating = true;
        s.animRaf = requestAnimationFrame(animateStep);
      }
    },
    [animateStep, cellMap, clampPosition, mosaicMeta]
  );

  const runTourStep = useCallback(
    (idx) => {
      const stepIdx = idx % TOUR_STOPS.length;
      setTourStep(stepIdx);
      const stop = TOUR_STOPS[stepIdx];
      const s = st.current;
      const zoomLevel = Math.min(s.maxZoom, Math.max(5.5, s.maxZoom * stop.zoomFactor));

      // 1) Smooth zoom in to the feature
      focusFeaturePoint(stop.fx, stop.fy, zoomLevel, 0.095, true);

      // 2) Smooth zoom all the way back out, then repeat with next stop
      tourTimerRef.current = setTimeout(() => {
        st.current.hoverCell = null;
        resetView(true);
        tourTimerRef.current = setTimeout(() => runTourStep((stepIdx + 1) % TOUR_STOPS.length), 1350);
      }, 2200);
    },
    [focusFeaturePoint, resetView]
  );

  const startTour = useCallback(() => {
    autoPreviewDoneRef.current = true;
    stopTour();
    setReveal(100);
    setTourActive(true);
    runTourStep(0);
  }, [runTourStep, stopTour]);

  // Auto-start repeating zoom-in & zoom-out loop when mosaic + HD tiles are loaded and enter view
  useEffect(() => {
    if (!hasEntered || !mosaicLoaded || !atlasLoaded || autoPreviewDoneRef.current || !viewportRef.current) return;
    const vp = viewportRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || autoPreviewDoneRef.current) return;
        autoPreviewDoneRef.current = true;
        observer.disconnect();

        const t1 = setTimeout(() => {
          startTour();
        }, 400);
        previewTimersRef.current = [t1];
      },
      { threshold: 0.35 }
    );

    observer.observe(vp);
    return () => observer.disconnect();
  }, [hasEntered, mosaicLoaded, startTour]);

  useEffect(() => {
    return () => {
      if (tourTimerRef.current) clearTimeout(tourTimerRef.current);
      previewTimersRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  // Load images progressively (main mosaic first with byte progress, atlas & target in parallel)
  useEffect(() => {
    let cancelled = false;

    const loadSimpleImg = (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const loadWithProgress = async (src, onProg) => {
      try {
        const res = await fetch(src);
        if (!res.ok || !res.body) throw new Error("No stream");
        const total = Number(res.headers.get("Content-Length")) || 0;
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (cancelled) return null;
          chunks.push(value);
          received += value.byteLength;
          if (total > 0) {
            onProg(Math.min(96, Math.round((received / total) * 96)));
          }
        }

        const blob = new Blob(chunks, {
          type: res.headers.get("Content-Type") || "image/webp",
        });
        const objUrl = URL.createObjectURL(blob);
        return await new Promise((resolve) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            URL.revokeObjectURL(objUrl);
            onProg(100);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(objUrl);
            resolve(null);
          };
          img.src = objUrl;
        });
      } catch (_) {
        onProg(55);
        const img = await loadSimpleImg(src);
        onProg(100);
        return img;
      }
    };

    let mosaicPct = 0;
    let atlasPct = 0;
    const updateCombined = () => {
      if (!cancelled) {
        setLoadProgress(Math.round(mosaicPct * 0.72 + atlasPct * 0.28));
      }
    };

    loadWithProgress("assets/mosaic_web.webp", (pct) => {
      mosaicPct = pct;
      updateCombined();
    }).then((mosaic) => {
      if (cancelled) return;
      imgsRef.current.mosaic = mosaic;
      imgsRef.current.ready = true;
      setMosaicLoaded(true);
      scheduleDraw();
    });

    loadWithProgress("assets/tile_atlas.webp", (pct) => {
      atlasPct = pct;
      updateCombined();
    }).then((atlas) => {
      if (cancelled) return;
      imgsRef.current.atlas = atlas;
      setAtlasLoaded(true);
      scheduleDraw();
    });

    loadSimpleImg("assets/target_aligned.webp").then((target) => {
      if (cancelled) return;
      imgsRef.current.target = target;
      scheduleDraw();
    });

    return () => {
      cancelled = true;
    };
  }, [scheduleDraw]);

  useEffect(() => {
    st.current.reveal = reveal;
    scheduleDraw();
  }, [reveal, scheduleDraw]);

  useEffect(() => {
    resetView(false);
    const onResize = () => resetView(false);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      stopAnim();
      if (st.current.renderRaf) cancelAnimationFrame(st.current.renderRaf);
    };
  }, [resetView, stopAnim]);

  const screenToCell = useCallback(
    (clientX, clientY) => {
      if (!mosaicMeta || !cellMap || !viewportRef.current) return null;
      const rect = viewportRef.current.getBoundingClientRect();
      const vx = clientX - rect.left;
      const vy = clientY - rect.top;
      const s = st.current;
      const scale = s.fitScale * s.zoom;
      const sx = (vx - s.tx) / scale;
      const sy = (vy - s.ty) / scale;
      if (sx < 0 || sy < 0 || sx >= BASE_W || sy >= BASE_H) return null;
      const col = Math.floor((sx / BASE_W) * mosaicMeta.cols);
      const row = Math.floor((sy / BASE_H) * mosaicMeta.rows);
      const pid = cellMap.get(`${row},${col}`);
      if (pid === undefined) return null;
      return { row, col, pid, vx, vy };
    },
    [mosaicMeta, cellMap]
  );

  const hideHover = useCallback(() => {
    if (st.current.hoverCell) {
      st.current.hoverCell = null;
      scheduleDraw();
    }
    if (tooltipRef.current) tooltipRef.current.style.opacity = "0";
  }, [scheduleDraw]);

  const updateHover = useCallback(
    (clientX, clientY) => {
      const s = st.current;
      if (s.dragging) {
        hideHover();
        return;
      }
      const hit = screenToCell(clientX, clientY);
      if (!hit) {
        hideHover();
        return;
      }
      if (
        !s.hoverCell ||
        s.hoverCell.row !== hit.row ||
        s.hoverCell.col !== hit.col
      ) {
        s.hoverCell = { row: hit.row, col: hit.col };
        scheduleDraw();
      }
      const photo = mosaicMeta.photos[hit.pid];
      const tip = tooltipRef.current;
      if (tip && photo) {
        if (tooltipImgRef.current && s.lastTipSrc !== photo.tile) {
          tooltipImgRef.current.src = photo.tile;
          s.lastTipSrc = photo.tile;
        }
        if (tooltipTitleRef.current) {
          tooltipTitleRef.current.textContent = `Memory #${photo.id + 1}`;
        }
        const tipX = Math.min(s.vw - 172, Math.max(10, hit.vx + 14));
        const tipY = Math.min(s.vh - 68, Math.max(10, hit.vy + 14));
        tip.style.transform = `translate3d(${tipX}px, ${tipY}px, 0)`;
        tip.style.opacity = "1";
      }
    },
    [hideHover, mosaicMeta, scheduleDraw, screenToCell]
  );

  const handleWheelZoom = useCallback(
    (e) => {
      stopTour();
      e.preventDefault();
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.24 : 0.8;
      const baseZoom = st.current.animating ? st.current.targetZoom : st.current.zoom;
      smoothZoomTo(baseZoom * factor, e.clientX - rect.left, e.clientY - rect.top, false);
    },
    [smoothZoomTo, stopTour]
  );

  // Wheel zoom listener
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    vp.addEventListener("wheel", handleWheelZoom, { passive: false });
    return () => vp.removeEventListener("wheel", handleWheelZoom);
  }, [handleWheelZoom]);

  // Dedicated Touch Handlers (reliable 1-finger pan + 2-finger pinch on iOS/Android)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const onTouchStart = (e) => {
      const s = st.current;
      hideHover();
      if (e.touches.length === 1) {
        const t = e.touches[0];
        s.dragging = true;
        s.moved = false;
        s.startX = t.clientX;
        s.startY = t.clientY;
        s.startTx = s.tx;
        s.startTy = s.ty;
      } else if (e.touches.length === 2) {
        stopTour();
        stopAnim();
        s.dragging = false;
        s.moved = true;
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        s.pinchDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        const rect = vp.getBoundingClientRect();
        s.pinchCx = (t0.clientX + t1.clientX) / 2 - rect.left;
        s.pinchCy = (t0.clientY + t1.clientY) / 2 - rect.top;
      }
    };

    const onTouchMove = (e) => {
      e.preventDefault();
      const s = st.current;
      if (e.touches.length === 1 && s.dragging) {
        const t = e.touches[0];
        const dx = t.clientX - s.startX;
        const dy = t.clientY - s.startY;
        if (Math.hypot(dx, dy) > 10) {
          if (!s.moved) {
            stopTour();
            stopAnim();
          }
          s.moved = true;
        }
        if (s.moved) {
          const clamped = clampPosition(s.startTx + dx, s.startTy + dy, s.zoom);
          s.tx = clamped.tx;
          s.ty = clamped.ty;
          s.targetTx = clamped.tx;
          s.targetTy = clamped.ty;
          scheduleDraw();
        }
      } else if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        if (s.pinchDist > 0) {
          const rect = vp.getBoundingClientRect();
          const cx = (t0.clientX + t1.clientX) / 2 - rect.left;
          const cy = (t0.clientY + t1.clientY) / 2 - rect.top;
          const nextZoom = s.zoom * (dist / s.pinchDist);
          // Pan follow + pinch zoom simultaneously
          const panDx = cx - s.pinchCx;
          const panDy = cy - s.pinchCy;
          s.tx += panDx;
          s.ty += panDy;
          s.pinchCx = cx;
          s.pinchCy = cy;
          smoothZoomTo(nextZoom, cx, cy, true);
        }
        s.pinchDist = dist;
      }
    };

    const onTouchEnd = (e) => {
      const s = st.current;
      if (e.touches.length === 0) {
        if (s.dragging && !s.moved && e.changedTouches.length === 1) {
          stopTour();
          stopAnim();
          const t = e.changedTouches[0];
          const hit = screenToCell(t.clientX, t.clientY);
          if (hit) {
            onOpenPhoto(
              hit.pid,
              `Row ${hit.row + 1}, Col ${hit.col + 1} in Portrait`
            );
          }
        }
        s.dragging = false;
        s.pinchDist = 0;
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        s.dragging = true;
        s.moved = true;
        s.startX = t.clientX;
        s.startY = t.clientY;
        s.startTx = s.tx;
        s.startTy = s.ty;
        s.pinchDist = 0;
      }
    };

    vp.addEventListener("touchstart", onTouchStart, { passive: true });
    vp.addEventListener("touchmove", onTouchMove, { passive: false });
    vp.addEventListener("touchend", onTouchEnd, { passive: true });
    vp.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      vp.removeEventListener("touchstart", onTouchStart);
      vp.removeEventListener("touchmove", onTouchMove);
      vp.removeEventListener("touchend", onTouchEnd);
      vp.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [clampPosition, hideHover, onOpenPhoto, scheduleDraw, screenToCell, smoothZoomTo, stopAnim]);

  // Desktop Mouse Handlers
  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    stopTour();
    const s = st.current;
    stopAnim();
    s.dragging = true;
    s.moved = false;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.startTx = s.tx;
    s.startTy = s.ty;
    setIsDragging(true);
    hideHover();
  };

  const handleMouseMove = (e) => {
    const s = st.current;
    if (s.dragging) {
      const dx = e.clientX - s.startX;
      const dy = e.clientY - s.startY;
      if (Math.hypot(dx, dy) > 5) s.moved = true;
      const clamped = clampPosition(s.startTx + dx, s.startTy + dy, s.zoom);
      s.tx = clamped.tx;
      s.ty = clamped.ty;
      s.targetTx = clamped.tx;
      s.targetTy = clamped.ty;
      scheduleDraw();
    } else {
      updateHover(e.clientX, e.clientY);
    }
  };

  const handleMouseUp = (e) => {
    const s = st.current;
    if (!s.dragging) return;
    const wasClick = !s.moved;
    s.dragging = false;
    setIsDragging(false);
    if (wasClick) {
      const hit = screenToCell(e.clientX, e.clientY);
      if (hit) {
        onOpenPhoto(
          hit.pid,
          `Row ${hit.row + 1}, Col ${hit.col + 1} in Portrait`
        );
      }
    }
  };

  const handleDoubleClick = (e) => {
    if (!viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const s = st.current;
    if (s.zoom > s.maxZoom * 0.45) {
      resetView(true);
    } else {
      const target = Math.min(s.maxZoom, Math.max(4, s.zoom * 3.2));
      smoothZoomTo(target, e.clientX - rect.left, e.clientY - rect.top, false);
    }
  };

  return (
    <section id="mosaic" className="mosaic-section">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
        >
          <span className="eyebrow">The Masterpiece</span>
          <h2>
            Zoom Into <span className="accent-text">Padhu’s Portrait</span>
          </h2>
          <p>
            Pinch or tap <strong>+</strong> to zoom all the way into her face
            and saree, and <strong>tap any tiny photo tile</strong> to open the
            full memory!
          </p>
        </motion.div>

        <motion.div
          className="mosaic-controls"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, delay: 0.08 }}
        >
          <div className="control-group">
            <button
              type="button"
              className="ctrl-btn"
              title="Zoom out"
              onClick={() => {
                stopTour();
                const s = st.current;
                const base = s.animating ? s.targetZoom : s.zoom;
                smoothZoomTo(base * 0.65, s.vw / 2, s.vh / 2);
              }}
            >
              −
            </button>
            <span ref={zoomLabelRef} className="zoom-readout">
              100%
            </span>
            <button
              type="button"
              className="ctrl-btn"
              title="Zoom in"
              onClick={() => {
                stopTour();
                const s = st.current;
                const base = s.animating ? s.targetZoom : s.zoom;
                smoothZoomTo(base * 1.6, s.vw / 2, s.vh / 2);
              }}
            >
              +
            </button>
            <button
              type="button"
              className="ctrl-btn ctrl-text"
              onClick={() => {
                stopTour();
                resetView(true);
              }}
            >
              Reset
            </button>
          </div>

          <div className="slider-group">
            <span className="slider-label">Original</span>
            <input
              type="range"
              min="0"
              max="100"
              value={reveal}
              onChange={(e) => {
                stopTour();
                setReveal(Number(e.target.value));
              }}
              aria-label="Blend between original portrait and photo mosaic"
            />
            <span className="slider-label active">Mosaic</span>
          </div>

          <div className="control-group">
            <button
              type="button"
              className={`ctrl-btn ctrl-text ${tourActive ? "ctrl-tour-active" : "ctrl-tour"}`}
              onClick={() => (tourActive ? stopTour() : startTour())}
            >
              {tourActive ? "⏹ Stop Auto" : "✨ Auto Zoom"}
            </button>
            <button
              type="button"
              className="ctrl-btn ctrl-text"
              onClick={() => {
                stopTour();
                if (!mosaicMeta) return;
                const pid = Math.floor(Math.random() * mosaicMeta.photos.length);
                onOpenPhoto(pid, "Random Bestie Memory");
              }}
            >
              🎲 Random Memory
            </button>
          </div>
        </motion.div>

        <div
          ref={viewportRef}
          className={`mosaic-viewport ${isDragging ? "dragging" : ""}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            if (st.current.dragging) {
              st.current.dragging = false;
              setIsDragging(false);
            }
            hideHover();
          }}
          onDoubleClick={handleDoubleClick}
          tabIndex={0}
        >
          <canvas ref={canvasRef} className="mosaic-canvas" />

          {/* Loading Overlay until full-quality mosaic + HD zoom tiles finish loading */}
          <AnimatePresence>
            {!(mosaicLoaded && atlasLoaded) && (
              <motion.div
                className="mosaic-loader"
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                <div className="loader-ring">
                  <span className="loader-sparkle">✨</span>
                </div>
                <p className="loader-title">Loading Padhu’s Portrait Mosaic...</p>
                <div className="loader-bar-track">
                  <div
                    className="loader-bar-fill"
                    style={{ width: `${Math.max(8, loadProgress)}%` }}
                  />
                </div>
                <span className="loader-pct">
                  {loadProgress > 0 ? `${loadProgress}%` : "Preparing 6,577 photo tiles..."}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {tourActive && tourStep >= 0 ? (
              <motion.div
                key={`tour-${tourStep}`}
                className="tour-banner"
                initial={{ opacity: 0, y: -12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28 }}
              >
                <span className="tour-badge">
                  {tourStep + 1}/{TOUR_STOPS.length}
                </span>
                <span className="tour-label">{TOUR_STOPS[tourStep].label}</span>
                <button
                  type="button"
                  className="tour-open-btn"
                  onClick={() => {
                    const stop = TOUR_STOPS[tourStep];
                    if (!mosaicMeta || !cellMap) return;
                    const col = Math.min(
                      mosaicMeta.cols - 1,
                      Math.max(0, Math.floor(stop.fx * mosaicMeta.cols))
                    );
                    const row = Math.min(
                      mosaicMeta.rows - 1,
                      Math.max(0, Math.floor(stop.fy * mosaicMeta.rows))
                    );
                    const pid = cellMap.get(`${row},${col}`);
                    if (pid !== undefined) {
                      stopTour();
                      onOpenPhoto(pid, stop.label);
                    }
                  }}
                >
                  Open Photo
                </button>
              </motion.div>
            ) : (
              autoPreviewLabel && (
                <motion.div
                  key="auto-preview"
                  className="tour-banner"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                >
                  <span className="tour-label">{autoPreviewLabel}</span>
                </motion.div>
              )
            )}
          </AnimatePresence>

          <div ref={tooltipRef} className="tile-tooltip" aria-hidden="true">
            <img ref={tooltipImgRef} src="" alt="" />
            <div className="tooltip-meta">
              <strong ref={tooltipTitleRef}>Memory</strong>
              <span>Tap to open</span>
            </div>
          </div>

          <div className="viewport-hint">
            {tourActive ? (
              <span>👆 Tap photo anytime to stop auto-zoom &amp; explore</span>
            ) : (
              <>
                <span>🤏 Pinch or + to zoom</span>
                <span>•</span>
                <span>👆 Tap any tile</span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
