import React, { useEffect, useRef, useState } from 'react';
import { BLOCKS } from '../data/biomes';
import { AnimalEntity, BlockType, GRID_SIZE, TileCell, WorldState } from '../types/game';
import { Eye, Sparkles } from 'lucide-react';

interface WorldCanvasProps {
  world: WorldState;
  selectedTool: BlockType | 'inspect';
  onPlaceBlock: (x: number, y: number) => void;
  showMoistureOverlay: boolean;
}

interface Particle {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
}

export const WorldCanvas: React.FC<WorldCanvasProps> = ({
  world,
  selectedTool,
  onPlaceBlock,
  showMoistureOverlay,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState<{ x: number; y: number } | null>(null);
  const isDrawingRef = useRef(false);
  const lastPaintedRef = useRef<string | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animTimeRef = useRef(0);

  useEffect(() => {
    particlesRef.current = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.4 + Math.random() * 0.9,
      len: 0.016 + Math.random() * 0.028,
      alpha: 0.35 + Math.random() * 0.5,
    }));
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const render = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      animTimeRef.current += dt;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const size = canvas.width; // 900x900 crisp resolution (30px per cell)
      const cellSize = size / GRID_SIZE;
      const t = animTimeRef.current;

      ctx.fillStyle = '#E5E1D8';
      ctx.fillRect(0, 0, size, size);

      const lushFactor =
        world.env.activeWeather?.id === 'rain'
          ? 1
          : Math.min(1, (world.env.rainLushDays ?? 0) / 5);

      // Draw 10x10 blocks
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const cell = world.grid[y][x];
          drawBlockCell(ctx, cell, x, y, cellSize, t, showMoistureOverlay, lushFactor);
        }
      }

      // Crisp readable grid lines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.11)';
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID_SIZE; i++) {
        const pos = Math.round(i * cellSize) + 0.5;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, size);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(size, pos);
        ctx.stroke();
      }

      // Subtle tile-level weather tint before animals (frost rim on snow, warm glow on sun)
      if (world.env.activeWeather?.id === 'snow') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.18)';
        ctx.fillRect(0, 0, size, size);
      } else if (world.env.activeWeather?.id === 'sun') {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.10)';
        ctx.fillRect(0, 0, size, size);
      }

      // Draw NPC animals sorted by Y
      const sortedAnimals = [...world.animals].sort((a, b) => a.y - b.y);
      for (const animal of sortedAnimals) {
        drawAnimal(ctx, animal, cellSize, t);
      }

      // Draw rich weather atmospheric & particle effects
      if (world.env.activeWeather) {
        drawWeatherParticles(ctx, world.env.activeWeather.id, size, particlesRef.current, dt, t);
      }

      // Hover reticle + 상하좌우 4-neighbor highlights
      if (hovered) {
        const { x: hx, y: hy } = hovered;
        const dirs = [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ];
        ctx.save();
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        for (const [dx, dy] of dirs) {
          const nx = hx + dx;
          const ny = hy + dy;
          if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
            ctx.strokeRect(
              nx * cellSize + 2,
              ny * cellSize + 2,
              cellSize - 4,
              cellSize - 4
            );
          }
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.strokeRect(hx * cellSize + 1.5, hy * cellSize + 1.5, cellSize - 3, cellSize - 3);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hx * cellSize + 3.5, hy * cellSize + 3.5, cellSize - 7, cellSize - 7);
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [world, hovered, selectedTool, showMoistureOverlay]);

  const getGridCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const gx = Math.floor(rx * GRID_SIZE);
    const gy = Math.floor(ry * GRID_SIZE);
    if (gx < 0 || gx >= GRID_SIZE || gy < 0 || gy >= GRID_SIZE) return null;
    return { x: gx, y: gy };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = getGridCoords(e);
    if (!coords) return;
    setHovered(coords);
    if (e.button === 2 || selectedTool === 'inspect') {
      return;
    }
    isDrawingRef.current = true;
    const key = `${coords.x},${coords.y}`;
    lastPaintedRef.current = key;
    onPlaceBlock(coords.x, coords.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = getGridCoords(e);
    setHovered(coords);
    if (!isDrawingRef.current || !coords || selectedTool === 'inspect') return;
    const key = `${coords.x},${coords.y}`;
    if (lastPaintedRef.current !== key) {
      lastPaintedRef.current = key;
      onPlaceBlock(coords.x, coords.y);
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPaintedRef.current = null;
  };

  const inspectedCell = hovered ? world.grid[hovered.y][hovered.x] : null;
  const inspectedDef = inspectedCell ? BLOCKS[inspectedCell.block] : null;

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div className="relative w-full max-w-[min(450px,calc(100vh-215px))] rounded-2xl overflow-hidden border border-slate-300 bg-white shadow-md">
        <canvas
          ref={canvasRef}
          width={700}
          height={700}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            handlePointerUp();
            setHovered(null);
          }}
          onContextMenu={(e) => e.preventDefault()}
          className={`w-full aspect-square block touch-none ${
            selectedTool === 'inspect' ? 'cursor-help' : 'cursor-crosshair'
          }`}
        />

        {/* Crisp top-left map tool badge */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/92 border border-slate-300 shadow-xs text-xs text-slate-800 backdrop-blur-sm">
          {selectedTool === 'inspect' ? (
            <>
              <Eye className="w-3.5 h-3.5 text-sky-600" />
              <span className="font-semibold">관찰 모드</span>
            </>
          ) : (
            <span className="flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-xs border border-slate-900/20 inline-block"
                style={{ backgroundColor: BLOCKS[selectedTool].topColor }}
              />
              <strong className="text-slate-950">{BLOCKS[selectedTool].name}</strong>
            </span>
          )}
          <span className="text-slate-400">·</span>
          <span className="font-mono-num text-slate-600">
            {hovered ? `(${hovered.x}, ${hovered.y})` : '10×10'}
          </span>
          {(world.env.activeWeather?.id === 'rain' || (world.env.rainLushDays ?? 0) > 0) && (
            <>
              <span className="text-slate-400">·</span>
              <span className="text-emerald-700 font-semibold">강우 초록 생장</span>
            </>
          )}
        </div>
      </div>

      {/* Tile & 상하좌우 Neighbor Synergy Inspector Bar */}
      <div className="w-full max-w-[min(460px,calc(100vh-235px))] lg:max-w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-xs text-xs min-h-[42px]">
        {inspectedCell && inspectedDef ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-sm shrink-0 border border-slate-900/20"
                style={{ backgroundColor: inspectedDef.topColor }}
              />
              <span className="font-bold text-slate-900 whitespace-nowrap">
                {inspectedDef.name}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-700 truncate font-medium">
                {inspectedCell.synergyLabel}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0 font-mono-num text-slate-700 font-medium">
              <span>수분 {Math.round(inspectedCell.moisture)}%</span>
              <span>
                온도 {inspectedCell.localTempOffset >= 0 ? '+' : ''}
                {inspectedCell.localTempOffset}°C
              </span>
              {inspectedDef.category === 'plant' && (
                <span className="text-emerald-700 font-semibold">
                  먹이 {Math.round(inspectedCell.foodValue)}
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full text-slate-600">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>
                칸에 마우스를 올리면 상하좌우 상호작용과 수분·온도를 볼 수 있습니다.
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold shrink-0">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-600 bg-emerald-500/20" />
                초식·곤충
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-rose-600 bg-rose-500/25" />
                육식
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export function drawBlockCell(
  ctx: CanvasRenderingContext2D,
  cell: TileCell,
  gx: number,
  gy: number,
  cs: number,
  t: number,
  showMoistureOverlay: boolean,
  lushFactor = 0
) {
  const def = BLOCKS[cell.block];
  const px = gx * cs;
  const py = gy * cs;
  const lip = def.elevation === 0 ? 0 : def.elevation === 1 ? cs * 0.14 : cs * 0.22;

  if (lip > 0) {
    ctx.fillStyle = def.sideColor;
    ctx.fillRect(px, py + lip * 0.2, cs, cs);
  }

  ctx.fillStyle = def.topColor;
  ctx.fillRect(px, py, cs, cs - (lip > 0 ? cs * 0.12 : 0));

  // Vivid emerald green shift for plants during/after rain
  if (def.category === 'plant' && lushFactor > 0) {
    ctx.fillStyle = `rgba(22, 163, 74, ${0.38 * lushFactor})`;
    ctx.fillRect(px, py, cs, cs - (lip > 0 ? cs * 0.12 : 0));
  }

  // Subtle top highlight for tactile block feel
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(px, py, cs, cs * 0.08);

  if (cell.block === 'water' || cell.block === 'deep_water') {
    const wave = Math.sin(t * 2.2 + gx * 0.7 + gy * 0.5) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.16 + wave * 0.2})`;
    ctx.fillRect(px + cs * 0.15, py + cs * (0.25 + wave * 0.15), cs * 0.5, cs * 0.12);
  }

  const cx = px + cs * 0.5;
  const cy = py + cs * 0.48;

  if (cell.block === 'grass' || cell.block === 'moss') {
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(px + cs * 0.18, py + cs * 0.22, cs * 0.18, cs * 0.24);
    ctx.fillRect(px + cs * 0.58, py + cs * 0.4, cs * 0.18, cs * 0.24);
  } else if (cell.block === 'cactus') {
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(cx - cs * 0.12, py + cs * 0.12, cs * 0.24, cs * 0.64);
    ctx.fillRect(cx - cs * 0.32, py + cs * 0.28, cs * 0.2, cs * 0.14);
    ctx.fillRect(cx + cs * 0.12, py + cs * 0.22, cs * 0.2, cs * 0.14);
  } else if (cell.block === 'desert_shrub') {
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.arc(cx, cy, cs * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (cell.block === 'date_palm') {
    ctx.fillStyle = '#78502C';
    ctx.fillRect(cx - cs * 0.09, cy - cs * 0.05, cs * 0.18, cs * 0.44);
    ctx.fillStyle = '#2F9E44';
    ctx.fillRect(cx - cs * 0.36, py + cs * 0.16, cs * 0.72, cs * 0.18);
    ctx.fillStyle = '#F59F00';
    ctx.fillRect(cx - cs * 0.14, py + cs * 0.34, cs * 0.11, cs * 0.11);
    ctx.fillRect(cx + cs * 0.04, py + cs * 0.34, cs * 0.11, cs * 0.11);
  } else if (cell.block === 'pine') {
    ctx.fillStyle = '#4A321F';
    ctx.fillRect(cx - cs * 0.08, py + cs * 0.56, cs * 0.16, cs * 0.28);
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.moveTo(cx, py + cs * 0.06);
    ctx.lineTo(px + cs * 0.84, py + cs * 0.62);
    ctx.lineTo(px + cs * 0.16, py + cs * 0.62);
    ctx.closePath();
    ctx.fill();
  } else if (cell.block === 'willow') {
    ctx.fillStyle = '#4A321F';
    ctx.fillRect(cx - cs * 0.08, py + cs * 0.52, cs * 0.16, cs * 0.32);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(px + cs * 0.15, py + cs * 0.12, cs * 0.7, cs * 0.44);
    ctx.fillStyle = '#68A347';
    ctx.fillRect(px + cs * 0.18, py + cs * 0.48, cs * 0.13, cs * 0.24);
    ctx.fillRect(px + cs * 0.68, py + cs * 0.48, cs * 0.13, cs * 0.24);
  } else if (cell.block === 'oak') {
    ctx.fillStyle = '#5B3E26';
    ctx.fillRect(cx - cs * 0.09, py + cs * 0.52, cs * 0.18, cs * 0.3);
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.arc(cx, py + cs * 0.36, cs * 0.29, 0, Math.PI * 2);
    ctx.fill();
  } else if (cell.block === 'mushroom') {
    ctx.fillStyle = '#F5EFE6';
    ctx.fillRect(cx - cs * 0.09, py + cs * 0.46, cs * 0.18, cs * 0.32);
    ctx.fillStyle = '#D9483B';
    ctx.beginPath();
    ctx.arc(cx, py + cs * 0.45, cs * 0.26, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.fillRect(cx - cs * 0.1, py + cs * 0.3, cs * 0.07, cs * 0.07);
    ctx.fillRect(cx + cs * 0.05, py + cs * 0.33, cs * 0.06, cs * 0.06);
  } else if (cell.block === 'bamboo') {
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(px + cs * 0.24, py + cs * 0.12, cs * 0.14, cs * 0.7);
    ctx.fillRect(px + cs * 0.58, py + cs * 0.18, cs * 0.14, cs * 0.64);
    ctx.fillStyle = '#3B631F';
    ctx.fillRect(px + cs * 0.22, py + cs * 0.4, cs * 0.18, cs * 0.05);
    ctx.fillRect(px + cs * 0.56, py + cs * 0.48, cs * 0.18, cs * 0.05);
  } else if (cell.block === 'seaweed') {
    const sway = Math.sin(t * 2.6 + gx) * cs * 0.06;
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(px + cs * 0.26 + sway, py + cs * 0.18, cs * 0.14, cs * 0.62);
    ctx.fillRect(px + cs * 0.56 - sway, py + cs * 0.24, cs * 0.14, cs * 0.56);
  } else if (cell.block === 'coral_reef') {
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(px + cs * 0.22, py + cs * 0.24, cs * 0.16, cs * 0.5);
    ctx.fillRect(px + cs * 0.45, py + cs * 0.16, cs * 0.18, cs * 0.56);
    ctx.fillStyle = '#FDBA74';
    ctx.fillRect(px + cs * 0.65, py + cs * 0.32, cs * 0.14, cs * 0.38);
  } else if (cell.block === 'clam_bed') {
    ctx.fillStyle = '#F7EBE1';
    ctx.beginPath();
    ctx.arc(cx - cs * 0.14, cy + cs * 0.05, cs * 0.14, Math.PI, 0);
    ctx.arc(cx + cs * 0.16, cy + cs * 0.1, cs * 0.12, Math.PI, 0);
    ctx.fill();
  } else if (
    cell.block === 'rock' ||
    cell.block === 'sandstone' ||
    cell.block === 'seabed_rock' ||
    cell.block === 'gravel'
  ) {
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(px + cs * 0.22, py + cs * 0.22, cs * 0.32, cs * 0.24);
    ctx.fillRect(px + cs * 0.52, py + cs * 0.45, cs * 0.24, cs * 0.2);
  }

  if (def.category === 'plant' && lushFactor > 0) {
    // Fresh bright green leaf tips & rain dew shimmer
    ctx.fillStyle = `rgba(74, 222, 128, ${0.65 * lushFactor})`;
    ctx.fillRect(px + cs * 0.14, py + cs * 0.56, cs * 0.13, cs * 0.16);
    ctx.fillRect(px + cs * 0.72, py + cs * 0.24, cs * 0.13, cs * 0.16);
    ctx.fillStyle = `rgba(186, 230, 253, ${0.55 * lushFactor})`;
    ctx.beginPath();
    ctx.arc(px + cs * 0.34, py + cs * 0.22, cs * 0.045, 0, Math.PI * 2);
    ctx.arc(px + cs * 0.68, py + cs * 0.66, cs * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  if (showMoistureOverlay && cell.block !== 'water' && cell.block !== 'deep_water') {
    const mAlpha = Math.min(0.45, (cell.moisture / 100) * 0.42);
    if (mAlpha > 0.06) {
      ctx.fillStyle = `rgba(14, 165, 233, ${mAlpha})`;
      ctx.fillRect(px, py, cs, cs);
    }
  }
}

interface SpriteAssetConfig {
  src: string;
  naturalFacing: 1 | -1;
  maxScale: number;
}

const SPRITE_CONFIG: Record<string, SpriteAssetConfig> = {
  sea_turtle: { src: '/assets/sprites/sea_turtle.png', naturalFacing: 1, maxScale: 0.78 },
  sheep: { src: '/assets/sprites/sheep.png', naturalFacing: 1, maxScale: 0.74 },
  deer: { src: '/assets/sprites/deer.png', naturalFacing: -1, maxScale: 0.84 },
  butterfly: { src: '/assets/sprites/butterfly.png', naturalFacing: 1, maxScale: 0.54 },
  beetle: { src: '/assets/sprites/beetle.png', naturalFacing: 1, maxScale: 0.56 },
  shark: { src: '/assets/sprites/shark.png', naturalFacing: 1, maxScale: 0.88 },
  tiger: { src: '/assets/sprites/tiger.png', naturalFacing: -1, maxScale: 0.86 },
};

const spriteImageCache: Record<string, HTMLImageElement> = {};

function getSpriteImage(key: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const cfg = SPRITE_CONFIG[key];
  if (!cfg) return null;
  if (!spriteImageCache[key]) {
    const img = new Image();
    img.src = cfg.src;
    spriteImageCache[key] = img;
  }
  const cached = spriteImageCache[key];
  return cached.complete && cached.naturalWidth > 0 ? cached : null;
}

if (typeof Image !== 'undefined') {
  for (const key of Object.keys(SPRITE_CONFIG)) {
    getSpriteImage(key);
  }
}

function hashAnimalId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  a: AnimalEntity,
  cs: number,
  t: number
) {
  const px = a.x * cs;
  const py = a.y * cs;
  const bob = Math.abs(Math.sin(t * 6.5 + a.x + a.y)) * (cs * 0.045);
  const isCarnivore = a.category === 'carnivore' || a.species === 'tiger' || a.species === 'shark';

  const spriteKey =
    a.species === 'insect'
      ? hashAnimalId(a.id) % 2 === 0
        ? 'butterfly'
        : 'beetle'
      : a.species;
  const cfg = SPRITE_CONFIG[spriteKey] ?? SPRITE_CONFIG.sheep;
  const img = getSpriteImage(spriteKey);

  ctx.save();
  ctx.translate(px, py - bob);

  // Clear carnivore (crimson) vs herbivore/insect (emerald) base ring
  ctx.fillStyle = isCarnivore ? 'rgba(225, 29, 72, 0.24)' : 'rgba(16, 185, 129, 0.19)';
  ctx.strokeStyle = isCarnivore ? 'rgba(225, 29, 72, 0.92)' : 'rgba(22, 163, 74, 0.78)';
  ctx.lineWidth = isCarnivore ? 2 : 1.5;
  ctx.beginPath();
  ctx.ellipse(
    0,
    cs * 0.21 + bob * 0.4,
    isCarnivore ? cs * 0.31 : cs * 0.26,
    isCarnivore ? cs * 0.1 : cs * 0.085,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.stroke();

  // Draw extracted pixel-art sprite cleanly scaled to tile
  ctx.save();
  ctx.scale(a.facing * cfg.naturalFacing, 1);
  if (spriteKey === 'butterfly') {
    const flapScale = 0.78 + Math.abs(Math.sin(t * 14 + a.x)) * 0.22;
    ctx.scale(1, flapScale);
  }

  if (img) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const maxDim = cs * cfg.maxScale;
    const scale = maxDim / Math.max(img.naturalWidth, img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(img, -drawW / 2, cs * 0.2 - drawH, drawW, drawH);
    ctx.imageSmoothingEnabled = prevSmooth;
  } else {
    ctx.fillStyle = isCarnivore ? '#EF4444' : '#22C55E';
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Small crisp predator diamond pip above carnivores for instant scanning
  if (isCarnivore) {
    const pipY = -cs * 0.36;
    const pipR = Math.max(3.5, cs * 0.065);
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, pipY - pipR);
    ctx.lineTo(pipR, pipY);
    ctx.lineTo(0, pipY + pipR);
    ctx.lineTo(-pipR, pipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawWeatherParticles(
  ctx: CanvasRenderingContext2D,
  weatherId: string,
  size: number,
  particles: Particle[],
  dt: number,
  t: number
) {
  ctx.save();

  if (weatherId === 'sun') {
    // Warm sunlit corona glow + sweeping diagonal volumetric god-rays + golden dust motes
    const corona = ctx.createRadialGradient(
      size * 0.14,
      size * 0.12,
      12,
      size * 0.24,
      size * 0.24,
      size * 0.92
    );
    corona.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
    corona.addColorStop(0.35, 'rgba(251, 191, 36, 0.16)');
    corona.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, size, size);

    // Sweeping diagonal sunbeams
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(t * 0.8 + i * 1.4) * size * 0.05;
      const beamAlpha = 0.09 + Math.sin(t * 1.2 + i) * 0.035;
      ctx.fillStyle = `rgba(254, 240, 138, ${beamAlpha})`;
      ctx.beginPath();
      ctx.moveTo(size * (0.04 + i * 0.12) + sway, 0);
      ctx.lineTo(size * (0.14 + i * 0.12) + sway, 0);
      ctx.lineTo(size * (0.58 + i * 0.16) + sway, size);
      ctx.lineTo(size * (0.40 + i * 0.16) + sway, size);
      ctx.closePath();
      ctx.fill();
    }

    // Floating warm golden dust motes & heat shimmer
    for (const p of particles.slice(0, 40)) {
      p.y = (p.y - dt * p.speed * 0.07 + 1) % 1;
      p.x = (p.x + Math.sin(t + p.y * 6) * dt * 0.02 + 1) % 1;
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + p.x * 10));
      ctx.fillStyle = `rgba(254, 249, 195, ${p.alpha * 0.65 * pulse})`;
      ctx.beginPath();
      ctx.arc(p.x * size, p.y * size, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (weatherId === 'rain') {
    // Cool overcast sky veil + drifting cloud shadows
    ctx.fillStyle = 'rgba(15, 23, 42, 0.13)';
    ctx.fillRect(0, 0, size, size);
    for (let c = 0; c < 3; c++) {
      const cx = ((t * 0.035 + c * 0.38) % 1.4 - 0.2) * size;
      const cy = size * (0.22 + c * 0.28);
      const cloudShadow = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.24);
      cloudShadow.addColorStop(0, 'rgba(15, 23, 42, 0.16)');
      cloudShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = cloudShadow;
      ctx.fillRect(0, 0, size, size);
    }

    // Rain streaks + animated splash ripples on tiles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y = (p.y + dt * p.speed * 1.55) % 1;
      p.x = (p.x - dt * 0.14 + 1) % 1;

      ctx.strokeStyle =
        i % 3 === 0
          ? `rgba(186, 230, 253, ${p.alpha * 0.85})`
          : `rgba(14, 165, 233, ${p.alpha * 0.85})`;
      ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x * size, p.y * size);
      ctx.lineTo(p.x * size - 7, (p.y + p.len * 1.35) * size);
      ctx.stroke();

      // Ground splash rings for subset of particles
      if (i % 6 === 0) {
        const ripplePhase = (t * 2.4 + p.x * 7 + p.y * 5) % 1;
        const rx = ((p.x + 0.37) % 1) * size;
        const ry = ((p.y + 0.53) % 1) * size;
        ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - ripplePhase) * 0.55})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 2 + ripplePhase * 11, 1 + ripplePhase * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (weatherId === 'snow') {
    // Multi-layered snowflakes & twinkling ground frost glints
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y = (p.y + dt * p.speed * 0.32) % 1;
      p.x = (p.x + Math.sin(t * 1.8 + p.y * 7 + i) * dt * 0.045 + 1) % 1;
      const sx = p.x * size;
      const sy = p.y * size;
      const r = i % 4 === 0 ? 4.4 : i % 2 === 0 ? 3.1 : 2.1;

      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, p.alpha + 0.35)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Tiny crystalline cross glint on large flakes
      if (i % 7 === 0) {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx - 5.5, sy);
        ctx.lineTo(sx + 5.5, sy);
        ctx.moveTo(sx, sy - 5.5);
        ctx.lineTo(sx, sy + 5.5);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (weatherId === 'sandstorm') {
    // Swirling warm ochre dust haze + sweeping sand-cloud bands + fast wind grit
    const hazeAlpha = 0.20 + Math.sin(t * 2.2) * 0.05;
    ctx.fillStyle = `rgba(180, 83, 9, ${hazeAlpha})`;
    ctx.fillRect(0, 0, size, size);

    for (let b = 0; b < 3; b++) {
      const bandX = ((t * 0.28 + b * 0.35) % 1.4 - 0.2) * size;
      const bandY = size * (0.2 + b * 0.3);
      const gust = ctx.createRadialGradient(bandX, bandY, 10, bandX, bandY, size * 0.35);
      gust.addColorStop(0, 'rgba(245, 158, 11, 0.26)');
      gust.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = gust;
      ctx.fillRect(0, 0, size, size);
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x = (p.x + dt * p.speed * 1.75) % 1;
      p.y = (p.y + dt * 0.18 + Math.sin(t * 5 + i) * 0.002) % 1;
      ctx.strokeStyle =
        i % 3 === 0
          ? `rgba(253, 230, 138, ${p.alpha * 0.75})`
          : `rgba(180, 83, 9, ${p.alpha * 0.9})`;
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x * size, p.y * size);
      ctx.lineTo((p.x + p.len * 2.2) * size, p.y * size + 3);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (weatherId === 'ocean_current') {
    // Deep ocean surge tint + sinuous current ribbons + swirling eddies + aerated bubbles
    ctx.fillStyle = 'rgba(14, 165, 233, 0.09)';
    ctx.fillRect(0, 0, size, size);

    for (let w = 0; w < 5; w++) {
      const baseY = size * (0.14 + w * 0.18);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.28 + (w % 2) * 0.14})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 28) {
        const y = baseY + Math.sin(t * 2.8 + x * 0.015 + w * 1.3) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x = (p.x + dt * p.speed * 0.65) % 1;
      const py = p.y * size + Math.sin(t * 3.2 + p.x * 12) * 6;
      if (i % 4 === 0) {
        ctx.fillStyle = `rgba(224, 242, 254, ${p.alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(p.x * size, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha * 0.75})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x * size, py);
        ctx.lineTo((p.x + 0.045) * size, py + Math.cos(t * 3 + p.x * 10) * 4);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (weatherId === 'plankton_bloom') {
    // Bioluminescent emerald-aqua bloom mist & glowing phytoplankton clusters
    ctx.fillStyle = 'rgba(16, 185, 129, 0.11)';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y = (p.y - dt * p.speed * 0.18 + 1) % 1;
      p.x = (p.x + Math.sin(t * 1.5 + i) * dt * 0.02 + 1) % 1;
      const sx = p.x * size;
      const sy = p.y * size;
      const glow = 0.55 + 0.45 * Math.sin(t * 3.5 + i);

      ctx.fillStyle = `rgba(52, 211, 153, ${0.26 * glow})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(167, 243, 208, ${0.85 * glow})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
