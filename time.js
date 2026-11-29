// Convertit une date et une heure de Paris ("2026-12-01", "09:00") en date ISO UTC.
// Nécessaire car le serveur tourne en heure UTC.
export function parisToISO(dateStr, timeStr) {
  const guess = new Date(`${dateStr}T${timeStr}:00Z`);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(guess);
  const h = Number(parts.find((p) => p.type === 'hour').value);
  const m = Number(parts.find((p) => p.type === 'minute').value);
  const [th, tm] = timeStr.split(':').map(Number);
  let diff = h * 60 + m - (th * 60 + tm);
  if (diff < -720) diff += 1440;
  if (diff > 720) diff -= 1440;
  return new Date(guess.getTime() - diff * 60000).toISOString();
}
