# Contributing

Start with a small reproducible example and the affected requirement or test ID.
Report vulnerabilities through the [security policy](SECURITY.md). Keep discussions
respectful, focus on the behavior under review and avoid personal information.

1. Follow the [setup instructions](README.md) on a topic branch. Use synthetic data.
2. Add a regression test for behavior changes. Update the [traceability matrix](docs/TRACEABILITY-MATRIX.md)
   when coverage changes. Keep retries, thresholds and expected counts honest.
3. Run `python3 scripts/check_supply_chain.py`, `npm run validate` and `npm run build`.
   For documentation changes, run `python3 scripts/check_docs.py` and `git diff --check`. Check command examples against the current scripts. For board changes, select the [relevant rehearsal](tests/release/README.md). Run affected browser suites. Report failures and anything you could not run.
4. Submit a focused pull request with reproduction steps and sanitized results.
   Explain dependency changes and any new permissions or lifecycle scripts.

Only submit material you have the right to contribute under the [MIT license](LICENSE).
Identify third-party sources and retain required notices. Review AI-assisted changes
yourself. Never upload employer code, private fixtures or credentials.
