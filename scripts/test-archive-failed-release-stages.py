"""Use only synthetic files to test verified relocation and rejection paths."""
import importlib.util
import json
import os
import runpy
from pathlib import Path
import tempfile
from unittest.mock import patch
from types import SimpleNamespace

spec = importlib.util.spec_from_file_location('archive_stage', Path(__file__).with_name('archive-failed-release-stages.py'))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
checks = []


def reject(name, function):
    try:
        function()
    except (ValueError, OSError):
        checks.append(name)
    else:
        raise AssertionError(name)


# Staging the 300 verified playback tracks does not shrink the size of any
# archive or the measured rsync payload. Only their old upload estimate changes.
app = (Path(__file__).resolve().parents[1] / 'study-plan').resolve()
playback = runpy.run_path(str(app / 'scripts/stage-playback.py'))
fast = runpy.run_path(str(Path(__file__).with_name('prepare-fast-release-space.py')))
assert playback['TRACKS'] == helper.PLAYBACK_NAMES
assert helper.PLAYBACK_PLAN == fast['PLAYBACK_PLAN']
assert playback['MEDIA_FOLDERS'] == helper.MEDIA_FOLDERS
assert playback['MEDIA_PLANS'] == helper.MEDIA_PLANS == fast['MEDIA_PLANS']
assert helper.MEDIA_PLANS == (helper.BASE_MEDIA_PLAN, helper.MEDIA_PLAN)
full = playback['inventory'](app)
if playback['digest'](full) in helper.MEDIA_PLANS:
    practice = {k for k in full if k.startswith('content/toefl-temp/audio/')}
    sealed = {k for k in full if k.startswith('content/chinese-six/sealed/pages/')}
    assert len(practice) == 38 and len(sealed) == 276
    reviews = set(playback['REVIEW_FILES'])
    assert len(reviews) == 41 and reviews <= full.keys()
    assert all('math-final' not in name and 'pep-six-grammar-reader' not in name for name in reviews)
    assert set(playback['matching_tracks'](app, set(full) - reviews, full)) == set(helper.PLAYBACK_NAMES)
    finals = {f'content/english-finals/audio/{i}.mp3' for i in range(1, 11)}
    assert finals == set(playback['FINAL_AUDIO'])
    base = {k: v for k, v in full.items() if k not in finals}
    assert playback['digest'](base) == helper.BASE_MEDIA_PLAN and len(base) == 7832
    assert not playback['valid_plan']({**base, min(finals): full[min(practice)]})
    historical = {k: v for k, v in base.items() if k not in practice and k not in reviews}
    assert len(historical) == 7753
    assert playback['digest'](historical) == helper.ARCHIVE_MEDIA_PLAN
    assert sum(v[0] for v in historical.values()) == fast['MEDIA_BYTES']
    focus = 'content/english-focus/audio/new.mp3'
    assert not playback['valid_plan']({**full, focus: full[min(practice)]})
    assert playback['matching_tracks'](app, set(full) | {focus}, full) == full
    if playback['digest'](full) == helper.MEDIA_PLAN:
        assert len(full) == 7842 and set(full) - set(base) == finals
        assert sum(v[0] for v in full.values()) == 659565947
        # A revised or missing exam recording returns all ten to the upload.
        def changed(path):
            key = path.relative_to(app).as_posix()
            return [1, 'f' * 64] if key == min(finals) else full[key]
        with patch.dict(playback['matching_tracks'].__globals__, fingerprint=changed):
            assert playback['matching_tracks'](app, set(full), full) == base
            assert playback['inventory'](app) == base
        assert playback['matching_tracks'](app, set(full) - {min(finals)}, full) == base
    checks.append('pinned-english-finals-only-and-new-focus-recordings-stay-in-upload')
    folder = helper.MEDIA_FOLDERS[0] + '/'
    example = next(n for n in full if n.startswith(folder))
    assert not playback['valid_plan']({name: v for name, v in full.items() if name != min(practice)})
    old = {k: [0o644, 0, 0, size, sha, None] for k, (size, sha) in historical.items()}
    old['src/new.ts'] = [0o644, 0, 0, 999, 'sample', None]
    assert helper.code_bytes(old, helper.MEDIA_PLAN) == 999
    assert helper.code_bytes(old, helper.BASE_MEDIA_PLAN) == 999
    copies = {f'src/音频/1. 完整版：朗读句子和单词/{i:03d}.mp3': old[f'public/audio/{i:03d}.mp3'].copy()
              for i in range(1, 101) if i != 20}
    assert sum(row[3] for row in copies.values()) == fast['AUTHORING_BYTES']
    assert helper.code_bytes({**old, **copies}, helper.MEDIA_PLAN) == 999
    different = next(iter(copies.values()))
    different[4] = '0' * 64
    assert helper.code_bytes({**old, **copies}, helper.MEDIA_PLAN) == 999 + different[3]
    assert helper.code_bytes({**old, **copies}, 'wrong') == fast['MEDIA_BYTES'] + fast['AUTHORING_BYTES'] + 999
    checks.append('runtime-downloads-bound-and-historical-upload-omits-only-verified-duplicate-recordings')
    incomplete = {k: v for k, v in old.items() if k != min(sealed)}
    assert helper.code_bytes(incomplete, helper.MEDIA_PLAN) == helper.code_bytes(incomplete)
    worker = (app / 'scripts/release-production.sh').read_text().split('    serve)')[0]
    for check in ('chinese-seal npm run test:chinese-six:sealed', 'chinese npm run test:chinese-six'):
        assert worker.count('build_check ' + check) == 1
        assert worker.index('build_check next-build ') < worker.index('stage-playback.py --restore') < worker.index('build_check ' + check)
    checks.append('sealed-page-and-practice-audio-inventories-bound-and-verified-after-restore')
    assert helper.code_bytes(old, 'wrong') == fast['MEDIA_BYTES'] + 999
    assert set(playback['matching_tracks'](app, set(full) - {example}, full)) == set(helper.PLAYBACK_NAMES)
    old[example][4] = '0' * 64
    assert helper.code_bytes(old, helper.MEDIA_PLAN) == fast['MEDIA_BYTES'] + 999
    assert not playback['valid_plan']({**full, 'public/uploads/not-allowed.mp3': full[example]})
    assert not playback['valid_plan']({**full, example: [0, 'fake']})
    del old[example]
    assert helper.code_bytes(old, helper.MEDIA_PLAN) == helper.code_bytes(old)
    checks.append('tracked-media-verified-completely-before-discount-or-independent-copy')
tracks = {name: full[name] for name in helper.PLAYBACK_NAMES if name in full}
fixture = {name: [0o644, 0, 0, size, sha, None] for name, (size, sha) in tracks.items()}
fixture['src/sample.ts'] = [0o644, 0, 0, 999, 'sample', None]
if helper.hashlib.sha256(json.dumps(tracks).encode()).hexdigest() == helper.PLAYBACK_PLAN:
    assert helper.code_bytes(fixture) == fast['PLAYBACK_BYTES'] + 999
    assert helper.code_bytes(fixture, helper.PLAYBACK_PLAN) == 999
    assert helper.code_bytes(fixture, 'unrecognized') == helper.code_bytes(fixture)
    first = helper.PLAYBACK_NAMES[0]
    fixture[first][4] = 'f' * 64
    assert helper.code_bytes(fixture, helper.PLAYBACK_PLAN) == helper.code_bytes(fixture)
    del fixture[first]
assert helper.code_bytes(fixture, helper.PLAYBACK_PLAN) == helper.code_bytes(fixture)
assert helper.measured_budget(None, None, None) == 0
assert helper.measured_budget(1200, 100, helper.PLAYBACK_PLAN) == 1300
for sizes in [(None, None), (0, 0), (1, 2), (-5, 1), (1, None)]:
    reject('invalid-measurement-rejected', lambda: helper.measured_budget(*sizes, helper.PLAYBACK_PLAN))
checks.append('staged-audio-must-match-entire-verified-plan-in-each-archive-and-both-capacity-checks')

with tempfile.TemporaryDirectory() as apt_folder:
    apt = Path(apt_folder)
    (apt / 'pkgcache.bin').write_bytes(b'synthetic rebuildable binary index')
    (apt / 'srcpkgcache.bin').write_bytes(b'synthetic source binary index')
    (apt / 'sources.list').write_text('synthetic configuration must stay')
    (apt / 'archives').mkdir(); (apt / 'archives/package.deb').write_bytes(b'kept')
    released = helper.release_generated_apt_indexes(apt, os.getuid())
    assert {row['file'] for row in released} == {'pkgcache.bin', 'srcpkgcache.bin'}
    assert (apt / 'sources.list').is_file() and (apt / 'archives/package.deb').is_file()
    assert helper.release_generated_apt_indexes(apt, os.getuid()) == []
    checks.append('only-two-rebuildable-apt-indexes-released-idempotently')
    target = apt / 'unrelated'; target.write_text('must stay')
    (apt / 'pkgcache.bin').symlink_to(target)
    reject('apt-cache-symlink-rejected', lambda: helper.release_generated_apt_indexes(apt, os.getuid()))
    assert target.read_text() == 'must stay'
    (apt / 'pkgcache.bin').unlink()
    os.link(target, apt / 'pkgcache.bin')
    reject('apt-cache-hardlink-rejected', lambda: helper.release_generated_apt_indexes(apt, os.getuid()))
    assert target.read_text() == 'must stay'

with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    releases = root / 'releases'; archives = root / 'archives'
    releases.mkdir(); archives.mkdir(mode=0o700)
    identity = helper.FAILED_RELEASES[0]
    source = releases / identity

    def stage():
        source.mkdir()
        (source / 'scripts').mkdir()
        (source / 'package.json').write_text('{"fixture":true}')
        (source / 'scripts/release-production.sh').write_text('# fixture')
        (source / '资料.txt').write_text('synthetic lesson')

    stage()
    before = helper.tree(source)
    assert helper.relocate(releases, archives, identity) == 'archived-and-verified'
    assert source.is_symlink() and source.readlink() == archives / identity
    assert helper.tree(archives / identity) == before
    assert (source / '资料.txt').read_text() == 'synthetic lesson'
    assert helper.relocate(releases, archives, identity) == 'already-archived'
    checks.append('verified-full-copy-preserves-original-path-and-retry')
    source.unlink()
    import shutil
    shutil.rmtree(archives / identity); (archives / (identity + '.json')).unlink()
    stage()
    (source / '.env.local').write_text('synthetic private value')
    (source / '.env.local').chmod(0o600)
    (source / '.next').mkdir()
    (source / '.next/BUILD_ID').write_text('synthetic-build')
    (source / 'node_modules/.bin').mkdir(parents=True)
    (source / 'node_modules/tool').write_text('synthetic tool')
    (source / 'node_modules/.bin/tool').symlink_to('../tool')
    outside = root / 'outside'; outside.mkdir()
    (outside / 'upload.txt').write_text('synthetic upload')
    (source / 'external').symlink_to('../outside')
    reject('external-relative-link-rejected', lambda: helper.relocate(releases, archives, identity))
    (source / 'external').unlink()
    (source / 'external').symlink_to(outside)
    complete = helper.tree(source)
    assert not any('upload.txt' in name for name in complete), 'External uploads must not be traversed'
    assert helper.relocate(releases, archives, identity) == 'archived-and-verified'
    assert helper.tree(archives / identity) == complete
    assert (source / '.env.local').read_text() == 'synthetic private value'
    assert (source / 'node_modules/.bin/tool').read_text() == 'synthetic tool'
    assert (outside / 'upload.txt').read_text() == 'synthetic upload'
    checks.append('configuration-build-and-links-preserved-without-copying-linked-uploads')
    source.unlink(); shutil.rmtree(archives / identity); (archives / (identity + '.json')).unlink()
    stage(); before = helper.tree(source)
    os.mkfifo(source / 'socket-fixture')
    reject('special-file-rejected', lambda: helper.relocate(releases, archives, identity))
    (source / 'socket-fixture').unlink()
    reject('active-application-rejected', lambda: helper.ensure_inactive(source, identity, app=source))
    with patch.object(helper.subprocess, 'run', return_value=SimpleNamespace(stdout='active-worker')):
        reject('active-worker-rejected', lambda: helper.ensure_inactive(source, identity, app=root / 'active-app'))
    with patch.object(helper.subprocess, 'run', return_value=SimpleNamespace(stdout='')):
        helper.ensure_inactive(source, identity, app=root / 'active-app')
    checks.append('inactive-worker-required-before-relocation')
    reject('other-releases-not-allowed', lambda: helper.relocate(releases, archives, 'previous-important'))
    original_copy = helper.shutil.copytree

    def corrupt(*args, **kwargs):
        result = original_copy(*args, **kwargs)
        (Path(args[1]) / '资料.txt').write_text('damaged')
        return result

    with patch.object(helper.shutil, 'copytree', side_effect=corrupt):
        reject('copy-corruption-retains-source', lambda: helper.relocate(releases, archives, identity))
    assert helper.tree(source) == before and not (archives / identity).exists()
    with patch.object(Path, 'symlink_to', side_effect=OSError('synthetic link failure')):
        reject('failed-pointer-restores-original-source', lambda: helper.relocate(releases, archives, identity))
    assert not source.is_symlink() and helper.tree(source) == before
    assert helper.tree(archives / identity) == before
    checks.append('all-source-files-retained-on-failure')
    assert helper.relocate(releases, archives, identity) == 'archived-and-verified'
    checks.append('verified-copy-resumes-after-pointer-failure')
    cache = root / 'download-cache'; cache.mkdir()
    (cache / 'blob').write_text('synthetic npm package bytes')
    cache_target = root / 'cache-on-data'
    assert helper.move_verified(cache, cache_target, root / 'pending-cache', root / 'cache-receipt.json', 'ubuntu-npm-cacache', mutable=True) == 'archived-and-verified'
    (cache_target / 'new-download').write_text('legitimate later cache write')
    assert helper.move_verified(cache, cache_target, root / 'pending-cache', root / 'cache-receipt.json', 'ubuntu-npm-cacache', mutable=True) == 'already-on-data-disk'
    assert (cache / 'new-download').read_text() == 'legitimate later cache write'
    checks.append('download-cache-remains-writable-through-original-path')

for interrupted in ('partial-copy', 'before-receipt', 'before-pointer', 'during-cleanup', 'changed-archive', 'changed-pending'):
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        releases = root / 'releases'; archives = root / 'archives'
        releases.mkdir(); archives.mkdir(mode=0o700)
        source = releases / identity; source.mkdir()
        (source / 'package.json').write_text('{"fixture":true}')
        (source / 'scripts').mkdir()
        (source / 'scripts/release-production.sh').write_text('fixture')
        (source / '.env.local').write_text('synthetic private value')
        (source / '.env.local').chmod(0o600)
        before = helper.tree(source)
        destination = archives / identity
        pending = releases / ('.archiving-' + identity)
        if interrupted == 'partial-copy':
            partial = archives / (identity + '.partial'); partial.mkdir()
            (partial / 'unfinished').write_text('preserve interrupted copy')
        else:
            shutil.copytree(source, destination)
        if interrupted in ('before-pointer', 'during-cleanup', 'changed-pending'):
            source.rename(pending)
        if interrupted in ('during-cleanup', 'changed-pending'):
            source.symlink_to(destination)
        if interrupted == 'during-cleanup':
            (pending / '.env.local').unlink()
        if interrupted == 'changed-archive':
            (destination / 'package.json').write_text('changed archive')
        if interrupted == 'changed-pending':
            (pending / 'package.json').write_text('changed pending')
        if interrupted.startswith('changed-'):
            reject(interrupted + '-retains-both-copies', lambda: helper.relocate(releases, archives, identity))
            assert source.exists() and destination.exists()
            if interrupted == 'changed-pending':
                assert (pending / 'package.json').read_text() == 'changed pending'
            else:
                assert helper.tree(source) == before
        else:
            assert helper.relocate(releases, archives, identity) in ('archived-and-verified', 'already-archived')
            assert source.is_symlink() and helper.tree(destination) == before
            assert not pending.exists()
            if interrupted == 'partial-copy':
                saved = list(archives.glob(identity + '.interrupted-*'))
                assert len(saved) == 1 and (saved[0] / 'unfinished').read_text() == 'preserve interrupted copy'
            checks.append(interrupted + '-resumes-with-complete-verified-copy')

with patch.object(helper.fcntl, 'flock', side_effect=[BlockingIOError(), None]) as lock_call, patch.object(helper.time, 'sleep'):
    helper.acquire_lock(object())
    assert lock_call.call_count == 2
    checks.append('waits-for-disconnected-worker-lock-before-any-mutation')

with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=6 * 1024**3)), patch.object(helper, 'release_generated_apt_indexes') as cleanup:
    assert helper.prepare_generated_apt_indexes()['released'] == []
    cleanup.assert_not_called()
    checks.append('sufficient-root-capacity-does-not-touch-apt-indexes')
with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=3 * 1024**3)), patch.object(helper, 'release_generated_apt_indexes', return_value=[]) as cleanup:
    helper.prepare_generated_apt_indexes()
    cleanup.assert_called_once_with()
    checks.append('bounded-apt-preparation-reuses-original-two-index-validator')
with tempfile.TemporaryDirectory() as folder:
    root = Path(folder); releases = root / 'releases'; data = root / 'data'
    archives = data / 'failed-release-archives'; archives.mkdir(mode=0o700, parents=True)
    source = releases / helper.INTERRUPTED_UPLOAD; source.mkdir(parents=True)
    (source / 'package.json').write_text('reviewed checkout')
    (source / 'partly-uploaded.bin').write_bytes(b'partial synthetic bytes')
    original = helper.tree(source)
    with patch.object(helper, 'ensure_inactive'), patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=12*1024**3)):
        reject('unrecognized-checkout-retained', lambda: helper.preserve_interrupted_upload(releases, data))
        with patch.object(helper, 'UPLOAD_PACKAGE_SHA256', original['package.json'][4]):
            (source / '.next').mkdir()
            reject('built-stage-retained', lambda: helper.preserve_interrupted_upload(releases, data))
            (source / '.next').rmdir()
            with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=10*1024**3)):
                reject('retain-data-headroom', lambda: helper.preserve_interrupted_upload(releases, data))
            assert not source.is_symlink() and helper.tree(source) == original
            assert helper.preserve_interrupted_upload(releases, data) == 'archived-and-verified'
            assert source.readlink() == archives / helper.INTERRUPTED_UPLOAD
            assert helper.tree(source.readlink()) == original
            assert helper.preserve_interrupted_upload(releases, data) == 'already-archived'
            checks.append('interrupted-transfer-preserved-byte-for-byte-with-existing-path-and-retry')
with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'ensure_inactive') as inactive:
    root = Path(folder)
    data, releases = root / 'data', root / 'releases'
    identity = helper.FAILED_PREFLIGHT
    source = releases / identity
    (source / '.next').mkdir(parents=True)
    (source / '.next/BUILD_ID').write_text('failed-build')
    (source / 'release-metadata.json').write_text(json.dumps(dict(commit=identity.split('-')[0], buildId='failed-build')))
    (source / 'retained').write_bytes(b'fixture')
    archives = data / 'failed-release-archives'
    archives.mkdir(mode=0o700, parents=True)
    receipt = data / 'backups' / ('before-main-' + identity) / 'receipt.json'
    receipt.parent.mkdir(parents=True)
    state = dict(status='deployed', release=identity, commit=identity.split('-')[0],
                 previousDirectory=str(releases / ('previous-' + identity)), oldBuildId='old', newBuildId='failed-build')
    receipt.write_text(json.dumps(state))
    receipt.chmod(0o600)
    preserve = lambda: helper.preserve_failed_preflight(releases, data)
    reject('refuse-deployed-stage', preserve)
    state['status'] = 'preparation-failed'
    receipt.write_text(json.dumps(state))
    with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=10 * 1024**3)):
        reject('preserve-data-reserve', preserve)
    expected = helper.tree(source)
    with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=11 * 1024**3)):
        assert preserve() == 'archived-and-verified'
    assert inactive.called and source.is_symlink() and helper.tree(source.resolve()) == expected
    assert preserve() == 'already-archived'
    checks.append('failed-preflight-fully-verified-and-retry-safe')

spec = importlib.util.spec_from_file_location('preflight_space', Path(__file__).with_name('prepare-fast-release-space.py'))
space = importlib.util.module_from_spec(spec)
spec.loader.exec_module(space)
# Keep this isolated fixture usable as the protected release advances.
helper.MATH_BASELINE = space.PROTECTED.removeprefix('previous-')
space.FAILED_BASELINE = space.PROTECTED
space.FAILED_STAGE = helper.MATH_PREFLIGHT


def stage_fixture(root):
    data, releases, live = root / 'data', root / 'releases', root / 'study-plan'
    archives, backups = data / 'failed-release-archives', data / 'backups'
    archives.mkdir(mode=0o700, parents=True)
    failed, protected = releases / helper.MATH_PREFLIGHT, releases / space.PROTECTED
    older = releases / space.OLDER
    for directory, build in ((live, 'now'), (failed, 'unused'), (protected, 'prior'), (older, 'earlier')):
        (directory / '.next').mkdir(parents=True)
        (directory / '.next/BUILD_ID').write_text(build)
        (directory / 'src').mkdir()
    for release, old, new, status in ((helper.MATH_BASELINE, 'prior', 'now', 'deployed'),
            (space.OLDER.removeprefix('previous-'), 'earlier', 'prior', 'deployed'),
            (helper.MATH_PREFLIGHT, 'now', 'unused', 'preparation-failed')):
        receipt = backups / ('before-main-' + release) / 'receipt.json'
        receipt.parent.mkdir(parents=True)
        receipt.write_text(json.dumps(dict(status=status, release=release, commit=release.split('-')[0],
                oldBuildId=old, newBuildId=new, previousDirectory=str(releases / ('previous-' + release)))))
        receipt.chmod(0o600)
    for directory, build, commit in ((live, 'now', space.COMMIT), (failed, 'unused', helper.MATH_PREFLIGHT.split('-')[0])):
        (directory / 'release-metadata.json').write_text(json.dumps(dict(commit=commit, buildId=build)))
    (failed / 'content').mkdir()
    (failed / 'content/new-edition.bin').write_bytes(b'n' * 65536)
    (failed / '.env.fixture').write_text('private fixture')
    (failed / '.env.fixture').chmod(0o600)
    (failed / 'src/changed.ts').write_text('updated source')
    return data, releases, live, protected, failed, archives


with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'ensure_inactive'), patch.object(space, 'assert_inactive'):
    data, releases, live, protected, failed, archives = stage_fixture(Path(folder))
    for directory in (failed, live, protected):
        (directory / 'src/matched.ts').write_bytes(b'a' * 65536)
    before = helper.tree(failed)
    preserve = lambda: helper.preserve_failed_preflight(releases, data)
    device = releases.stat().st_dev
    def prune(limit):
        return space.prune_duplicates(live, releases, data / 'backups', device, lambda: 0, limit)
    reject('math-same-device-cannot-fund-archive', lambda: prune(70000))
    real_stat = Path.stat
    def separate_disk(path, *args, **kwargs):
        info = real_stat(path, *args, **kwargs)
        if path == archives:
            return SimpleNamespace(st_mode=info.st_mode, st_uid=info.st_uid, st_dev=device+1)
        return info
    with patch.object(Path, 'stat', separate_disk):
        with patch.object(space.shutil, 'disk_usage', return_value=SimpleNamespace(free=10*1024**3)):
            reject('math-low-data-headroom-retains-every-copy', lambda: prune(70000))
        with patch.object(space.shutil, 'disk_usage', return_value=SimpleNamespace(free=11*1024**3)):
            reject('math-insufficient-combined-budget', lambda: prune(10*1024**2))
            assert helper.tree(failed) == before
            try:
                prune(70000)
            except space.InsufficientCapacity as error:
                assert error.metrics['duplicateFilesRemoved'] == 1
            else:
                raise AssertionError('Upload allowed before archive and real free-space check')
    del before['src/matched.ts']
    assert helper.tree(failed) == before
    assert all((path / 'src/matched.ts').read_bytes() == b'a' * 65536 for path in (live, protected))
    checks.append('math-only-failed-triple-verified-bytes-and-recheck-required')
    (failed / 'node_modules').mkdir()
    reject('math-pending-generated-output-refused', preserve)
    (failed / 'node_modules').rmdir()
    (live / '.next/BUILD_ID').write_text('another-build')
    reject('math-active-build-change-retains-all', preserve)
    (live / '.next/BUILD_ID').write_text('now')
    assert helper.tree(failed) == before
    with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=11*1024**3)):
        assert preserve() == 'archived-and-verified'
    assert preserve() == 'already-archived'
    assert failed.is_symlink() and helper.tree(failed.resolve()) == before
    assert not space.failed_stage_present(releases, data / 'backups')
    pointer = failed.readlink()
    failed.unlink(); failed.symlink_to(live)
    reject('wrong-failed-archive-pointer-rejected', lambda: space.failed_stage_present(releases, data / 'backups'))
    failed.unlink(); failed.symlink_to(pointer)
    with patch.object(space, 'verify_failed_stage', side_effect=AssertionError('Archive must not be scanned')):
        assert space.recover_space(live, releases, data / 'backups', lambda: 0)['dryRun']
    checks.append('math-complete-residual-verified-and-archive-pointer-excluded-on-retry')

with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'ensure_inactive'), \
        patch.object(helper, 'PREFLIGHT_LIMIT', 80 * 1024):
    data, releases, live, protected, failed, archives = stage_fixture(Path(folder))
    before = helper.tree(failed / 'content')
    preserve = lambda: helper.preserve_failed_preflight(releases, data)
    with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=10*1024**3)):
        reject('math-split-requires-capacity-for-both-parts', preserve)
    assert not (failed / 'content').is_symlink()
    with patch.object(helper.shutil, 'disk_usage', return_value=SimpleNamespace(free=11*1024**3)):
        original_move = helper.move_verified
        def interrupted(*args, **kwargs):
            if args[0] == failed:
                raise OSError('simulated interruption between transfers')
            return original_move(*args, **kwargs)
        with patch.object(helper, 'move_verified', side_effect=interrupted):
            reject('math-split-interruption-keeps-both-verified-parts', preserve)
        assert failed.is_dir() and (failed / 'content').is_symlink()
        assert helper.tree((failed / 'content').resolve()) == before
        assert preserve() == 'archived-and-verified'
        assert preserve() == 'already-archived'
        assert helper.tree((failed / 'content').resolve()) == before
        assert (failed / 'src/changed.ts').read_text() == 'updated source'
        (failed / 'content/new-edition.bin').write_bytes(b'changed later')
        reject('math-archive-retry-detects-subtree-change', preserve)
    checks.append('math-verified-split-resumes-without-changing-either-storage-floor')

# Cross-check the allowlist against the entire actual tracked authoring tree
# and the separate exclusion from the website deployment payload.
authoring = app / helper.OFFLINE_PATH
seeding = runpy.run_path(str(Path(__file__).with_name('seed-release-upload.py')))
assert len(helper.offline_tree(authoring, authoring.stat().st_dev)) == 102
assert all(seeding['excluded'](str(path.relative_to(app))) for path in authoring.iterdir())
assert all('previous-' + name in space.DUPLICATE_RELEASES for name in helper.OFFLINE_RELEASES)
assert helper.OFFLINE_BASELINE != helper.MATH_PREFLIGHT
checks.append('exact-git-hash-of-all-101-offline-recordings-excluded-from-playback-and-build')

# No real release paths or real recordings are moved. Simulate a second
# filesystem, including copy interruption and retry after the symlink exists.
with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'ensure_inactive'), patch.object(
        helper, 'OFFLINE_BASELINE', space.PROTECTED.removeprefix('previous-')):
    data, releases, live, protected, failed, archives = stage_fixture(Path(folder))
    release = helper.OFFLINE_RELEASES[0]
    retained = releases / ('previous-' + release)
    (retained / '.next').mkdir(parents=True)
    (retained / '.next/BUILD_ID').write_text('offline-old')
    previous = data / 'backups' / ('before-main-' + release) / 'receipt.json'
    previous.parent.mkdir()
    previous.write_text(json.dumps(dict(status='deployed', release=release, oldBuildId='offline-old',
            previousDirectory=str(retained), commit=release.split('-')[0])))
    previous.chmod(0o600)
    assert not helper.offline_fallback(releases, data)
    failed.rename(archives / helper.MATH_PREFLIGHT)
    failed.symlink_to(archives / helper.MATH_PREFLIGHT)
    assert helper.offline_fallback(releases, data)
    archive = archives / ('offline-' + release)
    source = retained / helper.OFFLINE_PATH
    source.mkdir(parents=True)
    for number in range(101):
        (source / ('%03d.mp3' % number)).write_text('synthetic %d' % number)
    track = source / '001.mp3'
    os.setxattr(track, 'user.legacy', b'keep me')
    before = helper.tree(source)
    expected = helper.digest({name: row[3:5] for name, row in before.items() if name != '.'})
    guarded = {path: helper.tree(path) for path in (live, protected, data / 'backups', archives / helper.MATH_PREFLIGHT)}
    preserve = lambda: helper.preserve_offline_copy(releases, data, release)
    reject('offline-no-same-device-archive', preserve)
    reject('offline-no-substituted-release', lambda: helper.preserve_offline_copy(releases, data, helper.OFFLINE_BASELINE))
    # Model the second device consistently even when Path.lstat does not
    # dispatch through Path.stat. Read the underlying OS stat only once.
    def data_device(path, *, follow_symlinks=True):
        info = os.stat(path, follow_symlinks=follow_symlinks)
        if path.is_relative_to(data):
            return SimpleNamespace(**{key: getattr(info, key) for key in dir(info)
                                      if key.startswith('st_') and key != 'st_dev'}, st_dev=info.st_dev + 1)
        return info
    free = SimpleNamespace(free=11 * 1024**3)
    def data_lstat(path):
        return data_device(path, follow_symlinks=False)
    with patch.object(Path, 'stat', data_device), patch.object(Path, 'lstat', data_lstat), \
            patch.object(helper.shutil, 'disk_usage', return_value=free):
        assert archive.parent.lstat().st_dev == data.stat().st_dev != source.lstat().st_dev
        reject('offline-git-hash-mismatch', preserve)
        with patch.object(helper, 'OFFLINE_DIGEST', expected):
            free.free = 10 * 1024**3
            reject('offline-full-copy-headroom-mandatory', preserve)
            free.free = 11 * 1024**3
            (retained / 'node_modules').mkdir()
            reject('offline-install-must-have-been-retired', preserve)
            (retained / 'node_modules').rmdir()
            (retained / '.next/BUILD_ID').write_text('other')
            reject('offline-receipt-and-build-must-match', preserve)
            (retained / '.next/BUILD_ID').write_text('offline-old')
            (live / '.next/BUILD_ID').write_text('unexpected')
            reject('offline-baseline-cannot-drift', preserve)
            (live / '.next/BUILD_ID').write_text('now')
            alias = retained / 'alias'
            os.link(track, alias)
            reject('offline-no-shared-inodes', preserve)
            alias.unlink()
            assert helper.tree(source) == before and not archive.exists()
            with patch.object(helper.shutil, 'rmtree', side_effect=OSError('interrupted after verified copy')):
                try:
                    preserve()
                except OSError as error:
                    assert str(error) == 'interrupted after verified copy', error
                    checks.append('offline-resume-verified-copy-after-rename')
                else:
                    raise AssertionError('Expected simulated interruption')
            assert source.is_symlink() and source.readlink() == archive
            assert helper.tree(archive) == before and os.getxattr(track, 'user.legacy') == b'keep me'
            assert preserve() == 'already-archived' and preserve() == 'already-archived'
            assert not (releases / ('.archiving-offline-' + release)).exists()
            track.write_text('unexpected edition')
            reject('offline-altered-archive-not-accepted', preserve)
            assert all(helper.tree(path) == original for path, original in guarded.items())
            checks.append('offline-complete-copy-preserves-permissions-attributes-private-data-current-app-and-rollback')

assert helper.OFFLINE_BASELINE == space.PROTECTED.removeprefix('previous-')
assert all('previous-' + name in space.DUPLICATE_RELEASES for name in helper.RETIRED_REVIEWS)
assert not set(helper.RETIRED_REVIEWS).intersection((*helper.OFFLINE_RELEASES, helper.OFFLINE_BASELINE))

with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'ensure_inactive'):
    data, releases, live, protected, failed, archives = stage_fixture(Path(folder))
    release = helper.RETIRED_REVIEWS[0]
    retained = releases / ('previous-' + release)
    (retained / '.next').mkdir(parents=True)
    (retained / '.next/BUILD_ID').write_text('retired')
    previous = data / 'backups' / ('before-main-' + release) / 'receipt.json'
    previous.parent.mkdir()
    previous.write_text(json.dumps(dict(status='deployed', release=release, oldBuildId='retired',
            previousDirectory=str(retained), commit=release.split('-')[0])))
    previous.chmod(0o600)
    source = retained / helper.REVIEW_PATH
    source.mkdir(parents=True)
    for asset in ('student', 'answers', 'pack', 'pack-2', 'assessment'):
        (source / ('math-final-' + asset + '.encrypted.json')).write_bytes(os.urandom(128))
    archive = archives / ('retired-reviews-' + release)
    before = helper.tree(source)
    guarded = {p: helper.tree(p) for p in (live, protected, data / 'backups')}
    preserve = lambda: helper.preserve_offline_copy(releases, data, release)
    reject('retired-review-same-device', preserve)
    with patch.object(Path, 'stat', data_device), patch.object(Path, 'lstat', data_lstat), patch.object(
            helper.shutil, 'disk_usage', return_value=free):
        free.free = 10 * 1024**3
        reject('retired-review-preserve-full-data-reserve', preserve)
        free.free = 11 * 1024**3
        (retained / 'node_modules').mkdir()
        reject('retired-review-reject-runnable-release', preserve)
        (retained / 'node_modules').rmdir()
        for name in ['student.json', '.env', 'math-final-extra.encrypted.json']:
            (source / name).write_text('unrelated')
            reject('retired-review-reject-other-data', preserve)
            (source / name).unlink()
        alias = source / 'math-final-pack-3.encrypted.json'
        alias.symlink_to(source / 'math-final-pack.encrypted.json')
        reject('retired-review-reject-link', preserve)
        alias.unlink()
        assert helper.tree(source) == before and not archive.exists()
        assert preserve() == 'archived-and-verified'
        assert preserve() == 'already-archived'
        assert source.is_symlink() and source.readlink() == archive and helper.tree(archive) == before
        assert all(helper.tree(p) == snapshot for p, snapshot in guarded.items())
        (archive / 'math-final-pack.encrypted.json').write_text('bad')
        reject('retired-review-receipt-detects-change', preserve)
        checks.append('retired-review-verified-move-preserves-app-backups-and-rollback')

print(json.dumps({'status': 'pass', 'checks': checks, 'productionWrites': 0, 'networkCalls': 0}))
