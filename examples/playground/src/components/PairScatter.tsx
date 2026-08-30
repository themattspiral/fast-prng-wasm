import { useEffect, useRef } from 'react';
import type { GeneratorDescriptor } from '../generators/types';
import { safeCreate } from '../generators/create';

const SIZE = 300;
const SEED = 12345n;

interface PairScatterProps {
  descriptor: GeneratorDescriptor;
  /** Number of consecutive (u_i, u_{i+1}) pairs to plot. */
  count: number;
}

/** Plots consecutive pairs of a generator's floats — a good generator fills the square. */
export function PairScatter({ descriptor, count }: PairScatterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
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
  }, [descriptor, count]);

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
