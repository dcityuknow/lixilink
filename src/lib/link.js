// Link format: <page>#/c/<one-time secret>.<balance id>.<expiry>[.<note>]
// Everything sits after "#", which browsers do not send to the web server.
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export const encodeLink = (base, { secret, balanceId, expiry, note }) =>
  `${base.split("#")[0]}#/c/${secret}.${balanceId}.${expiry}${note ? "." + b64(note) : ""}`;

export function parseLink(hash) {
  const m = hash.match(/^#\/c\/(S[A-Z2-7]{55})\.([0-9a-f]{72})\.(\d+)(?:\.([A-Za-z0-9_-]{1,400}))?$/);
  if (!m) return null;
  let note = "";
  try { note = m[4] ? unb64(m[4]) : ""; } catch { /* a damaged note never blocks the money */ }
  return { secret: m[1], balanceId: m[2], expiry: Number(m[3]), note };
}
