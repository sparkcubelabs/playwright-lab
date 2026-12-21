# Third-party dependency review

The [MIT license](LICENSE) covers original project material. Dependencies,
browser binaries and external tools retain their own licenses.

Run `python3 scripts/check_supply_chain.py --inventory` to list locked registry
paths, versions and declared licenses, including development and platform-specific
entries. The 2.0.0 candidate lock contains 0BSD, MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0,
BlueOak-1.0.0 and MPL-2.0 declarations. Review changes in every dependency PR.

Review the separately fetched [Swagger UI distribution](contracts/v2/README.md), Playwright browser builds, Postman CLI and the PostgreSQL, WebKit, k6 and Grafana images separately from the npm inventory. A lockfile audit does not cover those artifacts.

Before distributing a bundle, container or binary, identify exactly what ships.
Inspect the corresponding package LICENSE, COPYING and NOTICE files, preserve
required attribution and review source availability obligations for covered files.
Include the applicable notices with that distribution. This inventory guide alone
does not satisfy redistribution requirements. Keep dependency trees and browser
binaries out of source archives.
