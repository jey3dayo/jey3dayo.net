export function isHeaderSolid(scrollY: number, heroBottom: number, headerHeight: number): boolean {
  return scrollY + headerHeight >= heroBottom;
}
