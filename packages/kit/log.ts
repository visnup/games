/**
 * How many of a game's `total` decisions it takes for its log to reach `line`, where `lines` is
 * the log's length after `n` of them.
 */
export function decisionsTo(total: number, lines: (n: number) => number, line: number) {
  let [lo, hi] = [0, total];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lines(mid) > line) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
