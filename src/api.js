// Small wrapper around fetch that throws on API errors
export async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// 377.9 -> "6:17.9"
export function formatTime(sec) {
  const t = Math.round(sec * 10) / 10;
  const m = Math.floor(t / 60);
  const s = (t - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

// "6:17.9" -> 377.9  (plain seconds like "88.6" also work)
export function parseTime(str) {
  const text = str.trim();
  if (!text) return NaN;
  if (text.includes(':')) {
    const [m, s] = text.split(':');
    if (!/^\d+$/.test(m) || s === '' || isNaN(s)) return NaN;
    return Number(m) * 60 + Number(s);
  }
  return Number(text);
}
