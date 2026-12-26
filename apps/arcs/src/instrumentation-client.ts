// Next supports Safari from 16.4, and groupBy came in 17.4
Map.groupBy ??= <K, T>(xs: Iterable<T>, key: (x: T, i: number) => K) => {
  const groups = new Map<K, T[]>();
  let i = 0;
  for (const x of xs) {
    const k = key(x, i++);
    const group = groups.get(k);
    if (group) group.push(x);
    else groups.set(k, [x]);
  }
  return groups;
};
Object.groupBy ??= <K extends PropertyKey, T>(xs: Iterable<T>, key: (x: T, i: number) => K) => Object.fromEntries(Map.groupBy(xs, key)) as Partial<Record<K, T[]>>;
