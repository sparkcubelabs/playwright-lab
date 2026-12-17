# Maintainer security review

## Before sharing a commit

Run these commands from a trusted checkout. Inspect the remote before fetching.
The history scan covers locally available refs. Review any additional forks,
pull requests and GitHub-hosted data separately.

```bash
git remote -v
git fetch origin --tags
git rev-parse --is-shallow-repository
git log --all --format='%an <%ae>%n%cn <%ce>' | sort -u
git for-each-ref --format='%(refname) %(taggeremail)' refs/tags
gitleaks git --redact=100 --log-opts="--all" .
python3 scripts/check_supply_chain.py --inventory
npm audit --package-lock-only --include=dev --audit-level=low --ignore-scripts
```

Use a full clone. Check the scanner processed commits. Inspect messages, tag
annotations, screenshots, release files, previous Actions logs, artifacts and
traces manually. Keep raw output private. If a credential is found, follow
[the incident procedure](../SECURITY.md). Review all other findings before sharing.

The Python check examines working-tree manifests and lock metadata plus filenames
in the Git index. Stage only reviewed files before the final check. It requires
the public npm registry, SHA-512 metadata and declared licenses. It permits only
the two workspace links and the existing fsevents 2.3.3 installation flag.
Keep lifecycle scripts disabled. Inspect new install hooks and package contents
before changing policy. npm ci verifies downloaded packages against the lock.
A matching hash alone cannot establish publisher trust.

## GitHub controls to verify

- Require two-factor authentication for organization members after checking member
  readiness and account recovery. Review installed apps, deployment keys and write access.
- Enable dependency graph, Dependabot alerts and security updates, secret scanning,
  push protection, private vulnerability reporting and CodeQL default setup for
  JavaScript/TypeScript, Python and Actions where offered. Inspect the first results.
- Keep Actions read-only by default. Require approval for all outside contributors.
  Review every workflow and script change before running it. Use GitHub-hosted runners.
  Keep secrets out of fork jobs and avoid privileged execution of PR code.
- Protect main against deletion and force pushes. Require pull requests and the
  actual Chromium, Firefox and WebKit checks after they run successfully. A solo
  maintainer can use zero required peer approvals. Block changes and deletion of
  existing v* tags. Verify rules are active after visibility changes.
- Confirm the reporting form works for a signed-in non-maintainer. Test public
  README and release access signed out. Review historic logs and expiring artifacts
  separately. Recheck the [release checklist](RELEASE.md) for each new tag.

## Rights and privacy

Review the source of code, screenshots, agent instructions and examples. Verify
rights to publish any third-party or AI-assisted contributions and check employment,
confidentiality and side-project obligations. Use only synthetic fixtures. Avoid
customer data, internal URLs, workplace assets and personal contact details in logs.
Review applicable operator identification and privacy duties for the organization,
website and profiles separately before adding hosting, analytics or contact forms.
Keep any required public legal notice reachable without embedding private data in Git.

See [GitHub security setup](https://docs.github.com/en/code-security/getting-started/quickstart-for-securing-your-repository)
and [secure use of Actions](https://docs.github.com/en/actions/reference/security/secure-use).
