// localStorage can throw (private mode, blocked storage); fall back to memory so the page still works.
const memory = new Map();
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v === null ? (memory.get(key) ?? fallback) : JSON.parse(v); } catch { return memory.get(key) ?? fallback; }
  },
  set(key, value) { memory.set(key, value); try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};
