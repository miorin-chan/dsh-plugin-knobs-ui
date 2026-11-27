# @miorin/dsh-plugin-knobs-ui

Shared React building blocks for the fine-grained settings ("knobs") that DeepSeek Harness plugins draw
on their plugin detail pages.

The name says what the package is not: it is not the native DSH settings interface,
and it covers small adjustments such as modes, visibility, and thresholds.
Components compose the native DSH UI primitives and theme tokens; plugins list the package in `devDependencies`
and inline it into their client bundle at build time.

**Status:** design stage, no release yet.
See [DESIGN.md](DESIGN.md) for scope, distribution, and invariants.

See [README.zh.md](README.zh.md) for the Chinese overview.
