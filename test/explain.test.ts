import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { explain, parseContractErrors } from "../src/explain.js";

const contractErrors = parseContractErrors(readFileSync("examples/errors.rs", "utf8"));

test("explains a host error and suggests a next step", () => {
  const [e] = explain("HostError: Error(WasmVm, InvalidAction)");
  assert.equal(e?.title, "WasmVm / InvalidAction");
  assert.match(e?.hint ?? "", /unwrap/);
});

test("reads names and doc comments from a contracterror enum", () => {
  assert.deepEqual([...contractErrors.keys()], [1, 2, 3]);
  assert.deepEqual(contractErrors.get(2), { name: "DeadlinePassed", doc: "The deadline for this payment has passed." });
  assert.deepEqual(contractErrors.get(3), { name: "AlreadyPaid", doc: "" });
});

test("ignores enums that are not contract errors", () => {
  assert.equal(parseContractErrors("enum Color {\n Red = 1,\n}").size, 0);
});

test("uses the contract's own names when they are given", () => {
  const [e] = explain("Error(Contract, #2)", { contractErrors });
  assert.equal(e?.title, "DeadlinePassed");
});

test("does not guess what an unknown contract code means", () => {
  const [e] = explain("Error(Contract, #10)");
  assert.equal(e?.title, "Contract error 10");
  assert.match(e?.hint ?? "", /If this came from a Stellar asset/);
});

test("reads asset contract codes when asked", () => {
  assert.equal(explain("Error(Contract, #13)", { asset: true })[0]?.title, "TrustlineMissingError");
});

test("lists each error in a log once, in order", () => {
  const log = "Error(Contract, #1) ... Error(Auth, InvalidAction) ... Error(Contract, #1)";
  assert.deepEqual(explain(log).map((e) => e.raw), ["Error(Contract, #1)", "Error(Auth, InvalidAction)"]);
});

test("finds nothing in ordinary text", () => {
  assert.deepEqual(explain("transaction submitted"), []);
});
