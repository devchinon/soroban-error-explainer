#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { explain, parseContractErrors } from "./explain.js";

const USAGE = `Usage: soroban-error-explainer [options] [message]

Explains the errors in a message, or in text piped to stdin.

  --errors <file.rs>  look up contract codes in a #[contracterror] enum
  --asset             read contract codes as Stellar Asset Contract codes
  --help              show this help`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { errors: { type: "string" }, asset: { type: "boolean" }, help: { type: "boolean" } },
  });
  if (values.help || (positionals.length === 0 && process.stdin.isTTY)) {
    console.log(USAGE);
  } else {
    const log = positionals.length > 0 ? positionals.join(" ") : readFileSync(0, "utf8");
    const contractErrors = values.errors ? parseContractErrors(readFileSync(values.errors, "utf8")) : undefined;
    const found = explain(log, { contractErrors, asset: values.asset });
    if (found.length === 0) {
      console.error("No Soroban error found in that text.");
      process.exitCode = 1;
    }
    for (const e of found) {
      console.log(`${e.raw}\n  ${e.title}\n  ${e.meaning}${e.hint ? `\n  Try: ${e.hint}` : ""}\n`);
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
}
