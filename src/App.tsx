import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  Crosshair,
  Edit3,
  History,
  RotateCcw,
  Search,
  ShieldAlert,
  Skull,
  Swords,
  X,
} from 'lucide-react';
import {
  ArchivedMatch,
  CARRY_POSITION_LABELS,
  DuelOutcome,
  DuelRecord,
  MCGG_COMMANDERS,
  MCGG_SYNERGIES,
  OpponentSlot,
  createEmptyOpponents,
  createSampleMidGameState,
} from './data/mcggData';
import {
  OpponentPrediction,
  computeLobbyPredictions,
  generateCounterAdvice,
  getStageLabel,
} from './utils/predictionEngine';
import { TacticalBoardPreview } from './components/TacticalBoardPreview';
import { EnemyEditorModal } from './components/EnemyEditorModal';
import { GitHubGuideView } from './components/GitHubGuideView';
import { MatchHistoryView } from './components/MatchHistoryView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type ActiveTab = 'predict' | 'analyze' | 'history' | 'github';
type PoolFilter = 'all' | 'candidate' | 'cooldown' | 'eliminated';

interface StoredLobbyState {
  currentRound: number;
  myHp: number;
  myLevel: number;
  mySynergy: string;
  opponents: OpponentSlot[];
  duels: DuelRecord[];
}

const STORAGE_KEY_LOBBY = 'gogoscout_active_lobby_v1';
const STORAGE_KEY_ARCHIVE = 'gogoscout_match_archive_v1';

function loadInitialLobby(): StoredLobbyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOBBY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredLobbyState;
      if (Array.isArray(parsed.opponents) && parsed.opponents.length === 7) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial mid-game state
  }
  return createSampleMidGameState();
}

function loadArchivedMatches(): ArchivedMatch[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ARCHIVE);
    if (raw) {
      const parsed = JSON.parse(raw) as ArchivedMatch[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('predict');
  const [lobby, setLobby] = useState<StoredLobbyState>(loadInitialLobby);
  const [archivedMatches, setArchivedMatches] = useState<ArchivedMatch[]>(loadArchivedMatches);

  const [poolFilter, setPoolFilter] = useState<PoolFilter>('all');
  const [selectedInspectId, setSelectedInspectId] = useState<string | null>(null);
  const [editingOpponent, setEditingOpponent] = useState<OpponentSlot | null>(null);
  const [showNewMatchModal, setShowNewMatchModal] = useState(false);
  const [searchEnemyQuery, setSearchEnemyQuery] = useState('');
  const [lastLoggedBanner, setLastLoggedBanner] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOBBY, JSON.stringify(lobby));
    } catch {
      // Ignore quota errors
    }
  }, [lobby]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ARCHIVE, JSON.stringify(archivedMatches));
    } catch {
      // Ignore quota errors
    }
  }, [archivedMatches]);

  const summary = useMemo(
    () => computeLobbyPredictions(lobby.opponents, lobby.duels, lobby.currentRound),
    [lobby.opponents, lobby.duels, lobby.currentRound]
  );

  const defaultTargetId = summary.topCandidates[0]?.opponent.id ?? summary.predictions[0]?.opponent.id ?? null;
  const activeInspectId = selectedInspectId && lobby.opponents.some((o) => o.id === selectedInspectId)
    ? selectedInspectId
    : defaultTargetId;

  const inspectedPrediction =
    summary.predictions.find((p) => p.opponent.id === activeInspectId) ?? summary.predictions[0];

  const counterAdvice = useMemo(
    () => generateCounterAdvice(inspectedPrediction?.opponent),
    [inspectedPrediction]
  );

  const totalWins = lobby.duels.filter((d) => d.outcome === 'win').length;
  const totalLosses = lobby.duels.filter((d) => d.outcome === 'loss').length;

  const commanderName = (id: string) =>
    MCGG_COMMANDERS.find((c) => c.id === id)?.name ?? 'Commander';

  const synergyNames = (ids: string[]) =>
    ids
      .map((id) => MCGG_SYNERGIES.find((s) => s.id === id)?.name)
      .filter(Boolean)
      .join(' · ');

  const handleLogDuel = (opponent: OpponentSlot, outcome: DuelOutcome) => {
    const stageLabel = getStageLabel(lobby.currentRound);
    const hpPenalty = outcome === 'loss' ? -10 : 0;
    const newDuel: DuelRecord = {
      id: `duel-${Date.now()}`,
      round: lobby.currentRound,
      stageLabel,
      opponentId: opponent.id,
      outcome,
      hpDelta: hpPenalty,
      isGhost: false,
      observedSynergies: [...opponent.synergies],
      timestamp: Date.now(),
    };

    setLobby((prev) => ({
      ...prev,
      currentRound: prev.currentRound + 1,
      myHp: Math.max(0, prev.myHp + hpPenalty),
      duels: [...prev.duels, newDuel],
      opponents: prev.opponents.map((o) => {
        if (o.id !== opponent.id) return o;
        if (outcome === 'loss') {
          return { ...o, winStreak: o.winStreak + 1 };
        }
        if (outcome === 'win') {
          const nextHp = Math.max(0, o.hp - 10);
          return {
            ...o,
            hp: nextHp,
            winStreak: 0,
            isAlive: nextHp > 0,
            eliminatedAtRound: nextHp > 0 ? null : prev.currentRound,
          };
        }
        return o;
      }),
    }));

    setSelectedInspectId(null);
    const outcomeText = outcome === 'win' ? 'Menang' : outcome === 'loss' ? 'Kalah' : 'Seri';
    setLastLoggedBanner(
      `Ronde ${lobby.currentRound} dicatat: ${outcomeText} melawan ${opponent.name}. Prediksi ronde ${lobby.currentRound + 1} diperbarui.`
    );
  };

  const handleUndoLastDuel = () => {
    if (lobby.duels.length === 0) return;
    const lastDuel = lobby.duels[lobby.duels.length - 1];
    setLobby((prev) => ({
      ...prev,
      currentRound: Math.max(1, prev.currentRound - 1),
      myHp: Math.min(100, prev.myHp - lastDuel.hpDelta),
      duels: prev.duels.slice(0, -1),
    }));
    setLastLoggedBanner(`Ronde ${lastDuel.round} dibatalkan.`);
  };

  const handleToggleEliminated = (opp: OpponentSlot) => {
    setLobby((prev) => ({
      ...prev,
      opponents: prev.opponents.map((o) => {
        if (o.id !== opp.id) return o;
        if (o.isAlive) {
          return { ...o, isAlive: false, hp: 0, eliminatedAtRound: prev.currentRound };
        }
        return { ...o, isAlive: true, hp: Math.max(15, o.hp), eliminatedAtRound: null };
      }),
    }));
  };

  const handleSaveOpponent = (updated: OpponentSlot) => {
    setLobby((prev) => ({
      ...prev,
      opponents: prev.opponents.map((o) => (o.id === updated.id ? updated : o)),
    }));
    setEditingOpponent(null);
  };

  const handleStartEmptyMatch = () => {
    setLobby({
      currentRound: 1,
      myHp: 100,
      myLevel: 3,
      mySynergy: 'Belum Dipilih',
      opponents: createEmptyOpponents(),
      duels: [],
    });
    setSelectedInspectId(null);
    setShowNewMatchModal(false);
    setLastLoggedBanner('Match baru dimulai dari Ronde 1.');
  };

  const handleLoadSampleLobby = () => {
    setLobby(createSampleMidGameState());
    setSelectedInspectId(null);
    setShowNewMatchModal(false);
    setLastLoggedBanner('Simulasi mid-game Ronde 7 dimuat.');
  };

  const handleArchiveMatch = (placement: number) => {
    const strongest = [...summary.predictions].sort((a, b) => b.threatScore - a.threatScore)[0];
    const archiveItem: ArchivedMatch = {
      id: `match-${Date.now()}`,
      dateIso: new Date().toISOString(),
      placement,
      totalRounds: Math.max(1, lobby.currentRound - 1),
      wins: totalWins,
      losses: totalLosses,
      mySynergy: lobby.mySynergy || 'Campuran',
      topRivalName: strongest?.opponent.name ?? 'Pemain 1',
      topRivalSynergy: strongest ? synergyNames(strongest.opponent.synergies) || 'Campuran' : 'Campuran',
    };
    setArchivedMatches((prev) => [archiveItem, ...prev]);
    setLastLoggedBanner(`Match disimpan ke Riwayat sebagai Juara #${placement}.`);
  };

  const handleDeleteArchive = (id: string) => {
    setArchivedMatches((prev) => prev.filter((m) => m.id !== id));
  };

  const filteredPredictions = summary.predictions.filter((p) => {
    if (poolFilter === 'candidate') return p.status === 'guaranteed' || p.status === 'candidate';
    if (poolFilter === 'cooldown') return p.status === 'cooldown';
    if (poolFilter === 'eliminated') return p.status === 'eliminated';
    return true;
  });

  const analyzedOpponents = summary.predictions.filter((p) => {
    if (!searchEnemyQuery.trim()) return true;
    const q = searchEnemyQuery.toLowerCase();
    const cmd = commanderName(p.opponent.commanderId).toLowerCase();
    const syn = synergyNames(p.opponent.synergies).toLowerCase();
    return (
      p.opponent.name.toLowerCase().includes(q) ||
      cmd.includes(q) ||
      syn.includes(q)
    );
  });

  const statusText = (p: OpponentPrediction) => {
    if (p.status === 'guaranteed') return 'Pasti Lawan Berikutnya';
    if (p.status === 'candidate') return 'Kandidat Aktif';
    if (p.status === 'cooldown') return 'Cooldown Aman';
    return 'Gugur';
  };

  const threatColorClass = (level: OpponentPrediction['threatLevel']) => {
    if (level === 'Tinggi') return 'text-rose-400';
    if (level === 'Waspada') return 'text-amber-400';
    if (level === 'Aman') return 'text-emerald-400';
    return 'text-slate-500';
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] pb-20 text-slate-100 md:pb-12">
      {/* Top Navigation Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B0F19]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('predict')}
            className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors"
          >
            GogoScout
          </button>

          {/* Zone 2: 4 Single-line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('predict')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'predict'
                  ? 'border-b-2 border-amber-400 text-slate-100'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Prediksi
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analyze')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'analyze'
                  ? 'border-b-2 border-amber-400 text-slate-100'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Analisis Musuh
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'history'
                  ? 'border-b-2 border-amber-400 text-slate-100'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Riwayat Match
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('github')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'github'
                  ? 'border-b-2 border-amber-400 text-slate-100'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Panduan GitHub
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setShowNewMatchModal(true)}
              className="min-h-[40px] rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              Match Baru
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {lastLoggedBanner && (
          <div className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#111827] px-4 py-3 text-xs text-slate-200">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{lastLoggedBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setLastLoggedBanner(null)}
              aria-label="Tutup pemberitahuan"
              className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded text-slate-400 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === 'predict' && (
          <div className="space-y-8">
            {/* Hero Focal Anchor: Top Next-Opponent Prediction */}
            <section className="rounded-xl border border-slate-800 bg-[#111827] p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                <div className="flex items-start gap-4">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-[#0B0F19] sm:h-16 sm:w-16">
                    <img
                      src="/src/assets/images/gogo_tactical_crest_1796469814797.jpg"
                      alt="Emblem taktis GogoScout"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono-num text-amber-400 font-semibold">
                        Ronde {lobby.currentRound} · Stage {summary.stageLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {summary.ghostActive
                          ? 'Bayangan (Clone) Aktif (Jumlah Pemain Ganjil)'
                          : 'Pool PvP Normal'}
                      </span>
                    </div>
                    <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl text-balance">
                      Prediksi Lawan Selanjutnya di Magic Chess: Go Go
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                      Ketuk hasil duel setelah bertarung untuk mengeliminasi lawan dari pool dan menyusun counter formasi.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <PWAInstallButton />
                  {lobby.duels.length > 0 && (
                    <button
                      type="button"
                      onClick={handleUndoLastDuel}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-[#0B0F19] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Undo Ronde
                    </button>
                  )}
                </div>
              </div>

              {/* Top Candidates Showcase */}
              <div className="mt-6 border-t border-slate-800 pt-5">
                {summary.topCandidates.length === 0 ? (
                  <div className="py-4 text-sm text-slate-300">
                    Semua 7 lawan sudah gugur. Anda memenangkan lobi ini!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {summary.topCandidates.slice(0, 3).map((cand, idx) => {
                      const isSelected = activeInspectId === cand.opponent.id;
                      const synLabel = synergyNames(cand.opponent.synergies) || 'Belum Terdeteksi';
                      return (
                        <div
                          key={cand.opponent.id}
                          className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                            isSelected
                              ? 'border-amber-500/70 bg-[#0B0F19]'
                              : 'border-slate-800 bg-[#0B0F19]/60 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-xs text-slate-400">
                                  {cand.status === 'guaranteed'
                                    ? 'Pasti Lawan Berikutnya'
                                    : `Kandidat #${idx + 1}`}
                                  <span aria-hidden="true"> · </span>
                                  <span>{commanderName(cand.opponent.commanderId)}</span>
                                </div>
                                <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-100 truncate">
                                  {cand.opponent.name}
                                </h2>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-display text-2xl font-bold font-mono-num text-amber-400">
                                  {cand.probability}%
                                </div>
                                <div className={`text-[11px] font-medium ${threatColorClass(cand.threatLevel)}`}>
                                  Ancaman {cand.threatLevel}
                                </div>
                              </div>
                            </div>

                            <div className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                              <span>{synLabel}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono-num">HP {cand.opponent.hp}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono-num">Lv {cand.opponent.level}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono-num">
                                H2H {cand.headToHead.wins}M-{cand.headToHead.losses}K
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center gap-2 border-t border-slate-800/80 pt-3">
                            <button
                              type="button"
                              onClick={() => handleLogDuel(cand.opponent, 'win')}
                              className="min-h-[44px] flex-1 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                            >
                              Catat Menang
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLogDuel(cand.opponent, 'loss')}
                              className="min-h-[44px] flex-1 rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition-colors whitespace-nowrap"
                            >
                              Catat Kalah
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedInspectId(cand.opponent.id)}
                              aria-label={`Lihat counter ${cand.opponent.name}`}
                              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border transition-colors ${
                                isSelected
                                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <Crosshair className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* 4-Column KPI Strip Below Hero */}
            <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="text-xs text-slate-400">Ronde & Stage</div>
                <div className="mt-1 font-display text-xl font-semibold font-mono-num text-slate-100">
                  Ronde {lobby.currentRound}{' '}
                  <span className="text-sm font-normal text-slate-400">({summary.stageLabel})</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="text-xs text-slate-400">Pemain Hidup di Lobi</div>
                <div className="mt-1 font-display text-xl font-semibold font-mono-num text-slate-100">
                  {summary.aliveCount + 1}{' '}
                  <span className="text-sm font-normal text-slate-400">/ 8 Pemain</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="text-xs text-slate-400">Rotasi Pool Lawan</div>
                <div className="mt-1 font-display text-xl font-semibold font-mono-num text-amber-400">
                  {summary.topCandidates.length} Kandidat{' '}
                  <span className="text-sm font-normal text-slate-400">
                    · {summary.cooldownCount} Cooldown
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="text-xs text-slate-400">Status Anda</div>
                <div className="mt-1 font-display text-xl font-semibold font-mono-num text-emerald-400">
                  HP {lobby.myHp}{' '}
                  <span className="text-sm font-normal text-slate-400">
                    · {totalWins}M-{totalLosses}K
                  </span>
                </div>
              </div>
            </section>

            {/* Main 2-Column Workspace: Left Pool Tracker + Right Real-Time Counter Board */}
            <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              {/* Left 7 Cols: All 7 Opponents Pool */}
              <div className="flex flex-col rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-7">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-100">
                      Daftar 7 Lawan & Peluang Duel
                    </h2>
                    <p className="text-xs text-slate-400">
                      Lawan yang baru dihadapi otomatis masuk masa Cooldown selama {summary.cycleWindow} ronde.
                    </p>
                  </div>

                  {/* Interactive Filter Segmented Bar */}
                  <div className="flex items-center gap-1 self-start rounded-lg border border-slate-800 bg-[#0B0F19] p-1">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'candidate', label: 'Kandidat' },
                        { id: 'cooldown', label: 'Cooldown' },
                        { id: 'eliminated', label: 'Gugur' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPoolFilter(f.id)}
                        className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          poolFilter === f.id
                            ? 'bg-slate-800 text-amber-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 divide-y divide-slate-800/80">
                  {filteredPredictions.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-400">
                      Tidak ada lawan pada kategori filter ini.
                    </div>
                  ) : (
                    filteredPredictions.map((pred) => {
                      const opp = pred.opponent;
                      const synText = synergyNames(opp.synergies) || 'Sinergi belum diisi';
                      const isInspected = activeInspectId === opp.id;
                      return (
                        <div
                          key={opp.id}
                          className={`py-4 first:pt-2 last:pb-0 transition-colors ${
                            !opp.isAlive ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedInspectId(opp.id)}
                                  className={`font-display text-base font-semibold text-left transition-colors hover:text-amber-400 ${
                                    isInspected ? 'text-amber-400' : 'text-slate-100'
                                  }`}
                                >
                                  {opp.name}
                                </button>
                                <span className="text-xs text-slate-400">
                                  {commanderName(opp.commanderId)}
                                </span>
                                <span className="text-xs text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className={`text-xs font-medium ${threatColorClass(pred.threatLevel)}`}>
                                  {pred.threatLevel === 'Gugur' ? 'Gugur' : `Ancaman ${pred.threatLevel}`}
                                </span>
                              </div>

                              <div className="mt-1 text-xs text-slate-400">
                                <span className="text-slate-300">{synText}</span>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-num">HP {opp.hp}</span>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-num">Lv {opp.level}</span>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-num">
                                  {pred.roundsSinceFought
                                    ? `Terakhir ${pred.roundsSinceFought} ronde lalu`
                                    : 'Belum pernah duel'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                              <div className="text-left sm:text-right">
                                <div
                                  className={`font-mono-num text-base font-semibold ${
                                    pred.status === 'guaranteed' || pred.status === 'candidate'
                                      ? 'text-amber-400'
                                      : pred.status === 'cooldown'
                                      ? 'text-slate-400'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {pred.status === 'eliminated'
                                    ? '0%'
                                    : pred.status === 'cooldown'
                                    ? 'Cooldown'
                                    : `${pred.probability}%`}
                                </div>
                                <div className="text-[11px] text-slate-500">{statusText(pred)}</div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {opp.isAlive && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleLogDuel(opp, 'win')}
                                      title="Catat Menang melawan pemain ini"
                                      className="min-h-[44px] rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                                    >
                                      Menang
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleLogDuel(opp, 'loss')}
                                      title="Catat Kalah melawan pemain ini"
                                      className="min-h-[44px] rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
                                    >
                                      Kalah
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditingOpponent(opp)}
                                  aria-label={`Edit data ${opp.name}`}
                                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-700 bg-[#0B0F19] text-slate-300 hover:border-amber-500/60 hover:text-amber-300"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleEliminated(opp)}
                                  aria-label={
                                    opp.isAlive
                                      ? `Tandai ${opp.name} gugur`
                                      : `Aktifkan kembali ${opp.name}`
                                  }
                                  title={opp.isAlive ? 'Tandai Gugur' : 'Aktifkan Kembali'}
                                  className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border transition-colors ${
                                    opp.isAlive
                                      ? 'border-slate-700 bg-[#0B0F19] text-slate-400 hover:border-rose-500/50 hover:text-rose-400'
                                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                  }`}
                                >
                                  <Skull className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right 5 Cols: Real-Time Counter & Positioning Board */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-5">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <div className="text-xs text-amber-400 font-medium">
                        Rekomendasi Counter Real-Time
                      </div>
                      <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-100">
                        {counterAdvice.headline}
                      </h2>
                    </div>
                    {inspectedPrediction && (
                      <button
                        type="button"
                        onClick={() => setEditingOpponent(inspectedPrediction.opponent)}
                        className="min-h-[40px] rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Ubah Posisi
                      </button>
                    )}
                  </div>

                  {/* Board Visualizer */}
                  <TacticalBoardPreview
                    advice={counterAdvice}
                    enemyName={inspectedPrediction?.opponent.name ?? 'Lawan'}
                  />

                  {/* Positioning Strategy */}
                  <div className="space-y-2 border-t border-slate-800 pt-4">
                    <h3 className="text-xs font-semibold text-slate-300">
                      Strategi Penempatan Bidak
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-300">
                      {counterAdvice.positioningAction}
                    </p>
                  </div>

                  {/* Counter Items */}
                  <div className="space-y-2 border-t border-slate-800 pt-4">
                    <h3 className="text-xs font-semibold text-slate-300">
                      Prioritas Equipment Counter
                    </h3>
                    <div className="text-sm font-medium text-amber-300">
                      {counterAdvice.itemCounters.join(' · ')}
                    </div>
                  </div>

                  {/* Synergy Tips */}
                  {counterAdvice.synergyDetails.length > 0 && (
                    <div className="space-y-2 border-t border-slate-800 pt-4">
                      <h3 className="text-xs font-semibold text-slate-300">
                        Kelemahan Sinergi Lawan
                      </h3>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-slate-400">
                        {counterAdvice.synergyDetails.map((syn) => (
                          <li key={syn.id}>
                            <strong className="text-slate-200">{syn.name}:</strong> {syn.counterTip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {inspectedPrediction?.opponent.notes && (
                    <div className="border-t border-slate-800 pt-4 text-xs text-slate-400">
                      <span className="font-semibold text-slate-300">Catatan Scout: </span>
                      {inspectedPrediction.opponent.notes}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'analyze' && (
          <div className="space-y-8">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end">
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100 md:text-3xl text-balance">
                  Analisis Riwayat & Komposisi Musuh
                </h1>
                <p className="mt-1.5 text-sm text-slate-400">
                  Pantau tingkat ancaman setiap pemain, estimasi ekonomi, dan catatan duel ronde demi ronde.
                </p>
              </div>

              <div className="relative w-full md:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchEnemyQuery}
                  onChange={(e) => setSearchEnemyQuery(e.target.value)}
                  placeholder="Cari nama, commander, sinergi..."
                  className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#111827] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Your Status Quick Editor */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-[#111827] p-5 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-400" htmlFor="my-synergy">
                  Sinergi Utama Anda
                </label>
                <input
                  id="my-synergy"
                  type="text"
                  value={lobby.mySynergy}
                  onChange={(e) => setLobby({ ...lobby, mySynergy: e.target.value })}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400" htmlFor="my-hp">
                  HP Commander Anda
                </label>
                <input
                  id="my-hp"
                  type="number"
                  min={0}
                  max={100}
                  value={lobby.myHp}
                  onChange={(e) => setLobby({ ...lobby, myHp: Number(e.target.value) || 0 })}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm font-mono-num text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400" htmlFor="my-level">
                  Level Anda
                </label>
                <input
                  id="my-level"
                  type="number"
                  min={3}
                  max={10}
                  value={lobby.myLevel}
                  onChange={(e) => setLobby({ ...lobby, myLevel: Number(e.target.value) || 3 })}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0B0F19] px-3 py-2 text-sm font-mono-num text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Enemy Threat Matrix Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                    <th className="px-4 py-3">Pemain & Commander</th>
                    <th className="px-4 py-3">Sinergi & Posisi</th>
                    <th className="px-4 py-3 text-right">HP</th>
                    <th className="px-4 py-3 text-right">Lv / Gold</th>
                    <th className="px-4 py-3 text-right">H2H Anda</th>
                    <th className="px-4 py-3">Ancaman</th>
                    <th className="px-4 py-3 text-right">Peluang</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {analyzedOpponents.map((pred) => {
                    const opp = pred.opponent;
                    return (
                      <tr key={opp.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-100">{opp.name}</div>
                          <div className="text-xs text-slate-400">
                            {commanderName(opp.commanderId)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">
                            {synergyNames(opp.synergies) || 'Belum dicatat'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {CARRY_POSITION_LABELS[opp.carryPosition]}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-slate-200">
                          {opp.hp}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-slate-300">
                          Lv {opp.level} · {opp.goldEstimate}g
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-slate-200">
                          {pred.headToHead.wins}M - {pred.headToHead.losses}K
                        </td>
                        <td className={`px-4 py-3 font-medium ${threatColorClass(pred.threatLevel)}`}>
                          {pred.threatLevel}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-semibold text-amber-400">
                          {pred.status === 'eliminated'
                            ? '0%'
                            : pred.status === 'cooldown'
                            ? 'Cooldown'
                            : `${pred.probability}%`}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setEditingOpponent(opp)}
                            className="min-h-[36px] rounded-lg border border-slate-700 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Real-Time Round-by-Round Duel Log */}
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-100">
                    Linimasa Duel Ronde Demi Ronde
                  </h2>
                  <p className="text-xs text-slate-400">
                    Riwayat pertemuan di match aktif digunakan oleh mesin prediksi untuk menghitung rotasi cooldown.
                  </p>
                </div>
                {lobby.duels.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoLastDuel}
                    className="min-h-[40px] rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                  >
                    Batalkan Ronde Terakhir
                  </button>
                )}
              </div>

              {lobby.duels.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  Belum ada duel yang dicatat pada match ini. Catat hasil ronde pertama di tab Prediksi.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-800/80">
                  {[...lobby.duels].reverse().map((duel) => {
                    const opp = lobby.opponents.find((o) => o.id === duel.opponentId);
                    return (
                      <div
                        key={duel.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num text-xs font-semibold text-slate-400">
                            R{duel.round} ({duel.stageLabel})
                          </span>
                          <span className="font-medium text-slate-100">
                            {opp?.name ?? 'Pemain Dihapus'}
                          </span>
                          <span className="text-xs text-slate-400">
                            {synergyNames(duel.observedSynergies) || 'Tanpa catatan sinergi'}
                          </span>
                        </div>
                        <div className="font-mono-num text-xs font-semibold">
                          <span
                            className={
                              duel.outcome === 'win'
                                ? 'text-emerald-400'
                                : duel.outcome === 'loss'
                                ? 'text-rose-400'
                                : 'text-amber-300'
                            }
                          >
                            {duel.outcome === 'win'
                              ? 'Menang'
                              : duel.outcome === 'loss'
                              ? `Kalah (${duel.hpDelta} HP)`
                              : 'Seri'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <MatchHistoryView
            matches={archivedMatches}
            canArchiveCurrent={lobby.duels.length > 0}
            onArchiveCurrent={handleArchiveMatch}
            onDeleteMatch={handleDeleteArchive}
          />
        )}

        {activeTab === 'github' && <GitHubGuideView />}
      </main>

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi utama ponsel"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-4 border-t border-slate-800 bg-[#0B0F19]/95 backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => setActiveTab('predict')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'predict' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Swords className="h-5 w-5" aria-hidden="true" />
          <span>Prediksi</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('analyze')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'analyze' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Activity className="h-5 w-5" aria-hidden="true" />
          <span>Analisis</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'history' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <History className="h-5 w-5" aria-hidden="true" />
          <span>Riwayat</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('github')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'github' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <BookOpen className="h-5 w-5" aria-hidden="true" />
          <span>GitHub</span>
        </button>
      </nav>

      {/* Enemy Scouting Editor Modal */}
      {editingOpponent && (
        <EnemyEditorModal
          opponent={editingOpponent}
          currentRound={lobby.currentRound}
          onSave={handleSaveOpponent}
          onClose={() => setEditingOpponent(null)}
        />
      )}

      {/* New Match / Simulation Modal */}
      {showNewMatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Pengaturan Match Baru
              </h2>
              <button
                type="button"
                onClick={() => setShowNewMatchModal(false)}
                aria-label="Tutup dialog match baru"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Pilih mulai lobi kosong dari Ronde 1 untuk pertandingan live Anda, atau muat simulasi untuk menguji mesin prediksi.
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={handleStartEmptyMatch}
                className="min-h-[48px] w-full rounded-xl bg-amber-500 px-4 py-3 text-left text-sm font-semibold text-slate-950 hover:bg-amber-400"
              >
                Mulai Match Kosong (Ronde 1)
              </button>
              <button
                type="button"
                onClick={handleLoadSampleLobby}
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-4 py-3 text-left text-sm font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
              >
                Muat Simulasi Mid-Game (Ronde 7)
              </button>
              {lobby.duels.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    handleArchiveMatch(1);
                    handleStartEmptyMatch();
                  }}
                  className="flex min-h-[48px] w-full items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-left text-sm font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Simpan Match Ini (#1) & Mulai Baru
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
