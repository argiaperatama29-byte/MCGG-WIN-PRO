import React, { useState } from 'react';
import { Skull, X } from 'lucide-react';
import {
  CARRY_POSITION_LABELS,
  CarryPosition,
  MCGG_COMMANDERS,
  MCGG_SYNERGIES,
  OpponentSlot,
} from '../data/mcggData';

interface EnemyEditorModalProps {
  opponent: OpponentSlot;
  currentRound: number;
  onSave: (updated: OpponentSlot) => void;
  onClose: () => void;
}

export const EnemyEditorModal: React.FC<EnemyEditorModalProps> = ({
  opponent,
  currentRound,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<OpponentSlot>({ ...opponent });

  const toggleSynergy = (synergyId: string) => {
    setDraft((prev) => {
      const exists = prev.synergies.includes(synergyId);
      const synergies = exists
        ? prev.synergies.filter((id) => id !== synergyId)
        : [...prev.synergies, synergyId];
      return { ...prev, synergies };
    });
  };

  const adjustHp = (delta: number) => {
    setDraft((prev) => {
      const nextHp = Math.max(0, Math.min(100, prev.hp + delta));
      const isAlive = nextHp > 0;
      return {
        ...prev,
        hp: nextHp,
        isAlive,
        eliminatedAtRound: isAlive ? null : prev.eliminatedAtRound ?? currentRound,
      };
    });
  };

  const handleEliminateToggle = () => {
    setDraft((prev) => {
      if (prev.isAlive) {
        return {
          ...prev,
          hp: 0,
          isAlive: false,
          eliminatedAtRound: currentRound,
        };
      }
      return {
        ...prev,
        hp: Math.max(15, prev.hp),
        isAlive: true,
        eliminatedAtRound: null,
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-800 bg-[#111827] p-5 sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Update Data Musuh — Slot {draft.slotNumber}
            </h2>
            <p className="text-xs text-slate-400">
              Perbarui HP, sinergi, dan posisi carry untuk akurasi prediksi & counter.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor musuh"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Name & Commander */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="opp-name">
                Nama Pemain / Label
              </label>
              <input
                id="opp-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="opp-cmd">
                Commander
              </label>
              <select
                id="opp-cmd"
                value={draft.commanderId}
                onChange={(e) => setDraft({ ...draft, commanderId: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                {MCGG_COMMANDERS.map((cmd) => (
                  <option key={cmd.id} value={cmd.id}>
                    {cmd.name} — {cmd.playstyle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* HP & Quick Stepper */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                HP Commander: <span className="font-mono-num text-sm font-semibold text-slate-100">{draft.hp}</span>
              </span>
              <button
                type="button"
                onClick={handleEliminateToggle}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                  draft.isAlive
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                }`}
              >
                <Skull className="h-3.5 w-3.5" />
                {draft.isAlive ? 'Tandai Gugur (0 HP)' : 'Hidupkan Kembali'}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {[-20, -10, -5, 5, 10].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => adjustHp(val)}
                  className="min-h-[44px] min-w-[52px] rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-xs font-medium font-mono-num text-slate-200 hover:border-amber-500/60 hover:text-amber-300"
                >
                  {val > 0 ? `+${val}` : val}
                </button>
              ))}
            </div>
          </div>

          {/* Level, Gold Estimate, Win Streak */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="opp-lvl">
                Level
              </label>
              <input
                id="opp-lvl"
                type="number"
                min={3}
                max={10}
                value={draft.level}
                onChange={(e) => setDraft({ ...draft, level: Number(e.target.value) || 3 })}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm font-mono-num text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="opp-gold">
                Est. Gold
              </label>
              <input
                id="opp-gold"
                type="number"
                min={0}
                max={99}
                value={draft.goldEstimate}
                onChange={(e) => setDraft({ ...draft, goldEstimate: Number(e.target.value) || 0 })}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm font-mono-num text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="opp-streak">
                Win Streak
              </label>
              <input
                id="opp-streak"
                type="number"
                min={0}
                max={20}
                value={draft.winStreak}
                onChange={(e) => setDraft({ ...draft, winStreak: Number(e.target.value) || 0 })}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm font-mono-num text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Synergies */}
          <div>
            <span className="block text-xs font-medium text-slate-300">
              Sinergi Aktif Musuh (Pilih 1–4)
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MCGG_SYNERGIES.map((syn) => {
                const active = draft.synergies.includes(syn.id);
                return (
                  <button
                    key={syn.id}
                    type="button"
                    onClick={() => toggleSynergy(syn.id)}
                    className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors truncate ${
                      active
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-[#0B0F19] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {syn.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Carry Position */}
          <div>
            <span className="block text-xs font-medium text-slate-300">
              Posisi Carry Utama Musuh
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(CARRY_POSITION_LABELS) as CarryPosition[]).map((posKey) => {
                const active = draft.carryPosition === posKey;
                return (
                  <button
                    key={posKey}
                    type="button"
                    onClick={() => setDraft({ ...draft, carryPosition: posKey })}
                    className={`min-h-[44px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-[#0B0F19] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {CARRY_POSITION_LABELS[posKey]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-300" htmlFor="opp-notes">
              Catatan Hero / Equipment Musuh
            </label>
            <input
              id="opp-notes"
              type="text"
              placeholder="Contoh: Wanwan ★2 pegang DHS, ada Golden Staff"
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
          >
            Simpan Perubahan
          </button>
        </div>
      </form>
    </div>
  );
};
