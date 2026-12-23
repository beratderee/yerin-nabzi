import React, { useEffect, useRef } from 'react';
import { distanceKm, Quake } from 'yerin-nabzi-shared';
import { FAINT, isWaveVisible, LIGHT_STEPS, lightStep, WAVE_SPEED_UP, waveFrontKm, waveLight } from '../lib/light';
import { DOT_STEP, DOTS } from '../lib/map';

const MAX_WAVES = 6;
const GROUND_COLORS = { turkey: '#5A689E', land: '#262D47', sea: undefined };

interface Wave {
  quake: Quake;
  startedAt: number;
  dotKm: Float32Array;
}

/** A new object starts a new wave, so playing the same earthquake twice works too. */
export interface WaveRequest {
  quake: Quake;
}

interface Props {
  width: number;
  height: number;
  /** Left edge, top edge and width of the map inside the canvas. */
  map: { left: number; top: number; width: number };
  embers: Float32Array;
  wave?: WaveRequest;
  /** Real seconds since the newest wave left its source, or undefined once no wave is running. */
  onSeconds: (seconds: number | undefined) => void;
  /** The newest wave keeps running at least this long, in real seconds. */
  minSeconds: number;
}

function draw(canvas: HTMLCanvasElement, props: Props, waves: Wave[], now: number) {
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const { width, height, map, embers } = props;
  const ratio = canvas.width / width;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  const paths = new Map<string, Path2D>();
  const fronts = waves.map((wave) => waveFrontKm(((now - wave.startedAt) / 1000) * WAVE_SPEED_UP));
  const step = map.width * DOT_STEP;

  DOTS.forEach((dot, i) => {
    let light = embers[i];
    waves.forEach((wave, k) => {
      light = Math.max(light, waveLight(wave.dotKm[i], fronts[k], wave.quake.magnitude));
    });
    const lit = light >= FAINT;
    const color = lit ? LIGHT_STEPS[lightStep(light)].color : GROUND_COLORS[dot.ground];
    if (!color) {
      return;
    }
    const radius = step * ((dot.ground === 'sea' ? 0.12 : 0.21) + (lit ? light * 0.24 : 0));
    let path = paths.get(color);
    if (!path) {
      path = new Path2D();
      paths.set(color, path);
    }
    const x = map.left + dot.x * map.width;
    const y = map.top + dot.y * map.width;
    path.moveTo(x + radius, y);
    path.arc(x, y, radius, 0, Math.PI * 2);
  });

  paths.forEach((path, color) => {
    context.fillStyle = color;
    context.fill(path);
  });
}

export function LightCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wavesRef = useRef<Wave[]>([]);
  const frameRef = useRef(0);
  const propsRef = useRef(props);
  const { width, height, map, embers, wave } = props;

  // Declared first, so the effects below always see the latest props.
  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    if (!wave || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const { lat, lon } = wave.quake;
    const dotKm = Float32Array.from(DOTS, (dot) => distanceKm(dot.lat, dot.lon, lat, lon));
    wavesRef.current = [...wavesRef.current, { quake: wave.quake, startedAt: performance.now(), dotKm }].slice(
      -MAX_WAVES
    );
  }, [wave]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    const frame = () => {
      const now = performance.now();
      const secondsOf = (item: Wave) => ((now - item.startedAt) / 1000) * WAVE_SPEED_UP;
      const newest = wavesRef.current.at(-1);
      wavesRef.current = wavesRef.current.filter(
        (item) =>
          isWaveVisible(waveFrontKm(secondsOf(item)), item.quake.magnitude) ||
          (item === newest && secondsOf(item) < propsRef.current.minSeconds)
      );
      draw(canvas, propsRef.current, wavesRef.current, now);

      const running = wavesRef.current.at(-1);
      propsRef.current.onSeconds(running && secondsOf(running));
      if (running) {
        frameRef.current = requestAnimationFrame(frame);
      }
    };
    frame();
    return () => cancelAnimationFrame(frameRef.current);
  }, [width, height, map, embers, wave]);

  return <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width, height }} aria-hidden />;
}
