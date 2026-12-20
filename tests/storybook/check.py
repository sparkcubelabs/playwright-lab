"""Reject missing, repeated, failed, flaky, skipped or unexpected Storybook cases."""
import json
from pathlib import Path

STATES = ['pending', 'empty', 'blocked', 'failed', 'stale']
CHECKS = ['render', 'behavior', 'accessibility', 'width 320', 'width 1280', 'light', 'dark']
EXPECTED = {f'{state} {case}' for state in STATES for case in CHECKS} | {'manager docs'}


def specs(data):
    yield from data.get('specs', [])
    for suite in data.get('suites', []):
        yield from specs(suite)


def summarize(data):
    rows = []
    for spec in specs(data):
        tests = spec['tests']
        test = tests[0] if len(tests) == 1 else {}
        results = test.get('results', [])
        run = results[0] if len(results) == 1 else {}
        passed = (spec.get('ok') is True and test.get('expectedStatus') == 'passed'
                  and test.get('status') == 'expected' and run.get('status') == 'passed'
                  and run.get('retry') == 0 and not run.get('errors'))
        rows.append({'case': spec['title'], 'passed': passed, 'duration_ms': run.get('duration')})
    stats = data['stats']
    complete = (len(rows) == len(EXPECTED) and {r['case'] for r in rows} == EXPECTED
                and all(r['passed'] for r in rows) and data['errors'] == []
                and stats['expected'] == len(EXPECTED)
                and all(stats[k] == 0 for k in ('skipped', 'unexpected', 'flaky')))
    return {'complete': complete, 'passed': sum(r['passed'] for r in rows), 'cases': rows}


def check_scans(artifacts):
    for state in STATES:
        files = list(artifacts.rglob(f'axe-{state}.json'))
        if len(files) != 1 or files[0].resolve() != files[0].absolute():
            raise ValueError(f'Expected one axe report for {state}')
        scan = json.loads(files[0].read_text())
        if not scan['passes'] or scan['violations'] != []:
            raise ValueError(f'Missing axe passes or violations found for {state}')
        for rule in scan['incomplete']:
            print(f"Manual accessibility review for {state}: {rule['id']}")


if __name__ == '__main__':
    report = Path('test-results/storybook/report.json')
    result = summarize(json.loads(report.read_text()))
    if not result['complete']:
        raise SystemExit('Incomplete Storybook evidence')
    check_scans(report.parent / 'artifacts')
    print(f"Chromium Storybook cases passed {result['passed']}/{len(EXPECTED)}")
