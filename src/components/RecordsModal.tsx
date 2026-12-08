import React, { useState } from 'react';
import { BIOME_CONFIGS, BLOCKS, DIFFICULTY_CONFIGS, HIDDEN_QUESTS } from '../data/biomes';
import { PersistentArchive, RunRecord } from '../types/game';
import { Award, BookOpen, Lock, Sparkles, X } from 'lucide-react';

interface RecordsModalProps {
  archive: PersistentArchive;
  onClose: () => void;
}

export const RecordsModal: React.FC<RecordsModalProps> = ({ archive, onClose }) => {
  const [tab, setTab] = useState<'records' | 'unlocks'>('records');
  const [selectedRecord, setSelectedRecord] = useState<RunRecord | null>(
    archive.records[0] ?? null
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-5xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-display font-bold text-slate-950">
                관측 기록실 및 영구 도감
              </h2>
              <p className="text-xs text-slate-600">
                이전 세계의 붕괴 조건과 환경 수치를 분석해 숨겨진 생태계 기준을 추론하세요.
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

        {/* Tab Bar */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-slate-200 bg-white">
          <button
            onClick={() => setTab('records')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'records'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100'
            }`}
          >
            세계 관측 기록 ({archive.records.length})
          </button>
          <button
            onClick={() => setTab('unlocks')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'unlocks'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100'
            }`}
          >
            해금 블록 · 히든 퀘스트 ({archive.unlockedBlocks.length}/9)
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
          {tab === 'records' ? (
            archive.records.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">아직 기록된 세계가 없습니다.</p>
                <p className="text-xs text-slate-500">
                  세계가 붕괴하거나 자립 엔딩에 도달하면 당시의 온습도·개체수 기록이 이곳에 영구 저장됩니다.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 space-y-2 max-h-[52vh] overflow-y-auto pr-1">
                  {archive.records.map((rec) => {
                    const cfg = BIOME_CONFIGS[rec.biome];
                    const active = selectedRecord?.id === rec.id;
                    return (
                      <button
                        key={rec.id}
                        onClick={() => setSelectedRecord(rec)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                          active
                            ? 'bg-white border-slate-900 shadow-xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-950">
                            {cfg.name}
                            {rec.difficulty ? ` (${DIFFICULTY_CONFIGS[rec.difficulty].label})` : ''} · {rec.daysSurvived}일 생존
                          </span>
                          <span
                            className={`font-semibold ${
                              rec.outcome === 'victory' ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {rec.outcome === 'victory'
                              ? '자립 달성'
                              : rec.outcome === 'extinction'
                              ? '전멸'
                              : '정체성 상실'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-1">
                          {rec.collapseReason}
                        </p>
                        <div className="text-[11px] font-mono-num text-slate-700 pt-1">
                          종료 수치: 온도 {rec.finalEnv.temperature.toFixed(1)}°C · 습도{' '}
                          {rec.finalEnv.humidity.toFixed(1)}% · {cfg.thirdMetricName}{' '}
                          {rec.finalEnv.thirdMetric.toFixed(1)}%
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-4 space-y-4">
                  {selectedRecord ? (
                    <>
                      <div className="space-y-1 pb-3 border-b border-slate-200">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-display font-bold text-slate-950">
                            {BIOME_CONFIGS[selectedRecord.biome].name} 상세 기록
                          </h3>
                          <span className="text-xs font-mono-num text-slate-500">
                            {new Date(selectedRecord.timestamp).toLocaleString('ko-KR')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">{selectedRecord.collapseReason}</p>
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-slate-500 mb-0.5">기록 온도</p>
                          <p className="font-mono-num text-sm font-bold text-slate-950">
                            {selectedRecord.finalEnv.temperature.toFixed(1)}°C
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-slate-500 mb-0.5">기록 습도</p>
                          <p className="font-mono-num text-sm font-bold text-slate-950">
                            {selectedRecord.finalEnv.humidity.toFixed(1)}%
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-slate-500 mb-0.5">
                            {BIOME_CONFIGS[selectedRecord.biome].thirdMetricName}
                          </p>
                          <p className="font-mono-num text-sm font-bold text-slate-950">
                            {selectedRecord.finalEnv.thirdMetric.toFixed(1)}%
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-slate-700">
                          최근 일자별 환경 추이 (역순)
                        </p>
                        <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-left text-xs font-mono-num">
                            <thead className="bg-slate-100 text-slate-600 sticky top-0">
                              <tr>
                                <th className="py-2 px-3">일차</th>
                                <th className="py-2 px-3">온도</th>
                                <th className="py-2 px-3">습도</th>
                                <th className="py-2 px-3">
                                  {BIOME_CONFIGS[selectedRecord.biome].thirdMetricName}
                                </th>
                                <th className="py-2 px-3">초식/육식</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-800">
                              {[...selectedRecord.history]
                                .reverse()
                                .slice(0, 25)
                                .map((row) => (
                                  <tr key={row.day} className="hover:bg-slate-50">
                                    <td className="py-1.5 px-3 text-slate-500">D{row.day}</td>
                                    <td className="py-1.5 px-3">{row.temperature}°C</td>
                                    <td className="py-1.5 px-3">{row.humidity}%</td>
                                    <td className="py-1.5 px-3">{row.thirdMetric}%</td>
                                    <td className="py-1.5 px-3">
                                      {row.herbivores} / {row.carnivores}
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-sm font-display font-bold text-slate-950 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-600" />
                  <span>해금된 특수 블록 ({archive.unlockedBlocks.length}/9)</span>
                </h3>
                <div className="space-y-2">
                  {(['desert', 'ocean', 'forest'] as const).map((bId) => {
                    const cfg = BIOME_CONFIGS[bId];
                    return (
                      <div key={bId} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                        <p className="text-xs font-bold text-slate-800">{cfg.name} 고유 해금</p>
                        <div className="grid grid-cols-3 gap-2">
                          {cfg.hiddenUnlockPool.map((blockId) => {
                            const unlocked = archive.unlockedBlocks.includes(blockId);
                            const def = BLOCKS[blockId];
                            return (
                              <div
                                key={blockId}
                                className={`p-2 rounded-lg border text-xs flex items-center gap-2 ${
                                  unlocked
                                    ? 'bg-slate-50 border-slate-300 text-slate-900 font-medium'
                                    : 'bg-slate-100 border-slate-200 text-slate-400'
                                }`}
                              >
                                {unlocked ? (
                                  <span
                                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/15"
                                    style={{ backgroundColor: def.topColor }}
                                  />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span className="truncate">{unlocked ? def.name.replace(' 블록', '') : '미해금'}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-display font-bold text-slate-950 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-600" />
                  <span>히든 퀘스트 ({archive.completedHiddenQuests.length}/{HIDDEN_QUESTS.length})</span>
                </h3>
                <div className="space-y-2">
                  {HIDDEN_QUESTS.map((hq) => {
                    const done = archive.completedHiddenQuests.includes(hq.id);
                    return (
                      <div
                        key={hq.id}
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          done
                            ? 'bg-amber-50 border-amber-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <p className={`font-bold ${done ? 'text-amber-800' : 'text-slate-500'}`}>
                          {done ? hq.title : '??? (미달성 히든 퀘스트)'}
                        </p>
                        <p className="text-slate-600">
                          {done ? hq.unlockedHint : '세계의 비밀스러운 조건을 만족하면 해금됩니다.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
