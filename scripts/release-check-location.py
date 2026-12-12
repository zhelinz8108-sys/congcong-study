"""Show only known release step names and code locations. Never forward a worker log."""
import json
from pathlib import Path
import re
import sys

CHECKS = (
    'check-release-version.mjs', 'check-extension-practice-content.mjs',
    'check-subject-navigation.mjs', 'check-math-final-exams.mjs',
    'check-english-layout-release.mjs', 'check-english-six-knowledge-release.mjs',
    'check-toefl-temp-release.mjs', 'check-graded-wordbooks.mjs',
)
MARKERS = {
    'Deployed commit and Next build ID verification passed.': 'version',
    '"compiledPublicReads":': 'extensions',
    'English homepage navigation verified.': 'english-home',
    'Math homepage navigation verified.': 'math-home',
    'Annual native knowledge verified on port': 'knowledge',
    'PEP grade six grammar directory and 12 protected lessons verified.': 'pep',
    'Complete HTML math atlas verified:': 'atlas',
    'Dated listening read-only verification passed:': 'listening',
    'Database, storage, Chinese, mathematics result assessments, English and TOEFL GET checks passed.': 'complete',
}


def report(log):
    markers, locations, errors = [], set(), set()
    for line in log:
        line = line.strip()[:1024]
        for prefix, label in MARKERS.items():
            if prefix in line and len(markers) < 16:
                markers.append(label)
        for error in ('AssertionError', 'TypeError', 'ReferenceError', 'SyntaxError', 'TimeoutError', 'Error'):
            if line.startswith(error):
                errors.add(error)
        if line.startswith('at ') or line.startswith('file:'):
            for file in (*CHECKS, '[eval1]', '[eval]'):
                match = re.search(r'/' + re.escape(file) + r':([1-9][0-9]{0,3})\b', line)
                if match and len(locations) < 6:
                    locations.add((file, int(match[1])))
    return {'completedChecks': markers, 'locations': sorted(locations), 'errorTypes': sorted(errors)}


if __name__ == '__main__':
    name = '5e2cad2db88f85c6c387ae4c2133b8236cbaf481-48934109502-1'
    folder = Path('/www/study-plan-data/backups') / ('before-main-' + name)
    assert folder.resolve(strict=True) == folder
    for file in ('receipt.json', 'verify.log'):
        item = folder / file
        assert not item.is_symlink() and item.is_file()
    receipt = json.loads((folder / 'receipt.json').read_text())
    assert receipt['release'] == name and receipt['status'] == 'preparation-failed'
    with (folder / 'verify.log').open(encoding='utf-8', errors='replace') as log:
        print(json.dumps(report(log)))
    import shutil, subprocess
    stage = Path('/www/study-plan-releases') / name
    assert stage.resolve(strict=True) == stage
    print('Headroom MiB', shutil.disk_usage(stage).free // 2**20, shutil.disk_usage(folder).free // 2**20)
    for relative in ('.next', 'node_modules', 'src', 'content', 'public'):
        size = subprocess.check_output(['du', '-sx', '-B1', str(stage / relative)]).split()[0]
        print(relative, 'MiB', int(size) // 2**20)
