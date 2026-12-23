# soroban-error-explainer

`Error(Contract, #10)` doesn't tell you much. This command-line tool finds the errors in a Soroban log and says what they mean.

```text
$ soroban-error-explainer "HostError: Error(WasmVm, InvalidAction)"
Error(WasmVm, InvalidAction)
  WasmVm / InvalidAction
  The contract's WebAssembly code stopped. A Rust panic is the usual cause. The action is not allowed here. Contract panics also show up this way.
  Try: Look for unwrap(), expect() or panic!() in the function you called.
```

## Run it

Needs Node.js 22.13 or later.

```sh
npm install
npm run build
node dist/src/cli.js "Error(Contract, #10)"
```

You can pipe a whole log in too:

```sh
stellar contract invoke ... 2>&1 | node dist/src/cli.js
```

## Contract error codes

Every contract picks its own numbers, so `#2` means something different in each one. Point the tool at the Rust file with the `#[contracterror]` enum and it uses those names and doc comments:

```sh
node dist/src/cli.js --errors examples/errors.rs "Error(Contract, #2)"
```

For a Stellar asset, use `--asset`. Without either option, the tool says it doesn't know instead of guessing.

## Limits

- The Rust file is read with a simple pattern, not a full parser. Variants need an explicit number on their own line.
- It explains the error, not the transaction. It never connects to a network.

## Tests

```sh
npm test
```
