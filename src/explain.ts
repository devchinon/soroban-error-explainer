/** Error types the Soroban host reports, as in Error(<type>, <code>). */
export const HOST_TYPES: Record<string, string> = {
  WasmVm: "The contract's WebAssembly code stopped. A Rust panic is the usual cause.",
  Context: "The host refused a call because of the state the call was made in.",
  Storage: "Something went wrong reading or writing ledger storage.",
  Object: "The contract used a host object, such as a Vec, Map or Bytes, incorrectly.",
  Crypto: "A hash, key or signature operation failed.",
  Events: "The contract published an event the host could not accept.",
  Budget: "The call used more CPU or memory than one transaction may use.",
  Value: "A value could not be converted to or from the type the contract expected.",
  Auth: "Authorization failed. Someone who had to approve this call did not.",
};

export const HOST_CODES: Record<string, string> = {
  ArithDomain: "A calculation overflowed or divided by zero.",
  IndexBounds: "An index was outside the collection.",
  InvalidInput: "An argument was not valid.",
  MissingValue: "Something that had to exist was not found.",
  ExistingValue: "Something already exists and cannot be created again.",
  ExceededLimit: "A limit was exceeded.",
  InvalidAction: "The action is not allowed here. Contract panics also show up this way.",
  InternalError: "The host hit an internal error.",
  UnexpectedType: "A value had a different type than expected.",
  UnexpectedSize: "A value had a different size than expected.",
};

const HINTS: Record<string, string> = {
  "WasmVm.InvalidAction": "Look for unwrap(), expect() or panic!() in the function you called.",
  "Storage.MissingValue": "Check that the contract was initialized and that the entry has not expired.",
  "Storage.ExceededLimit": "The transaction touched an entry outside its footprint. Simulate again and use the new footprint.",
  "Budget.ExceededLimit": "Do less work per call, for example by splitting a batch.",
  "Auth.InvalidAction": "Check who require_auth() is called on, and that this address signed.",
};

/** Codes used by the built-in Stellar Asset Contract. */
export const ASSET_CONTRACT: Record<number, [string, string]> = {
  1: ["InternalError", "The asset contract hit an internal error."],
  2: ["OperationNotSupportedError", "This asset does not support that operation."],
  3: ["AlreadyInitializedError", "The asset contract is already set up."],
  4: ["UnauthorizedError", "The caller is not allowed to do this."],
  5: ["AuthenticationError", "The signature check failed."],
  6: ["AccountMissingError", "The account does not exist on the ledger."],
  7: ["AccountIsNotClassic", "The address is not a classic account."],
  8: ["NegativeAmountError", "The amount is negative."],
  9: ["AllowanceError", "The allowance is too low or has expired."],
  10: ["BalanceError", "The balance is too low, or would go outside its limits."],
  11: ["BalanceDeauthorizedError", "The issuer has frozen this balance."],
  12: ["OverflowError", "The amount is too large."],
  13: ["TrustlineMissingError", "The account has no trustline for this asset."],
};

export interface ContractError {
  name: string;
  doc: string;
}

export interface Explanation {
  raw: string;
  title: string;
  meaning: string;
  hint?: string;
}

/** Reads the variants of every #[contracterror] enum in some Rust source. */
export function parseContractErrors(source: string): Map<number, ContractError> {
  const found = new Map<number, ContractError>();
  const enums = /#\[contracterror\][\s\S]*?enum\s+\w+\s*\{([\s\S]*?)\n?\}/g;
  for (const [, body = ""] of source.matchAll(enums)) {
    let doc: string[] = [];
    for (const line of body.split("\n").map((l) => l.trim())) {
      const comment = /^\/\/\/\s?(.*)$/.exec(line);
      if (comment) {
        doc.push(comment[1] ?? "");
        continue;
      }
      const variant = /^(\w+)\s*=\s*(\d+)\s*,?/.exec(line);
      if (variant) found.set(Number(variant[2]), { name: variant[1]!, doc: doc.join(" ") });
      if (line !== "" && !line.startsWith("#[")) doc = [];
    }
  }
  return found;
}

export interface Options {
  /** Variants from the contract's own source. */
  contractErrors?: Map<number, ContractError>;
  /** Read contract codes as Stellar Asset Contract codes. */
  asset?: boolean;
}

/** Finds each distinct Error(...) in a log and explains it, in order. */
export function explain(log: string, options: Options = {}): Explanation[] {
  const seen = new Set<string>();
  const results: Explanation[] = [];
  for (const match of log.matchAll(/Error\((\w+),\s*(#?\w+)\)/g)) {
    const [raw, type = "", code = ""] = match;
    if (seen.has(raw)) continue;
    seen.add(raw);
    results.push(type === "Contract" ? explainContract(raw, code, options) : explainHost(raw, type, code));
  }
  return results;
}

function explainContract(raw: string, code: string, options: Options): Explanation {
  const number = Number(code.replace("#", ""));
  const own = options.contractErrors?.get(number);
  if (own) return { raw, title: own.name, meaning: own.doc || "The contract returned this error itself." };
  const asset = ASSET_CONTRACT[number];
  if (options.asset && asset) return { raw, title: asset[0], meaning: asset[1] };
  return {
    raw,
    title: `Contract error ${number}`,
    meaning: "The contract returned its own error code. Only its source code says what the number means.",
    hint: asset
      ? `Pass --errors <file.rs> to look it up. If this came from a Stellar asset, it is ${asset[0]}: ${asset[1]}`
      : "Pass --errors <file.rs> to look it up.",
  };
}

function explainHost(raw: string, type: string, code: string): Explanation {
  const known = [HOST_TYPES[type], HOST_CODES[code]].filter((s) => s !== undefined);
  return {
    raw,
    title: `${type} / ${code}`,
    meaning: known.join(" ") || "This is not an error type I know.",
    hint: HINTS[`${type}.${code}`],
  };
}
