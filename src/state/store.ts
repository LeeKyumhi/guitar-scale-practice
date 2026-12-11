import { create } from 'zustand';
import type { LabelMode, PositionChoice } from '../fretboard/markers';
import type { KeyMode, Pc } from '../music/notes';
import { defaultScaleFor, type ScaleType } from '../music/scales';

export type AppState = {
  keyTonic: Pc;
  keyMode: KeyMode;
  scale: ScaleType;
  position: PositionChoice;
  labelMode: LabelMode;
  setKey: (tonic: Pc, mode: KeyMode) => void;
  setScale: (scale: ScaleType) => void;
  setPosition: (p: PositionChoice) => void;
  cyclePosition: (delta: 1 | -1) => void;
  setLabelMode: (m: LabelMode) => void;
  toggleLabel: () => void;
};

export const useApp = create<AppState>((set) => ({
  keyTonic: 9,
  keyMode: 'minor',
  scale: 'minorPentatonic',
  position: 1,
  labelMode: 'name',
  setKey: (keyTonic, keyMode) =>
    set((s) => ({ keyTonic, keyMode, scale: s.keyMode === keyMode ? s.scale : defaultScaleFor(keyMode) })),
  setScale: (scale) => set({ scale }),
  setPosition: (position) => set({ position }),
  cyclePosition: (delta) =>
    set((s) => {
      // 0 (전체) sits between 5 and 1 in the cycle: … 4 5 전체 1 2 …
      const order: PositionChoice[] = [0, 1, 2, 3, 4, 5];
      const i = order.indexOf(s.position);
      return { position: order[(i + delta + order.length) % order.length] };
    }),
  setLabelMode: (labelMode) => set({ labelMode }),
  toggleLabel: () => set((s) => ({ labelMode: s.labelMode === 'name' ? 'degree' : 'name' })),
}));
