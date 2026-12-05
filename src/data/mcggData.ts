export type SynergyCategory = 'Faksi' | 'Role';

export interface SynergyInfo {
  id: string;
  name: string;
  category: SynergyCategory;
  style: 'burst-physical' | 'burst-magic' | 'assassin-jump' | 'sustain-tank' | 'summon-swarm' | 'marksman-backline';
  counterTip: string;
  recommendedItems: string[];
  positioningTip: string;
}

export interface CommanderInfo {
  id: string;
  name: string;
  playstyle: string;
  spikeTiming: string;
}

export type CarryPosition =
  | 'back-left'
  | 'back-center'
  | 'back-right'
  | 'front-center'
  | 'assassin-flank'
  | 'clumped';

export interface OpponentSlot {
  id: string;
  slotNumber: number;
  name: string;
  commanderId: string;
  hp: number;
  level: number;
  goldEstimate: number;
  winStreak: number;
  synergies: string[];
  carryPosition: CarryPosition;
  notes: string;
  isAlive: boolean;
  eliminatedAtRound: number | null;
}

export type DuelOutcome = 'win' | 'loss' | 'draw';

export interface DuelRecord {
  id: string;
  round: number;
  stageLabel: string;
  opponentId: string;
  outcome: DuelOutcome;
  hpDelta: number;
  isGhost: boolean;
  observedSynergies: string[];
  timestamp: number;
}

export interface ArchivedMatch {
  id: string;
  dateIso: string;
  placement: number;
  totalRounds: number;
  wins: number;
  losses: number;
  mySynergy: string;
  topRivalName: string;
  topRivalSynergy: string;
}

export const MCGG_COMMANDERS: CommanderInfo[] = [
  { id: 'ling', name: 'Ling', playstyle: 'Dueling Ring / Hyper Carry', spikeTiming: 'Mid-Late (Lv 7+)' },
  { id: 'wanwan', name: 'Wanwan', playstyle: 'Atk Speed & Marksman Tempo', spikeTiming: 'Early-Mid (Lv 5–7)' },
  { id: 'kagura', name: 'Kagura', playstyle: 'Shield & Sustain Backline', spikeTiming: 'Mid Game (Lv 6+)' },
  { id: 'tharz', name: 'Tharz', playstyle: 'Fast Level 8 & 4/5-Gold 3★', spikeTiming: 'Late Game (Lv 8)' },
  { id: 'angela', name: 'Angela', playstyle: 'Mana Regen & Shield Link', spikeTiming: 'Mid-Late (Lv 6–8)' },
  { id: 'miya', name: 'Miya', playstyle: 'Bonus Attack Speed Aura', spikeTiming: 'Mid Game (Lv 6+)' },
  { id: 'layla', name: 'Layla', playstyle: 'Hologram Extra Unit', spikeTiming: 'Early-Mid Tempo' },
  { id: 'zilong', name: 'Zilong', playstyle: 'Spear Burst & Lifesteal', spikeTiming: 'Mid Game (Lv 6)' },
  { id: 'nana', name: 'Nana', playstyle: 'Cheat Death + Extra Gold', spikeTiming: 'Late Survival' },
  { id: 'johnson', name: 'Johnson', playstyle: 'Extra Synergy Tank / Armor', spikeTiming: 'Mid-Late Frontline' },
  { id: 'vale', name: 'Vale', playstyle: 'Free Shop Refresh Synergy', spikeTiming: 'Reroll Lv 5–7' },
  { id: 'moskov', name: 'Moskov', playstyle: 'Sacrifice Buff Hyper Carry', spikeTiming: 'Late Game (Lv 7–8)' },
  { id: 'guinevere', name: 'Guinevere', playstyle: 'Gold Reroll Discount', spikeTiming: 'Early Reroll' },
  { id: 'lukas', name: 'Lukas', playstyle: 'Beast Transform Frontline', spikeTiming: 'Mid-Late Brawl' },
  { id: 'aamon', name: 'Aamon', playstyle: 'Mirror Shard ★3 Maker', spikeTiming: 'Late Spike (Lv 7–8)' },
  { id: 'chou', name: 'Chou', playstyle: 'Gold per Round Win/Loss', spikeTiming: 'Ekonomi Stabil' },
];

export const MCGG_SYNERGIES: SynergyInfo[] = [
  {
    id: 'astro-power',
    name: 'Astro Power',
    category: 'Faksi',
    style: 'burst-physical',
    counterTip: 'Fokuskan crowd control ke hero pemilik Equipment terbanyak (Astro Carry) agar lifesteal terhenti.',
    recommendedItems: ['Dominance Ice', 'Sea Halberd', 'Winter Crown'],
    positioningTip: 'Hadapkan Tank CC langsung di depan Astro Carry musuh.',
  },
  {
    id: 'northern-vale',
    name: 'Northern Vale',
    category: 'Faksi',
    style: 'burst-magic',
    counterTip: 'Hindari menumpuk seluruh hero dalam 1 baris karena Winter/True Damage AoE akan membekukan barisan.',
    recommendedItems: ['Athena Shield', 'Radiant Armor', 'Purify Spell'],
    positioningTip: 'Sebar barisan depan dan belakang dengan jarak minimal 1–2 petak.',
  },
  {
    id: 'dragon-altar',
    name: 'Dragon Altar',
    category: 'Faksi',
    style: 'marksman-backline',
    counterTip: 'Potong bonus Attack Speed & Shield Dragon Altar dengan burst Assassin atau CC jarak jauh.',
    recommendedItems: ['Blade Armor', 'Dominance Ice', 'Antique Cuirass'],
    positioningTip: 'Gunakan Assassin atau taruh Franco/Hook di jalur lurus Carry Dragon Altar.',
  },
  {
    id: 'nature-spirit',
    name: 'Nature Spirit',
    category: 'Faksi',
    style: 'sustain-tank',
    counterTip: 'HP gabungan Nature Spirit sangat rentan terhadap damage area (AoE Mage) dan Anti-Heal.',
    recommendedItems: ['Glowing Wand', 'Necklace of Durance', 'Divine Glaive'],
    positioningTip: 'Gunakan AoE Mage di belakang Tank agar mengenai banyak unit Nature sekaligus.',
  },
  {
    id: 'eruditio',
    name: 'Eruditio',
    category: 'Faksi',
    style: 'burst-magic',
    counterTip: 'Ekonomi dan stack Eruditio kuat di mid-late; serang sebelum mereka mengamankan 4/5-gold ★2.',
    recommendedItems: ['Radiant Armor', 'Immortality', 'Athena Shield'],
    positioningTip: 'Pisahkan Carry utama Anda dari kerumunan agar tidak terkena burst skill.',
  },
  {
    id: 'moniyan-plains',
    name: 'Moniyan Plains',
    category: 'Faksi',
    style: 'burst-physical',
    counterTip: 'Rontokkan Shield cepat dengan Sea Halberd/Esmeralda atau burst sebelum bar Shield penuh.',
    recommendedItems: ['Sea Halberd', 'Malefic Roar', 'Dominance Ice'],
    positioningTip: 'Tahan di depan dengan Tank kuat sambil biarkan DPS fokus satu target.',
  },
  {
    id: 'doomsworn',
    name: 'Doomsworn',
    category: 'Faksi',
    style: 'summon-swarm',
    counterTip: 'Hanabi/Doomsworn summon menambah jumlah target; gunakan AoE untuk membersihkan clone cepat.',
    recommendedItems: ['Glowing Wand', 'Concentrated Energy', 'Blade Armor'],
    positioningTip: 'Jangan taruh Carry terlalu maju agar tidak tertarik oleh summon Doomsworn.',
  },
  {
    id: 'emberlord',
    name: 'Emberlord',
    category: 'Faksi',
    style: 'sustain-tank',
    counterTip: 'Emberlord mendapat HP & Attack saat rekan mati; habisi Carry mereka lebih dulu sebelum stack menumpuk.',
    recommendedItems: ['Demon Hunter Sword', 'Sea Halberd', 'Glowing Wand'],
    positioningTip: 'Gunakan target belakang / Assassin untuk mengunci Carry sebelum tank mati.',
  },
  {
    id: 'shadeweaver',
    name: 'Shadeweaver',
    category: 'Faksi',
    style: 'assassin-jump',
    counterTip: 'Waspadai loncatan ke belakang dan efek crowd control area di awal pertarungan.',
    recommendedItems: ['Winter Crown', 'Antique Cuirass', 'Immortality'],
    positioningTip: 'Bentuk formasi kotak pelindung (Corner Box) di sudut berlawanan.',
  },
  {
    id: 'marksman',
    name: 'Marksman',
    category: 'Role',
    style: 'marksman-backline',
    counterTip: 'Gunakan Blade Armor + Dominance Ice pada Tank atau lompati langsung dengan Assassin/Swordsman.',
    recommendedItems: ['Blade Armor', 'Dominance Ice', 'Winter Crown'],
    positioningTip: 'Taruh Tank paling tebal sejajar kolom Carry Marksman musuh.',
  },
  {
    id: 'mage',
    name: 'Mage',
    category: 'Role',
    style: 'burst-magic',
    counterTip: 'Pecah formasi agar tidak terkena skill AoE sekaligus; wajib siapkan Magic Defense.',
    recommendedItems: ['Athena Shield', 'Radiant Armor', 'Oracle'],
    positioningTip: 'Sebar unit ke sayap kiri dan kanan (Spread Formation).',
  },
  {
    id: 'swordsman',
    name: 'Swordsman',
    category: 'Role',
    style: 'assassin-jump',
    counterTip: 'Swordsman melompat ke baris belakang; tukar posisi Tank ke baris belakang untuk memancing lompatan.',
    recommendedItems: ['Antique Cuirass', 'Winter Crown', 'Immortality'],
    positioningTip: 'Tarik Carry ke baris 2–3 tengah, letakkan Tank cadangan di baris 4 belakang.',
  },
  {
    id: 'weapon-master',
    name: 'Weapon Master',
    category: 'Role',
    style: 'sustain-tank',
    counterTip: 'Lifesteal sangat tinggi — item Anti-Heal adalah syarat mutlak untuk menembus frontline.',
    recommendedItems: ['Dominance Ice', 'Sea Halberd', 'Necklace of Durance'],
    positioningTip: 'Fokuskan burst damage pada satu sisi agar tidak terjadi duel panjang.',
  },
  {
    id: 'defender',
    name: 'Defender',
    category: 'Role',
    style: 'sustain-tank',
    counterTip: 'Physical Defense tinggi; lawan dengan Magic Penetration atau True Damage.',
    recommendedItems: ['Divine Glaive', 'Malefic Roar', 'Demon Hunter Sword'],
    positioningTip: 'Pastikan Mage/Magic Carry terlindungi di baris belakang.',
  },
  {
    id: 'summoner',
    name: 'Summoner',
    category: 'Role',
    style: 'summon-swarm',
    counterTip: 'Hancurkan unit Summoner lebih awal agar tidak terus memanggil monster tambahan.',
    recommendedItems: ['Glowing Wand', 'Ice Queen Wand', 'Sea Halberd'],
    positioningTip: 'Gunakan serangan jarak jauh atau Assassin untuk langsung menekan baris belakang.',
  },
  {
    id: 'stargazer',
    name: 'Stargazer',
    category: 'Role',
    style: 'burst-magic',
    counterTip: 'Regen mana cepat mempercepat ultimate; gunakan Silence/Stun atau burst sebelum cast kedua.',
    recommendedItems: ['Radiant Armor', 'Athena Shield', 'Winter Crown'],
    positioningTip: 'Sebar hero penting agar efek CC/Mana burst tidak mengenai banyak unit.',
  },
];

export const CARRY_POSITION_LABELS: Record<CarryPosition, string> = {
  'back-left': 'Sudut Belakang Kiri',
  'back-center': 'Belakang Tengah',
  'back-right': 'Sudut Belakang Kanan',
  'front-center': 'Baris Depan Tengah',
  'assassin-flank': 'Flank / Lompat Belakang',
  clumped: 'Berkumpul (Box)',
};

export function createEmptyOpponents(): OpponentSlot[] {
  const defaultCommanders = ['ling', 'wanwan', 'kagura', 'tharz', 'angela', 'vale', 'miya'];
  return Array.from({ length: 7 }, (_, i) => ({
    id: `opp-${i + 1}`,
    slotNumber: i + 1,
    name: `Pemain ${i + 1}`,
    commanderId: defaultCommanders[i],
    hp: 100,
    level: 3,
    goldEstimate: 10,
    winStreak: 0,
    synergies: [],
    carryPosition: 'back-right',
    notes: '',
    isAlive: true,
    eliminatedAtRound: null,
  }));
}

export function createSampleMidGameState(): {
  currentRound: number;
  myHp: number;
  myLevel: number;
  mySynergy: string;
  opponents: OpponentSlot[];
  duels: DuelRecord[];
} {
  const opponents: OpponentSlot[] = [
    {
      id: 'opp-1',
      slotNumber: 1,
      name: 'RajaRim_ID',
      commanderId: 'ling',
      hp: 76,
      level: 7,
      goldEstimate: 30,
      winStreak: 4,
      synergies: ['astro-power', 'swordsman'],
      carryPosition: 'assassin-flank',
      notes: 'Ling ★2 pegang Blade of Despair & Haas Claws',
      isAlive: true,
      eliminatedAtRound: null,
    },
    {
      id: 'opp-2',
      slotNumber: 2,
      name: 'KaguraSama',
      commanderId: 'kagura',
      hp: 62,
      level: 7,
      goldEstimate: 22,
      winStreak: 1,
      synergies: ['northern-vale', 'mage'],
      carryPosition: 'back-left',
      notes: 'Aurora & Odette kumpul di kiri belakang',
      isAlive: true,
      eliminatedAtRound: null,
    },
    {
      id: 'opp-3',
      slotNumber: 3,
      name: 'WawanPush',
      commanderId: 'wanwan',
      hp: 84,
      level: 7,
      goldEstimate: 34,
      winStreak: 5,
      synergies: ['dragon-altar', 'marksman'],
      carryPosition: 'back-right',
      notes: 'Wanwan ★2 di pojok kanan, dijaga Akai',
      isAlive: true,
      eliminatedAtRound: null,
    },
    {
      id: 'opp-4',
      slotNumber: 4,
      name: 'TharzEnjoyer',
      commanderId: 'tharz',
      hp: 38,
      level: 8,
      goldEstimate: 12,
      winStreak: 0,
      synergies: ['eruditio', 'stargazer'],
      carryPosition: 'back-center',
      notes: 'Baru naik Lv 8, cari hero 5 gold',
      isAlive: true,
      eliminatedAtRound: null,
    },
    {
      id: 'opp-5',
      slotNumber: 5,
      name: 'BantengMerah',
      commanderId: 'johnson',
      hp: 0,
      level: 6,
      goldEstimate: 0,
      winStreak: 0,
      synergies: ['nature-spirit', 'defender'],
      carryPosition: 'front-center',
      notes: 'Gugur di Round 6',
      isAlive: false,
      eliminatedAtRound: 6,
    },
    {
      id: 'opp-6',
      slotNumber: 6,
      name: 'AngelaSpam',
      commanderId: 'angela',
      hp: 51,
      level: 6,
      goldEstimate: 40,
      winStreak: 2,
      synergies: ['moniyan-plains', 'weapon-master'],
      carryPosition: 'front-center',
      notes: 'Simpan 40+ gold untuk roll di Lv 7',
      isAlive: true,
      eliminatedAtRound: null,
    },
    {
      id: 'opp-7',
      slotNumber: 7,
      name: 'ValeReroll',
      commanderId: 'vale',
      hp: 44,
      level: 6,
      goldEstimate: 18,
      winStreak: 0,
      synergies: ['doomsworn', 'summoner'],
      carryPosition: 'clumped',
      notes: 'Banyak unit summon, posisi rapat kanan',
      isAlive: true,
      eliminatedAtRound: null,
    },
  ];

  const duels: DuelRecord[] = [
    {
      id: 'd-1',
      round: 1,
      stageLabel: 'I-2',
      opponentId: 'opp-5',
      outcome: 'win',
      hpDelta: 0,
      isGhost: false,
      observedSynergies: ['nature-spirit'],
      timestamp: Date.now() - 480000,
    },
    {
      id: 'd-2',
      round: 2,
      stageLabel: 'I-3',
      opponentId: 'opp-2',
      outcome: 'win',
      hpDelta: 0,
      isGhost: false,
      observedSynergies: ['northern-vale'],
      timestamp: Date.now() - 400000,
    },
    {
      id: 'd-3',
      round: 3,
      stageLabel: 'II-1',
      opponentId: 'opp-1',
      outcome: 'loss',
      hpDelta: -8,
      isGhost: false,
      observedSynergies: ['astro-power', 'swordsman'],
      timestamp: Date.now() - 320000,
    },
    {
      id: 'd-4',
      round: 4,
      stageLabel: 'II-2',
      opponentId: 'opp-6',
      outcome: 'win',
      hpDelta: 0,
      isGhost: false,
      observedSynergies: ['moniyan-plains', 'weapon-master'],
      timestamp: Date.now() - 240000,
    },
    {
      id: 'd-5',
      round: 5,
      stageLabel: 'II-4',
      opponentId: 'opp-4',
      outcome: 'win',
      hpDelta: 0,
      isGhost: false,
      observedSynergies: ['eruditio'],
      timestamp: Date.now() - 160000,
    },
    {
      id: 'd-6',
      round: 6,
      stageLabel: 'II-5',
      opponentId: 'opp-7',
      outcome: 'loss',
      hpDelta: -11,
      isGhost: false,
      observedSynergies: ['doomsworn', 'summoner'],
      timestamp: Date.now() - 80000,
    },
  ];

  return {
    currentRound: 7,
    myHp: 81,
    myLevel: 7,
    mySynergy: 'Dragon Altar · Marksman',
    opponents,
    duels,
  };
}
