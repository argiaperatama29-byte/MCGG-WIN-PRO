import React from 'react';
import { TacticalAdvice } from '../utils/predictionEngine';

interface TacticalBoardPreviewProps {
  advice: TacticalAdvice;
  enemyName: string;
}

export const TacticalBoardPreview: React.FC<TacticalBoardPreviewProps> = ({
  advice,
  enemyName,
}) => {
  const rows = [0, 1, 2, 3];
  const cols = [0, 1, 2, 3, 4, 5, 6];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Posisi Musuh ({enemyName}) vs Saran Formasi Anda</span>
        <div className="flex items-center gap-4">
          <span className="text-rose-400">E = Carry Musuh</span>
          <span className="text-amber-400">T = Tank</span>
          <span className="text-emerald-400">C = Carry</span>
          <span className="text-sky-400">U = Umpan</span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3">
        {/* Enemy Half (4x7) */}
        <div className="mb-1 text-[11px] font-medium text-slate-500">
          Area Lawan (Baris 1–4)
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {rows.map((r) =>
            cols.map((c) => {
              const isEnemyCarry =
                advice.enemyCarryCoord.row === r && advice.enemyCarryCoord.col === c;
              return (
                <div
                  key={`e-${r}-${c}`}
                  className={`flex aspect-square items-center justify-center rounded-md border text-xs font-semibold font-mono-num ${
                    isEnemyCarry
                      ? 'border-rose-500/70 bg-rose-500/20 text-rose-300'
                      : 'border-slate-800/80 bg-slate-900/50 text-slate-600'
                  }`}
                  title={isEnemyCarry ? 'Posisi Carry Utama Lawan' : `Petak Lawan ${r + 1}-${c + 1}`}
                >
                  {isEnemyCarry ? 'E' : ''}
                </div>
              );
            })
          )}
        </div>

        {/* Midfield Divider */}
        <div className="my-2.5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-[11px] font-medium text-slate-500">Garis Tengah Arena</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* Your Half (4x7) */}
        <div className="grid grid-cols-7 gap-1.5">
          {rows.map((r) =>
            cols.map((c) => {
              const unit = advice.recommendedCoords.find(
                (u) => u.row === r && u.col === c
              );
              let cellStyle = 'border-slate-800/80 bg-slate-900/50 text-slate-600';
              let label = '';
              if (unit?.role === 'Tank') {
                cellStyle = 'border-amber-500/70 bg-amber-500/20 text-amber-300';
                label = 'T';
              } else if (unit?.role === 'Carry') {
                cellStyle = 'border-emerald-500/70 bg-emerald-500/20 text-emerald-300';
                label = 'C';
              } else if (unit?.role === 'Bait') {
                cellStyle = 'border-sky-500/70 bg-sky-500/20 text-sky-300';
                label = 'U';
              }
              return (
                <div
                  key={`y-${r}-${c}`}
                  className={`flex aspect-square items-center justify-center rounded-md border text-xs font-semibold font-mono-num ${cellStyle}`}
                  title={unit ? `Rekomendasi ${unit.role}` : `Petak Anda ${r + 1}-${c + 1}`}
                >
                  {label}
                </div>
              );
            })
          )}
        </div>
        <div className="mt-1 text-[11px] font-medium text-slate-500">
          Area Anda (Baris 1–4)
        </div>
      </div>
    </div>
  );
};
