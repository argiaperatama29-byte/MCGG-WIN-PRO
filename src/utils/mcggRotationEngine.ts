export interface McggOpponent {
  id: number;
  name: string;
  hp: number;
  eliminated: boolean;
}

export interface McggRoundEntry {
  roundNum: number;
  opponentId: number;
  timestamp: number;
}

export interface ClueConfig {
  targetRound: number;
  anchorName: string;
  prevRoundLabel: string;
  plainQuestion: string;
  questionPrefix: string;
  questionHighlight: string;
  questionSuffix: string;
  choices: McggOpponent[];
}

export interface RotationPrediction {
  nextRound: number;
  cycleIndex: number;
  cycleNumber: number;
  facedInCurrentCycleIds: number[];
  lockedOpponent: McggOpponent | null;
  lockType: 'final' | 'pool' | 'clue' | 'mirror' | 'none';
  candidates: McggOpponent[];
  confidenceText: string;
  probabilityLabel: string;
  reasonType:
    | 'empty'
    | 'final'
    | 'pool-last'
    | 'clue-locked'
    | 'mirror'
    | 'clue-ready'
    | 'opening'
    | 'pool';
  reasonHighlightName?: string;
  reasonCount?: number;
  reasonProb?: string;
  clueConfig: ClueConfig | null;
}

export const STAGE_LABELS = [
  'I-2 (PvP 1)',
  'I-3 (PvP 2)',
  'I-4 (PvP 3)',
  'II-1 (PvP 4)',
  'II-2 (PvP 5)',
  'II-4 (PvP 6)',
  'II-5 (PvP 7)',
  'III-1 (PvP 8)',
  'III-2 (PvP 9)',
  'III-4 (PvP 10)',
  'III-5 (PvP 11)',
  'IV-1 (PvP 12)',
  'IV-2 (PvP 13)',
  'IV-4 (PvP 14)',
  'IV-5 (PvP 15)',
];

export function createInitialOpponents(): McggOpponent[] {
  return Array.from({ length: 7 }, (_, i) => ({
    id: i,
    name: `Lawan ${i + 1}`,
    hp: 100,
    eliminated: false,
  }));
}

function buildClueConfig(
  nextRound: number,
  cycleIndex: number,
  unvisitedAlive: McggOpponent[],
  opponents: McggOpponent[],
  history: McggRoundEntry[]
): ClueConfig | null {
  const cycleBase = Math.floor((nextRound - 1) / 7) * 7;

  // R3 butuh tahu siapa yang dilawan oleh [Lawan R1] saat [R2]
  if (cycleIndex === 3 && history[cycleBase + 0] && history[cycleBase + 1]) {
    const r1Opp = opponents[history[cycleBase + 0].opponentId];
    if (r1Opp && !r1Opp.eliminated) {
      const possibleChoices = unvisitedAlive.filter((o) => o.id !== r1Opp.id);
      return {
        targetRound: nextRound,
        anchorName: r1Opp.name,
        prevRoundLabel: `PvP ${cycleBase + 2}`,
        plainQuestion: `Siapa yang dilawan oleh ${r1Opp.name} saat PvP ${cycleBase + 2}?`,
        questionPrefix: 'Siapa yang dilawan oleh ',
        questionHighlight: r1Opp.name,
        questionSuffix: ' pada ronde sebelumnya?',
        choices: possibleChoices.length > 0 ? possibleChoices : unvisitedAlive,
      };
    }
  }

  // R5 butuh tahu siapa yang dilawan oleh [Lawan R1] saat [R4]
  if (cycleIndex === 5 && history[cycleBase + 0] && history[cycleBase + 3]) {
    const r1Opp = opponents[history[cycleBase + 0].opponentId];
    if (r1Opp && !r1Opp.eliminated) {
      const possibleChoices = unvisitedAlive.filter((o) => o.id !== r1Opp.id);
      return {
        targetRound: nextRound,
        anchorName: r1Opp.name,
        prevRoundLabel: `PvP ${cycleBase + 4}`,
        plainQuestion: `Siapa yang dilawan oleh ${r1Opp.name} saat PvP ${cycleBase + 4}?`,
        questionPrefix: 'Siapa yang dilawan oleh ',
        questionHighlight: r1Opp.name,
        questionSuffix: ' pada ronde barusan?',
        choices: possibleChoices.length > 0 ? possibleChoices : unvisitedAlive,
      };
    }
  }

  // R6 butuh tahu siapa yang dilawan oleh [Lawan R3] saat [R5]
  if (cycleIndex === 6 && history[cycleBase + 2] && history[cycleBase + 4]) {
    const r3Opp = opponents[history[cycleBase + 2].opponentId];
    if (r3Opp && !r3Opp.eliminated) {
      const possibleChoices = unvisitedAlive.filter((o) => o.id !== r3Opp.id);
      return {
        targetRound: nextRound,
        anchorName: r3Opp.name,
        prevRoundLabel: `PvP ${cycleBase + 5}`,
        plainQuestion: `Siapa yang dilawan oleh ${r3Opp.name} saat PvP ${cycleBase + 5}?`,
        questionPrefix: 'Siapa yang dilawan oleh ',
        questionHighlight: r3Opp.name,
        questionSuffix: ' pada ronde barusan?',
        choices: possibleChoices.length > 0 ? possibleChoices : unvisitedAlive,
      };
    }
  }

  return null;
}

/**
 * Menghitung himpunan lawan yang sudah dihadapi pada siklus aktif saat ini,
 * menyesuaikan otomatis ketika ada pemain yang tereliminasi sebelum ronde ke-7.
 */
function computeCurrentCycleFacedIds(
  history: McggRoundEntry[],
  aliveOpponents: McggOpponent[]
): Set<number> {
  const aliveIds = new Set(aliveOpponents.map((o) => o.id));
  const cycleSet = new Set<number>();

  for (const entry of history) {
    if (!aliveIds.has(entry.opponentId)) {
      continue;
    }
    if (cycleSet.has(entry.opponentId)) {
      cycleSet.clear();
    }
    cycleSet.add(entry.opponentId);

    // Jika semua pemain hidup sudah masuk siklus ini, mulai siklus baru pada ronde berikutnya
    if (cycleSet.size >= aliveIds.size) {
      cycleSet.clear();
    }
  }

  return cycleSet;
}

export function calculateMcggPrediction(
  opponents: McggOpponent[],
  history: McggRoundEntry[],
  clueLocks: Record<number, number>
): RotationPrediction {
  const nextRound = history.length + 1;
  const cycleIndex = ((nextRound - 1) % 7) + 1;
  const cycleNumber = Math.floor((nextRound - 1) / 7) + 1;

  const aliveOpponents = opponents.filter((o) => !o.eliminated);
  const lastFacedId = history.length > 0 ? history[history.length - 1].opponentId : -1;

  if (aliveOpponents.length === 0) {
    return {
      nextRound,
      cycleIndex,
      cycleNumber,
      facedInCurrentCycleIds: [],
      lockedOpponent: null,
      lockType: 'none',
      candidates: [],
      confidenceText: 'MATCH SELESAI',
      probabilityLabel: '0%',
      reasonType: 'empty',
      clueConfig: null,
    };
  }

  if (aliveOpponents.length === 1) {
    const lastOne = aliveOpponents[0];
    return {
      nextRound,
      cycleIndex,
      cycleNumber,
      facedInCurrentCycleIds: [],
      lockedOpponent: lastOne,
      lockType: 'final',
      candidates: [lastOne],
      confidenceText: '100% TERKUNCI (FINAL 1v1)',
      probabilityLabel: '100% PASTI',
      reasonType: 'final',
      reasonHighlightName: lastOne.name,
      clueConfig: null,
    };
  }

  const facedInCurrentCycle = computeCurrentCycleFacedIds(history, aliveOpponents);
  const facedInCurrentCycleIds = Array.from(facedInCurrentCycle);

  let unvisitedAlive = aliveOpponents.filter((o) => !facedInCurrentCycle.has(o.id));

  // Cegah pengulangan lawan berturut-turut saat >= 2 pemain hidup jika pool baru saja reset
  if (unvisitedAlive.length > 1 && lastFacedId !== -1 && facedInCurrentCycle.size === 0) {
    const withoutImmediateRepeat = unvisitedAlive.filter((o) => o.id !== lastFacedId);
    if (withoutImmediateRepeat.length > 0) {
      unvisitedAlive = withoutImmediateRepeat;
    }
  }

  if (unvisitedAlive.length === 0) {
    unvisitedAlive = aliveOpponents.filter((o) => o.id !== lastFacedId);
    if (unvisitedAlive.length === 0) unvisitedAlive = [...aliveOpponents];
  }

  if (unvisitedAlive.length === 1) {
    const certain = unvisitedAlive[0];
    return {
      nextRound,
      cycleIndex,
      cycleNumber,
      facedInCurrentCycleIds,
      lockedOpponent: certain,
      lockType: 'pool',
      candidates: [certain],
      confidenceText: '100% TERKUNCI (SISA POOL)',
      probabilityLabel: '100% PASTI',
      reasonType: 'pool-last',
      reasonHighlightName: certain.name,
      clueConfig: null,
    };
  }

  if (clueLocks[nextRound] !== undefined) {
    const lockedId = clueLocks[nextRound];
    const lockedOpp = opponents.find((o) => o.id === lockedId && !o.eliminated);
    if (lockedOpp && lockedOpp.id !== lastFacedId) {
      return {
        nextRound,
        cycleIndex,
        cycleNumber,
        facedInCurrentCycleIds,
        lockedOpponent: lockedOpp,
        lockType: 'clue',
        candidates: [lockedOpp],
        confidenceText: '100% TERKUNCI (POLA ROTASI)',
        probabilityLabel: '100% PASTI',
        reasonType: 'clue-locked',
        reasonHighlightName: lockedOpp.name,
        clueConfig:
          aliveOpponents.length === 7
            ? buildClueConfig(nextRound, cycleIndex, unvisitedAlive, opponents, history)
            : null,
      };
    }
  }

  // Pengulangan siklus penuh hanya akurat jika seluruh 7 lawan masih hidup dan bukan back-to-back
  if (cycleNumber >= 2 && aliveOpponents.length === 7) {
    const sameSlotPrevCycle = history[cycleIndex - 1];
    if (sameSlotPrevCycle) {
      const mirroredOpp = opponents.find((o) => o.id === sameSlotPrevCycle.opponentId);
      if (
        mirroredOpp &&
        !mirroredOpp.eliminated &&
        mirroredOpp.id !== lastFacedId &&
        unvisitedAlive.some((u) => u.id === mirroredOpp.id)
      ) {
        return {
          nextRound,
          cycleIndex,
          cycleNumber,
          facedInCurrentCycleIds,
          lockedOpponent: mirroredOpp,
          lockType: 'mirror',
          candidates: unvisitedAlive,
          confidenceText: '95% ROTASI SIKLUS BERULANG',
          probabilityLabel: '95% POLA',
          reasonType: 'mirror',
          reasonHighlightName: mirroredOpp.name,
          clueConfig: null,
        };
      }
    }
  }

  const clueConfig =
    aliveOpponents.length === 7
      ? buildClueConfig(nextRound, cycleIndex, unvisitedAlive, opponents, history)
      : null;
  const probEach = (100 / unvisitedAlive.length).toFixed(0);

  if (clueConfig) {
    return {
      nextRound,
      cycleIndex,
      cycleNumber,
      facedInCurrentCycleIds,
      lockedOpponent: null,
      lockType: 'none',
      candidates: unvisitedAlive,
      confidenceText: `SIAP KUNCI 100% (RONDE PvP ${cycleIndex})`,
      probabilityLabel: `${probEach}% / Kandidat`,
      reasonType: 'clue-ready',
      clueConfig,
    };
  }

  if (cycleIndex === 1 && history.length === 0) {
    return {
      nextRound,
      cycleIndex,
      cycleNumber,
      facedInCurrentCycleIds,
      lockedOpponent: null,
      lockType: 'none',
      candidates: unvisitedAlive,
      confidenceText: 'FASE PEMBUKA (ACAK)',
      probabilityLabel: `${probEach}% / Kandidat`,
      reasonType: 'opening',
      clueConfig: null,
    };
  }

  return {
    nextRound,
    cycleIndex,
    cycleNumber,
    facedInCurrentCycleIds,
    lockedOpponent: null,
    lockType: 'none',
    candidates: unvisitedAlive,
    confidenceText: `POOL TERSISA (${unvisitedAlive.length} LAWAN)`,
    probabilityLabel: `${probEach}% / Kandidat`,
    reasonType: 'pool',
    reasonCount: unvisitedAlive.length,
    reasonProb: probEach,
    clueConfig: null,
  };
}
