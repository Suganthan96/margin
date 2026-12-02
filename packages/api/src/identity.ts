/**
 * Author verification with a Concordium identity, using a zero-knowledge proof.
 *
 * The author's Concordium Wallet proves "the person behind this account is over 18", from the
 * identity a Concordium identity provider verified. Margin learns nothing else: no name, no date
 * of birth, no document. Margin checks:
 *   1. the proof answers the one-time challenge Margin issued (no replays)
 *   2. the zero-knowledge proof is valid against the chain's cryptographic parameters
 *   3. it proves exactly the statement Margin asked for
 *   4. the credential is still active on chain
 *   5. the credential belongs to the payout account the author is verifying, so the
 *      account that receives the money is the one a verified person controls
 */
import { randomBytes } from "node:crypto";
import { AccountAddress, CredentialRegistrationId, verifyMessageSignature } from "@concordium/web-sdk";
import { verifyPresentation } from "@concordium/web-sdk/wasm";
import { CIS4 } from "@concordium/web-sdk/cis4";
import { VerifiablePresentation } from "@concordium/web-sdk";
import { Web3StatementBuilder, getPublicData } from "@concordium/web-sdk/web3-id";
import { client } from "./concordium.ts";

const NETWORK = "Testnet" as const;
const IDENTITY_PROVIDERS = (process.env.IDENTITY_PROVIDERS ?? "0,1,3,4,5").split(",").map(Number);
const MINIMUM_AGE = 18;
const CHALLENGE_TTL = 10 * 60_000;

export class NotVerified extends Error {}

/** What the wallet is asked to prove. Built fresh each time, since "18 years ago" moves daily. */
export function statements() {
  return new Web3StatementBuilder()
    .addForIdentityCredentials(IDENTITY_PROVIDERS, (b) => b.addMinimumAge(MINIMUM_AGE))
    .getStatements();
}

const challenges = new Map<string, { wallet: string; expires: number; statements: ReturnType<typeof statements> }>();

export function newChallenge(wallet: string) {
  for (const [k, v] of challenges) if (v.expires < Date.now()) challenges.delete(k);
  const challenge = randomBytes(32).toString("hex");
  const s = statements();
  challenges.set(challenge, { wallet, expires: Date.now() + CHALLENGE_TTL, statements: s });
  return { challenge, statements: s };
}

const fail = (why: string): never => {
  throw new NotVerified(why);
};
/** One atomic statement as a comparable string: type, attribute and the range or set it covers. */
function normalize(s: any): string {
  const v = (x: unknown) =>
    x && typeof x === "object" && "timestamp" in (x as object) ? String((x as any).timestamp) : String(x);
  return [
    s.type,
    s.attributeTag,
    s.lower !== undefined ? v(s.lower) : "",
    s.upper !== undefined ? v(s.upper) : "",
    Array.isArray(s.set) ? s.set.map(v).sort().join(",") : "",
  ].join("|");
}

const canonical = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x));

export async function verifyAuthor(wallet: string, presentationJson: string) {
  let vp: VerifiablePresentation;
  try {
    vp = VerifiablePresentation.fromString(presentationJson);
  } catch {
    return fail("that isn't a valid proof from the Concordium Wallet");
  }

  // 1. one-time challenge, issued to this wallet
  const issued = challenges.get(vp.presentationContext);
  if (!issued || issued.expires < Date.now()) fail("the verification request expired; please start again");
  if (issued!.wallet !== wallet) fail("this proof was requested for a different account");
  challenges.delete(vp.presentationContext);

  // 4. credentials still active on chain (also gathers the public data the proof is checked against)
  const publicData = await getPublicData(client, NETWORK, vp);
  if (!publicData.every((d) => d.status === CIS4.CredentialStatus.Active)) fail("the identity credential isn't active");

  // 2 + 3. the zero-knowledge proof, and that it proves exactly what was asked
  const params = await client.getCryptographicParameters();
  let proven;
  try {
    proven = verifyPresentation(vp, params, publicData.map((d) => d.inputs));
  } catch (e) {
    return fail(`the proof didn't verify: ${(e as Error).message}`);
  }
  if (proven.challenge !== vp.presentationContext) fail("the proof answers a different challenge");
  // Compare by meaning, not by JSON text: the wallet may order keys or encode values differently.
  const asked = issued!.statements.flatMap((s) => s.statement.map(normalize)).sort();
  const got = proven.credentialStatements.flatMap((s) => (s.statement as unknown[]).map(normalize)).sort();
  if (canonical(asked) !== canonical(got)) {
    console.error("[verify] statement mismatch", { asked, got, raw: canonical(proven.credentialStatements) });
    fail("the proof doesn't prove what Margin asked for");
  }

  // 5. the credential belongs to the payout account
  if (vp.verifiableCredential.length !== 1) fail("expected a proof from exactly one account");
  const did = vp.verifiableCredential[0].credentialSubject.id; // did:ccd:testnet:cred:<credId>
  const credId = did.match(/^did:ccd:testnet:cred:([0-9a-f]+)$/i)?.[1];
  if (!credId) fail("the proof isn't from a testnet account credential");
  const account = await client.getAccountInfo(CredentialRegistrationId.fromHexString(credId!));
  if (account.accountAddress.address !== wallet) {
    fail(`the proof came from account ${account.accountAddress.address}, not ${wallet}; choose the payout account in the wallet`);
  }
  return { wallet, proved: `over ${MINIMUM_AGE}, identity issued by a Concordium identity provider` };
}

// ---------- Returning authors: prove control of the account with a wallet signature ----------


const keyRequests = new Map<string, { wallet: string; expires: number }>();

/** A one-time message for an already-verified author to sign in their wallet. */
export function newKeyMessage(wallet: string) {
  for (const [k, v] of keyRequests) if (v.expires < Date.now()) keyRequests.delete(k);
  const nonce = randomBytes(16).toString("hex");
  const message = `Margin: issue a new publishing key for ${wallet}. One-time code ${nonce}. This doesn't move any funds.`;
  keyRequests.set(message, { wallet, expires: Date.now() + CHALLENGE_TTL });
  return message;
}

/** True when `signature` is the account's own wallet signature over the one-time message issued to it. */
export async function checkKeySignature(wallet: string, message: string, signature: unknown) {
  const issued = keyRequests.get(message);
  if (!issued || issued.expires < Date.now()) fail("the request expired; please start again");
  if (issued!.wallet !== wallet) fail("this message was issued for a different account");
  keyRequests.delete(message);
  const info = await client.getAccountInfo(AccountAddress.fromBase58(wallet));
  let ok = false;
  try {
    ok = await verifyMessageSignature(message, signature as never, info);
  } catch {
    ok = false;
  }
  if (!ok) fail("the signature isn't from this account's key");
}
