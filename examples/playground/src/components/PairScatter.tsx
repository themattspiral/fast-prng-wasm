import { useEffect, useRef } from 'react';
import type { GeneratorDescriptor } from '../generators/types';
import { safeCreate } from '../generators/create';
import { useHasBeenInView, NEAR_VIEWPORT_MARGIN } from '../hooks/useInView';

const SIZE = 300;
const SEED = 12345n;

interface PairScatterProps {
  descriptor: GeneratorDescriptor;
  /** Number of points to plot. Each point is a pair of consecutive values. */
  count: number;
}

/** A scatter plot of consecutive pairs of a generator's floats (each value against the next one). A good generator fills the square. */
export function PairScatter({ descriptor, count }: PairScatterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // plotting the points takes a moment, so we wait until the canvas is near the viewport
  const nearViewport = useHasBeenInView(canvasRef, NEAR_VIEWPORT_MARGIN);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !nearViewport) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0a0f26';
    ctx.fillRect(0, 0, SIZE, SIZE);

    const { stream } = safeCreate(descriptor, { seed: SEED });
    if (!stream) return;

    ctx.fillStyle = descriptor.family === 'villain' ? '#b18bff' : '#5b8def';
    let prev = stream.float();
    for (let i = 0; i < count; i++) {
      const cur = stream.float();
      // y axis points up
      ctx.fillRect(prev * SIZE, (1 - cur) * SIZE, 2, 2);
      prev = cur;
    }
  }, [descriptor, count, nearViewport]);

  return (
    <canvas
      ref={canvasRef}
      className="pair-scatter"
      style={{ aspectRatio: '1 / 1' }}
      role="img"
      aria-label={`Consecutive-pair scatter for ${descriptor.label}`}
    />
  );
}
