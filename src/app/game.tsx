import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { Board } from '@/components/Board';
import { MenuButton } from '@/components/MenuButton';
import { Overlay } from '@/components/Overlay';
import { Screen } from '@/components/Screen';
import { goBackOrHome, ScreenHeader } from '@/components/ScreenHeader';
import { ScoreBar } from '@/components/ScoreBar';
import { other, type Player } from '@/game/types';
import { useGame } from '@/game/useGame';
import { useGameSettings, type FirstMove, type Result } from '@/state/GameSettingsContext';
import { makeStyles, markColor, spacing, type, useColors } from '@/theme';

/** Delay before the result card appears, so the winning line is visible first. */
const RESULT_DELAY_MS = 700;

const DIFFICULTY_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

function starterFor(firstMove: FirstMove, human: Player, round: number): Player {
  if (firstMove === 'human') return human;
  if (firstMove === 'cpu') return other(human);
  return round % 2 === 0 ? human : other(human);
}

export default function GameScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { difficulty, humanMark, firstMove, score, recordResult } = useGameSettings();
  const [round, setRound] = useState(0);
  const [paused, setPaused] = useState(false);
  const [resultShownFor, setResultShownFor] = useState<number | null>(null);

  const { state, cpuMark, isHumanTurn, isCpuTurn, play, restart } = useGame({
    humanMark,
    difficulty,
    firstPlayer: starterFor(firstMove, humanMark, 0),
    paused,
  });
  const { outcome, gameId } = state;
  const resultVisible = resultShownFor === gameId;

  const startGame = useCallback(
    (nextRound: number) => {
      setRound(nextRound);
      setPaused(false);
      setResultShownFor(null);
      restart(starterFor(firstMove, humanMark, nextRound));
    },
    [restart, firstMove, humanMark],
  );

  /** Restart the current round (same starter). */
  const restartRound = useCallback(() => startGame(round), [startGame, round]);
  /** Begin the next round (alternates the starter when that setting is on). */
  const playAgain = useCallback(() => startGame(round + 1), [startGame, round]);

  // Changing your mark or the first-move rule mid-game invalidates the board: start fresh.
  const settingsKey = `${humanMark}|${firstMove}`;
  const prevSettingsKey = useRef(settingsKey);
  useEffect(() => {
    if (prevSettingsKey.current === settingsKey) return;
    prevSettingsKey.current = settingsKey;
    startGame(0);
  }, [settingsKey, startGame]);

  // Record the result exactly once per game, then reveal the result card after a beat.
  const recordedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!outcome || recordedFor.current === gameId) return;
    recordedFor.current = gameId;
    const result: Result =
      outcome.kind === 'draw' ? 'draw' : outcome.winner === humanMark ? 'win' : 'loss';
    recordResult(result);
  }, [outcome, gameId, humanMark, recordResult]);

  useEffect(() => {
    if (!outcome) return;
    const t = setTimeout(() => setResultShownFor(gameId), RESULT_DELAY_MS);
    return () => clearTimeout(t);
  }, [outcome, gameId]);

  // Android hardware back toggles the pause menu instead of abandoning the game.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (resultVisible) return false;
        setPaused((p) => !p);
        return true;
      });
      return () => sub.remove();
    }, [resultVisible]),
  );

  const quitToMenu = () => {
    setPaused(false);
    goBackOrHome();
  };

  const status = (() => {
    if (outcome?.kind === 'draw') return { text: "It's a draw", color: colors.textMuted };
    if (outcome?.kind === 'win') {
      return outcome.winner === humanMark
        ? { text: 'You win!', color: markColor(colors, humanMark) }
        : { text: 'CPU wins', color: markColor(colors, cpuMark) };
    }
    if (isCpuTurn) return { text: `CPU is thinking…`, color: markColor(colors, cpuMark) };
    return { text: `Your turn (${humanMark})`, color: markColor(colors, humanMark) };
  })();

  const resultTitle =
    outcome?.kind === 'draw' ? 'Draw!' : outcome?.winner === humanMark ? 'You win!' : 'CPU wins';
  const resultSubtitle =
    outcome?.kind === 'draw'
      ? 'Nobody blinked.'
      : outcome?.winner === humanMark
        ? `You beat ${DIFFICULTY_LABEL[difficulty]} CPU.`
        : 'Shake it off and go again.';

  return (
    <View style={styles.root}>
      <Screen>
        <ScreenHeader
          title={`vs CPU · ${DIFFICULTY_LABEL[difficulty]}`}
          left={{ label: 'Pause', onPress: () => setPaused(true) }}
          right={{ label: 'Restart', onPress: restartRound }}
        />

        <ScoreBar score={score} />

        <View style={styles.playArea}>
          <Text
            style={[styles.status, { color: status.color }]}
            accessibilityLiveRegion="polite"
            accessibilityRole="text"
          >
            {status.text}
          </Text>
          <Board
            board={state.board}
            winningLine={outcome?.kind === 'win' ? outcome.line : null}
            disabled={!isHumanTurn || paused}
            onPlay={play}
          />
          <Text style={styles.legend}>
            You <Text style={{ color: markColor(colors, humanMark) }}>{humanMark}</Text> · CPU{' '}
            <Text style={{ color: markColor(colors, cpuMark) }}>{cpuMark}</Text> · Game {round + 1}
          </Text>
        </View>
      </Screen>

      <Overlay visible={paused && !resultVisible} title="Paused">
        <MenuButton label="Resume" variant="primary" onPress={() => setPaused(false)} />
        <MenuButton label="Restart" onPress={restartRound} />
        <MenuButton label="Settings" onPress={() => router.push('/settings')} />
        <MenuButton label="Quit to Menu" variant="ghost" onPress={quitToMenu} />
      </Overlay>

      <Overlay
        visible={resultVisible}
        title={resultTitle}
        titleColor={status.color}
        subtitle={resultSubtitle}
      >
        <ScoreBar score={score} />
        <MenuButton label="Play Again" variant="primary" onPress={playAgain} />
        <MenuButton label="Main Menu" variant="ghost" onPress={quitToMenu} />
      </Overlay>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg },
  playArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  status: { ...type.title, textAlign: 'center' },
  legend: { ...type.caption, color: c.textMuted },
}));
