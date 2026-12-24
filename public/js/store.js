// localStorage that may be missing, full or forbidden: the game runs anyway.
const mem = {};
export function load(key, fallback) {
  try {
    const v = localStorage.getItem('matador.' + key);
    return v == null ? (key in mem ? mem[key] : fallback) : JSON.parse(v);
  } catch { return key in mem ? mem[key] : fallback; }
}
export function save(key, value) {
  mem[key] = value;
  try { localStorage.setItem('matador.' + key, JSON.stringify(value)); } catch { /* blocked */ }
}
