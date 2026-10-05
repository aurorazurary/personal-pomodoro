export function formatHours(h: number): string {
  if (h === 0) return "0 h";
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${h < 100 ? Number(h.toFixed(1)) : Math.round(h)} h`;
}
