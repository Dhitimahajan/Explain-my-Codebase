"""Repeatable Phase 1 checks. Run from any directory with the project Python."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='Run real GitHub tests and install/build React (requires internet).')
    parser.add_argument('--browser', action='store_true', help='Test the workspace in Chromium. Combine with --live for CDN rendering and React.')
    args = parser.parse_args()
    results = []
    def run(name, command, cwd=ROOT, env=None, timeout=300):
        print(f'\n=== {name} ===', flush=True)
        try:
            status = subprocess.run(command, cwd=cwd, env=env, timeout=timeout).returncode
            result = 'PASS' if status == 0 else f'FAIL (exit {status})'
        except (OSError, subprocess.TimeoutExpired) as exc:
            result = f'BLOCKED ({type(exc).__name__})'
        results.append((name, result))
        return result == 'PASS'
    env = dict(os.environ, RUN_LIVE_GITHUB_TESTS='0')
    run('Offline backend tests', [sys.executable, '-m', 'pytest', 'backend/tests', '-q'], env=env)
    run('Python syntax', [sys.executable, '-m', 'compileall', '-q', 'backend', 'run.py'])
    node = shutil.which('node')
    if node:
        run('Legacy JavaScript syntax', [node, '--check', 'backend/app/static/app.js'])
    else:
        results.append(('Legacy JavaScript syntax', 'BLOCKED (Node not installed)'))
    react_built = False
    if args.live:
        run('Live GitHub tests', [sys.executable, '-m', 'pytest', 'backend/tests/test_ingester.py', '-q'], env=dict(env, RUN_LIVE_GITHUB_TESTS='1'))
        npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm')
        if npm:
            if run('React dependency installation', [npm, 'ci', '--fetch-retries=0', '--fetch-timeout=30000'], cwd=ROOT/'frontend'):
                react_built = run('React production build', [npm, 'run', 'build'], cwd=ROOT/'frontend')
            else:
                results.append(('React production build', 'BLOCKED (dependency install unsuccessful)'))
        else:
            results.append(('React production build', 'BLOCKED (npm not installed)'))
    else:
        results.extend([('Live GitHub tests', 'NOT RUN (use --live)'), ('React production build', 'NOT RUN (use --live)')])
    if args.browser:
        command = [sys.executable, 'verification/browser_smoke.py']
        if react_built:
            command.append('--react')
        run('Browser with external assets blocked', [*command, '--offline'])
        if args.live:
            run('Browser with CDN Mermaid and Prism', command)
    else:
        results.append(('Browser integration', 'NOT RUN (use --browser)'))
    print('\n=== Verification summary ===')
    for name, result in results:
        print(f'{name}: {result}')
    print('Cloud provider tests use test doubles. Live model generation is a separate check.')
    return 0 if all(r == 'PASS' or r.startswith('NOT RUN') for _, r in results) else 1

if __name__ == '__main__':
    raise SystemExit(main())
