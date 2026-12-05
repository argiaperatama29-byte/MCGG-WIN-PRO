import React, { useState } from 'react';
import { Trash2, Trophy } from 'lucide-react';
import { ArchivedMatch } from '../data/mcggData';

interface MatchHistoryViewProps {
  matches: ArchivedMatch[];
  canArchiveCurrent: boolean;
  onArchiveCurrent: (placement: number) => void;
  onDeleteMatch: (id: string) => void;
}

export const MatchHistoryView: React.FC<MatchHistoryViewProps> = ({
  matches,
  canArchiveCurrent,
  onArchiveCurrent,
  onDeleteMatch,
}) => {
  const [selectedPlacement, setSelectedPlacement] = useState(1);

  const totalMatches = matches.length;
  const top4Count = matches.filter((m) => m.placement <= 4).length;
  const firstPlaceCount = matches.filter((m) => m.placement === 1).length;
  const avgPlacement =
    totalMatches > 0
      ? (matches.reduce((sum, m) => sum + m.placement, 0) / totalMatches).toFixed(1)
      : '0.0';
  const totalWins = matches.reduce((s, m) => s + m.wins, 0);
  const totalLosses = matches.reduce((s, m) => s + m.losses, 0);
  const overallWinRate =
    totalWins + totalLosses > 0
      ? Math.round((totalWins / (totalWins + totalLosses)) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100 md:text-3xl text-balance">
            Riwayat Pertandingan & Performa Sinergi
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Catatan pertandingan tersimpan otomatis di perangkat Anda untuk melacak efektivitas counter.
          </p>
        </div>

        {canArchiveCurrent && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#111827] p-2">
            <label htmlFor="placement-select" className="px-2 text-xs font-medium text-slate-300">
              Peringkat Akhir:
            </label>
            <select
              id="placement-select"
              value={selectedPlacement}
              onChange={(e) => setSelectedPlacement(Number(e.target.value))}
              className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-1.5 text-xs font-mono-num text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((rank) => (
                <option key={rank} value={rank}>
                  Juara #{rank}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onArchiveCurrent(selectedPlacement)}
              className="min-h-[40px] rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              Simpan Match Aktif
            </button>
          </div>
        )}
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 gap-4 border-b border-slate-800 pb-6 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="text-xs text-slate-400">Total Match Tersimpan</div>
          <div className="mt-1 font-display text-2xl font-semibold font-mono-num text-slate-100">
            {totalMatches}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="text-xs text-slate-400">Rata-rata Peringkat</div>
          <div className="mt-1 font-display text-2xl font-semibold font-mono-num text-amber-400">
            #{avgPlacement}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="text-xs text-slate-400">Top 4 & Juara 1</div>
          <div className="mt-1 font-display text-2xl font-semibold font-mono-num text-emerald-400">
            {top4Count} <span className="text-sm font-normal text-slate-400">/ {firstPlaceCount}x #1</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="text-xs text-slate-400">Win Rate Ronde Duel</div>
          <div className="mt-1 font-display text-2xl font-semibold font-mono-num text-slate-100">
            {overallWinRate}%
          </div>
        </div>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-8 text-center">
          <Trophy className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-100">
            Belum Ada Riwayat Match Tersimpan
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Setelah selesai bermain atau mencatat beberapa ronde duel di tab Prediksi, simpan hasil pertandingan Anda di sini untuk memantau perkembangan win rate.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="px-4 py-3">Peringkat</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Sinergi Anda</th>
                <th className="px-4 py-3">Rival Terkuat</th>
                <th className="px-4 py-3 text-right">Ronde</th>
                <th className="px-4 py-3 text-right">Menang / Kalah</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {matches.map((m) => (
                <tr key={m.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono-num font-semibold">
                    <span
                      className={
                        m.placement === 1
                          ? 'text-amber-400'
                          : m.placement <= 4
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                      }
                    >
                      #{m.placement}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono-num text-slate-400">
                    {new Date(m.dateIso).toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-200">{m.mySynergy}</td>
                  <td className="px-4 py-3 text-slate-300">
                    {m.topRivalName}{' '}
                    <span className="text-xs text-slate-500">· {m.topRivalSynergy}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-slate-300">
                    {m.totalRounds}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-slate-200">
                    {m.wins}M - {m.losses}K
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteMatch(m.id)}
                      aria-label={`Hapus riwayat match ${m.mySynergy}`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
