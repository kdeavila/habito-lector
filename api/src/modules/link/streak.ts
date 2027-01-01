export function sharedStreak(days: string[], today: string): { current: number; best: number } {
  const unique = [...new Set(days.filter((day) => day <= today))].sort();
  let current = 0,
    best = 0,
    previous = 0;
  for (const day of unique) {
    const value = Date.parse(`${day}T00:00:00Z`);
    current = value - previous === 86400000 ? current + 1 : 1;
    best = Math.max(best, current);
    previous = value;
  }
  return { current: Date.parse(`${today}T00:00:00Z`) - previous <= 86400000 ? current : 0, best };
}
