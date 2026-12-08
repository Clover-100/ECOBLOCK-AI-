import React, { useMemo, useState } from 'react';
import { BIOME_CONFIGS, DIFFICULTY_CONFIGS, getEffectiveRules } from '../data/biomes';
import { runSandboxSimulation } from '../engine/simulation';
import { BiomeId, DifficultyMode, SandboxParams } from '../types/game';
import { FlaskConical, Play, RotateCcw, X } from 'lucide-react';

interface SandboxModalProps {
  initialBiome: BiomeId;
  difficulty: DifficultyMode;
  initialTemp: number;
  initialHumidity: number;
  initialThird: number;
  onClose: () => void;
}

export const SandboxModal: React.FC<SandboxModalProps> = ({
  initialBiome,
  difficulty,
  initialTemp,
  initialHumidity,
  initialThird,
  onClose,
}) => {
  const [params, setParams] = useState<SandboxParams>({
    biome: initialBiome,
    temperature: Math.round(initialTemp),
    humidity: Math.round(initialHumidity),
    thirdMetric: Math.round(initialThird),
    herbivores: 14,
    carnivores: 3,
    insects: 10,
    plantDensity: 45,
    planktonLevel: 60,
  });

  const [simDays, setSimDays] = useState(60);
  const cfg = BIOME_CONFIGS[params.biome];
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const rules = getEffectiveRules(params.biome, difficulty);

  const result = useMemo(
    () => runSandboxSimulation(params, simDays, difficulty),
    [params, simDays, difficulty]
  );

  const maxPop = Math.max(
    40,
    ...result.herbivores,
    ...result.carnivores,
    ...result.insects,
    ...result.plants.map((p) => Math.round(p * 0.4))
  );

  const buildPolyline = (values: number[], scale = 1) => {
    const w = 520;
    const h = 190;
    return values
      .map((v, idx) => {
        const x = (idx / Math.max(1, values.length - 1)) * w;
        const y = h - (Math.min(maxPop, v * scale) / maxPop) * (h - 20) - 10;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-5xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <FlaskConical className="w-5 h-5 text-sky-600" />
            <div>
              <h2 className="text-base font-display font-bold text-slate-950">
                미리 시뮬레이션 실험실
              </h2>
              <p className="text-xs text-slate-600">
                외부 세계의 시간은 완전히 정지되어 있습니다. 슬라이더로 변수를 직접 조절해 결과를 실험하세요.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-y-auto">
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
              {(['desert', 'ocean', 'forest'] as BiomeId[]).map((bId) => (
                <button
                  key={bId}
                  onClick={() => setParams((p) => ({ ...p, biome: bId }))}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    params.biome === bId
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {BIOME_CONFIGS[bId].name}
                </button>
              ))}
            </div>

            <div className="space-y-3 text-xs">
              <SliderRow
                label="온도"
                hint={diffCfg.showCriteria ? `기준 ${rules.tempMin}~${rules.tempMax}°C` : undefined}
                value={params.temperature}
                min={0}
                max={55}
                unit="°C"
                onChange={(v) => setParams((p) => ({ ...p, temperature: v }))}
              />
              <SliderRow
                label="습도"
                hint={diffCfg.showCriteria ? `기준 ${rules.humidityMin}~${rules.humidityMax}%` : undefined}
                value={params.humidity}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => setParams((p) => ({ ...p, humidity: v }))}
              />
              <SliderRow
                label={cfg.thirdMetricName}
                hint={
                  !diffCfg.useThirdMetricRule
                    ? '초보 판정 제외'
                    : diffCfg.showCriteria
                    ? `기준 ${rules.thirdMin}~${rules.thirdMax}%`
                    : undefined
                }
                value={params.thirdMetric}
                min={0}
                max={100}
                unit={cfg.thirdMetricUnit}
                onChange={(v) => setParams((p) => ({ ...p, thirdMetric: v }))}
              />
              <div className="pt-2 border-t border-slate-200" />
              <SliderRow
                label="초식동물 초기 개체수"
                value={params.herbivores}
                min={0}
                max={50}
                unit="마리"
                onChange={(v) => setParams((p) => ({ ...p, herbivores: v }))}
              />
              <SliderRow
                label="육식동물 초기 개체수"
                value={params.carnivores}
                min={0}
                max={20}
                unit="마리"
                onChange={(v) => setParams((p) => ({ ...p, carnivores: v }))}
              />
              {params.biome === 'forest' && (
                <SliderRow
                  label="곤충 초기 개체수"
                  value={params.insects}
                  min={0}
                  max={50}
                  unit="마리"
                  onChange={(v) => setParams((p) => ({ ...p, insects: v }))}
                />
              )}
              <SliderRow
                label="식물 밀도"
                value={params.plantDensity}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => setParams((p) => ({ ...p, plantDensity: v }))}
              />
              {params.biome === 'ocean' && !diffCfg.simplifyPlankton && (
                <SliderRow
                  label="플랑크톤 밀도"
                  value={params.planktonLevel}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => setParams((p) => ({ ...p, planktonLevel: v }))}
                />
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setSimDays((d) => (d === 60 ? 100 : 60))}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 border border-slate-300 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-sky-600" />
                <span>기간: {simDays}일 예측</span>
              </button>
              <button
                onClick={() =>
                  setParams({
                    biome: initialBiome,
                    temperature: Math.round(initialTemp),
                    humidity: Math.round(initialHumidity),
                    thirdMetric: Math.round(initialThird),
                    herbivores: 14,
                    carnivores: 3,
                    insects: 10,
                    plantDensity: 45,
                    planktonLevel: 60,
                  })
                }
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 border border-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>현재 세계 수치 불러오기</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-4 bg-slate-50 rounded-xl border border-slate-200 p-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-bold text-slate-950">
                  {cfg.name} 시뮬레이션 추이 ({simDays}일)
                </h3>
                <span
                  className={`text-xs font-bold ${
                    result.identityStable ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {result.identityStable
                    ? '안정적 균형 유지'
                    : result.collapseDay
                    ? `${result.collapseDay}일차 붕괴 판정`
                    : '불안정'}
                </span>
              </div>
              <p className="text-xs text-slate-600">{result.summary}</p>
            </div>

            <div className="w-full overflow-hidden">
              <svg viewBox="0 0 520 200" className="w-full h-56 bg-white rounded-xl border border-slate-200">
                <line x1="0" y1="50" x2="520" y2="50" stroke="#E2E8F0" />
                <line x1="0" y1="100" x2="520" y2="100" stroke="#E2E8F0" />
                <line x1="0" y1="150" x2="520" y2="150" stroke="#E2E8F0" />

                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  points={buildPolyline(result.herbivores)}
                />
                <polyline
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="2.5"
                  points={buildPolyline(result.carnivores)}
                />
                {params.biome === 'forest' && (
                  <polyline
                    fill="none"
                    stroke="#65A30D"
                    strokeWidth="2"
                    strokeDasharray="4 2"
                    points={buildPolyline(result.insects)}
                  />
                )}
                <polyline
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="1.8"
                  opacity="0.7"
                  points={buildPolyline(result.plants, 0.4)}
                />
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
              <div className="flex items-center gap-4 text-slate-700 font-medium">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-1 bg-emerald-600 inline-block rounded" /> 초식동물
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-1 bg-amber-600 inline-block rounded" /> 육식동물
                </span>
                {params.biome === 'forest' && (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-1 bg-lime-600 inline-block rounded" /> 곤충
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-1 bg-sky-600 inline-block rounded" /> 식물 지수
                </span>
              </div>
              <div className="font-mono-num font-semibold text-slate-900">
                최종: 초식 {result.herbivores[result.herbivores.length - 1]} · 육식{' '}
                {result.carnivores[result.carnivores.length - 1]}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, hint, value, min, max, unit, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between">
      <span className="text-slate-700 font-medium">
        {label}
        {hint && <span className="ml-2 text-[11px] font-mono-num text-emerald-700">({hint})</span>}
      </span>
      <span className="font-mono-num font-bold text-slate-950">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-sky-600 cursor-pointer"
    />
  </div>
);
