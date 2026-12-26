// Turn SDK / Horizon failures into an i18n key the UI can explain.
const RESULT = {
  op_underfunded: "underfunded", tx_insufficient_balance: "underfunded", op_low_reserve: "low_reserve",
  op_no_trust: "needs_trustline", op_does_not_exist: "already_taken", op_cannot_claim: "cannot_claim",
  tx_too_late: "too_late", tx_bad_seq: "bad_seq", op_already_exists: "bad_seq",
};
export function errorKey(e) {
  if (e?.code && typeof e.code === "string" && /^[a-z_]+$/.test(e.code)) return { key: e.code };
  const c = e?.response?.data?.extras?.result_codes;
  if (c) {
    const hit = [...(c.operations || []), c.transaction].find((x) => RESULT[x]);
    return hit ? { key: RESULT[hit] } : { key: "rejected", detail: JSON.stringify(c) };
  }
  return { key: "network", detail: e?.message || String(e) };
}
