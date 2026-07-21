# `kernel/` — compiled WASM kernel (generated)

`kernel/pkg/` holds the [`wasm-bindgen`](https://rustwasm.github.io/wasm-bindgen/)
`--target web` output of the SDF lattice renderer: the `.wasm` binary, its JS
glue, and the generated `.d.ts`.

**Do not hand-edit these files.** They are built from a separate, private Rust
source repository and pushed here by that repo's CI on every release. Only
compiled artifacts cross into this public repo — never the Rust source.

The TypeScript app never imports these files directly; it goes through
[`src/kernel-adapter.ts`](../src/kernel-adapter.ts), which wraps the generated
API in a stable, `Result`-shaped surface.
