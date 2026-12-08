"use client";

import { useEffect, useRef } from "react";

function createParticleLayers(width: number, height: number, scale: number) {
  let seed = 713;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const count = Math.min(36_000, Math.round(width * height / 23));

  return Array.from({ length: 3 }, (_, layer) => {
    const texture = document.createElement("canvas");
    texture.width = Math.round(width * scale);
    texture.height = Math.round(height * scale);
    const brush = texture.getContext("2d");
    if (!brush) return texture;
    const gradient = brush.createLinearGradient(0, 0, texture.width, 0);
    gradient.addColorStop(0, "#577192");
    gradient.addColorStop(0.33, "#294379");
    gradient.addColorStop(0.52, "#292754");
    gradient.addColorStop(0.69, "#5735bd");
    gradient.addColorStop(1, "#9c398a");
    brush.fillStyle = gradient;

    for (let i = 0; i < count; i++) {
      const x = random();
      const t = x - 0.5;
      const depth = random();
      const envelope = Math.exp(-19 * t * t);
      const fold = Math.sin(depth * 5 + t * 9);
      const carrier = Math.sin(37 * t - 18 * t ** 3 + fold * 0.68 + layer * 0.23);
      const amplitude = (0.29 + 0.056 * Math.cos(depth * 5 + t * 12)) * envelope;
      const spread = random() < 0.39 ? 0.21 : 0.023;
      const noise = (random() + random() + random() - 1.5) * spread;
      const y = 0.51 + carrier * amplitude + 0.055 * fold + 0.035 * Math.sin(t * 14 + depth * 3) + noise;
      const size = (0.58 + random() * 0.89) * scale;
      brush.globalAlpha = (0.28 + random() * 0.61) * Math.min(1, x * 6, (1 - x) * 6);
      brush.fillRect(x * texture.width, y * texture.height, size, size);
    }
    return texture;
  });
}

export function VoiceWave() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let frame = 0;
    let last = 0;
    let phase = 0;
    let layers: HTMLCanvasElement[] = [];

    function paint() {
      if (!canvas || !context) return;
      const { width, height } = canvas;
      context.clearRect(0, 0, width, height);
      layers.forEach((texture, i) => {
        const angle = phase + i * 1.6;
        const stretch = 1 + 0.11 * Math.sin(angle);
        const x = width * 0.014 * Math.cos(angle);
        const y = height * ((1 - stretch) / 2 + 0.018 * Math.sin(angle * 0.74));
        context.drawImage(texture, x, y, width, height * stretch);
      });
    }

    function tick(now: number) {
      const elapsed = now - last;
      if (elapsed >= 32) {
        phase += Math.min(elapsed, 50) * 0.00065;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !reduced.matches && !document.hidden && layers.length) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    const sizeObserver = new ResizeObserver(() => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      layers = createParticleLayers(width, height, scale);
      paint();
      sync();
    });
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    sizeObserver.observe(canvas);
    visibilityObserver.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  return <canvas ref={ref} className="orai-home-wave" aria-hidden="true" />;
}
