// Two ways to sign: a testnet key kept in this browser, or the Freighter extension.
import { Keypair, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { getNetwork, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { PASSPHRASE, codeError } from "./tx.js";
import { store } from "./store.js";

export function browserSigner() {
  let secret = store.get("sender");
  if (!secret || !StrKey.isValidEd25519SecretSeed(secret)) { secret = Keypair.random().secret(); store.set("sender", secret); }
  const kp = Keypair.fromSecret(secret);
  return { kind: "browser", publicKey: kp.publicKey(), secret, sign: async (tx) => { tx.sign(kp); return tx; } };
}

export async function freighterSigner() {
  if (!(await isConnected()).isConnected) throw codeError("no_freighter");
  const access = await requestAccess();
  if (access.error || !access.address) throw codeError("freighter_refused");
  if ((await getNetwork()).networkPassphrase !== PASSPHRASE) throw codeError("freighter_network");
  const publicKey = access.address;
  return {
    kind: "freighter", publicKey,
    sign: async (tx) => {
      const r = await signTransaction(tx.toXDR(), { networkPassphrase: PASSPHRASE, address: publicKey });
      if (r.error || !r.signedTxXdr) throw codeError("freighter_refused");
      return TransactionBuilder.fromXDR(r.signedTxXdr, PASSPHRASE);
    },
  };
}
