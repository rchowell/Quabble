import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Tile, type TileState } from '@/components/Tile';
import type { RolledDie } from '@/game/dice';
import { nearestOpenSlot, nearestSlot, targetOpenCell, type Rect } from '@/game/dragTarget';
import type { Pos } from '@/game/grid';
import { TRAY_COLS } from '@/game/tray';

const NO_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };

/** The ghost floats this many ghost-heights above the finger. 0: centred under the finger. */
const LIFT_RATIO = 0;
/** Scale of the ghost while in the air. */
const AIR_SCALE = 1.25;
const PICKUP = { duration: 100, easing: Easing.out(Easing.quad) };
const SETTLE = { duration: 150, easing: Easing.out(Easing.cubic) };

type ViewRef = ComponentRef<typeof View>;

interface DragValue {
  /** Id of the die being dragged or settling into place, or null. */
  dragging: number | null;
  /** True while the ghost flies to where the tile landed: the real tile is hidden until then. */
  settling: boolean;
  /** Board cell the ghost would land on (row * size + col), or -1. Drives the drop highlight. */
  hover: SharedValue<number>;
  /** Tray slot the ghost would land in when off the board, or -1. Drives the slot highlight. */
  trayHover: SharedValue<number>;
  boardSize: number;
  ghostSize: number;
  /** Board.tsx registers its grid view here so drops can be mapped to cells. */
  setBoardView: (v: ViewRef | null) => void;
  /** DiceTray registers each fixed tray slot (by index) so drops can be mapped to slots. */
  registerSlot: (slot: number, v: ViewRef | null) => void;
  /** `origin` is the board cell the tile came from, or null; `originSlot` its tray slot, or -1. */
  beginDrag: (die: RolledDie, origin: Pos | null, originSlot: number) => void;
  /** `slot` is the tray slot the tile was dropped on, or -1. */
  endDrag: (id: number, cell: number, slot: number, canceled: boolean) => void;
  boardRect: SharedValue<Rect>;
  /** Window rects of the tray slots, by slot index, measured at pickup. */
  slotRects: SharedValue<Rect[]>;
  /** Filled tray slots to steer drops away from, or null when tiles swap. */
  trayBlocked: SharedValue<boolean[] | null>;
  /** Occupied cells to steer drops away from, or null when tiles swap (see `targetOpenCell`). */
  blocked: SharedValue<boolean[] | null>;
  /** Id of the die that owns the ghost (UI thread), or -1. Only one drag (or settle) at a time. */
  activeId: SharedValue<number>;
  fingerX: SharedValue<number>;
  fingerY: SharedValue<number>;
  /** Current upward offset of the ghost from the finger. */
  lift: SharedValue<number>;
  scale: SharedValue<number>;
}

const DragContext = createContext<DragValue | null>(null);

export function useDrag(): DragValue {
  const ctx = useContext(DragContext);
  if (!ctx) throw new Error('useDrag must be used inside <DragLayer>');
  return ctx;
}

interface Props {
  boardSize: number;
  /** Size of the floating tile while dragging. */
  ghostSize: number;
  /** Size of a tile sitting on the board: the ghost shrinks to it when it lands there. */
  boardTileSize: number;
  /**
   * A drop: a cell on the board, or null for the tray, into tray slot `slot` (-1: no particular
   * slot). Returns the tray slot the tile landed in, so the ghost can fly there.
   */
  onDrop: (id: number, pos: Pos | null, slot: number) => number;
  /**
   * Occupied cells (row * size + col), or null to let a drop land on another tile (they swap).
   * When set, a drop over another tile targets the nearest open cell instead.
   */
  blocked: boolean[] | null;
  /** Filled tray slots, or null to let a drop land on another tray tile (they swap). */
  trayBlocked: boolean[] | null;
  /**
   * The board is out of play (the round is over, or a roll is being dealt): a tile still held is let
   * go where it was. Its view may be gone, so the gesture's own end can't be relied on.
   */
  locked?: boolean;
  /** A tile was picked up. */
  onDragStart?: (id: number) => void;
  /** The finger let go (dropped or canceled); the ghost may still be settling. */
  onDragEnd?: () => void;
  children: ReactNode;
}

/**
 * Drag and drop for tiles. Wraps the play area, renders the floating "ghost" tile above it,
 * and turns drop points into board cells.
 *
 * The ghost floats above the finger and the target cell is taken from the ghost's centre, with
 * hysteresis and a forgiving edge (see `targetCell`). On release the ghost glides into the cell
 * (or back to the tray) before the real tile is shown.
 */
export function DragLayer({
  boardSize,
  ghostSize,
  boardTileSize,
  onDrop,
  blocked,
  trayBlocked,
  locked = false,
  onDragStart,
  onDragEnd,
  children,
}: Props) {
  const rootRef = useRef<ViewRef>(null);
  const boardRef = useRef<ViewRef | null>(null);
  const slots = useRef(new Map<number, ViewRef>());
  const origin = useRef<Pos | null>(null);
  const originSlot = useRef(-1);
  const [ghost, setGhost] = useState<RolledDie | null>(null);
  const [settling, setSettling] = useState(false);

  const rootOrigin = useSharedValue({ x: 0, y: 0 });
  const boardRect = useSharedValue<Rect>(NO_RECT);
  const fingerX = useSharedValue(0);
  const fingerY = useSharedValue(0);
  const lift = useSharedValue(0);
  const scale = useSharedValue(1);
  const hover = useSharedValue(-1);
  const trayHover = useSharedValue(-1);
  const slotRects = useSharedValue<Rect[]>([]);
  const trayBlockedSlots = useSharedValue<boolean[] | null>(trayBlocked);

  useEffect(() => {
    trayBlockedSlots.set(trayBlocked);
  }, [trayBlocked, trayBlockedSlots]);
  const activeId = useSharedValue(-1);
  const blockedCells = useSharedValue<boolean[] | null>(blocked);

  useEffect(() => {
    blockedCells.set(blocked);
  }, [blocked, blockedCells]);

  const measure = useCallback(() => {
    rootRef.current?.measureInWindow((x, y) => {
      rootOrigin.set({ x, y });
    });
    boardRef.current?.measureInWindow((x, y, width, height) => {
      boardRect.set({ x, y, width, height });
    });
  }, [rootOrigin, boardRect]);

  const setBoardView = useCallback(
    (v: ViewRef | null) => {
      boardRef.current = v;
      measure();
    },
    [measure]
  );

  const registerSlot = useCallback((slot: number, v: ViewRef | null) => {
    if (v) slots.current.set(slot, v);
    else slots.current.delete(slot);
  }, []);

  /**
   * Measure every tray slot (the tray can shift with layout, so do it at each pickup). `rects` stays
   * private: a value handed to a shared value is frozen, so each update hands over a fresh copy.
   */
  const measureSlots = useCallback(() => {
    const count = Math.max(-1, ...slots.current.keys()) + 1;
    const rects: Rect[] = Array.from({ length: count }, () => NO_RECT);
    slotRects.set([...rects]);
    for (const [slot, v] of slots.current) {
      v.measureInWindow((x, y, width, height) => {
        rects[slot] = { x, y, width, height };
        slotRects.set([...rects]);
      });
    }
  }, [slotRects]);

  const beginDrag = useCallback(
    (die: RolledDie, from: Pos | null, fromSlot: number) => {
      measure();
      measureSlots();
      origin.current = from;
      originSlot.current = fromSlot;
      setSettling(false);
      setGhost(die);
      onDragStart?.(die.id);
    },
    [measure, measureSlots, onDragStart]
  );

  const finish = useCallback(() => {
    setGhost(null);
    setSettling(false);
    activeId.set(-1);
  }, [activeId]);

  // Locked: let go of any held tile. With no active id, the rest of its gesture is ignored.
  const [wasLocked, setWasLocked] = useState(locked);
  if (locked !== wasLocked) {
    setWasLocked(locked);
    if (locked) {
      setGhost(null);
      setSettling(false);
    }
  }
  useEffect(() => {
    if (!locked) return;
    activeId.set(-1);
    hover.set(-1);
    trayHover.set(-1);
  }, [locked, activeId, hover, trayHover]);

  /** Glide the ghost to a window-space centre and size, then hand over to the real tile. */
  const flyTo = useCallback(
    (cx: number, cy: number, size: number) => {
      fingerX.set(withTiming(cx, SETTLE));
      fingerY.set(withTiming(cy, SETTLE));
      lift.set(withTiming(0, SETTLE));
      scale.set(
        withTiming(size / ghostSize, SETTLE, () => {
          'worklet';
          scheduleOnRN(finish);
        })
      );
    },
    [fingerX, fingerY, lift, scale, ghostSize, finish]
  );

  const endDrag = useCallback(
    (id: number, cell: number, slot: number, canceled: boolean) => {
      onDragEnd?.();
      let dest: Pos | null;
      let landed = originSlot.current;
      if (canceled) {
        dest = origin.current;
      } else if (cell >= 0) {
        dest = { row: Math.floor(cell / boardSize), col: cell % boardSize };
        onDrop(id, dest, -1);
      } else {
        dest = null;
        landed = onDrop(id, null, slot);
      }
      setSettling(true);

      if (dest) {
        const r = boardRect.get();
        const cw = r.width / boardSize;
        const ch = r.height / boardSize;
        flyTo(r.x + (dest.col + 0.5) * cw, r.y + (dest.row + 0.5) * ch, boardTileSize);
        return;
      }
      const slotView = slots.current.get(landed);
      if (!slotView) {
        finish();
        return;
      }
      slotView.measureInWindow((x, y, w, h) => flyTo(x + w / 2, y + h / 2, w));
    },
    [onDrop, onDragEnd, boardRect, boardSize, boardTileSize, flyTo, finish]
  );

  const ghostStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: fingerX.get() - rootOrigin.get().x - ghostSize / 2 },
      { translateY: fingerY.get() - lift.get() - rootOrigin.get().y - ghostSize / 2 },
      { scale: scale.get() },
    ],
  }));

  const value = useMemo<DragValue>(
    () => ({
      dragging: ghost?.id ?? null,
      settling,
      hover,
      trayHover,
      boardSize,
      ghostSize,
      setBoardView,
      registerSlot,
      beginDrag,
      endDrag,
      boardRect,
      slotRects,
      trayBlocked: trayBlockedSlots,
      blocked: blockedCells,
      activeId,
      fingerX,
      fingerY,
      lift,
      scale,
    }),
    [
      ghost,
      settling,
      hover,
      trayHover,
      boardSize,
      ghostSize,
      setBoardView,
      registerSlot,
      beginDrag,
      endDrag,
      boardRect,
      slotRects,
      trayBlockedSlots,
      blockedCells,
      activeId,
      fingerX,
      fingerY,
      lift,
      scale,
    ]
  );

  return (
    <DragContext.Provider value={value}>
      <View ref={rootRef} style={styles.root} onLayout={measure}>
        {children}
        {ghost ? (
          <Animated.View pointerEvents="none" style={[styles.ghost, ghostStyle]}>
            <Tile letter={ghost.letter} size={ghostSize} />
          </Animated.View>
        ) : null}
      </View>
    </DragContext.Provider>
  );
}

interface TileProps {
  die: RolledDie;
  size: number;
  /** Where this tile sits on the board, or omitted for a tray tile. A canceled drag returns here. */
  pos?: Pos;
  /** The tray slot this tile sits in, for a tray tile. A canceled drag returns here. */
  slot?: number;
  state?: TileState;
  selected?: boolean;
  onTap: () => void;
  /**
   * Offered to screen readers as a "Pick up" action: select the tile to move it, for when a tap
   * does something else (it shows the tile's word) and a drag is out of reach.
   */
  onPickUp?: () => void;
  accessibilityLabel?: string;
  /**
   * Drawn in the tile's place while it is picked up: exactly what an empty spot here looks like,
   * so the spot gives no hint the tile was there. (The view stays mounted: it owns the gesture.)
   */
  placeholder: ReactNode;
}

/** A tile that can be tapped (`onTap`: select, place, or show its word) or dragged onto the board. */
export function DraggableTile({
  die,
  size,
  pos,
  slot,
  state,
  selected,
  onTap,
  onPickUp,
  accessibilityLabel,
  placeholder,
}: TileProps) {
  const {
    dragging,
    hover,
    trayHover,
    boardSize,
    ghostSize,
    beginDrag,
    endDrag,
    boardRect,
    slotRects,
    trayBlocked,
    blocked,
    activeId,
    fingerX,
    fingerY,
    lift,
    scale,
  } = useDrag();
  const from = pos ?? null;
  const originCell = pos ? pos.row * boardSize + pos.col : -1;
  const originSlot = slot ?? -1;

  /**
   * The tray slot a tile centred at (x, y) would land in when off the board, or -1. Like the board,
   * with `trayBlocked` set a filled slot redirects to the nearest empty one (this tile's own slot
   * counts as empty).
   */
  const traySlotAt = (cell: number, x: number, y: number) => {
    'worklet';
    if (cell >= 0) return -1;
    const i = nearestSlot(slotRects.get(), x, y, ghostSize / 2);
    const full = trayBlocked.get();
    if (i < 0 || !full || !full[i] || i === originSlot) return i;
    const open = full.map((b, j) => b && j !== originSlot);
    const best = nearestOpenSlot(open, TRAY_COLS, i);
    return best >= 0 ? best : i;
  };

  const pan = usePanGesture({
    minDistance: 4,
    onActivate: (e) => {
      'worklet';
      // Another tile is being dragged or settling (multi-touch, quick re-grab): ignore this pan.
      if (activeId.get() !== -1) return;
      activeId.set(die.id);
      fingerX.set(e.absoluteX);
      fingerY.set(e.absoluteY);
      // Start where the tile is, then rise above the finger and grow slightly.
      lift.set(0);
      lift.set(withTiming(ghostSize * LIFT_RATIO, PICKUP));
      scale.set(size / ghostSize);
      scale.set(withTiming(AIR_SCALE, PICKUP));
      hover.set(-1);
      trayHover.set(-1);
      scheduleOnRN(beginDrag, die, from, originSlot);
    },
    onUpdate: (e) => {
      'worklet';
      if (activeId.get() !== die.id) return;
      fingerX.set(e.absoluteX);
      fingerY.set(e.absoluteY);
      const y = e.absoluteY - lift.get();
      const cell = targetOpenCell(
        boardRect.get(),
        boardSize,
        e.absoluteX,
        y,
        hover.get(),
        blocked.get(),
        originCell
      );
      hover.set(cell);
      trayHover.set(traySlotAt(cell, e.absoluteX, y));
    },
    onDeactivate: (e) => {
      'worklet';
      if (activeId.get() !== die.id) return;
      // activeId stays set until the ghost has settled; DragLayer clears it.
      const y = e.absoluteY - lift.get();
      const cell = targetOpenCell(
        boardRect.get(),
        boardSize,
        e.absoluteX,
        y,
        hover.get(),
        blocked.get(),
        originCell
      );
      const slot = traySlotAt(cell, e.absoluteX, y);
      hover.set(-1);
      trayHover.set(-1);
      scheduleOnRN(endDrag, die.id, cell, slot, e.canceled);
    },
  });
  const tap = useTapGesture({ runOnJS: true, onActivate: onTap });
  const gesture = useExclusiveGestures(pan, tap);

  const mine = dragging === die.id;
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `Tile ${die.letter}`}
        accessibilityState={{ selected }}
        accessibilityActions={onPickUp ? TAP_AND_PICK_UP : TAP}
        onAccessibilityAction={(e) =>
          e.nativeEvent.actionName === 'pickUp' ? onPickUp?.() : onTap()
        }>
        {mine ? (
          placeholder
        ) : (
          <Tile letter={die.letter} size={size} state={state} selected={selected} />
        )}
      </View>
    </GestureDetector>
  );
}

const TAP = [{ name: 'activate' }];
const TAP_AND_PICK_UP = [{ name: 'activate' }, { name: 'pickUp', label: 'Pick up' }];

const styles = StyleSheet.create({
  root: { flex: 1 },
  ghost: { position: 'absolute', left: 0, top: 0, zIndex: 10 },
});
