import { useEffect, useRef } from 'react';
import type { GeneratorDescriptor } from '../generators/types';
import { safeCreate } from '../generators/create';
import { useHasBeenInView, NEAR_VIEWPORT_MARGIN } from '../hooks/useInView';

const WIDTH = 300;
const HEIGHT = 150;
const SEED = 12345n;

interface HistogramCanvasProps {
  descriptor: GeneratorDescriptor;
  draws: number;
  bins: number;
}

/** A histogram of a generator's floats in [0, 1). It's flat for a good generator, and a comb for one with a tiny modulus. */
export function HistogramCanvas({ descriptor, draws, bins }: HistogramCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // generating and counting the draws takes a moment, so we wait until the canvas is near the viewport
  const nearViewport = useHasBeenInView(canvasRef, NEAR_VIEWPORT_MARGIN);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !nearViewport) return;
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
    const addToBin = (value: number) => { counts[Math.min(bins - 1, Math.floor(value * bins))]++; };
    if (stream.library) {
      // a library generator fills its buffer much faster than it returns values one at a time
      let remaining = draws;
      while (remaining > 0) {
        const values = stream.library.floatArray();
        const take = Math.min(values.length, remaining);
        for (let i = 0; i < take; i++) addToBin(values[i]);
        remaining -= take;
      }
    } else {
      for (let i = 0; i < draws; i++) addToBin(stream.float());
    }
    const max = Math.max(1, ...counts);
    const barW = WIDTH / bins;
    ctx.fillStyle = descriptor.family === 'villain' ? '#b18bff' : '#5b8def';
    for (let i = 0; i < bins; i++) {
      const h = (counts[i] / max) * (HEIGHT - 4);
      ctx.fillRect(i * barW + 0.5, HEIGHT - h, Math.max(1, barW - 1), h);
    }
  }, [descriptor, draws, bins, nearViewport]);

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
