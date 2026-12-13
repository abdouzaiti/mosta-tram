import { create } from 'zustand';
import {
  ActivePowerUpState,
  CHARACTERS,
  GamePhase,
  GraphicsQuality,
  HOVERBOARDS,
  ZoneId,
} from '../game/GameState';

const STORAGE_KEY = 'mosta_rush_save_v1';

interface SavedProgress {
  bestScore: number;
  totalCoins: number;
  unlockedCharacters: string[];
  selectedCharacter: string;
  unlockedBoards: string[];
  selectedBoard: string;
  hoverboardCharges: number;
  powerUpLevels: {
    magnet: number;
    shield: number;
    boost: number;
    multiplier: number;
  };
  settings: {
    musicVolume: number;
    sfxVolume: number;
    muted: boolean;
    quality: GraphicsQuality;
  };
}

const DEFAULT_SAVE: SavedProgress = {
  bestScore: 0,
  totalCoins: 100, // Starter coins so players can try the shop early or save up
  unlockedCharacters: ['abdou'],
  selectedCharacter: 'abdou',
  unlockedBoards: ['zarbia_bayda'],
  selectedBoard: 'zarbia_bayda',
  hoverboardCharges: 3,
  powerUpLevels: {
    magnet: 1,
    shield: 1,
    boost: 1,
    multiplier: 1,
  },
  settings: {
    musicVolume: 0.55,
    sfxVolume: 0.75,
    muted: false,
    quality: 'high',
  },
};

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw);
    const unlockedRaw: string[] = Array.isArray(parsed.unlockedCharacters)
      ? parsed.unlockedCharacters
      : DEFAULT_SAVE.unlockedCharacters;
    const unlocked = Array.from(
      new Set(unlockedRaw.map((id) => (id === 'amine' ? 'abdou' : id)))
    ).filter((id) => CHARACTERS.some((c) => c.id === id));
    if (!unlocked.includes('abdou')) unlocked.unshift('abdou');

    const selected =
      !parsed.selectedCharacter || parsed.selectedCharacter === 'amine'
        ? 'abdou'
        : unlocked.includes(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : 'abdou';

    const unlockedBoards = Array.isArray(parsed.unlockedBoards)
      ? Array.from(
          new Set(
            (parsed.unlockedBoards as unknown[]).filter(
              (id): id is string =>
                typeof id === 'string' && HOVERBOARDS.some((b) => b.id === id)
            )
          )
        )
      : [...DEFAULT_SAVE.unlockedBoards];
    if (!unlockedBoards.includes('zarbia_bayda')) unlockedBoards.unshift('zarbia_bayda');
    const selectedBoard = unlockedBoards.includes(parsed.selectedBoard)
      ? parsed.selectedBoard
      : 'zarbia_bayda';

    const s = parsed.settings || {};
    const quality: GraphicsQuality =
      s.quality === 'low' || s.quality === 'medium' || s.quality === 'high'
        ? s.quality
        : DEFAULT_SAVE.settings.quality;

    const clampLevel = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.min(5, Math.floor(v))) : 1;

    const p = parsed.powerUpLevels || {};
    return {
      bestScore:
        typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
          ? Math.max(0, parsed.bestScore)
          : DEFAULT_SAVE.bestScore,
      totalCoins:
        typeof parsed.totalCoins === 'number' && Number.isFinite(parsed.totalCoins)
          ? Math.max(0, Math.floor(parsed.totalCoins))
          : DEFAULT_SAVE.totalCoins,
      unlockedCharacters: unlocked,
      selectedCharacter: selected,
      unlockedBoards,
      selectedBoard,
      hoverboardCharges:
        typeof parsed.hoverboardCharges === 'number' && Number.isFinite(parsed.hoverboardCharges)
          ? Math.max(0, Math.floor(parsed.hoverboardCharges))
          : DEFAULT_SAVE.hoverboardCharges,
      powerUpLevels: {
        magnet: clampLevel(p.magnet),
        shield: clampLevel(p.shield),
        boost: clampLevel(p.boost),
        multiplier: clampLevel(p.multiplier),
      },
      settings: {
        musicVolume:
          typeof s.musicVolume === 'number' && Number.isFinite(s.musicVolume)
            ? Math.max(0, Math.min(1, s.musicVolume))
            : DEFAULT_SAVE.settings.musicVolume,
        sfxVolume:
          typeof s.sfxVolume === 'number' && Number.isFinite(s.sfxVolume)
            ? Math.max(0, Math.min(1, s.sfxVolume))
            : DEFAULT_SAVE.settings.sfxVolume,
        muted: typeof s.muted === 'boolean' ? s.muted : DEFAULT_SAVE.settings.muted,
        quality,
      },
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

function saveProgress(data: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export interface GameStoreState extends SavedProgress {
  phase: GamePhase;
  score: number;
  runCoins: number;
  distance: number;
  speedKmh: number;
  multiplier: number;
  currentZone: ZoneId;
  activePowerUps: ActivePowerUpState[];
  isNewRecord: boolean;
  runId: number;
  activeModal: 'none' | 'shop' | 'settings';

  // Actions
  setPhase: (phase: GamePhase) => void;
  startRun: () => void;
  pauseRun: () => void;
  resumeRun: () => void;
  finishRun: (finalScore: number, coinsCollected: number, distance: number) => void;
  updateHudTelemetry: (payload: {
    score: number;
    runCoins: number;
    distance: number;
    speedKmh: number;
    multiplier: number;
    currentZone: ZoneId;
    activePowerUps: ActivePowerUpState[];
  }) => void;
  setActiveModal: (modal: 'none' | 'shop' | 'settings') => void;
  selectOrBuyCharacter: (id: string) => boolean;
  selectOrBuyBoard: (id: string) => boolean;
  buyHoverboardCharge: () => boolean;
  consumeHoverboardCharge: () => boolean;
  upgradePowerUp: (key: keyof SavedProgress['powerUpLevels']) => boolean;
  updateSettings: (partial: Partial<SavedProgress['settings']>) => void;
  toggleMute: () => void;
}

const initial = loadProgress();

function extractSaved(state: GameStoreState): SavedProgress {
  return {
    bestScore: state.bestScore,
    totalCoins: state.totalCoins,
    unlockedCharacters: state.unlockedCharacters,
    selectedCharacter: state.selectedCharacter,
    unlockedBoards: state.unlockedBoards,
    selectedBoard: state.selectedBoard,
    hoverboardCharges: state.hoverboardCharges,
    powerUpLevels: state.powerUpLevels,
    settings: state.settings,
  };
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  ...initial,
  phase: 'menu',
  score: 0,
  runCoins: 0,
  distance: 0,
  speedKmh: 0,
  multiplier: 1,
  currentZone: 'historic',
  activePowerUps: [],
  isNewRecord: false,
  runId: 0,
  activeModal: 'none',

  setPhase: (phase) => set({ phase }),

  startRun: () =>
    set((s) => ({
      phase: 'playing',
      score: 0,
      runCoins: 0,
      distance: 0,
      speedKmh: 42,
      multiplier: 1,
      currentZone: 'historic',
      activePowerUps: [],
      isNewRecord: false,
      runId: s.runId + 1,
      activeModal: 'none',
    })),

  pauseRun: () =>
    set((s) => (s.phase === 'playing' ? { phase: 'paused' } : s)),

  resumeRun: () =>
    set((s) => (s.phase === 'paused' ? { phase: 'playing', activeModal: 'none' } : s)),

  finishRun: (finalScore, coinsCollected, distance) => {
    const state = get();
    const roundedScore = Math.floor(finalScore);
    const isNewRecord = roundedScore > state.bestScore;
    const nextBest = Math.max(state.bestScore, roundedScore);
    const nextCoins = state.totalCoins + coinsCollected;
    set({
      phase: 'gameover',
      score: roundedScore,
      runCoins: coinsCollected,
      distance: Math.floor(distance),
      bestScore: nextBest,
      totalCoins: nextCoins,
      isNewRecord,
      activePowerUps: [],
    });
    saveProgress(extractSaved(get()));
  },

  updateHudTelemetry: (payload) =>
    set({
      score: Math.floor(payload.score),
      runCoins: payload.runCoins,
      distance: Math.floor(payload.distance),
      speedKmh: Math.round(payload.speedKmh),
      multiplier: payload.multiplier,
      currentZone: payload.currentZone,
      activePowerUps: payload.activePowerUps,
    }),

  setActiveModal: (activeModal) => set({ activeModal }),

  selectOrBuyCharacter: (id) => {
    const state = get();
    const char = CHARACTERS.find((c) => c.id === id);
    if (!char) return false;
    if (state.unlockedCharacters.includes(id)) {
      set({ selectedCharacter: id });
      saveProgress(extractSaved(get()));
      return true;
    }
    if (state.totalCoins >= char.price) {
      set({
        totalCoins: state.totalCoins - char.price,
        unlockedCharacters: [...state.unlockedCharacters, id],
        selectedCharacter: id,
      });
      saveProgress(extractSaved(get()));
      return true;
    }
    return false;
  },

  selectOrBuyBoard: (id) => {
    const state = get();
    const board = HOVERBOARDS.find((b) => b.id === id);
    if (!board) return false;
    if (state.unlockedBoards.includes(id)) {
      set({ selectedBoard: id });
      saveProgress(extractSaved(get()));
      return true;
    }
    if (state.totalCoins >= board.price) {
      set({
        totalCoins: state.totalCoins - board.price,
        unlockedBoards: [...state.unlockedBoards, id],
        selectedBoard: id,
      });
      saveProgress(extractSaved(get()));
      return true;
    }
    return false;
  },

  buyHoverboardCharge: () => {
    const state = get();
    const cost = 40;
    if (state.totalCoins < cost) return false;
    set({
      totalCoins: state.totalCoins - cost,
      hoverboardCharges: state.hoverboardCharges + 1,
    });
    saveProgress(extractSaved(get()));
    return true;
  },

  consumeHoverboardCharge: () => {
    const state = get();
    if (state.hoverboardCharges <= 0) return false;
    set({ hoverboardCharges: state.hoverboardCharges - 1 });
    saveProgress(extractSaved(get()));
    return true;
  },

  upgradePowerUp: (key) => {
    const state = get();
    const currentLevel = state.powerUpLevels[key];
    if (currentLevel >= 5) return false;
    const cost = currentLevel * 100;
    if (state.totalCoins < cost) return false;
    set({
      totalCoins: state.totalCoins - cost,
      powerUpLevels: {
        ...state.powerUpLevels,
        [key]: currentLevel + 1,
      },
    });
    saveProgress(extractSaved(get()));
    return true;
  },

  updateSettings: (partial) => {
    set((s) => ({
      settings: { ...s.settings, ...partial },
    }));
    saveProgress(extractSaved(get()));
  },

  toggleMute: () => {
    set((s) => ({
      settings: { ...s.settings, muted: !s.settings.muted },
    }));
    saveProgress(extractSaved(get()));
  },
}));
