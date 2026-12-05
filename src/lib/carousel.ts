export function wrapIndex(index: number, length: number): number {
  return ((index % length) + length) % length;
}

export interface AutoplayPauseReasons {
  hovered: boolean;
  focused: boolean;
  reducedMotion: boolean;
}

export function isAutoplayPaused({ hovered, focused, reducedMotion }: AutoplayPauseReasons) {
  return hovered || focused || reducedMotion;
}
