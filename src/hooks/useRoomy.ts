import { useWindowDimensions } from 'react-native';

import { isRoomy } from '@/layout';

/**
 * True in a tablet-sized window (see `isRoomy`). Follows the window, not the device: it updates on
 * rotation and resize, and a narrow iPad Split View or Slide Over window gets the phone layout.
 */
export function useRoomy(): boolean {
  return isRoomy(useWindowDimensions());
}
