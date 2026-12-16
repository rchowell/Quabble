import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Half a breath: from full opacity down to `LOW`, or back. */
const HALF_MS = 700;
const LOW = 0.45;
/** Quick deals finish before the pulse starts, so they don't flicker. */
const DELAY_MS = 200;

/**
 * An opacity style that breathes while `active`: the loading board's wells. It runs on the UI
 * thread, so it keeps moving while the solver blocks the JS thread. Still under Reduce Motion.
 */
export function usePulse(active: boolean) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (active && !reduceMotion) {
      const ease = { duration: HALF_MS, easing: Easing.inOut(Easing.quad) };
      opacity.set(
        withDelay(
          DELAY_MS,
          withRepeat(withSequence(withTiming(LOW, ease), withTiming(1, ease)), -1)
        )
      );
    } else {
      cancelAnimation(opacity);
      opacity.set(withTiming(1, { duration: 150 }));
    }
  }, [active, reduceMotion, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}
