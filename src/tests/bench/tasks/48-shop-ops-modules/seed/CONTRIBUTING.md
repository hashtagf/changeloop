# Contributing

- Every exported function in `src/` has a JSDoc block (`/** ... */`) directly
  above it that describes its parameters and return value.
  `npm run docs-check` enforces this.
- Money is integer cents. Never use floating-point amounts.
