/**
 */
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** viewBox birimi başına ekran pikseli. */
export function mapScale(clientWidth: number, viewBoxWidth: number): number {
  return clientWidth > 0 && viewBoxWidth > 0 ? clientWidth / viewBoxWidth : 1;
}


}

}


}
