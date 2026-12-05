import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Image as ImageIcon,
  Info,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import {
  McggOpponent,
  McggRoundEntry,
  STAGE_LABELS,
  calculateMcggPrediction,
  createInitialOpponents,
} from './utils/mcggRotationEngine';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

interface GeminiAnalysisResponse {
  stage: string;
  userCurrentOpponentName: string;
  summaryIndonesian: string;
  opponents: Array<{
    name: string;
    hp: number;
    eliminated: boolean;
  }>;
}

interface PersistedState {
  opponents: McggOpponent[];
  history: McggRoundEntry[];
  clueLocks: Record<number, number>;
}

const STORAGE_KEY = 'mcgg_predictor_state_v1';

function loadSavedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.opponents) && parsed.opponents.length === 7) {
        return {
          opponents: parsed.opponents,
          history: Array.isArray(parsed.history) ? parsed.history : [],
          clueLocks: parsed.clueLocks && typeof parsed.clueLocks === 'object' ? parsed.clueLocks : {},
        };
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return {
    opponents: createInitialOpponents(),
    history: [],
    clueLocks: {},
  };
}

export default function App() {
  const initialState = useMemo(() => loadSavedState(), []);
  const [opponents, setOpponents] = useState<McggOpponent[]>(initialState.opponents);
  const [history, setHistory] = useState<McggRoundEntry[]>(initialState.history);
  const [clueLocks, setClueLocks] = useState<Record<number, number>>(initialState.clueLocks);
  const [showGuide, setShowGuide] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Screenshot AI detector states
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [aiSummary, setAiSummary] = useState<{ stage: string; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const opponentsRef = useRef<McggOpponent[]>(opponents);

  useEffect(() => {
    opponentsRef.current = opponents;
  }, [opponents]);

  useEffect(() => {
    try {
      const payload: PersistedState = { opponents, history, clueLocks };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [opponents, history, clueLocks]);

  const showToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const prediction = useMemo(
    () => calculateMcggPrediction(opponents, history, clueLocks),
    [opponents, history, clueLocks]
  );

  const aliveCount = useMemo(
    () => opponents.filter((o) => !o.eliminated).length,
    [opponents]
  );

  const facedSet = useMemo(
    () => new Set(prediction.facedInCurrentCycleIds),
    [prediction.facedInCurrentCycleIds]
  );

  useEffect(() => {
    if (timelineRef.current) {
      timelineRef.current.scrollLeft = timelineRef.current.scrollWidth;
    }
  }, [history.length]);

  const recordFacedOpponent = useCallback(
    (opponentId: number) => {
      const opp = opponentsRef.current.find((o) => o.id === opponentId);
      if (!opp) return;
      if (opp.eliminated) {
        showToast(
          `${opp.name} sudah tereliminasi! Aktifkan kembali jika salah klik.`,
          'warning'
        );
        return;
      }
      setHistory((prev) => {
        const nextRound = prev.length + 1;
        showToast(`Ronde PvP ${nextRound}: Melawan ${opp.name} dicatat!`, 'success');
        return [
          ...prev,
          {
            roundNum: nextRound,
            opponentId: opp.id,
            timestamp: Date.now(),
          },
        ];
      });
    },
    [showToast]
  );

  const undoLastRound = () => {
    if (history.length === 0) return;
    const removed = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setClueLocks((prev) => {
      const next = { ...prev };
      delete next[removed.roundNum];
      delete next[removed.roundNum + 1];
      return next;
    });
    showToast(`Ronde PvP ${removed.roundNum} dibatalkan.`, 'info');
  };

  const toggleEliminated = (opponentId: number) => {
    const opp = opponents.find((o) => o.id === opponentId);
    if (!opp) return;
    const nextElim = !opp.eliminated;
    setOpponents((prev) =>
      prev.map((o) =>
        o.id === opponentId
          ? { ...o, eliminated: nextElim, hp: nextElim ? 0 : 50 }
          : o
      )
    );
    if (nextElim) {
      showToast(`${opp.name} ditandai ELIMINASI. Rotasi disesuaikan!`, 'warning');
    } else {
      showToast(`${opp.name} dikembalikan ke status HIDUP.`, 'info');
    }
  };

  const updateOpponentName = (opponentId: number, newName: string) => {
    setOpponents((prev) =>
      prev.map((o) => (o.id === opponentId ? { ...o, name: newName } : o))
    );
  };

  const normalizeOpponentNameOnBlur = (opponentId: number) => {
    setOpponents((prev) =>
      prev.map((o) =>
        o.id === opponentId
          ? { ...o, name: o.name.trim() || `Lawan ${opponentId + 1}` }
          : o
      )
    );
  };

  const lockClueChoice = (targetRound: number, chosenOpponentId: number) => {
    setClueLocks((prev) => ({ ...prev, [targetRound]: chosenOpponentId }));
    const opp = opponents.find((o) => o.id === chosenOpponentId);
    if (opp) {
      showToast(`Pola Terkunci 100%! Lawan berikutnya: ${opp.name}`, 'success');
    }
  };

  const resetMatch = () => {
    setOpponents(createInitialOpponents());
    setHistory([]);
    setClueLocks({});
    setPreviewUrl('');
    setAiSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    showToast('Match baru dimulai! Semua data direset.', 'info');
  };

  const applyDetectedData = useCallback(
    (data: GeminiAnalysisResponse) => {
      let computedOpps = opponentsRef.current;

      if (Array.isArray(data.opponents) && data.opponents.length > 0) {
        const list = data.opponents.slice(0, 7);
        computedOpps = opponentsRef.current.map((existing, index) => {
          const item = list[index];
          if (!item) return existing;
          const safeHp = typeof item.hp === 'number' ? item.hp : 100;
          return {
            ...existing,
            name: item.name && item.name.trim() ? item.name.trim() : existing.name,
            hp: safeHp,
            eliminated: Boolean(item.eliminated) || safeHp === 0,
          };
        });
        opponentsRef.current = computedOpps;
        setOpponents(computedOpps);
      }

      if (data.userCurrentOpponentName && data.userCurrentOpponentName.trim()) {
        const targetLower = data.userCurrentOpponentName.trim().toLowerCase();
        const matchedOpp = computedOpps.find(
          (o) =>
            !o.eliminated &&
            (o.name.toLowerCase() === targetLower ||
              o.name.toLowerCase().includes(targetLower) ||
              targetLower.includes(o.name.toLowerCase()))
        );

        if (matchedOpp) {
          setHistory((prev) => {
            const lastEntry = prev[prev.length - 1];
            if (!lastEntry || lastEntry.opponentId !== matchedOpp.id) {
              showToast(`AI mendeteksi kamu sedang melawan ${matchedOpp.name}!`, 'info');
              return [
                ...prev,
                {
                  roundNum: prev.length + 1,
                  opponentId: matchedOpp.id,
                  timestamp: Date.now(),
                },
              ];
            }
            return prev;
          });
        }
      }
    },
    [showToast]
  );

  const analyzeScreenshot = useCallback(
    async (base64Data: string, mimeType: string) => {
      setIsAnalyzing(true);
      const maxRetries = 2;
      let delay = 900;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const res = await fetch('/api/analyze-screenshot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base64Data, mimeType }),
          });

          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            throw new Error(
              'Layanan scan screenshot AI hanya aktif saat terhubung ke server web.'
            );
          }

          if (!res.ok) {
            const errBody = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(errBody.error || `HTTP ${res.status}`);
          }

          const parsed = (await res.json()) as GeminiAnalysisResponse;
          applyDetectedData(parsed);
          setIsAnalyzing(false);
          setAiSummary({
            stage: parsed.stage ? `Stage ${parsed.stage}` : 'Terdeteksi',
            text:
              parsed.summaryIndonesian ||
              '7 slot pemain berhasil diperbarui dari tangkapan layar.',
          });
          showToast('Screenshot berhasil dianalisis oleh Gemini AI!', 'success');
          return;
        } catch (err) {
          if (attempt === maxRetries) {
            setIsAnalyzing(false);
            const msg =
              err instanceof Error && err.message
                ? err.message
                : 'Gagal menganalisis gambar. Pastikan screenshot jelas dan coba lagi.';
            showToast(msg, 'error');
            return;
          }
          await new Promise((r) => setTimeout(r, delay));
          delay *= 2;
        }
      }
    },
    [applyDetectedData, showToast]
  );

  const handleImageFile = useCallback(
    (file: File | null | undefined) => {
      if (!file || !file.type.startsWith('image/')) {
        showToast('File harus berupa gambar (PNG/JPG/WEBP).', 'warning');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = String(e.target?.result ?? '');
        setPreviewUrl(dataUrl);
        const [meta, base64Data] = dataUrl.split(',');
        const mimeMatch = meta?.match(/data:(.*?);base64/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        if (base64Data) {
          void analyzeScreenshot(base64Data, mimeType);
        }
      };
      reader.readAsDataURL(file);
    },
    [analyzeScreenshot, showToast]
  );

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            handleImageFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleImageFile]);

  const stageText = STAGE_LABELS[prediction.nextRound - 1] || `PvP ${prediction.nextRound}`;

  const renderReasonText = () => {
    switch (prediction.reasonType) {
      case 'empty':
        return "Semua lawan telah ditandai tereliminasi. Klik 'Reset Match' untuk pertandingan baru.";
      case 'final':
        return (
          <>
            Hanya tersisa{' '}
            <strong className="text-cyan-300">{prediction.reasonHighlightName}</strong> yang masih
            hidup di arena. Kamu 100% akan melawannya!
          </>
        );
      case 'pool-last':
        return (
          <>
            Semua pemain hidup lainnya sudah kamu hadapi pada siklus ini.{' '}
            <strong className="text-emerald-300">{prediction.reasonHighlightName}</strong> adalah
            satu-satunya lawan tersisa!
          </>
        );
      case 'clue-locked':
        return (
          <>
            Berdasarkan pasangan pertarungan ronde sebelumnya, sistem mengunci{' '}
            <strong className="text-amber-300">{prediction.reasonHighlightName}</strong> sebagai
            lawanmu berikutnya!
          </>
        );
      case 'mirror':
        return (
          <>
            Pada Siklus #1 slot PvP {prediction.cycleIndex}, kamu melawan{' '}
            <strong className="text-cyan-300">{prediction.reasonHighlightName}</strong>. Jika tidak
            ada pemain gugur yang menggeser bracket, urutan siklus akan berulang!
          </>
        );
      case 'clue-ready':
        return (
          <>
            Pola terbuka! Cek papan skor:{' '}
            <strong className="text-amber-300">{prediction.clueConfig?.plainQuestion}</strong> Klik
            namanya pada panel kuning di bawah untuk mengunci lawanmu 100%!
          </>
        );
      case 'opening':
        return (
          <>
            Ronde PvP 1 bersifat acak dari 7 lawan. Klik tombol{' '}
            <strong className="text-cyan-300">LAWAN</strong> pada pemain yang kamu hadapi sekarang,
            atau tempel (<kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[11px]">Ctrl+V</kbd>)
            screenshot papan skor.
          </>
        );
      case 'pool':
      default:
        return (
          <>
            Tersisa <strong className="text-cyan-300">{prediction.reasonCount} kandidat</strong> yang
            belum ditemui dalam siklus ini (peluang masing-masing ~{prediction.reasonProb}%).
          </>
        );
    }
  };

  return (
    <div className="min-h-screen pb-16">
      {/* Toast Notification Container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {toasts.map((t) => {
          const colors: Record<ToastItem['type'], string> = {
            success: 'border-emerald-500/50 bg-slate-900/95 text-emerald-300',
            error: 'border-rose-500/50 bg-slate-900/95 text-rose-300',
            info: 'border-cyan-500/50 bg-slate-900/95 text-cyan-200',
            warning: 'border-amber-500/50 bg-slate-900/95 text-amber-300',
          };
          return (
            <div
              key={t.id}
              className={`pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl backdrop-blur-md text-xs font-medium flex items-center justify-between gap-3 transition-all duration-300 ${colors[t.type]}`}
            >
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-40 glass-panel border-b border-slate-800/80 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 p-0.5 shadow-lg shadow-cyan-500/20 flex-shrink-0">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-cyan-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"
                  />
                </svg>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display font-extrabold text-base sm:text-lg tracking-wider bg-gradient-to-r from-cyan-300 via-white to-purple-400 bg-clip-text text-transparent">
                  MCGG PREDICTOR
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  AI + 100% Pola
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Magic Chess: Go Go • Tanpa Menghitung, Cukup Klik Lawan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5"
            >
              <Info className="w-4 h-4 text-amber-400" />
              <span>Cara Pola</span>
            </button>
            <button
              type="button"
              onClick={resetMatch}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Match</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* Collapsible Pattern Guide Panel */}
        {showGuide && (
          <section className="glass-panel rounded-2xl p-4 sm:p-5 border border-amber-500/30 bg-gradient-to-br from-slate-900/95 to-amber-950/20">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm">
                  ?
                </span>
                <h2 className="font-display font-bold text-sm sm:text-base text-amber-300">
                  Rahasia Algoritma Rotasi 7 Lawan MCGG
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan pola"
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                <p className="font-bold text-cyan-300">1. Siklus 7 Ronde (PvP 1 s/d PvP 7)</p>
                <ul className="list-disc list-inside space-y-1 text-slate-300">
                  <li>
                    <strong className="text-white">Ronde PvP 1 &amp; 2:</strong> Acak dari 7 lawan. Cukup
                    klik siapa lawanmu.
                  </li>
                  <li>
                    <strong className="text-emerald-400">Ronde PvP 3 (Kunci Pola):</strong> Lawanmu
                    adalah <em>&quot;Siapa yang dilawan oleh Lawan R1 saat R2&quot;</em>.
                  </li>
                  <li>
                    <strong className="text-white">Ronde PvP 4:</strong> Acak dari sisa lawan yang
                    belum ditemui.
                  </li>
                  <li>
                    <strong className="text-emerald-400">Ronde PvP 5:</strong> Lawanmu adalah{' '}
                    <em>&quot;Siapa yang dilawan oleh Lawan R1 saat R4&quot;</em>.
                  </li>
                  <li>
                    <strong className="text-emerald-400">Ronde PvP 6:</strong> Lawanmu adalah{' '}
                    <em>&quot;Siapa yang dilawan oleh Lawan R3 saat R5&quot;</em>.
                  </li>
                  <li>
                    <strong className="text-amber-300">Ronde PvP 7 (100% Pasti):</strong> Otomatis
                    mengunci 1 lawan terakhir yang belum pernah bertemu!
                  </li>
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                <p className="font-bold text-purple-300">2. Cara Pakai Super Cepat (Anti Ribet)</p>
                <ul className="list-disc list-inside space-y-1 text-slate-300">
                  <li>
                    <strong className="text-cyan-300">Pakai Screenshot:</strong> Tekan{' '}
                    <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700 text-[11px]">
                      Ctrl+V
                    </kbd>{' '}
                    atau upload gambar papan skor / board saat ronde berlangsung. AI akan membaca
                    semua nama pemain &amp; ikon pedang silang otomatis!
                  </li>
                  <li>
                    <strong className="text-white">Pakai 1-Klik Manual:</strong> Setiap selesai PvP,
                    cukup tap tombol nama lawan yang baru saja kamu hadapi.
                  </li>
                  <li>
                    <strong className="text-rose-400">Pemain Gugur:</strong> Jika ada musuh
                    tereliminasi, klik ikon eliminasi pada namanya agar rotasi langsung menyesuaikan
                    Top 4 / Top 3!
                  </li>
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* HERO SECTION: PREDIKSI LAWAN BERIKUTNYA */}
        <section className="relative overflow-hidden rounded-3xl glass-panel border-2 border-cyan-500/40 animate-pulse-glow p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-display font-bold tracking-wider bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30">
                  RONDE {stageText.toUpperCase()}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  {prediction.confidenceText}
                </span>
              </div>

              <p className="text-xs sm:text-sm uppercase tracking-widest text-slate-400 font-semibold pt-1">
                Prediksi Lawan Berikutnya
              </p>

              {/* Main Predicted Opponent Display */}
              <div className="flex flex-wrap items-center gap-3">
                {prediction.lockedOpponent ? (
                  <>
                    <h2 className="font-display font-black text-2xl sm:text-4xl tracking-wide bg-gradient-to-r from-emerald-300 via-cyan-200 to-amber-300 bg-clip-text text-transparent">
                      {prediction.lockedOpponent.name}
                    </h2>
                    <span className="px-3.5 py-1.5 rounded-xl font-display font-extrabold text-sm sm:text-base bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 shadow-lg shadow-emerald-500/10">
                      {prediction.probabilityLabel}
                    </span>
                  </>
                ) : prediction.candidates.length > 0 ? (
                  <>
                    <h2 className="font-display font-black text-xl sm:text-3xl tracking-wide text-white">
                      {prediction.candidates
                        .map((c) => c.name)
                        .slice(0, 2)
                        .join(' / ')}
                      {prediction.candidates.length > 2
                        ? ` (+${prediction.candidates.length - 2})`
                        : ''}
                    </h2>
                    <span className="px-3 py-1 rounded-xl font-display font-extrabold text-xs sm:text-sm bg-slate-800 text-cyan-300 border border-cyan-500/30">
                      {prediction.probabilityLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <h2 className="font-display font-black text-2xl sm:text-4xl tracking-wide text-white">
                      Match Selesai
                    </h2>
                    <span className="px-3 py-1 rounded-xl font-display font-extrabold text-sm sm:text-base bg-slate-800 text-cyan-300 border border-cyan-500/30">
                      -
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs sm:text-sm text-slate-300 bg-slate-950/60 border border-slate-800/90 rounded-xl p-3 leading-relaxed">
                {renderReasonText()}
              </p>
            </div>

            {/* Secondary / Top Candidates Card */}
            <div className="w-full md:w-72 bg-slate-950/75 rounded-2xl p-3.5 border border-slate-800 flex flex-col justify-between space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-400 uppercase tracking-wider">
                  Kandidat Aktif
                </span>
                <span className="text-emerald-400 font-semibold">{aliveCount} / 7 Hidup</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                {prediction.candidates.length === 0 ? (
                  <span className="text-xs text-slate-500">Tidak ada kandidat aktif</span>
                ) : (
                  prediction.candidates.map((cand) => {
                    const isLocked =
                      prediction.lockedOpponent && prediction.lockedOpponent.id === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => recordFacedOpponent(cand.id)}
                        title={`Klik jika baru saja melawan ${cand.name}`}
                        className={
                          isLocked
                            ? 'px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/25 text-emerald-300 border border-emerald-400/50 hover:bg-emerald-500/40 transition flex items-center gap-1'
                            : 'px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-900 text-cyan-200 border border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-500/20 transition'
                        }
                      >
                        {isLocked ? `🎯 ${cand.name}` : cand.name}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* INTERACTIVE HELPER PROMPT (For Round 3, 5, 6 Pattern Clues) */}
          {prediction.clueConfig && (
            <div className="mt-4 pt-4 border-t border-slate-800/90">
              <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-purple-500/15 to-cyan-500/15 border border-amber-400/40 p-3.5 sm:p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-amber-400 animate-ping" />
                      <span className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                        Kunci 100% Akurat Ronde Ini!
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white mt-1">
                      {prediction.clueConfig.questionPrefix}
                      <span className="text-cyan-300 underline decoration-cyan-500/50">
                        {prediction.clueConfig.questionHighlight}
                      </span>
                      {prediction.clueConfig.questionSuffix}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Cek ikon pedang silang di papan skor atau upload screenshot — sistem otomatis
                      mengunci lawanmu!
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {prediction.clueConfig.choices.map((choice) => {
                      const isSelected =
                        clueLocks[prediction.clueConfig!.targetRound] === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() =>
                            lockClueChoice(prediction.clueConfig!.targetRound, choice.id)
                          }
                          className={
                            isSelected
                              ? 'px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30 transition'
                              : 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900/90 hover:bg-amber-500/25 text-amber-200 border border-amber-500/40 transition'
                          }
                        >
                          {choice.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* TWO COLUMN GRID: LEFT = 1-CLICK OPPONENT TRACKER | RIGHT = AI SCREENSHOT DETECTOR */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT COLUMN (7 cols): 1-CLICK OPPONENT ACTION BOARD */}
          <section className="lg:col-span-7 glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-base sm:text-lg text-white flex items-center gap-2">
                  <span className="w-2 h-6 rounded-full bg-cyan-400" />
                  Daftar 7 Lawan (Klik Yang Dihadapi)
                </h3>
                <p className="text-xs text-slate-400">
                  Tap <strong className="text-cyan-300">LAWAN</strong> saat bertemu di ronde ini •
                  Tap <strong className="text-slate-200">Nama</strong> untuk edit
                </p>
              </div>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={undoLastRound}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700 transition flex items-center gap-1"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Ronde
              </button>
            </div>

            {/* 7 Opponent Cards List */}
            <div className="space-y-2.5">
              {opponents.map((opp, idx) => {
                const isPredicted =
                  prediction.lockedOpponent && prediction.lockedOpponent.id === opp.id;
                const isCandidate = prediction.candidates.some((c) => c.id === opp.id);
                const alreadyFaced = facedSet.has(opp.id);

                return (
                  <div
                    key={opp.id}
                    className={`flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-2xl border transition ${
                      opp.eliminated
                        ? 'bg-slate-950/40 border-slate-900 opacity-55'
                        : isPredicted
                          ? 'bg-gradient-to-r from-emerald-950/60 via-slate-900 to-cyan-950/50 border-emerald-400/60 shadow-md shadow-emerald-500/10'
                          : isCandidate
                            ? 'bg-slate-900/85 border-slate-700/90 hover:border-cyan-500/50'
                            : 'bg-slate-950/75 border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl flex items-center justify-center font-display font-bold text-xs flex-shrink-0 ${
                          opp.eliminated
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : isPredicted
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        #{idx + 1}
                      </span>

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={opp.name}
                          disabled={opp.eliminated}
                          aria-label={`Nama Lawan ${idx + 1}`}
                          onChange={(e) => updateOpponentName(opp.id, e.target.value)}
                          onBlur={() => normalizeOpponentNameOnBlur(opp.id)}
                          className={`w-full bg-transparent text-sm font-bold focus:outline-none focus:bg-slate-800/90 focus:px-2 focus:py-0.5 rounded-lg transition truncate ${
                            opp.eliminated ? 'line-through text-slate-500' : 'text-white'
                          }`}
                        />
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {opp.eliminated ? (
                            <span className="text-[10px] font-bold uppercase text-rose-400">
                              Tereliminasi
                            </span>
                          ) : isPredicted ? (
                            <span className="text-[10px] font-extrabold uppercase text-emerald-400">
                              🎯 Target Prediksi 100%
                            </span>
                          ) : alreadyFaced ? (
                            <span className="text-[10px] font-medium text-slate-400">
                              ✓ Sudah dilawan siklus ini
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-cyan-400">
                              • Belum dilawan (Kandidat)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={opp.eliminated}
                        onClick={() => recordFacedOpponent(opp.id)}
                        className={
                          opp.eliminated
                            ? 'px-3 py-2 rounded-xl text-xs font-bold bg-slate-800/40 text-slate-600 cursor-not-allowed'
                            : isPredicted
                              ? 'px-3.5 py-2 rounded-xl text-xs font-display font-extrabold bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 shadow-md shadow-emerald-500/20 active:scale-95 transition'
                              : 'px-3.5 py-2 rounded-xl text-xs font-display font-bold bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 border border-cyan-500/40 active:scale-95 transition'
                        }
                      >
                        LAWAN
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleEliminated(opp.id)}
                        title={
                          opp.eliminated
                            ? 'Hidupkan kembali pemain'
                            : 'Tandai pemain tereliminasi/mati'
                        }
                        aria-label={
                          opp.eliminated
                            ? `Aktifkan kembali ${opp.name}`
                            : `Tandai ${opp.name} tereliminasi`
                        }
                        className={
                          opp.eliminated
                            ? 'p-2 rounded-xl bg-rose-500/25 text-rose-300 border border-rose-500/40 hover:bg-rose-500/35 transition'
                            : 'p-2 rounded-xl bg-slate-800/90 text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 border border-slate-700 transition'
                        }
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT COLUMN (5 cols): GEMINI VISION SCREENSHOT DETECTOR */}
          <section className="lg:col-span-5 glass-panel rounded-3xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base sm:text-lg text-white flex items-center gap-2">
                  <span className="w-2 h-6 rounded-full bg-purple-500" />
                  Deteksi Screenshot AI
                </h3>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Gemini Vision
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Upload tangkapan layar papan skor / daftar pemain kanan layar MCGG, atau tekan{' '}
                <kbd className="px-1.5 py-0.5 bg-slate-800 text-slate-200 rounded border border-slate-700">
                  Ctrl+V
                </kbd>{' '}
                langsung di halaman ini. AI otomatis mengisi 7 nama, status hidup/eliminasi, dan
                ronde!
              </p>

              <label
                htmlFor="screenshot-input"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleImageFile(e.dataTransfer.files?.[0]);
                }}
                className={`group relative flex flex-col items-center justify-center w-full min-h-[175px] rounded-2xl border-2 border-dashed transition cursor-pointer p-4 text-center overflow-hidden ${
                  isDragging
                    ? 'border-cyan-400 bg-slate-900/90'
                    : 'border-slate-700 hover:border-cyan-400 bg-slate-950/60 hover:bg-slate-900/80'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="screenshot-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageFile(e.target.files?.[0])}
                  className="hidden"
                />

                {!previewUrl ? (
                  <div className="space-y-2.5 pointer-events-none">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/30 flex items-center justify-center group-hover:scale-105 transition">
                      <ImageIcon className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-200 group-hover:text-cyan-300 transition">
                        Pilih Screenshot / Paste (Ctrl+V)
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Mendukung JPG, PNG, WEBP dari HP atau Emulator PC
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-full h-full flex flex-col items-center">
                    <img
                      src={previewUrl}
                      alt="Preview Screenshot MCGG"
                      className="max-h-44 w-auto rounded-xl object-contain border border-slate-700 shadow-lg"
                    />
                    <span className="mt-2 text-[11px] text-cyan-300 font-medium">
                      Klik untuk ganti gambar lain
                    </span>
                  </div>
                )}

                {isAnalyzing && (
                  <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 z-10">
                    <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin mb-3" />
                    <p className="text-xs font-display font-bold text-cyan-300 tracking-wide animate-pulse">
                      MENGANALISIS PAPAN SKOR...
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Mengekstrak 7 nama pemain, HP, ronde &amp; pedang silang
                    </p>
                  </div>
                )}
              </label>

              {aiSummary && (
                <div className="rounded-2xl bg-slate-950/80 border border-emerald-500/30 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      Hasil Scan AI Diterapkan
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[11px]">
                      {aiSummary.stage}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{aiSummary.text}</p>
                </div>
              )}
            </div>

            {/* Quick Stage / Cycle Indicators */}
            <div className="pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">
                  Sinkronisasi Manual Ronde PvP:
                </span>
                <span className="text-[11px] font-bold text-purple-300">
                  Siklus #{prediction.cycleNumber} (PvP {prediction.cycleIndex}/7)
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((i) => {
                  const isDone = i < prediction.cycleIndex;
                  const isCurrent = i === prediction.cycleIndex;
                  const isAutoLockRound = i === 3 || i === 5 || i === 6 || i === 7;
                  return (
                    <div
                      key={i}
                      title={
                        isAutoLockRound
                          ? `Ronde PvP ${i} (Kunci Pola 100%)`
                          : `Ronde PvP ${i}`
                      }
                      className={`py-1.5 rounded-lg text-center text-[11px] font-display font-bold border ${
                        isCurrent
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-sm shadow-cyan-500/40'
                          : isDone
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : isAutoLockRound
                              ? 'bg-purple-500/10 text-purple-300 border-purple-500/30'
                              : 'bg-slate-900/80 text-slate-500 border-slate-800'
                      }`}
                    >
                      R{i}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* BOTTOM SECTION: VISUAL MATCH HISTORY TIMELINE */}
        <section className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <span className="w-2 h-5 rounded-full bg-emerald-400" />
              Riwayat Pertandingan PvP
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              {history.length} Ronde Tercatat
            </span>
          </div>

          <div
            ref={timelineRef}
            className="flex items-stretch gap-2.5 overflow-x-auto pb-2"
          >
            {history.length === 0 ? (
              <div className="w-full py-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-2xl">
                Belum ada riwayat ronde. Klik tombol{' '}
                <strong className="text-cyan-400">LAWAN</strong> pada pemain yang kamu hadapi di
                Ronde 1 untuk memulai prediksi!
              </div>
            ) : (
              history.map((entry) => {
                const opp = opponents.find((o) => o.id === entry.opponentId);
                const stageName =
                  STAGE_LABELS[entry.roundNum - 1] || `PvP ${entry.roundNum}`;
                return (
                  <div
                    key={entry.roundNum}
                    className="flex-shrink-0 min-w-[135px] rounded-2xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-display font-bold uppercase text-cyan-400">
                        {stageName}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        #{entry.opponentId + 1}
                      </span>
                    </div>
                    <p
                      className="text-xs font-bold text-white truncate"
                      title={opp ? opp.name : 'Unknown'}
                    >
                      {opp ? opp.name : 'Unknown'}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      <OfflineIndicator />
    </div>
  );
}
