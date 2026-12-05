import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Difficulty, Player } from '@/game/types';

export type FirstMove = 'human' | 'cpu' | 'alternate';
export type Result = 'win' | 'loss' | 'draw';

export interface Score {
  wins: number;
  losses: number;
  draws: number;
}

interface GameSettings {
  difficulty: Difficulty;
  humanMark: Player;
  firstMove: FirstMove;
  score: Score;
  setDifficulty: (d: Difficulty) => void;
  setHumanMark: (p: Player) => void;
  setFirstMove: (f: FirstMove) => void;
  recordResult: (r: Result) => void;
  resetScore: () => void;
}

const EMPTY_SCORE: Score = { wins: 0, losses: 0, draws: 0 };

const GameSettingsContext = createContext<GameSettings | null>(null);

/** In-memory settings and session score (reset when the app restarts). */
export function GameSettingsProvider({ children }: { children: ReactNode }) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [humanMark, setHumanMark] = useState<Player>('X');
  const [firstMove, setFirstMove] = useState<FirstMove>('human');
  const [score, setScore] = useState<Score>(EMPTY_SCORE);

  const recordResult = useCallback((r: Result) => {
    setScore((s) => ({
      wins: s.wins + (r === 'win' ? 1 : 0),
      losses: s.losses + (r === 'loss' ? 1 : 0),
      draws: s.draws + (r === 'draw' ? 1 : 0),
    }));
  }, []);

  const resetScore = useCallback(() => setScore(EMPTY_SCORE), []);

  const value = useMemo(
    () => ({
      difficulty,
      humanMark,
      firstMove,
      score,
      setDifficulty,
      setHumanMark,
      setFirstMove,
      recordResult,
      resetScore,
    }),
    [difficulty, humanMark, firstMove, score, recordResult, resetScore],
  );

  return <GameSettingsContext.Provider value={value}>{children}</GameSettingsContext.Provider>;
}

export function useGameSettings(): GameSettings {
  const ctx = useContext(GameSettingsContext);
  if (!ctx) throw new Error('useGameSettings must be used inside <GameSettingsProvider>');
  return ctx;
}
