# Contributing

Thanks for helping. Bug reports, fixes and small features are all welcome. For anything big, open an issue first so we can agree on the approach.

The full guide is at **[letso-docs.soysal.co/develop/contributing](https://letso-docs.soysal.co/develop/contributing/)**. In short:

1. Set up with the [Quick start](https://letso-docs.soysal.co/start-here/quick-start/) and follow the [Code style](https://letso-docs.soysal.co/develop/code-style/).
2. Branch from `main` as `<type>/<short_snake_case_title>`. Commit as `<type>: [<scope>]: <message>`.
3. Add tests: every API route change needs a success case, a validation error and a dependency failure.
4. Run `pnpm lint`, `pnpm vitest run` and `pnpm e2e` before opening the PR.
5. Keep PRs small and rebase on `main`.

Be kind and assume good intent.
