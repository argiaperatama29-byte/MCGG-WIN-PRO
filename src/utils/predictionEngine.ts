import {
  CARRY_POSITION_LABELS,
  DuelRecord,
  MCGG_SYNERGIES,
  OpponentSlot,
  SynergyInfo,
} from '../data/mcggData';

export type PredictionStatus = 'guaranteed' | 'candidate' | 'cooldown' | 'eliminated';
export type ThreatLevel = 'Tinggi' | 'Waspada' | 'Aman' | 'Gugur';

export interface OpponentPrediction {
  opponent: OpponentSlot;
  probability: number; // 0 to 100
  status: PredictionStatus;
  roundsSinceFought: number | null;
  headToHead: {
    total: number;
    wins: number;
    losses: number;
    draws: number;
    lastOutcome: 'win' | 'loss' | 'draw' | null;
  };
  threatLevel: ThreatLevel;
  threatScore: number;
}

export interface LobbyPredictionSummary {
  predictions: OpponentPrediction[];
  topCandidates: OpponentPrediction[];
  cooldownCount: number;
  aliveCount: number;
  ghostActive: boolean;
  cycleWindow: number;
  stageLabel: string;
}

export function getStageLabel(round: number): string {
  if (round <= 3) return `I-${round + 1}`;
  const adj = round - 4;
  const stage = Math.floor(adj / 4) + 2;
  const sub = (adj % 4) + 1;
  const roman = stage === 2 ? 'II' : stage === 3 ? 'III' : stage === 4 ? 'IV' : stage === 5 ? 'V' : `${stage}`;
  return `${roman}-${sub}`;
}

export function computeLobbyPredictions(
  opponents: OpponentSlot[],
  duels: DuelRecord[],
  currentRound: number
): LobbyPredictionSummary {
  const aliveOpponents = opponents.filter((o) => o.isAlive && o.hp > 0);
  const aliveIds = new Set(aliveOpponents.map((o) => o.id));
  const aliveCount = aliveOpponents.length;

  // When total remaining players (You + aliveOpponents) is odd, 1 player fights a Ghost Clone
  // Total = 1 + aliveCount. Total is odd when aliveCount is even (e.g. 6, 4, 2).
  const ghostActive = aliveCount > 1 && aliveCount % 2 === 0;

  // Standard Auto-Battler / MCGG pool cooldown adapts to number of living opponents
  // With 7 alive -> cannot repeat last 4 fought (3 candidates)
  // With 6 alive -> cannot repeat last 3 fought (3 candidates)
  // With 5 alive -> cannot repeat last 3 fought (2 candidates)
  // With 4 alive -> cannot repeat last 2 fought (2 candidates)
  // With 3 alive -> cannot repeat last 1 fought (2 candidates)
  // With 2 alive -> cannot repeat last 1 fought (1 guaranteed, unless pool reset)
  // With 1 alive -> 0 cooldown (1 guaranteed)
  let cycleWindow = 0;
  if (aliveCount >= 7) cycleWindow = 4;
  else if (aliveCount === 6) cycleWindow = 3;
  else if (aliveCount === 5) cycleWindow = 3;
  else if (aliveCount === 4) cycleWindow = 2;
  else if (aliveCount === 3) cycleWindow = 1;
  else if (aliveCount === 2) cycleWindow = 1;
  else cycleWindow = 0;

  // Determine most recent elimination round to respect pool reset behavior
  const lastElimRound = opponents.reduce((maxR, o) => {
    if (!o.isAlive && o.eliminatedAtRound !== null) {
      return Math.max(maxR, o.eliminatedAtRound);
    }
    return maxR;
  }, 0);

  // Ordered PvP duels (newest first)
  const orderedDuels = [...duels].sort((a, b) => b.round - a.round);

  // Build cooldown set of alive opponents recently fought
  const cooldownIds = new Set<string>();
  const effectiveDuels =
    lastElimRound > 0
      ? orderedDuels.filter((d) => d.round >= lastElimRound)
      : orderedDuels;

  // Always avoid immediate back-to-back if aliveCount >= 2 and we have a last fight
  const sourceDuels = effectiveDuels.length > 0 ? effectiveDuels : orderedDuels.slice(0, 1);

  for (const duel of sourceDuels) {
    if (cooldownIds.size >= cycleWindow) break;
    if (aliveIds.has(duel.opponentId)) {
      cooldownIds.add(duel.opponentId);
    }
  }

  // Fallback: if all alive opponents ended up on cooldown (edge case), free the oldest one
  let candidates = aliveOpponents.filter((o) => !cooldownIds.has(o.id));
  if (candidates.length === 0 && aliveOpponents.length > 0) {
    candidates = [...aliveOpponents];
    cooldownIds.clear();
  }

  const candidateIds = new Set(candidates.map((c) => c.id));

  // Compute subtle recency weighting among eligible candidates
  const candidateWeights = new Map<string, number>();
  let totalWeight = 0;

  for (const cand of candidates) {
    const lastDuel = orderedDuels.find((d) => d.opponentId === cand.id);
    const roundsSince = lastDuel ? Math.max(1, currentRound - lastDuel.round) : currentRound + 2;
    // Slight realistic edge to opponents not faced for longer, rounded cleanly
    const weight = 1 + Math.min(0.25, roundsSince * 0.03);
    candidateWeights.set(cand.id, weight);
    totalWeight += weight;
  }

  const predictions: OpponentPrediction[] = opponents.map((opp) => {
    const oppDuels = orderedDuels.filter((d) => d.opponentId === opp.id);
    const wins = oppDuels.filter((d) => d.outcome === 'win').length;
    const losses = oppDuels.filter((d) => d.outcome === 'loss').length;
    const draws = oppDuels.filter((d) => d.outcome === 'draw').length;
    const lastDuel = oppDuels[0] ?? null;
    const roundsSinceFought = lastDuel ? Math.max(1, currentRound - lastDuel.round) : null;

    if (!opp.isAlive || opp.hp <= 0) {
      return {
        opponent: opp,
        probability: 0,
        status: 'eliminated',
        roundsSinceFought,
        headToHead: {
          total: oppDuels.length,
          wins,
          losses,
          draws,
          lastOutcome: lastDuel ? lastDuel.outcome : null,
        },
        threatLevel: 'Gugur',
        threatScore: 0,
      };
    }

    let status: PredictionStatus = 'cooldown';
    let probability = 0;

    if (candidateIds.has(opp.id)) {
      if (candidates.length === 1) {
        status = 'guaranteed';
        probability = 100;
      } else {
        status = 'candidate';
        const w = candidateWeights.get(opp.id) ?? 1;
        probability = Math.round((w / totalWeight) * 100);
      }
    }

    // Threat score based on win streak, HP, level, and H2H losses against them
    const rawThreat =
      opp.winStreak * 10 +
      opp.level * 5 +
      (opp.hp > 60 ? 15 : opp.hp > 30 ? 8 : 2) +
      losses * 12 -
      wins * 6;
    const threatScore = Math.max(5, Math.min(100, rawThreat));
    const threatLevel: ThreatLevel =
      threatScore >= 62 ? 'Tinggi' : threatScore >= 38 ? 'Waspada' : 'Aman';

    return {
      opponent: opp,
      probability,
      status,
      roundsSinceFought,
      headToHead: {
        total: oppDuels.length,
        wins,
        losses,
        draws,
        lastOutcome: lastDuel ? lastDuel.outcome : null,
      },
      threatLevel,
      threatScore,
    };
  });

  // Normalize rounding sum to exactly 100% across candidates
  const activeCands = predictions.filter((p) => p.status === 'candidate' || p.status === 'guaranteed');
  if (activeCands.length > 0) {
    const sum = activeCands.reduce((acc, p) => acc + p.probability, 0);
    if (sum !== 100) {
      activeCands[0].probability += 100 - sum;
    }
  }

  // Sort predictions: Guaranteed -> Candidate (highest prob, then threat) -> Cooldown -> Eliminated
  const statusRank: Record<PredictionStatus, number> = {
    guaranteed: 0,
    candidate: 1,
    cooldown: 2,
    eliminated: 3,
  };

  predictions.sort((a, b) => {
    if (statusRank[a.status] !== statusRank[b.status]) {
      return statusRank[a.status] - statusRank[b.status];
    }
    if (b.probability !== a.probability) return b.probability - a.probability;
    return b.threatScore - a.threatScore;
  });

  const topCandidates = predictions.filter(
    (p) => p.status === 'guaranteed' || p.status === 'candidate'
  );

  return {
    predictions,
    topCandidates,
    cooldownCount: cooldownIds.size,
    aliveCount,
    ghostActive,
    cycleWindow,
    stageLabel: getStageLabel(currentRound),
  };
}

export interface TacticalAdvice {
  headline: string;
  positioningAction: string;
  itemCounters: string[];
  synergyDetails: SynergyInfo[];
  recommendedCoords: Array<{ row: number; col: number; role: 'Tank' | 'Carry' | 'Bait' }>;
  enemyCarryCoord: { row: number; col: number };
}

export function generateCounterAdvice(opponent: OpponentSlot | undefined): TacticalAdvice {
  if (!opponent) {
    return {
      headline: 'Lobby Selesai atau Belum Ada Target',
      positioningAction: 'Catat minimal 1 duel atau tambahkan lawan aktif untuk melihat saran posisi.',
      itemCounters: ['Dominance Ice', 'Winter Crown', 'Immortality'],
      synergyDetails: [],
      recommendedCoords: [
        { row: 0, col: 3, role: 'Tank' },
        { row: 3, col: 1, role: 'Carry' },
      ],
      enemyCarryCoord: { row: 0, col: 5 },
    };
  }

  const matchedSynergies = MCGG_SYNERGIES.filter((s) => opponent.synergies.includes(s.id));
  const styles = new Set(matchedSynergies.map((s) => s.style));
  const itemCounters = Array.from(
    new Set(matchedSynergies.flatMap((s) => s.recommendedItems))
  ).slice(0, 4);

  if (itemCounters.length === 0) {
    itemCounters.push('Dominance Ice', 'Immortality', 'Winter Crown');
  }

  // Map enemy carry position onto a 4x7 opponent top grid (rows 0..3, cols 0..6)
  let enemyCarryCoord = { row: 0, col: 5 };
  let recommendedCoords: Array<{ row: number; col: number; role: 'Tank' | 'Carry' | 'Bait' }> = [];
  let positioningAction = '';

  if (opponent.carryPosition === 'assassin-flank' || styles.has('assassin-jump')) {
    enemyCarryCoord = { row: 0, col: 6 };
    positioningAction =
      'Musuh mengandalkan Assassin/Swordsman yang melompat ke baris paling belakang. Tarik Carry Anda ke baris 2–3 tengah, dan letakkan 1 Tank tebal di baris paling belakang sebagai umpan.';
    recommendedCoords = [
      { row: 0, col: 3, role: 'Tank' },
      { row: 2, col: 3, role: 'Carry' },
      { row: 3, col: 1, role: 'Bait' },
      { row: 3, col: 5, role: 'Tank' },
    ];
  } else if (styles.has('burst-magic') || opponent.carryPosition === 'clumped') {
    enemyCarryCoord =
      opponent.carryPosition === 'back-left' ? { row: 0, col: 1 } : { row: 0, col: 3 };
    positioningAction =
      'Waspadai skill AoE Magic & CC area. Sebar unit di sisi berlawanan (jarak minimal 2 petak antar Carry) agar tidak terkena freeze/stun bersamaan.';
    recommendedCoords = [
      { row: 0, col: 1, role: 'Tank' },
      { row: 0, col: 5, role: 'Tank' },
      { row: 3, col: 0, role: 'Carry' },
      { row: 3, col: 6, role: 'Bait' },
    ];
  } else if (opponent.carryPosition === 'back-left') {
    enemyCarryCoord = { row: 0, col: 1 };
    positioningAction = `Carry utama berada di ${CARRY_POSITION_LABELS['back-left']}. Sejajarkan Tank utama Anda di sisi kiri (kolom 1–2) untuk memblokir tembakan, dan tempatkan Assassin/Burst di kolom 1–2 agar langsung menembus Carry.`;
    recommendedCoords = [
      { row: 0, col: 1, role: 'Tank' },
      { row: 0, col: 3, role: 'Tank' },
      { row: 3, col: 5, role: 'Carry' },
      { row: 2, col: 1, role: 'Bait' },
    ];
  } else if (opponent.carryPosition === 'back-right') {
    enemyCarryCoord = { row: 0, col: 5 };
    positioningAction = `Carry utama berada di ${CARRY_POSITION_LABELS['back-right']}. Taruh Tank paling kuat di kolom kanan (kolom 5–6) untuk menahan damage awal, sementara Carry Anda aman menembak dari belakang kiri.`;
    recommendedCoords = [
      { row: 0, col: 5, role: 'Tank' },
      { row: 0, col: 3, role: 'Tank' },
      { row: 3, col: 1, role: 'Carry' },
      { row: 2, col: 5, role: 'Bait' },
    ];
  } else {
    enemyCarryCoord = { row: 2, col: 3 };
    positioningAction =
      'Musuh menumpuk kekuatan di garis depan/tengah. Pasang Tank utama di tengah untuk menahan aggro dan tempatkan DPS di sudut aman dengan jarak serang maksimal.';
    recommendedCoords = [
      { row: 0, col: 2, role: 'Tank' },
      { row: 0, col: 4, role: 'Tank' },
      { row: 3, col: 1, role: 'Carry' },
      { row: 3, col: 5, role: 'Carry' },
    ];
  }

  const synergySummary =
    matchedSynergies.length > 0
      ? matchedSynergies.map((s) => s.name).join(' + ')
      : 'Komposisi Campuran';

  return {
    headline: `Counter ${opponent.name} (${synergySummary})`,
    positioningAction,
    itemCounters,
    synergyDetails: matchedSynergies,
    recommendedCoords,
    enemyCarryCoord,
  };
}
