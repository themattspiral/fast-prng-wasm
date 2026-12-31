# fast-prng-wasm Examples

Runnable examples demonstrating how to use `fast-prng-wasm` across different environments. Each is a self-contained project with its own `package.json` and README.

| Example | What it shows | Environment |
|---------|---------------|-------------|
| [**basic-usage**](basic-usage) | Core API walkthrough (value types, bulk arrays, seeding, buffer reuse, a π estimate, and a dice simulator) | Node (TypeScript via `tsx`) |
| [**pmc**](pmc) | Pi Monte Carlo across parallel `worker_threads`, sharing seeds with a unique stream per worker | Node |
| [**browser-umd**](browser-umd) | Loading the UMD build with a plain `<script>` tag; interactive single values, histogram, and a Monte Carlo π scatter plot | Browser |
| [**playground**](playground) | Interactive tour of the features the library adds beyond `Math.random` (reproducibility, parallel streams, SIMD throughput, output formats, and why generator quality matters). [**Live demo**](https://themattspiral.github.io/fast-prng-wasm/) | Browser (Vite + React) |
| [**assemblyscript-consumer**](assemblyscript-consumer) | Importing the AssemblyScript sources and using a PRNG directly in WASM, with no JavaScript wrapper | AssemblyScript → WASM |

## Build prerequisite

Each example depends on the library locally (`"fast-prng-wasm": "file:../.."`). In your own project you would instead `npm install fast-prng-wasm`.

- **basic-usage**, **pmc**, **browser-umd**, and **playground** consume the compiled library, so build it first from the repo root:
  ```sh
  npm install
  npm run build
  ```
- **assemblyscript-consumer** is the exception. It uses the checked-in AssemblyScript sources in `assembly/` directly, so it **doesn't need a build of the library**, only its own AssemblyScript to be compiled. See its README.

Then follow the individual example's README to run it.
