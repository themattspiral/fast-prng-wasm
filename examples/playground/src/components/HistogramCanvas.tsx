import { useEffect, useRef } from 'react';
import type { GeneratorDescriptor } from '../generators/types';
import { safeCreate } from '../generators/create';

const WIDTH = 300;
const HEIGHT = 150;
const SEED = 12345n;

interface HistogramCanvasProps {
  descriptor: GeneratorDescriptor;
  draws: number;
  bins: number;
}

/** A simple [0, 1) histogram — flat for a good generator, a comb for a tiny-modulus one. */
export function HistogramCanvas({ descriptor, draws, bins }: HistogramCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    const { stream } = safeCreate(descriptor, { seed: SEED });
    if (!stream) return;

    const counts = new Array<number>(bins).fill(0);
    for (let i = 0; i < draws; i++) {
      counts[Math.min(bins - 1, Math.floor(stream.float() * bins))]++;
    }
    const max = Math.max(1, ...counts);
    const barW = WIDTH / bins;
    ctx.fillStyle = descriptor.family === 'villain' ? '#b18bff' : '#5b8def';
    for (let i = 0; i < bins; i++) {
      const h = (counts[i] / max) * (HEIGHT - 4);
      ctx.fillRect(i * barW + 0.5, HEIGHT - h, Math.max(1, barW - 1), h);
    }
  }, [descriptor, draws, bins]);

  return (
    <canvas
      ref={canvasRef}
      className="histogram-canvas"
      style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}
      role="img"
      aria-label={`Histogram for ${descriptor.label}`}
    />
  );
}
