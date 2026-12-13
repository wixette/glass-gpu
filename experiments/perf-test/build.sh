#!/bin/sh
# Builds the WebAssembly engines. Needs LLVM's clang and wasm-ld (Homebrew: llvm, lld); only
# for rebuilding, since the .wasm files are committed. CLANG and WASM_LD override the paths.
cd "$(dirname "$0")" || exit 1
CLANG=${CLANG:-/opt/homebrew/opt/llvm/bin/clang}; WASM_LD=${WASM_LD:-/opt/homebrew/opt/lld/bin/wasm-ld}
build() { out=$1; shift
  "$CLANG" --target=wasm32 -O3 -ffp-contract=off -fno-builtin -mnontrapping-fptoint -mbulk-memory -Wall -Wno-unknown-pragmas "$@" -c engine.c -o "$out.o" &&
  "$WASM_LD" --no-entry --strip-all -z stack-size=65536 "$out.o" -o "$out.wasm"; rm -f "$out.o"; }
build engine && build engine-simd -msimd128 -DSIMD && ls -l ./*.wasm
