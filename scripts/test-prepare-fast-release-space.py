"""Fixed generated-directory cleanup with temporary fixtures only."""
import importlib.util
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('fast_space_fixture', Path(__file__).with_name('prepare-fast-release-space.py'))
helper = importlib.util.module_from_spec(spec); spec.loader.exec_module(helper)
checks = []


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True); path.write_text(text)


def fixture(root):
    live = root / 'live'; releases = root / 'releases'; backups = root / 'backups'
    protected = releases / helper.PROTECTED; older = releases / helper.OLDER
    for path, value in ((live, 'live-build'), (protected, 'protected-build'), (older, 'older-build')):
        write(path / '.next/BUILD_ID', value)
        write(path / '.next/server/runtime.js', 'generated runtime')
        write(path / '.next/cache/webpack/pack.bin', 'generated webpack cache')
        write(path / '.next/cache/fetch-cache/keep', 'other cache')
        write(path / 'node_modules/pkg/index.js', 'installed dependency')
        for name in ('.env.fixture', '.data/records', 'src/source.ts', 'content/material.txt', 'public/uploads/user.pdf', 'public/listening/sound.mp3'):
            write(path / name, 'preserved synthetic data ' + name)
    write(live / 'release-metadata.json', json.dumps({'commit': helper.COMMIT, 'buildId': 'live-build'}))
    receipt_paths = []
    for identity, directory in ((helper.PROTECTED, protected), (helper.OLDER, older)):
        receipt = backups / ('before-main-' + identity.removeprefix('previous-')) / 'receipt.json'
        write(receipt, json.dumps({'status': 'deployed', 'commit': identity.removeprefix('previous-').split('-')[0],
                                  'previousDirectory': str(directory), 'oldBuildId': helper.build_id(directory), 'newBuildId': 'live-build'}))
        receipt.chmod(0o600); receipt_paths.append(receipt)
    write(root / 'archives/keep.tar.gz', 'preserved historical archive')
    write(root / 'outside/learning.txt', 'external learning bytes')
    foreign = older / 'node_modules/.bin/external'; foreign.parent.mkdir()
    foreign.symlink_to(root / 'outside', target_is_directory=True)
    return live, releases, backups, protected, older, receipt_paths


def snapshot(root):
    result = {}
    for path in sorted(root.rglob('*')):
        name = str(path.relative_to(root))
        if path.is_symlink():
            result[name] = ('link', os.readlink(path))
        elif path.is_dir():
            result[name] = ('directory',)
        else:
            result[name] = ('file', path.read_bytes(), path.stat().st_mode)
    return result


def expect_rejected(call, root):
    before = snapshot(root)
    try:
        call()
    except (helper.SpaceError, OSError, ValueError):
        assert snapshot(root) == before, 'Rejected preflight removed or changed files'
    else:
        raise AssertionError('Unsafe cleanup accepted')


assert helper.recover_space(Path('/not-present'), Path('/not-present'), Path('/not-present'), lambda: helper.TARGET_FREE, apply=True)['changed'] is False
checks.append('enough-root-space-skips-all-history-and-filesystem-inspection')

assert helper.target_for_upload(None) == helper.TARGET_FREE
for mib in (710, 1200):
    assert helper.target_for_upload(mib * 1024**2) == (4096 + mib + 256) * 1024**2
for largest_mib in (9, 400):
    assert helper.target_for_upload(722 * 1024**2, largest_mib * 1024**2) == (4096 + 722 + largest_mib + 64) * 1024**2
for invalid in ((-1,), (0,), (None, 1), (100, -1), (100, 0), (100, 101)):
    try:
        helper.target_for_upload(*invalid)
    except helper.SpaceError:
        pass
    else:
        raise AssertionError('Invalid upload size was accepted')
checks.append('measured-upload-keeps-full-build-headroom-and-transfer-margin')
mib = 1024**2
assert helper.target_for_upload(445 * mib, 9 * mib, 'wrong') == helper.ARCHIVE_PREFLIGHT_FLOOR
assert helper.target_for_upload(445 * mib, 9 * mib, helper.PLAYBACK_PLAN) == helper.ARCHIVE_PREFLIGHT_FLOOR - helper.PLAYBACK_BYTES
assert helper.target_for_upload(512 * mib, 20 * mib, helper.PLAYBACK_PLAN) == (4096 + 512 + 20 + 64 + 16) * mib
assert helper.target_for_upload(900 * mib, 400 * mib, helper.PLAYBACK_PLAN) == (4096 + 900 + 400 + 64 + 16) * mib
assert helper.target_for_upload(60 * mib, 9 * mib, helper.MEDIA_PLAN) == helper.ARCHIVE_PREFLIGHT_FLOOR - helper.MEDIA_BYTES - helper.AUTHORING_BYTES
assert helper.target_for_upload(375 * mib, 10 * mib, helper.MEDIA_PLAN) == (4096 + 375 + 10 + 64 + 16) * mib
assert helper.target_for_upload(60 * mib, 9 * mib, helper.BASE_MEDIA_PLAN) == helper.target_for_upload(60 * mib, 9 * mib, helper.MEDIA_PLAN)
assert helper.target_for_upload(375 * mib, 10 * mib, helper.BASE_MEDIA_PLAN) == (4096 + 375 + 10 + 64 + 16) * mib
checks.append('playback-changes-only-historical-estimate-never-measured-upload-or-build-reserve')
assert helper.target_for_upload(445 * 1024**2, 9 * 1024**2) == (4819 + 16) * 1024**2
assert helper.target_for_upload(445 * 1024**2) == (4096 + 445 + 256) * 1024**2
checks.append('measured-deferred-playback-upload-also-prepares-the-existing-archive-preflight-budget')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    before = snapshot(root)
    with patch.object(helper, 'assert_inactive'):
        result = helper.recover_space(live, releases, backups, lambda: 0)
    assert result['dryRun'] is True and snapshot(root) == before
    checks.append('default-dry-run-verifies-and-plans-without-removing-anything')

    mutations = [
        (live / 'release-metadata.json', 'commit', '0' * 40),
        (live / 'release-metadata.json', 'buildId', 'wrong-current-build'),
        (receipts[0], 'status', 'rolled-back'), (receipts[0], 'oldBuildId', 'wrong-protected-build'),
        (receipts[0], 'newBuildId', 'wrong-current-build'), (receipts[0], 'previousDirectory', str(older)),
        (receipts[1], 'status', 'rolled-back'), (receipts[1], 'oldBuildId', 'wrong-older-build'),
        (receipts[1], 'commit', '0' * 40), (receipts[1], 'previousDirectory', str(live)),
    ]
    for path, key, wrong in mutations:
        original = path.read_bytes(); value = json.loads(original); value[key] = wrong
        path.write_text(json.dumps(value))
        with patch.object(helper, 'assert_inactive'):
            expect_rejected(lambda: helper.recover_space(live, releases, backups, lambda: 0, apply=True), root)
        path.write_bytes(original)
    for directory in (live, protected, older):
        path = directory / '.next/BUILD_ID'; original = path.read_bytes(); path.write_text('wrong-build')
        with patch.object(helper, 'assert_inactive'):
            expect_rejected(lambda: helper.recover_space(live, releases, backups, lambda: 0, apply=True), root)
        path.write_bytes(original)
    checks.append('all-three-build-identities-and-both-successful-receipts-required-before-any-deletion')

    with patch.object(helper, 'assert_inactive', side_effect=helper.SpaceError('synthetic worker still active')):
        expect_rejected(lambda: helper.recover_space(live, releases, backups, lambda: 0, apply=True), root)
    checks.append('worker-use-refuses-cleanup-with-zero-deletions')

    modules = older / 'node_modules'; renamed = older / 'kept-modules'
    modules.rename(renamed); modules.symlink_to(renamed, target_is_directory=True)
    with patch.object(helper, 'assert_inactive'):
        expect_rejected(lambda: helper.recover_space(live, releases, backups, lambda: 0, apply=True), root)
    modules.unlink(); renamed.rename(modules)
    with patch.object(helper, 'assert_inactive'):
        expect_rejected(lambda: helper.recover_space(protected, releases, backups, lambda: 0, apply=True), root)
    checks.append('top-level-symlinks-and-live-protected-aliases-rejected')

    outside_before = snapshot(root / 'outside'); protected_before = snapshot(protected)
    live_compiled_before = (live / '.next/server/runtime.js').read_bytes()
    current_modules_before = snapshot(live / 'node_modules')
    def free_after_all_generated():
        remaining = [path for path in (older / '.next').iterdir() if path.name != 'BUILD_ID']
        return helper.TARGET_FREE if not modules.exists() and not remaining and not (live / '.next/cache/webpack').exists() else 0
    with patch.object(helper, 'assert_inactive'):
        result = helper.recover_space(live, releases, backups, free_after_all_generated, apply=True)
    assert result['changed'] and result['rootFreeMiB'] == helper.TARGET_FREE // 1024**2
    assert helper.build_id(older) == 'older-build' and not modules.exists()
    assert [path.name for path in (older / '.next').iterdir()] == ['BUILD_ID']
    assert snapshot(root / 'outside') == outside_before and snapshot(protected) == protected_before
    assert (live / '.next/server/runtime.js').read_bytes() == live_compiled_before
    assert snapshot(live / 'node_modules') == current_modules_before
    assert (live / '.next/cache/fetch-cache/keep').read_text() == 'other cache'
    for directory in (live, protected, older):
        for name in ('.env.fixture', '.data/records', 'src/source.ts', 'content/material.txt', 'public/uploads/user.pdf', 'public/listening/sound.mp3'):
            assert (directory / name).read_text() == 'preserved synthetic data ' + name
    assert (root / 'archives/keep.tar.gz').read_text() == 'preserved historical archive'
    assert helper.recover_space(live, releases, backups, free_after_all_generated, apply=True)['changed'] is False
    checks.append('only-old-generated-trees-and-live-webpack-removed-with-buildid-data-archives-and-latest-rollback-unchanged')
    checks.append('nested-external-link-is-unlinked-without-following-or-changing-the-target')
    checks.append('completed-cleanup-is-idempotent')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    available = lambda: helper.TARGET_FREE if not (older / 'node_modules').exists() else 0
    with patch.object(helper, 'assert_inactive'):
        result = helper.recover_space(live, releases, backups, available, apply=True)
    assert result['removedTargets'] == 1
    assert (older / '.next/server/runtime.js').exists() and (live / '.next/cache/webpack').exists()
    checks.append('actual-free-capacity-stops-after-first-sufficient-target')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    protected_before = snapshot(protected)
    with patch.object(helper, 'assert_inactive'):
        try:
            helper.recover_space(live, releases, backups, lambda: 0, apply=True)
        except helper.SpaceError as error:
            assert error.metrics['rootFreeMiB'] == 0 and error.metrics['removedTargets'] > 0
            assert snapshot(protected) == protected_before and helper.build_id(older) == 'older-build'
        else:
            raise AssertionError('Insufficient actual space accepted')
        expect_rejected(lambda: helper.recover_space(live, releases, backups, lambda: 0, apply=True), root)
    checks.append('insufficient-fixed-generated-capacity-fails-closed-quickly-and-retries-without-new-deletions')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    extra = [older / '.next-before-reviewed', older / '.next-failed-reviewed', older / '.next-english-reviewed']
    for path, marker in zip(extra, ('BUILD_ID', 'build-manifest.json', 'routes-manifest.json')):
        write(path / marker, 'compiled-build' if marker == 'BUILD_ID' else '{}')
        write(path / 'server/chunk.js', 'generated compiled bytes')
    unknown = older / '.next-before-not-compiled'; write(unknown / 'keep.txt', 'no compiled evidence, retain')
    write(protected / '.next-before-keep/BUILD_ID', 'latest rollback retained')
    write(live / '.next-before-keep/BUILD_ID', 'current application retained')
    protected_before, live_before = snapshot(protected), snapshot(live)
    available = lambda: helper.TARGET_FREE if all(not path.exists() for path in extra) else 0
    with patch.object(helper, 'assert_inactive'):
        result = helper.recover_space(live, releases, backups, available, apply=True)
    assert result['removedTargets'] == 3 and (older / 'node_modules').exists()
    assert (unknown / 'keep.txt').exists() and snapshot(protected) == protected_before and snapshot(live) == live_before
    checks.append('only-older-next-prefix-directories-with-compiled-evidence-are-removed-first')

assert helper.duplicate_allowed(Path('content/grade6-bank/sealed/private/static.png.enc'))
assert helper.duplicate_allowed(Path('content/chinese-six/sealed/pages/static.png.enc'))
assert helper.duplicate_allowed(Path('public/listening/a.mp3'))
assert helper.duplicate_allowed(Path('content/grade6-bank/manifest.json'))
for prefix in ('test', 'check', 'audit', 'verify'):
    assert helper.duplicate_allowed(Path(f'scripts/{prefix}-atlas.mjs'))
for relative in ('src/.env.private', 'src/.data/student.json', 'public/uploads/user.pdf',
                 'scripts/release-production.sh', 'scripts/migrate-data.mjs', 'scripts/test-data.db.mjs',
                 'scripts/test-manifest.mjs', 'scripts/fixtures/test-atlas.mjs', 'scripts/.env.test',
                 'content/english-six/resource.json', 'content/toefl-listening/audio.mp3', 'content/media/audio.mp3',
                 'content/snapshot.db', 'content/snapshot.dump.enc', 'content/archive.tar.gz.enc',
                 'content/manifest.json.enc', 'content/grade6-bank/backup-manifest.json',
                 'content/grade6-bank/private/manifest.json', 'content/questions/static.png.enc', 'src/other.json.enc',
                 'content/grade6-bank/sealed/private/snapshot.dump.enc',
                 'content/chinese-six/sealed/pages/archive.tar.gz.enc',
                 'src/receipt.json', 'src/BUILD_ID', 'public/release-metadata.json'):
    assert not helper.duplicate_allowed(Path(relative)), relative
checks.append('duplicate-exclusions-cover-independent-media-databases-archives-config-and-metadata-even-when-encrypted')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    relative = helper.COURSE_INDEX
    checked_in = Path(__file__).resolve().parents[1] / 'study-plan' / relative
    assert helper.hashlib.sha256(checked_in.read_bytes()).hexdigest() == helper.COURSE_INDEX_DIGEST
    for folder in (live, protected, older):
        write(folder / relative, 'different edition')
        write(folder / relative.parent / 'other.json', 'independent copy')
    def indexes():
        plans, _ = helper.duplicate_plan(live, releases, live.stat().st_dev)
        return [row['paths'][0] for row in plans if row['paths'][0].parent == older / relative.parent]
    assert indexes() == []
    for folder in (live, protected, older):
        (folder / relative).write_bytes(checked_in.read_bytes())
    assert indexes() == [older / relative]
    (protected / relative).write_text('different edition')
    assert indexes() == []
    (protected / relative).unlink()
    (protected / relative).symlink_to(live / relative)
    assert indexes() == []
    checks.append('checked-in-index-only-with-pinned-edition-and-three-real-identical-files')


with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    matched = Path('scripts/test-atlas.mjs')
    changed = Path('scripts/check-figures.mjs')
    for folder in (live, protected, older):
        write(folder / matched, 'synthetic test code\n' * 1000)
        write(folder / changed, 'old' if folder == older else 'new')
        write(folder / 'scripts/migrate-data.mjs', 'synthetic migration')
    plans, _ = helper.duplicate_plan(live, releases, live.stat().st_dev)
    assert [p['paths'][0] for p in plans if p['paths'][0].parent == older / 'scripts'] == [older / matched]
    retained = [snapshot(live), snapshot(protected)]
    with patch.object(helper, 'assert_inactive'):
        result = helper.prune_duplicates(live, releases, backups, live.stat().st_dev,
                                         lambda: 0 if (older / matched).exists() else 4096, 4096)
    assert result['duplicateFilesRemoved'] == 1 and not (older / matched).exists()
    assert (older / changed).is_file() and (older / 'scripts/migrate-data.mjs').is_file()
    assert [snapshot(live), snapshot(protected)] == retained
    checks.append('only-third-byte-identical-verification-script-is-reclaimed')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    matched = Path('scripts/draft-grade6-bank-native.py')
    changed = Path('scripts/import-math-question-bank.mjs')
    for folder in (live, protected, older):
        write(folder / matched, 'identical offline authoring code')
        write(folder / changed, 'draft' if folder == older else 'revised')
        write(folder / 'scripts/import-unreviewed.py', 'unreviewed tool')
        write(folder / 'scripts/nested' / matched.name, 'nested copy')
    plans, _ = helper.duplicate_plan(live, releases, live.stat().st_dev)
    assert [p['paths'][0] for p in plans if 'scripts' in p['paths'][0].parts] == [older / matched]
    assert not helper.duplicate_allowed(Path('scripts/backup-postgres.mjs'))
    assert not helper.duplicate_allowed(Path('scripts/migrate-postgres.mjs'))
    checks.append('only-named-byte-identical-offline-authoring-tools-are-eligible')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    for directory in (live, protected, older):
        write(directory / 'content/grade6-bank/sealed/private/000-matched.png.enc', 'identical encrypted static lesson bytes\n' * 1000)
        write(directory / 'content/unique.txt', 'same size, different bytes' if directory == protected else 'a different old lesson!!!')
    old_before, live_before, protected_before = snapshot(older), snapshot(live), snapshot(protected)
    with patch.object(helper, 'assert_inactive'):
        try:
            helper.prune_duplicates(live, releases, backups, live.stat().st_dev, lambda: 0, 1024**3)
        except helper.SpaceError:
            assert snapshot(older) == old_before and snapshot(live) == live_before and snapshot(protected) == protected_before
        else:
            raise AssertionError('Insufficient duplicate preflight capacity caused partial deletion')
    target_file = older / 'content/grade6-bank/sealed/private/000-matched.png.enc'
    available = lambda: 4096 if not target_file.exists() else 0
    with patch.object(helper, 'assert_inactive'):
        result = helper.prune_duplicates(live, releases, backups, live.stat().st_dev, available, 4096)
    assert result['duplicateFilesRemoved'] == 1 and not target_file.exists()
    assert snapshot(live) == live_before and snapshot(protected) == protected_before
    assert (older / 'src/source.ts').exists() and (older / 'content/unique.txt').exists()
    checks.append('insufficient-duplicate-capacity-removes-nothing-and-sufficient-capacity-stops-after-actual-space-is-recovered')
    checks.append('only-older-triple-verified-duplicate-is-unlinked-with-live-and-latest-copy-bytes-unchanged')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    for directory in (live, protected, older):
        write(directory / 'content/000-largest.json', 'same verified lesson\n' * 1000)
    older_before, protected_before = snapshot(older), snapshot(protected)
    original_inspect = helper.inspect_duplicate
    def changed_retained(paths, device, expected=None, remove=False):
        if remove:
            (live / 'content/000-largest.json').write_text('legitimate later edit')
        return original_inspect(paths, device, expected=expected, remove=remove)
    with patch.object(helper, 'assert_inactive'), patch.object(helper, 'inspect_duplicate', side_effect=changed_retained):
        try:
            helper.prune_duplicates(live, releases, backups, live.stat().st_dev, lambda: 0, 4096)
        except helper.SpaceError:
            assert snapshot(older) == older_before and snapshot(protected) == protected_before
            assert (live / 'content/000-largest.json').read_text() == 'legitimate later edit'
        else:
            raise AssertionError('Changed retained copy allowed the older file to be removed')
    checks.append('retained-inode-metadata-and-content-are-rechecked-immediately-before-older-duplicate-unlink')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    relative = Path('public/listening/001.mp3')
    for directory in (live, protected, older):
        write(directory / relative, 'synthetic identical listening audio\n' * 2000)
    live_before, protected_before = snapshot(live), snapshot(protected)
    available = lambda: 4096 if not (older / relative).exists() else 0
    with patch.object(helper, 'assert_inactive'):
        result = helper.prune_duplicates(live, releases, backups, live.stat().st_dev, available, 4096)
    assert result['duplicateFilesRemoved'] == 1 and not (older / relative).exists()
    assert snapshot(live) == live_before and snapshot(protected) == protected_before
    checks.append('obsolete-third-listening-copy-only-removed-with-two-independent-real-media-originals-unchanged')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, receipts = fixture(root)
    relative = Path('public/listening/sound.mp3')
    linked = root / 'canonical-listening'
    (live / 'public/listening').rename(linked)
    (live / 'public/listening').symlink_to(linked, target_is_directory=True)
    before = snapshot(root)
    plans, _ = helper.duplicate_plan(live, releases, live.stat().st_dev)
    assert not any(plan['paths'][0] == older / relative for plan in plans)
    assert snapshot(root) == before
    checks.append('symlinked-canonical-listening-storage-cannot-qualify-an-obsolete-copy-for-removal')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    live, releases, backups, protected, older, _ = fixture(root)
    selected = helper.RETIRED_TRACK_COPIES[0]
    assert len(set(helper.RETIRED_TRACK_COPIES)) == len(helper.RETIRED_TRACK_COPIES) == 57
    assert len(set(helper.DUPLICATE_RELEASES)) == len(helper.DUPLICATE_RELEASES)
    assert set(helper.RETIRED_TRACK_COPIES).issubset(helper.DUPLICATE_RELEASES)
    assert not set(helper.RETIRED_TRACK_COPIES).intersection((helper.PROTECTED, helper.OLDER))
    retired = releases / selected
    write(retired / '.next/BUILD_ID', 'old')
    rel = helper.CONTINUOUS_TRACK
    assert not helper.duplicate_allowed(rel)
    for directory in (live, protected, retired, older):
        write(directory / rel, 'synthetic mix')
        write(directory / rel.parent / 'clip-01.m4a', 'synthetic mix')

    def track_plan(release=selected):
        rows, _ = helper.duplicate_plan(live, releases, live.stat().st_dev, release)
        return [row for row in rows if rel.parent in row['paths'][0].relative_to(releases / release).parents]

    assert not track_plan()
    with patch.object(helper, 'CONTINUOUS_DIGEST', helper.hashlib.sha256(b'synthetic mix').hexdigest()):
        assert not track_plan(helper.OLDER)
        for extra in (retired / 'node_modules', retired / '.next/server'):
            extra.mkdir()
            assert not track_plan()
            extra.rmdir()
        saved = protected / 'original'
        (protected / rel).rename(saved)
        (protected / rel).symlink_to(saved)
        assert not track_plan()
        (protected / rel).unlink()
        saved.rename(protected / rel)
        row, = track_plan()
        assert row['paths'] == (retired / rel, live / rel, protected / rel)
        (live / rel).write_text('later edition')
        assert not track_plan()
        expect_rejected(lambda: helper.inspect_duplicate(row['paths'], live.stat().st_dev, row, True), root)
    checks.append('only-pinned-continuous-mix-in-reviewed-retired-builds-with-two-intact-immutable-copies')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    live, releases, backups, protected, older, _ = fixture(root)
    device = live.stat().st_dev
    selected = helper.RETIRED_TRACK_COPIES[0]
    retired = releases / selected
    write(retired / '.next/BUILD_ID', 'stripped')
    receipt = backups / ('before-main-' + selected.removeprefix('previous-')) / 'receipt.json'
    write(receipt, json.dumps(dict(status='deployed', previousDirectory=str(retired),
                                   commit=selected.split('-')[1], oldBuildId='stripped')))
    receipt.chmod(0o600)
    clip = helper.RETIRED_CLIP
    assert clip == Path('content/toefl-listening/6.6/clip-20.m4a') and not helper.duplicate_allowed(clip)
    for location in (live, protected, older, retired):
        write(location / clip, 'immutable')
        write(location / clip.with_name('clip-19.m4a'), 'immutable')
    original = retired / clip
    budget = original.stat().st_blocks * 512

    def verify_clip(apply=True, target=1):
        return helper.prune_duplicates(live, releases, backups, device,
                                       lambda: 0 if original.exists() else budget, target, apply=apply)

    with patch.object(helper, 'DUPLICATE_ROOTS', ()):
        expect_rejected(verify_clip, root)  # Three identical files with an unknown digest.
        with patch.object(helper, 'RETIRED_CLIP_DIGEST', helper.hashlib.sha256(b'immutable').hexdigest()):
            before = snapshot(root)
            assert verify_clip(False)['duplicateCandidates'] == 1 and snapshot(root) == before
            expect_rejected(lambda: verify_clip(target=budget + 1), root)
            for extra in ('node_modules', '.next/server'):
                (retired / extra).mkdir()
                expect_rejected(verify_clip, root)
                (retired / extra).rmdir()
            with patch.object(helper, 'RETIRED_TRACK_COPIES', (helper.OLDER, helper.PROTECTED)):
                expect_rejected(verify_clip, root)
            keeper = protected / clip
            saved = protected / 'saved'
            keeper.rename(saved)
            expect_rejected(verify_clip, root)
            keeper.symlink_to(saved)
            expect_rejected(verify_clip, root)
            keeper.unlink()
            os.link(saved, keeper)
            expect_rejected(verify_clip, root)
            keeper.unlink()
            saved.rename(keeper)
            mode = keeper.stat().st_mode
            keeper.chmod(mode ^ 0o100)
            expect_rejected(verify_clip, root)
            keeper.chmod(mode)
            keeper.write_text('different')
            expect_rejected(verify_clip, root)
            keeper.write_text('immutable')
            validate = helper.validate_layout
            seen = []

            def detect_reactivation(*args):
                if args[-1] == selected:
                    seen.append(selected)
                    if len(seen) > 1:
                        raise helper.SpaceError('Now in use')
                return validate(*args)

            with patch.object(helper, 'validate_layout', side_effect=detect_reactivation):
                expect_rejected(verify_clip, root)
            assert seen == [selected, selected]
            before = snapshot(root)
            assert verify_clip()['duplicateFilesRemoved'] == 1
            del before[str(original.relative_to(root))]
            assert snapshot(root) == before
    checks.append('only-fixed-third-clip-copy-after-receipt-identity-independence-and-inactivity-recheck')

    clips = [path for path, digest in helper.SECTION_RELEASE_CLIPS]
    assert [path.name for path in clips] == ['clip-26.m4a', 'clip-17.m4a', 'clip-16.m4a']
    for location in (live, protected, older, retired):
        for path in clips:
            write(location / path, 'synthetic recording')
    pins = tuple((p, helper.hashlib.sha256(b'synthetic recording').hexdigest()) for p in clips)
    available = lambda: sum(budget for p in clips if not (retired / p).exists())

    def section_plan(apply):
        return helper.prune_duplicates(live, releases, backups, device, available, budget, apply=apply)

    with patch.object(helper, 'DUPLICATE_ROOTS', ()):
        assert section_plan(False)['duplicateCandidates'] == 0  # Synthetic bytes differ from all real pins.
        with patch.object(helper, 'SECTION_RELEASE_CLIPS', pins):
            with patch.object(helper, 'SECTION_RELEASE_BASELINE', 'other-release'):
                expect_rejected(lambda: section_plan(True), root)
            with patch.object(helper, 'SECTION_RELEASE_BASELINE', helper.PROTECTED):
                before = snapshot(root)
                assert section_plan(False)['duplicateCandidates'] == 1 and snapshot(root) == before
                assert section_plan(True)['duplicateFilesRemoved'] == 1
                del before[str((retired / clips[0]).relative_to(root))]
                assert snapshot(root) == before
    checks.append('section-release-only-fixed-verified-third-copy-on-its-baseline-until-enough-space')

    # Spring may reuse the same reviewed hashes on the new deployed pair,
    # without requiring or permitting either historical preflight directory.
    clips = [path for path, _ in helper.DIRECTORY_CLIPS[:2]]
    for location in (live, protected, older, retired):
        for path in clips:
            write(location / path, 'synthetic recording')
    with patch.object(helper, 'DUPLICATE_ROOTS', ()), \
            patch.object(helper, 'SPRING_BASELINE', (helper.PROTECTED, helper.OLDER)):
        assert section_plan(False)['duplicateCandidates'] == 0
        with patch.object(helper, 'DIRECTORY_CLIPS', tuple((p, pins[0][1]) for p in clips)):
            for pair in (('other-release', helper.OLDER), (helper.PROTECTED, 'other-older')):
                with patch.object(helper, 'SPRING_BASELINE', pair):
                    expect_rejected(lambda: section_plan(True), root)
            before = snapshot(root)
            assert section_plan(False)['duplicateCandidates'] == 1 and snapshot(root) == before
            assert section_plan(True)['duplicateFilesRemoved'] == 1
            del before[str((retired / clips[0]).relative_to(root))]
            assert snapshot(root) == before
    checks.append('spring-only-matching-pair-and-reviewed-stripped-duplicate-until-enough-space')

    assert len({p for p, _ in helper.TERM_IMAGES}) == len(helper.TERM_IMAGES) == 14
    for path, digest in helper.TERM_IMAGES:
        assert path.parent == clip.parent and not helper.duplicate_allowed(path)
        assert helper.re.fullmatch(r'm[12]-q[0-9]{2}\.png', path.name) and len(bytes.fromhex(digest)) == 32
    clips = [path for path, _ in helper.TERM_IMAGES[:2]]
    for location in (live, protected, older, retired):
        for path in clips:
            write(location / path, 'fixture illustration')
    pins = tuple((p, helper.hashlib.sha256(b'fixture illustration').hexdigest()) for p in clips)
    with patch.object(helper, 'DUPLICATE_ROOTS', ()), \
            patch.object(helper, 'TERM_BASELINE', (helper.PROTECTED, helper.OLDER)):
        expect_rejected(lambda: section_plan(True), root)  # No real digest matches.
        with patch.object(helper, 'TERM_IMAGES', pins):
            with patch.object(helper, 'TERM_BASELINE', ('wrong', helper.OLDER)):
                expect_rejected(lambda: section_plan(True), root)
            with patch.object(helper, 'TERM_BASELINE', (helper.PROTECTED, 'wrong')):
                expect_rejected(lambda: section_plan(True), root)
            (retired / 'node_modules').mkdir()
            expect_rejected(lambda: section_plan(True), root)
            (retired / 'node_modules').rmdir()
            before = snapshot(root)
            assert section_plan(False)['duplicateCandidates'] == 1 and snapshot(root) == before
            assert section_plan(True)['duplicateFilesRemoved'] == 1
            del before[str((retired / clips[0]).relative_to(root))]
            assert snapshot(root) == before
    checks.append('term-selector-pinned-retired-images-require-matching-builds-and-preserve-both-originals')

    assert helper.PROTECTED == "previous-9dfe432628cc8d04a963e15918e2a21bef624f58-53113702855-1"
    assert helper.OLDER == "previous-7bad5a9451588cfd67b63cdbd25fb2355ad90669-53109082967-1"
    assert helper.COVERAGE_BASELINE[1] == "previous-34b642771161ccec045eba38f921bd3e888860b7-52689113528-1"
    assert helper.ENGLISH_IMAGES == helper.EDITION_IMAGES
    assert len({p for p, _ in helper.EDITION_IMAGES}) == len(helper.EDITION_IMAGES) == 23
    assert helper.EDITION_IMAGES[:3] == helper.TERM_IMAGES[-3:]
    for path, digest in helper.EDITION_IMAGES:
        assert path.parent == clip.parent and not helper.duplicate_allowed(path)
        assert helper.re.fullmatch(r'm[12]-q[0-9]{2}\.png', path.name) and len(bytes.fromhex(digest)) == 32
    clips = [path for path, _ in helper.EDITION_IMAGES[2:4]]
    for location in (live, protected, older, retired):
        for path in clips:
            write(location / path, 'synthetic second-term image')
    pins = tuple((p, helper.hashlib.sha256(b'synthetic second-term image').hexdigest()) for p in clips)
    with patch.object(helper, 'DUPLICATE_ROOTS', ()), \
            patch.object(helper, 'EDITION_BASELINE', (helper.PROTECTED, helper.OLDER)):
        expect_rejected(lambda: section_plan(True), root)
        with patch.object(helper, 'EDITION_IMAGES', pins):
            for pair in (('wrong', helper.OLDER), (helper.PROTECTED, 'wrong')):
                with patch.object(helper, 'EDITION_BASELINE', pair):
                    expect_rejected(lambda: section_plan(True), root)
            (retired / '.next/server').mkdir()
            expect_rejected(lambda: section_plan(True), root)
            (retired / '.next/server').rmdir()
            before = snapshot(root)
            assert section_plan(False)['duplicateCandidates'] == 1 and snapshot(root) == before
            assert section_plan(True)['duplicateFilesRemoved'] == 1
            del before[str((retired / clips[0]).relative_to(root))]
            assert snapshot(root) == before
    checks.append('six-lower-edition-only-confirmed-pins-and-retired-copy-removed-until-budget-met')

    write(retired / clips[0], 'synthetic second-term image')
    with patch.object(helper, 'DUPLICATE_ROOTS', ()), patch.object(helper, 'ENGLISH_IMAGES', pins), \
            patch.object(helper, 'ENGLISH_BASELINE', (helper.PROTECTED, helper.OLDER)):
        for pair in (('wrong', helper.OLDER), (helper.PROTECTED, 'wrong')):
            with patch.object(helper, 'ENGLISH_BASELINE', pair):
                expect_rejected(lambda: section_plan(True), root)
        before = snapshot(root)
        assert section_plan(False)['duplicateCandidates'] == 1 and snapshot(root) == before
        assert section_plan(True)['duplicateFilesRemoved'] == 1
        del before[str((retired / clips[0]).relative_to(root))]
        assert snapshot(root) == before
    checks.append('english-spring-requires-both-verified-releases-and-never-changes-retained-originals')

# Exercise the pinned previous release only in its original fixture.
assert (helper.PROTECTED, helper.OLDER) != helper.COVERAGE_BASELINE
with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'COVERAGE_BASELINE', (helper.PROTECTED, helper.OLDER)):
    root = Path(folder)
    live, releases, backups, protected, older, _ = fixture(root)
    device = live.stat().st_dev
    assert (helper.PROTECTED, helper.OLDER) == helper.COVERAGE_BASELINE
    assert len(set(helper.COVERAGE_RETIRED)) == 7
    assert helper.COVERAGE_RETIRED[0] == helper.ATLAS_PREDECESSOR == 'previous-5ef3149268356d9350e2aec255c9f1c191fbde48-52615672272-1'
    assert not set(helper.COVERAGE_RETIRED).intersection(
        (helper.OLDER, helper.PROTECTED, *helper.DUPLICATE_RELEASES))
    reviewed = (*helper.COVERAGE_MEDIA, *helper.REVIEW_EXTRA)
    assert len(dict(reviewed)) == len(reviewed) >= 2
    assert set(helper.REVIEW_EXTRA) <= set((*helper.EDITION_IMAGES, *helper.TERM_IMAGES, *helper.DIRECTORY_CLIPS))
    for path, sha in reviewed:
        assert path.parent == helper.RETIRED_CLIP.parent and not helper.duplicate_allowed(path)
        assert helper.re.fullmatch(r'(m[12]-q[0-9]{2}\.png|clip-[0-9]{2}\.m4a|continuous\.m4a)', path.name)
        assert path != helper.RETIRED_CLIP and len(bytes.fromhex(sha)) == 32
    name = helper.COVERAGE_RETIRED[0]
    retired = releases / name
    write(retired / '.next/BUILD_ID', 'inactive')
    receipt = backups / ('before-main-' + name.removeprefix('previous-')) / 'receipt.json'
    write(receipt, json.dumps(dict(status='deployed', previousDirectory=str(retired),
                                   commit=name.split('-')[1], oldBuildId='inactive')))
    receipt.chmod(0o600)
    selected = [path for path, _ in helper.COVERAGE_MEDIA[:2]]
    for location in (live, protected, older, retired):
        for path in (*selected, Path('src/course.ts'), Path('public/uploads/protected.png')):
            write(location / path, 'synthetic matching bytes')
    first = retired / selected[0]
    budget = first.stat().st_blocks * 512
    pins = tuple((p, helper.hashlib.sha256(first.read_bytes()).hexdigest()) for p in selected)

    def coverage_plan(apply=True):
        return helper.prune_duplicates(live, releases, backups, device,
                                       lambda: 0 if first.exists() else budget, 1, apply=apply)

    with patch.object(helper, 'DUPLICATE_ROOTS', ()):
        expect_rejected(coverage_plan, root)
        with patch.object(helper, 'COVERAGE_MEDIA', pins):
            for pair in (('wrong', helper.OLDER), (helper.PROTECTED, 'wrong')):
                with patch.object(helper, 'COVERAGE_BASELINE', pair):
                    expect_rejected(coverage_plan, root)
            for extra in ('node_modules', '.next/server'):
                (retired / extra).mkdir()
                expect_rejected(coverage_plan, root)
                (retired / extra).rmdir()
            receipt.chmod(0o644)
            expect_rejected(coverage_plan, root)
            receipt.chmod(0o600)
            with patch.object(helper, 'COVERAGE_MEDIA', pins[:1]):
                copy = protected / selected[0]
                copy.write_text('unexpected data')
                expect_rejected(coverage_plan, root)
                copy.write_text('synthetic matching bytes')
                keep = root / 'held-original'
                first.rename(keep)
                first.symlink_to(keep)
                expect_rejected(coverage_plan, root)
                first.unlink()
                keep.rename(first)
            check = helper.validate_layout
            count = []

            def recheck_retired(*args):
                if args[-1] == name:
                    count.append(name)
                    if len(count) > 1:
                        raise helper.SpaceError('Now active')
                return check(*args)

            with patch.object(helper, 'validate_layout', side_effect=recheck_retired):
                expect_rejected(coverage_plan, root)
            assert count == [name, name]
            before = snapshot(root)
            with patch.object(helper, 'ENGLISH_IMAGES', pins[:1]):
                with patch.object(helper, 'COVERAGE_MEDIA', pins[:1]):
                    overlap = helper.prune_duplicates(live, releases, backups, device,
                                                      lambda: 0, budget + 1, apply=False)
                    assert overlap['duplicateCandidates'] == 1 and snapshot(root) == before
            assert coverage_plan(False)['duplicateCandidates'] == 1 and snapshot(root) == before
            assert coverage_plan()['duplicateFilesRemoved'] == 1
            del before[str(first.relative_to(root))]
            assert snapshot(root) == before
    checks.append('six-lower-coverage-retired-pins-only-with-two-independent-originals-and-matching-receipts')

checkout = Path(__file__).resolve().parents[1] / 'study-plan'
assert len(helper.AUTHORING_COPIES) == 99 and '020.mp3' not in helper.AUTHORING_COPIES
for name in helper.AUTHORING_COPIES:
    assert (checkout / helper.AUTHORING_DIR / name).read_bytes() == (checkout / 'public/audio' / name).read_bytes()
checks.append('only-99-reviewed-authoring-copies-with-identical-checked-in-playback-files')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    names = ('001.mp3', '002.mp3', '003.mp3', '004.mp3', '020.mp3', '101.mp3')
    for folder in (live, protected):
        for name in names:
            write(folder / 'public/audio' / name, 'playback ' + name)
    write(protected / 'public/audio/002.mp3', 'modified 002.mp3')
    (protected / 'public/audio/003.mp3').unlink()
    (protected / 'public/audio/003.mp3').symlink_to(live / 'public/audio/003.mp3')
    os.link(live / 'public/audio/004.mp3', root / 'alias')
    for release in (*helper.AUTHORING_RELEASES, helper.OLDER, helper.INTERRUPTED_SEED):
        source = releases / release
        for name in names:
            write(source / helper.AUTHORING_DIR / name, 'playback ' + name)
        write(source / 'src/音频/other/001.mp3', 'playback 001.mp3')
        plans, _ = helper.duplicate_plan(live, releases, live.stat().st_dev, release)
        mapped = [row for row in plans if row['paths'][0].is_relative_to(source / 'src/音频')]
        if release not in helper.AUTHORING_RELEASES:
            assert not mapped
            continue
        original = source / helper.AUTHORING_DIR / '001.mp3'
        paths = (original, live / 'public/audio/001.mp3', protected / 'public/audio/001.mp3')
        assert len(mapped) == 1 and mapped[0]['paths'] == paths
        write(paths[2], 'changed! 001.mp3')
        expect_rejected(lambda: helper.inspect_duplicate(paths, live.stat().st_dev, mapped[0], remove=True), root)
        write(paths[2], 'playback 001.mp3')
        retained = snapshot(live), snapshot(protected)
        fresh = helper.inspect_duplicate(paths, live.stat().st_dev)
        helper.inspect_duplicate(paths, live.stat().st_dev, fresh, remove=True)
        assert not original.exists() and retained == (snapshot(live), snapshot(protected))
        assert all((source / helper.AUTHORING_DIR / name).exists() for name in names[1:])
    checks.append('only-reviewed-historical-source-mapped-and-rechecked-against-two-real-public-copies')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    earlier = releases / helper.EARLIER_DUPLICATES
    write(earlier / '.next/BUILD_ID', 'earlier-build')
    receipt_id = earlier.name.removeprefix('previous-')
    receipt = backups / ('before-main-' + receipt_id) / 'receipt.json'
    record = {'status': 'deployed', 'commit': receipt_id.split('-')[0],
              'previousDirectory': str(earlier), 'oldBuildId': 'earlier-build'}
    write(receipt, json.dumps(record)); receipt.chmod(0o600)
    relative = Path('src/earlier-only.ts')
    for directory in (live, protected, earlier):
        write(directory / relative, 'identical fixture' * 1300)
    write(earlier / 'src/unique.ts', 'retain this older revision')
    write(earlier / 'node_modules/keep', 'outside duplicate-file scope')
    primary, _ = helper.duplicate_plan(live, releases, live.stat().st_dev)
    candidates = {plan['paths'][0]: plan['allocated'] for plan in primary}
    initial_capacity = sum(candidates.values())
    candidates[earlier / relative] = (earlier / relative).stat().st_blocks * 512
    def available():
        return sum(size for path, size in candidates.items() if not path.exists())
    def prune(target, apply=True):
        return helper.prune_duplicates(live, releases, backups, live.stat().st_dev, available, target, apply=apply)
    live_before, protected_before = snapshot(live), snapshot(protected)
    with patch.object(helper, 'assert_inactive'):
        write(receipt, json.dumps({**record, 'oldBuildId': 'unexpected'}))
        assert prune(initial_capacity, apply=False)['duplicateCandidates'] == len(primary)
        expect_rejected(lambda: prune(initial_capacity + 1), root)
        write(receipt, json.dumps(record))
        expect_rejected(lambda: prune(sum(candidates.values()) + 1), root)
        assert prune(initial_capacity + 1)['duplicateFilesRemoved'] == len(candidates)
    assert snapshot(live) == live_before and snapshot(protected) == protected_before
    assert (earlier / 'src/unique.ts').is_file() and (earlier / 'node_modules/keep').is_file()
    checks.append('secondary-rollback-only-when-needed-with-receipt-intact-and-sufficient-combined-triple-verified-bytes')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    catalogue = Path('content/grade6-bank/manifest.json')
    for version in (live, protected, older):
        write(version / catalogue, '{"version":1,"collections":[]}')
        (version / 'src/routes/old/nested').mkdir(parents=True)
        (version / 'src/.data/preserved').mkdir(parents=True)
        (version / 'src/uploads/preserved').mkdir(parents=True)
    (older / 'src/redirect').symlink_to(root / 'outside', target_is_directory=True)
    write(older / 'src/unique/old.ts', 'a different release')
    (older / 'public/empty').mkdir()
    device = live.stat().st_dev
    plans, _ = helper.duplicate_plan(live, releases, device)
    assert older / catalogue in [candidate['paths'][0] for candidate in plans]
    dirs = helper.empty_source_directories(older, device)
    assert [row[0] for row in dirs] == [older / 'src/routes/old/nested', older / 'src/routes/old', older / 'src/routes']
    # tmpfs can allocate zero blocks for an empty directory. Model ext4 blocks here.
    dirs = [(path, signature, 4096) for path, signature, _ in dirs]
    allocations = {row['paths'][0]: row['allocated'] for row in plans}
    allocations.update({path: size for path, _, size in dirs})
    free = lambda: sum(size for path, size in allocations.items() if not path.exists())
    total = sum(allocations.values())
    retained = [snapshot(live), snapshot(protected), snapshot(root / 'outside')]
    with patch.object(helper, 'assert_inactive'), patch.object(helper, 'empty_source_directories', return_value=dirs):
        expect_rejected(lambda: helper.prune_duplicates(live, releases, backups, device, free, total + 1), root)
        before = snapshot(root)
        assert helper.prune_duplicates(live, releases, backups, device, free, total, apply=False)['emptySourceDirectories'] == 3
        assert snapshot(root) == before
        result = helper.prune_duplicates(live, releases, backups, device, free, total)
    assert result['emptyDirectoriesRemoved'] == 3 and not (older / catalogue).exists()
    assert retained == [snapshot(live), snapshot(protected), snapshot(root / 'outside')]
    for name in ('src', 'src/.data/preserved', 'src/uploads/preserved', 'src/redirect', 'src/unique/old.ts', 'public/empty'):
        assert (older / name).exists()
    checks.append('only-already-empty-historical-source-branches-and-third-course-catalogue-reclaimed-after-full-capacity-proof')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    device = live.stat().st_dev
    candidate = older / 'src/was-empty'
    candidate.mkdir()
    [(path, signature, _)] = helper.empty_source_directories(older, device)
    write(candidate / 'arrived.ts', 'keep new contents')
    with patch.object(helper, 'assert_inactive'), patch.object(helper, 'duplicate_plan', return_value=([], 0)), \
         patch.object(helper, 'empty_source_directories', return_value=[(path, signature, 4096)]):
        expect_rejected(lambda: helper.prune_duplicates(live, releases, backups, device, lambda: 0, 4096), root)
    checks.append('directory-that-becomes-nonempty-after-planning-cannot-be-removed')

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    stage = releases / helper.INTERRUPTED_SEED
    write(stage / 'package.json', 'synthetic package')
    for version in (live, protected, stage):
        write(version / 'content/tracked.json', 'seeded' * 5000)
    write(stage / 'content/new.encrypted.json', 'unique encrypted upload')
    write(stage / 'src/source.ts', 'a changed source')
    device = live.stat().st_dev
    budget = sum(row['allocated'] for row in helper.duplicate_plan(live, releases, device)[0])
    free = lambda: 0 if (stage / 'content/tracked.json').exists() else budget + 1
    run = lambda: helper.prune_duplicates(live, releases, backups, device, free, budget + 1)
    with patch.object(helper, 'assert_inactive'):
        expect_rejected(run, root)
        checksum = helper.hashlib.sha256(b'synthetic package').hexdigest()
        with patch.object(helper, 'SEED_PACKAGE_SHA256', checksum):
            for marker in ('.next', '.env.local', 'node_modules', 'release-metadata.json', '.data'):
                write(stage / marker, 'not an unused checkout')
                expect_rejected(run, root)
                (stage / marker).unlink()
            backup = backups / ('before-main-' + helper.INTERRUPTED_SEED)
            backup.mkdir()
            expect_rejected(run, root)
            backup.rmdir()
            with patch.object(helper, 'assert_inactive', side_effect=lambda path:
                              helper.require(path != stage, 'Busy failed upload')):
                expect_rejected(run, root)
            retained = snapshot(live), snapshot(protected)
            run()
            assert not (stage / 'content/tracked.json').exists()
            assert (stage / 'content/new.encrypted.json').read_text() == 'unique encrypted upload'
            assert (stage / 'src/source.ts').read_text() == 'a changed source'
            assert retained == (snapshot(live), snapshot(protected))
            checks.append('interrupted-seed-only-inactive-unbuilt-checkout-and-triple-verified-copies')

# Exercise the historical recovery protocol on its own simulated baseline.
with tempfile.TemporaryDirectory() as directory, patch.object(helper, 'DIRECTORY_BASELINE', 'different-baseline'):
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    stage = releases / helper.FAILED_STAGE
    previous = releases / ('previous-' + stage.name)
    receipt = backups / ('before-main-' + stage.name) / 'receipt.json'
    metadata = stage / 'release-metadata.json'
    commit = stage.name.split('-')[0]
    rollback = stage.name == helper.SECTION_ROLLBACK and helper.PROTECTED == helper.SECTION_RELEASE_BASELINE
    status = 'rolled-back' if rollback else 'preparation-failed'
    write(receipt, json.dumps({'release': stage.name, 'commit': commit, 'status': status, 'databaseRestorePerformed': False,
                               'oldBuildId': 'live-build', 'newBuildId': 'failed-build',
                               'previousDirectory': str(previous)}))
    receipt.chmod(0o600)
    write(metadata, json.dumps({'commit': commit, 'buildId': 'failed-build'}))
    write(stage / '.next/BUILD_ID', 'failed-build')
    write(stage / '.next/server/generated.js', 'compiled')
    write(stage / 'node_modules/pkg/index.js', 'installed dependency')
    write(stage / '.next-before-unreviewed/BUILD_ID', 'not in scope')
    write(releases / (stage.name + '-unreviewed') / 'node_modules/keep', 'different stage')
    for relative in ('.env.fixture', '.data/records', 'public/uploads/user.pdf', 'public/listening/sound.mp3'):
        write(stage / relative, (live / relative).read_text())
    write(stage / 'src/source.ts', 'retain this failed revision')
    write(stage / 'public/listening/unique.mp3', 'only copy')
    (stage / 'src/empty').mkdir()
    write(stage / 'content/material.txt', (live / 'content/material.txt').read_text())
    (stage / 'src/link').symlink_to(root / 'outside/learning.txt')
    (stage / 'node_modules/pkg/link').symlink_to(root / 'outside', target_is_directory=True)
    run = lambda: helper.recover_space(live, releases, backups, lambda: 0, apply=True)
    with patch.object(helper, 'assert_inactive'), patch.object(helper, 'FAILED_BASELINE', 'unrelated'):
        assert not helper.failed_stage_present(releases)
        plan = helper.recover_space(live, releases, backups, lambda: 0)
        assert not any(key.startswith('failed-stage') for key in plan['generatedCandidates'])
        checks.append('new-release-keeps-unrelated-failed-stage-out-of-scope')
    # Exercise the receipt-bound retry rules independently of future baseline changes.
    with patch.object(helper, 'assert_inactive'), patch.object(helper, 'FAILED_BASELINE', helper.PROTECTED):
        if rollback:
            original = receipt.read_bytes()
            for fields in ({'status':'preparation-failed'}, {'databaseRestorePerformed':True}):
                write(receipt, json.dumps({**json.loads(original), **fields}))
                expect_rejected(run, root)
            receipt.write_bytes(original)
        for path, key, wrong in ((receipt, 'status', 'deployed'), (receipt, 'release', 'other'),
                                 (receipt, 'commit', helper.COMMIT), (receipt, 'previousDirectory', str(stage)),
                                 (receipt, 'oldBuildId', 'wrong'), (receipt, 'newBuildId', 'wrong'),
                                 (metadata, 'commit', helper.COMMIT), (metadata, 'buildId', 'wrong')):
            original = path.read_bytes()
            write(path, json.dumps({**json.loads(original), key: wrong}))
            expect_rejected(run, root)
            path.write_bytes(original)
        receipt.chmod(0o644)
        expect_rejected(run, root)
        receipt.chmod(0o600)
        previous.mkdir()
        expect_rejected(run, root)
        previous.rmdir()
        write(stage / '.next/BUILD_ID', 'changed')
        expect_rejected(run, root)
        write(stage / '.next/BUILD_ID', 'failed-build')
        for relative in ('release-metadata.json', 'node_modules', '.next', '.next/BUILD_ID'):
            path = stage / relative; saved = stage / 'saved'
            path.rename(saved); path.symlink_to(saved)
            expect_rejected(run, root)
            path.unlink(); saved.rename(path)
        with patch.object(helper, 'assert_inactive', side_effect=lambda path:
                          helper.require(path != stage, 'Active preflight worker')):
            expect_rejected(run, root)
        checks.append('failed-preflight-requires-private-receipt-metadata-both-builds-no-activation-no-links-and-idle-stage')
        before = snapshot(root)
        plan = helper.recover_space(live, releases, backups, lambda: 0)
        assert snapshot(root) == before and plan['dryRun']
        assert {'failed-stage-node-modules', 'failed-stage-next-generated'} <= plan['generatedCandidates'].keys()
        with patch.object(helper, 'FAILED_BASELINE', 'different-production-baseline'):
            assert not helper.failed_stage_present(releases)
            assert not any(key.startswith('failed-stage') for key in
                           helper.recover_space(live, releases, backups, lambda: 0)['generatedCandidates'])
        retained = snapshot(protected), snapshot(backups), snapshot(root / 'outside')
        try:
            run()
        except helper.InsufficientCapacity as error:
            assert error.metrics['removedTargets'] > 0
        else:
            raise AssertionError('Capacity was insufficient for the duplicate plan')
        assert helper.build_id(stage) == 'failed-build' and not (stage / 'node_modules').exists()
        assert not (stage / '.next/server').exists()
        assert (stage / 'src/empty').is_dir() and (stage / 'content/material.txt').exists()
        expect_rejected(run, root)
        checks.append('failed-stage-only-fixed-generated-output-removed-and-capacity-retry-remains-idempotent')
        device = live.stat().st_dev
        failed_plans, _ = helper.duplicate_plan(live, releases, device, helper.FAILED_STAGE)
        eligible = {stage / 'public/listening/sound.mp3', stage / 'content/material.txt'}
        assert {row['paths'][0] for row in failed_plans} == eligible
        old_plans, _ = helper.duplicate_plan(live, releases, device)
        sizes = {row['paths'][0]: row['allocated'] for row in old_plans + failed_plans}
        free = lambda: sum(size for path, size in sizes.items() if not path.exists())
        retry = lambda: helper.recover_space(live, releases, backups, free, apply=True, target=sum(sizes.values()))
        current = snapshot(live)
        assert retry()['duplicateFilesRemoved'] == len(sizes)
        assert not retry()['changed']
        assert snapshot(live) == current and retained == (snapshot(protected), snapshot(backups), snapshot(root / 'outside'))
        for name in ('.env.fixture', '.data/records', 'public/uploads/user.pdf', 'public/listening/unique.mp3',
                     'release-metadata.json', '.next/BUILD_ID', '.next-before-unreviewed/BUILD_ID', 'src/source.ts', 'src/link'):
            assert snapshot(root)[str((stage / name).relative_to(root))] == before[str((stage / name).relative_to(root))]
        assert (releases / (stage.name + '-unreviewed') / 'node_modules/keep').is_file()
        checks.append('failed-stage-retry-uses-only-triple-verified-copies-retains-private-and-independent-data')

        # Only the pinned failed focus run can extend the retired-clip check.
        selected = helper.RETIRED_TRACK_COPIES[0]
        retired = releases / selected
        write(retired / '.next/BUILD_ID', 'retired')
        old_receipt = backups / ('before-main-' + selected.removeprefix('previous-')) / 'receipt.json'
        write(old_receipt, json.dumps(dict(status='deployed', previousDirectory=str(retired),
                                          commit=selected.split('-')[1], oldBuildId='retired')))
        old_receipt.chmod(0o600)
        clips = [path for path, digest in helper.FOCUS_RETRY_CLIPS]
        assert [path.name for path in clips] == ['clip-19.m4a', 'clip-27.m4a']
        assert all(p.parent == helper.RETIRED_CLIP.parent and not helper.duplicate_allowed(p) for p in clips)
        for place in (live, protected, retired, older, stage):
            for path in (*clips, helper.RETIRED_CLIP.with_name('clip-18.m4a')):
                write(place / path, 'test data')
        digest = helper.hashlib.sha256(b'test data').hexdigest()
        budget = (retired / clips[0]).stat().st_blocks * 512
        room = lambda: sum(budget for p in clips if not (retired / p).exists())

        def clip_retry(apply=True, target=2 * budget):
            return helper.prune_duplicates(live, releases, backups, device, room, target, apply=apply)

        with patch.object(helper, 'DUPLICATE_ROOTS', ()):
            expect_rejected(clip_retry, root)
            assert helper.FOCUS_RETRY_IDENTITIES == (
                '158b68454361e6f47a9b62914a9f0745eeaa4679-52184685171-1',
                'previous-3e0334daa45d9f5280ccc6c7dad7447183dd35ea-52180372787-1')
            with patch.object(helper, 'FOCUS_RETRY_CLIPS', tuple((p, digest) for p in clips)):
                with patch.object(helper, 'FOCUS_RETRY_IDENTITIES', (helper.FAILED_STAGE, 'other-baseline')):
                    assert clip_retry(False)['duplicateCandidates'] == 0
                    expect_rejected(clip_retry, root)
            with patch.object(helper, 'FOCUS_RETRY_CLIPS', tuple((p, digest) for p in clips)), \
                    patch.object(helper, 'FOCUS_RETRY_IDENTITIES', (helper.FAILED_STAGE, helper.PROTECTED)):
                with patch.object(helper, 'FAILED_BASELINE', 'different-production-release'):
                    expect_rejected(clip_retry, root)
                before = snapshot(root)
                assert clip_retry(False)['duplicateCandidates'] == 2 and snapshot(root) == before
                assert clip_retry(target=budget)['duplicateFilesRemoved'] == 1
                del before[str((retired / clips[0]).relative_to(root))]
                assert snapshot(root) == before
                assert clip_retry()['duplicateFilesRemoved'] == 1
                del before[str((retired / clips[1]).relative_to(root))]
                assert snapshot(root) == before
        checks.append('focus-retry-only-two-extra-pinned-retired-files-and-stop-at-first-sufficient-measurement')

# A later successful release can verify a discarded build against its actual
# previous build, without treating either historical receipt as a current one.
with tempfile.TemporaryDirectory() as directory, patch.object(helper, 'DIRECTORY_BASELINE', helper.PROTECTED):
    root = Path(directory); live, releases, backups, protected, older, _ = fixture(root)
    device = live.stat().st_dev
    for release, (status, which, previous_commit) in helper.DIRECTORY_STAGES.items():
        original = protected if which == 'protected' else older
        write(original / 'release-metadata.json', json.dumps({'commit': previous_commit, 'buildId': helper.build_id(original)}))
        stage = releases / release
        build = release[:8] + '-build'
        write(stage / '.next/BUILD_ID', build)
        write(stage / 'release-metadata.json', json.dumps({'commit': release.split('-')[0], 'buildId': build}))
        receipt = backups / ('before-main-' + release) / 'receipt.json'
        valid = {'release': release, 'commit': release.split('-')[0], 'oldBuildId': helper.build_id(original),
                 'newBuildId': build, 'status': status, 'databaseRestorePerformed': False,
                 'previousDirectory': str(releases / ('previous-' + release))}
        write(receipt, json.dumps(valid)); receipt.chmod(0o600)
        check = lambda: helper.verify_directory_stage(live, releases, backups, device, release)
        check()
        write(receipt, json.dumps({**valid, 'oldBuildId': 'different-build'}))
        expect_rejected(check, root)
        write(receipt, json.dumps(valid))
        (stage / 'node_modules').mkdir()
        expect_rejected(check, root)
        (stage / 'node_modules').rmdir()
    relative = Path('public/catalogue.png')
    stage = releases / next(iter(helper.DIRECTORY_STAGES))
    (older / 'public/listening/sound.mp3').unlink()
    for folder in (live, protected, stage): write(folder / relative, 'same catalogue asset')
    amount = (stage / relative).stat().st_blocks * 512
    def planned(apply):
        return helper.prune_duplicates(live, releases, backups, device,
                                       lambda: 0 if (stage / relative).exists() else amount, amount, apply=apply)
    with patch.object(helper, 'DUPLICATE_ROOTS', ('public',)):
        before = snapshot(root)
        assert planned(False)['duplicateCandidates'] == 1 and snapshot(root) == before
        with patch.object(helper, 'DIRECTORY_BASELINE', 'unrelated-deployment'):
            expect_rejected(lambda: planned(True), root)
        assert planned(True)['duplicateFilesRemoved'] == 1
        del before[str((stage / relative).relative_to(root))]
        assert snapshot(root) == before
    assert len({path for path, _ in helper.DIRECTORY_CLIPS}) == len(helper.DIRECTORY_CLIPS)
    checks.append('exam-directory-rollout-verified-historical-receipts-previous-builds-and-third-copies-only')

# The restore helper, archive, current inventory, and older checksum receipt
# stay at their original paths. Only the retired, redundant index is encoded.
legacy = runpy.run_path(str(Path(__file__).with_name('compact-extension-rollback.py')))
assert helper.INDEX_COMMITS == legacy['VOCAB_BASE_COMMITS']
assert helper.INDEX_ROOT == legacy['BASE_ARCHIVE_ROOT']
with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    retained = root / (helper.INDEX_COMMITS[0] + '-test')
    retained.mkdir(mode=0o700)
    record = {'entries': {'file': 'synthetic' * 30000}, 'version': 1}
    raw = json.dumps(record).encode()
    archive_hash = helper.hashlib.sha256(b'fixture').hexdigest()
    receipt = {'release': retained.name, 'archiveSha256': archive_hash, 'restorationVerified': True, 'files': 1}
    manifest = dict(receipt, files=record['entries'], legacySchema='entries-v1', archiveFile='archive.tar.xz')
    old = retained / 'manifest.json.before-vocab'
    packed = retained / (old.name + '.xz')
    originals = {'archive.tar.xz': b'fixture', 'manifest.json': json.dumps(manifest).encode(),
                 'receipt.json': json.dumps(receipt).encode(), 'RESTORE_REQUIRED.txt': b'instructions',
                 'restore.py': b'helper', 'receipt.json.before-vocab': json.dumps({
                     'manifestSha256': helper.hashlib.sha256(raw).hexdigest()}).encode()}
    for name, value in originals.items():
        (retained / name).write_bytes(value)
        (retained / name).chmod(0o600)
    old.write_bytes(raw)
    old.chmod(0o600)
    os.setxattr(old, 'user.legacy', b'original')
    device = root.stat().st_dev
    def compact():
        return helper.compact_old_index(retained, device)
    def refuse():
        try:
            compact()
        except (ValueError, OSError):
            assert old.read_bytes() == raw
        else:
            raise AssertionError('unexpected historical index replacement')
    os.link(old, retained / 'alias')
    refuse()
    (retained / 'alias').unlink()
    old.chmod(0o644)
    refuse()
    old.chmod(0o600)
    packed.symlink_to(old)
    refuse()
    packed.unlink()
    packed.write_bytes(helper.lzma.compress(b'wrong copy'))
    packed.chmod(0o600)
    refuse()
    packed.unlink()
    (retained / 'receipt.json.before-vocab').write_text('{}')
    refuse()
    (retained / 'receipt.json.before-vocab').write_bytes(originals['receipt.json.before-vocab'])
    with patch.object(helper, 'INDEX_ROOT', root), patch.object(helper, 'COMMIT', 'other'):
        assert helper.compact_old_indexes(device, lambda: 0, 1) == 0 and old.exists()
    checks.append('only-fixed-original-index-with-verified-metadata-can-be-compressed')
    os.utime(old, ns=(1670000000123456789, 1670000000987654321))
    original_stat = old.stat()
    with patch.object(helper.os, 'unlink', side_effect=OSError('interrupted before retiring verified copy')):
        try:
            compact()
        except OSError:
            pass
    assert packed.is_file() and old.exists()
    assert compact() > 0 and not old.exists() and compact() == 0
    result_stat = packed.stat()
    for key in ('st_mode', 'st_uid', 'st_gid', 'st_atime_ns', 'st_mtime_ns'):
        assert getattr(result_stat, key) == getattr(original_stat, key)
    assert os.getxattr(packed, 'user.legacy') == b'original'
    subprocess.run(['xz', '-dk', packed], check=True)
    subprocess.run(['cp', '--attributes-only', '--preserve=all', packed, old], check=True)
    assert old.read_bytes() == raw and os.getxattr(old, 'user.legacy') == b'original'
    for name, value in originals.items():
        assert (retained / name).read_bytes() == value
    checks.append('original-index-resumes-with-restorable-bytes-mode-owner-times-xattrs-and-unchanged-restore-set')

# Exercise the exact reviewed release identity and a synthetic encrypted-like
# booklet in an isolated temporary folder. No production files are opened.
with tempfile.TemporaryDirectory() as folder:
    import gzip
    import base64
    live, releases, backups, protected, older, _ = fixture(Path(folder))
    chosen = helper.BOOKLET_RELEASES[-1]
    assert len(set(helper.BOOKLET_RELEASES)) == len(helper.BOOKLET_RELEASES) == 14
    assert set(helper.BOOKLET_RELEASES) <= set(helper.DUPLICATE_RELEASES)
    assert not set(helper.BOOKLET_RELEASES).intersection((helper.OLDER, helper.PROTECTED))
    root = releases / chosen
    write(root / '.next/BUILD_ID', 'retired')
    receipt = backups / ('before-main-' + chosen.removeprefix('previous-')) / 'receipt.json'
    write(receipt, json.dumps(dict(status='deployed', commit=chosen.split('-')[1], previousDirectory=str(root),
                                   oldBuildId='retired')))
    receipt.chmod(0o600)
    historic = root / 'content/grade-six-reviews'
    source = historic / 'math-final-pack.encrypted.json'
    output = source.with_suffix('.json.gz')
    raw = base64.b64encode(os.urandom(256 * 1024))
    for place in (historic, *(x / 'content/grade-six-reviews' for x in (live, protected, older))):
        place.mkdir(parents=True)
        (place / source.name).write_bytes(raw)
    source.chmod(0o600)
    os.setxattr(source, 'user.fixture', b'yes')
    device = releases.stat().st_dev

    def run_booklets(planned=()):
        return helper.compact_retired_booklets(live, releases, backups, device,
                                               lambda: 1 if not source.exists() else 0, 1, set(planned))

    # Exercise the historical operation on this fixture, even after production advances.
    with patch.object(helper, 'BOOKLET_RELEASES', (chosen,)), patch.object(helper, 'BOOKLET_BASELINE', helper.COMMIT):
        assert run_booklets([source]) == 0 and source.exists() and not output.exists()
        with patch.object(helper, 'COMMIT', 'unrelated'):
            assert run_booklets() == 0
        with patch.object(helper, 'BOOKLET_RELEASES', (helper.PROTECTED,)):
            expect_rejected(run_booklets, Path(folder))
        for extra in (root / 'node_modules', root / '.next/server', historic / 'other.json'):
            extra.mkdir()
            expect_rejected(run_booklets, Path(folder))
            extra.rmdir()
        keep = root / 'kept'
        source.rename(keep)
        source.symlink_to(keep)
        expect_rejected(run_booklets, Path(folder))
        source.unlink()
        os.link(keep, source)
        expect_rejected(run_booklets, Path(folder))
        source.unlink()
        keep.rename(source)
        output.write_bytes(gzip.compress(b'wrong'))
        expect_rejected(run_booklets, Path(folder))
        output.unlink()
        output.symlink_to(source)
        expect_rejected(run_booklets, Path(folder))
        output.unlink()
        os.utime(source, ns=(1670000000123456789, 1670000000987654321))
        initial = source.stat()
        with patch.object(helper.os, 'unlink', side_effect=OSError('interrupted')):
            try:
                run_booklets()
            except OSError:
                pass
        assert source.is_file() and output.is_file()
        assert run_booklets() > 0 and not source.exists() and run_booklets() == 0
        resulting = output.stat()
        for key in ('st_mode', 'st_uid', 'st_gid', 'st_atime_ns', 'st_mtime_ns'):
            assert getattr(initial, key) == getattr(resulting, key)
        assert os.getxattr(output, 'user.fixture') == b'yes' and gzip.decompress(output.read_bytes()) == raw
        for place in (live, protected, older):
            assert (place / 'content/grade-six-reviews' / source.name).read_bytes() == raw
        checks.append('retired-booklet-round-trip-metadata-retry-planned-files-symlinks-rollback-and-live-guarded')

with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'PROTECTED', helper.SPRING_BASELINE[0]), \
        patch.object(helper, 'OLDER', helper.SPRING_BASELINE[1]), \
        patch.object(helper, 'COMMIT', helper.SPRING_BASELINE[0].split('-')[1]):
    import shutil
    base = Path(folder)
    live, releases, backups, protected, older, _ = fixture(base)
    # Simulate the reviewed traces remaining after dependency and build cleanup.
    shutil.rmtree(older / 'node_modules')
    for item in (older / '.next').iterdir():
        if item.name != 'BUILD_ID':
            shutil.rmtree(item) if item.is_dir() else item.unlink()
    paths = []
    for rid in (*helper.SPRING_BOOKLETS, *helper.SPRING_PARTS):
        assert rid != helper.PROTECTED
        target = releases / rid
        if rid != helper.OLDER:
            build = rid[:17] + '-build'
            write(target / '.next/BUILD_ID', build)
            receipt = backups / ('before-main-' + rid.removeprefix('previous-')) / 'receipt.json'
            record = dict(status='deployed', previousDirectory=str(target), commit=rid.split('-')[1], oldBuildId=build)
            if rid in helper.DIRECTORY_STAGES:
                status, which, commit = helper.DIRECTORY_STAGES[rid]
                prior = older if which == 'protected' else releases / helper.SECTION_RELEASE_BASELINE
                write(prior / 'release-metadata.json', json.dumps(dict(commit=commit, buildId=helper.build_id(prior))))
                write(target / 'release-metadata.json', json.dumps(dict(commit=rid.split('-')[0], buildId=build)))
                record = dict(status=status, databaseRestorePerformed=False, release=rid, commit=rid.split('-')[0],
                              oldBuildId=helper.build_id(prior), newBuildId=build,
                              previousDirectory=str(releases / ('previous-' + rid)))
            write(receipt, json.dumps(record))
            receipt.chmod(0o600)
        rel = ('math-final-extension/part-1.encrypted.json' if rid in helper.SPRING_PARTS
               else 'grade-six-reviews/math-final-student.encrypted.json')
        src = target / 'content' / rel
        src.parent.mkdir(parents=True, exist_ok=True)
        src.write_bytes(raw)
        (src.parent / 'unrelated.encrypted.json').write_bytes(raw)
        paths.append(src)
    def spring(skip=(), need=1):
        return helper.compact_spring_booklets(live, releases, backups, releases.stat().st_dev,
                                              lambda: 0, need, set(skip))
    before = snapshot(base)
    with patch.object(helper, 'SPRING_BASELINE', ('unrelated', helper.OLDER)):
        assert spring() == 0
    assert spring(need=0) == 0 and spring(paths) == 0 and snapshot(base) == before
    with patch.object(helper, 'SPRING_BOOKLETS', (helper.PROTECTED,)):
        expect_rejected(spring, base)
    assert spring(paths[0:1]) > 0 and paths[0].exists()
    for src in paths[1:]:
        assert not src.exists()
        output = Path(str(src) + '.gz')
        assert gzip.decompress(output.read_bytes()) == raw
        before.pop(str(src.relative_to(base)))
        before[str(output.relative_to(base))] = ('file', output.read_bytes(), output.stat().st_mode)
    assert spring(paths[0:1]) == 0 and snapshot(base) == before
    checks.append('spring-both-stage-receipts-exact-rollback-pair-lossless-booklets-and-unrelated-files-preserved')

with tempfile.TemporaryDirectory() as folder, patch.object(helper, "PROTECTED", helper.COVERAGE_BASELINE[0]), \
        patch.object(helper, "OLDER", helper.COVERAGE_BASELINE[1]), patch.object(helper, "COMMIT", helper.COVERAGE_BASELINE[0].split("-")[1]):
    import gzip
    import shutil
    root = Path(folder)
    live, releases, backups, protected, older, _ = fixture(root)
    assert set(helper.REVIEW_BOOKLETS) == {helper.SPRING_BASELINE[0], helper.TERM_BASELINE[0],
                                           helper.EDITION_BASELINE[0], helper.ENGLISH_BASELINE[0], helper.ATLAS_PREDECESSOR, helper.OLDER}
    assert helper.PROTECTED not in helper.REVIEW_BOOKLETS
    raw = b'illustrated exam fixture' * 512
    outputs = []
    for identity in helper.REVIEW_BOOKLETS:
        retired = releases / identity
        if retired == older:
            shutil.rmtree(retired / 'node_modules')
            for name in ('server', 'cache'):
                shutil.rmtree(retired / '.next' / name)
        else:
            write(retired / '.next/BUILD_ID', 'build-' + identity[:18])
            receipt = backups / ('before-main-' + identity.removeprefix('previous-')) / 'receipt.json'
            write(receipt, json.dumps(dict(status='deployed', previousDirectory=str(retired),
                                           commit=identity.split('-')[1], oldBuildId=helper.build_id(retired))))
            receipt.chmod(0o600)
        paper = retired / 'content/grade-six-reviews/math-final-pack-2.encrypted.json'
        paper.parent.mkdir(parents=True)
        paper.write_bytes(raw)
        (paper.parent / 'different.encrypted.json').write_bytes(raw)
        outputs.append(paper)

    def pack_review(skip=()):
        return helper.compact_spring_booklets(live, releases, backups, live.stat().st_dev, lambda: 0,
                                              1 << 20, set(skip))

    first = releases / helper.REVIEW_BOOKLETS[0]
    (first / 'node_modules').mkdir()
    expect_rejected(pack_review, root)
    (first / 'node_modules').rmdir()
    with patch.object(helper, 'COVERAGE_BASELINE', ('wrong', helper.OLDER)):
        assert pack_review() == 0
    before = snapshot(root)
    assert pack_review(outputs) == 0 and snapshot(root) == before
    assert pack_review() > 0 and pack_review() == 0
    for paper in outputs:
        packed = Path(str(paper) + '.gz')
        assert gzip.decompress(packed.read_bytes()) == raw
        del before[str(paper.relative_to(root))]
        before[str(packed.relative_to(root))] = ('file', packed.read_bytes(), packed.stat().st_mode)
    assert snapshot(root) == before
    checks.append('final-exam-deployment-lossless-packing-only-in-six-verified-nonrunnable-releases')

# The disposable print inventory is bound to one retired build and its exact
# deployment manifest. Temporary fixtures replace the digest, never production files.
assert helper.PRINT_BASELINE == (helper.PROTECTED, helper.OLDER)
assert helper.PRINT_MANIFEST == '9635cefd1d58d81a01d9ec57bd6b2717a58dac002e1b4d0a66ac17b60db9660b'
assert helper.PRINT_COMMIT == '4355090f583b894517e1e3fb44ebca7a1cf76be7'
assert not set(helper.PRINT_DUPLICATES).intersection((*helper.PRINT_BASELINE, *helper.DUPLICATE_RELEASES))
with tempfile.TemporaryDirectory() as directory, patch.object(helper, 'assert_inactive'), \
        patch.object(helper, 'PRINT_OWNER', os.getuid()):
    root = Path(directory)
    live, releases, backups, protected, older, _ = fixture(root)
    metadata = older / 'release-metadata.json'
    write(metadata, json.dumps({'commit': helper.PRINT_COMMIT, 'buildId': 'older-build'}))
    manifest = older / 'src/data/math-final-choice-print.json'
    write(manifest, json.dumps({
        'assets': [{'id': 'math-choice-print-' + kind, 'parts': 2}
                   for kind in ('student', 'answers', 'pack')] + [{'id': 'math-source-assessment', 'parts': 1}],
        'papers': [{'number': n, 'files': {} if n < 7 else {
            key: {'id': f'math-choice-paper-{n}-{key}', 'parts': 1} for key in ('student', 'answers')
        }} for n in range(1, 53)]
    }))
    pin = helper.hashlib.sha256(manifest.read_bytes()).hexdigest()
    review = older / 'content/grade-six-reviews'
    chosen = [review / (name + '.encrypted.json') for name in
              ('math-choice-print-pack-2', 'math-choice-paper-10-answers', 'math-choice-paper-52-student')]
    keep = [review / (name + '.encrypted.json') for name in
            ('math-final-original', 'math-final-assessment', 'math-final-student', 'math-choice-print-pack-3',
             'math-choice-paper-6-student', 'math-choice-paper-53-answers', 'math-source-assessment', 'math-choice-print-assessment')]
    for item in [*chosen, *keep]:
        write(item, helper.PRINT_HEADER.decode() + '"synthetic":true}')
        item.chmod(0o600)
    def retire(limit):
        return helper.recover_space(live, releases, backups, lambda: sum(not p.exists() for p in chosen),
                                    apply=True, target=limit)
    expect_rejected(lambda: retire(1), root)
    with patch.object(helper, 'PRINT_MANIFEST', pin):
        with patch.object(helper, 'PRINT_BASELINE', ('other', helper.OLDER)):
            assert not helper.print_duplicates()
            assert helper.retired_print_files(older, live.stat().st_dev) == []
        with patch.object(helper, 'PRINT_COMMIT', '0' * 40):
            expect_rejected(lambda: retire(1), root)
        with patch.object(helper, 'PRINT_OWNER', os.getuid() + 1):
            expect_rejected(lambda: retire(1), root)
        original = chosen[1].read_bytes()
        chosen[1].write_bytes(b'unrecognized bytes')
        expect_rejected(lambda: retire(1), root)
        chosen[1].write_bytes(original)
        held = root / 'held'
        chosen[1].rename(held)
        for link in (os.link, os.symlink):
            link(held, chosen[1])
            expect_rejected(lambda: retire(1), root)
            chosen[1].unlink()
        held.rename(chosen[1])
        before = snapshot(root)
        dry = helper.recover_space(live, releases, backups, lambda: 0)
        assert dry['generatedCandidates']['older-choice-print']['entries'] == 3 and snapshot(root) == before
        expect_rejected(lambda: helper.remove_print_file(older, chosen[1], helper.identity(chosen[1].stat())), root)
        retire(1)
        assert not chosen[0].exists() and all(p.exists() for p in chosen[1:])
        assert not retire(1)['changed']
        expect_rejected(lambda: helper.remove_print_file(older, chosen[1], helper.identity(chosen[2].stat())), root)
        assert retire(3)['removedTargets'] == 2 and not retire(3)['changed']
        assert all(not p.exists() for p in chosen)
        assert all(p.read_bytes() == before[str(p.relative_to(root))][1] for p in [*keep, manifest, metadata])
        assert all(path in snapshot(root) and snapshot(root)[path] == info for path, info in before.items()
                   if path.startswith(str(protected.relative_to(root)) + '/'))
    checks.append('fixed-retired-print-cache-pins-build-manifest-safe-files-and-resumes-without-material-loss')

with tempfile.TemporaryDirectory() as directory, patch.object(helper, 'assert_inactive'):
    root = Path(directory)
    live, releases, backups, protected, older, _ = fixture(root)
    files = []
    for i, name in enumerate(helper.print_duplicates()):
        retired = releases / name
        write(retired / '.next/BUILD_ID', 'stripped-' + str(i))
        receipt = backups / ('before-main-' + name.removeprefix('previous-')) / 'receipt.json'
        write(receipt, json.dumps({'status': 'deployed', 'previousDirectory': str(retired),
                                   'commit': name.split('-')[1], 'oldBuildId': 'stripped-' + str(i)}))
        receipt.chmod(0o600)
        for directory in (live, protected, retired):
            write(directory / 'content/shared.txt', 'third checked copy')
        write(retired / 'content/unique.txt', 'unique')
        files.append(retired / 'content/shared.txt')
    assert len(files) == 7
    targets = [p['paths'][0] for p in helper.duplicate_plan(live, releases, live.stat().st_dev)[0]] + files
    budget = sum(path.stat().st_blocks * 512 for path in targets)
    def extra():
        return helper.prune_duplicates(live, releases, backups, live.stat().st_dev,
                                       lambda: budget if all(not p.exists() for p in targets) else 0, budget)
    for relative in ('node_modules', '.next/server'):
        (retired / relative).mkdir()
        expect_rejected(extra, root)
        (retired / relative).rmdir()
    receipt.chmod(0o644)
    expect_rejected(extra, root)
    receipt.chmod(0o600)
    with patch.object(helper, 'PRINT_BASELINE', ('other', helper.OLDER)):
        expect_rejected(extra, root)
    before = snapshot(root)
    assert extra()['duplicateFilesRemoved'] == len(targets)
    for path in targets:
        del before[str(path.relative_to(root))]
    assert snapshot(root) == before
    path = helper.CONTINUOUS_TRACK
    for location in (live, protected, retired):
        write(location / path, 'paired and pinned')
    selected = retired / path
    pin = (path, helper.hashlib.sha256(selected.read_bytes()).hexdigest())
    def print_fallback():
        return helper.prune_duplicates(live, releases, backups, live.stat().st_dev,
                                       lambda: 0 if selected.exists() else budget, 1)
    expect_rejected(print_fallback, root)
    with patch.object(helper, 'COVERAGE_MEDIA', (pin,)):
        write(protected / path, 'changed')
        expect_rejected(print_fallback, root)
        write(protected / path, 'paired and pinned')
        before = snapshot(root)
        assert print_fallback()['duplicateFilesRemoved'] == 1
        del before[str(selected.relative_to(root))]
        assert snapshot(root) == before
    assert not helper.stripped_print_release(older)
    assert not helper.stripped_print_release(protected)
    assert not helper.stripped_print_release(live)
    assert helper.stripped_print_release(retired)
    for location in (live, protected, older):
        write(location / helper.RETIRED_CLIP, 'pinned clip')
    selected = older / helper.RETIRED_CLIP
    clip_hash = helper.hashlib.sha256(selected.read_bytes()).hexdigest()
    with patch.object(helper, 'RETIRED_CLIP_DIGEST', clip_hash):
        expect_rejected(print_fallback, root)
        shutil.rmtree(older / 'node_modules')
        expect_rejected(print_fallback, root)
        shutil.rmtree(older / '.next/server')
        shutil.rmtree(older / '.next/cache')
        assert helper.stripped_print_release(older)
        with patch.object(helper, 'PRINT_BASELINE', ('other', helper.OLDER)):
            expect_rejected(print_fallback, root)
        before = snapshot(root)
        assert print_fallback()['duplicateFilesRemoved'] == 1
        del before[str(selected.relative_to(root))]
        assert snapshot(root) == before
    checks.append('pinned-media-only-in-verified-stripped-releases-with-independent-originals')
    font, digest = helper.PRINT_FONT
    assert font == Path('scripts/print-font/SchoolPrint.woff') and not helper.duplicate_allowed(font)
    for location in (live, protected, retired):
        write(location / font, 'same test font')
    selected = retired / font
    expect_rejected(print_fallback, root)
    with patch.object(helper, 'PRINT_FONT', (font, helper.hashlib.sha256(selected.read_bytes()).hexdigest())):
        write(protected / font, 'modified font')
        expect_rejected(print_fallback, root)
        write(protected / font, 'same test font')
        before = snapshot(root)
        assert print_fallback()['duplicateFilesRemoved'] == 1
        del before[str(selected.relative_to(root))]
        assert snapshot(root) == before
    checks.append('only-a-third-byte-identical-pinned-print-font-in-a-stripped-release')
    empty = {'public/images/empty', 'public/images', 'content/course/empty', 'content/course'}
    preserved = {'public/listening/empty', 'public/uploads/empty', 'public/.data', 'content/english-six/empty',
                 'content/toefl-listening/empty', 'content/media/empty', 'content/.private/empty'}
    for location in (older, protected, live):
        for path in empty | preserved:
            (location / path).mkdir(parents=True, exist_ok=True)
    (older / 'content/junction').symlink_to(root / 'outside', target_is_directory=True)
    trees = lambda location: {str(p.relative_to(location)) for p, _, _ in
                              helper.empty_source_directories(location, location.stat().st_dev)}
    assert trees(older) == empty
    assert not trees(live) and not trees(protected)
    with patch.object(helper, 'PRINT_BASELINE', ('wrong', helper.OLDER)):
        assert not trees(older)
    write(older / 'content/course/empty/keep.txt', 'keep')
    assert trees(older) == {'public/images/empty', 'public/images'}
    checks.append('stripped-empty-course-trees-skip-links-media-private-content-and-uploads')
    checks.append('seven-stripped-predecessors-require-private-receipts-and-two-independent-retained-copies')

with tempfile.TemporaryDirectory() as folder, patch.object(helper, 'assert_inactive'):
    root = Path(folder)
    live, releases, backups, protected, older, _ = fixture(root)
    selected = older / 'content/grade-six-reviews/math-final-student.encrypted.json'
    untouched = ['math-final-assessment', 'math-final-original', 'math-source-assessment', 'math-choice-print-student']
    for name in untouched:
        write(selected.with_name(name + '.encrypted.json'), 'preserve' * 3000)
    write(selected, 'test' * 4096)
    def compact(skip=()):
        return helper.compact_spring_booklets(live, releases, backups, live.stat().st_dev, lambda: 0, 1, set(skip))
    expect_rejected(compact, root)
    shutil.rmtree(older / 'node_modules')
    shutil.rmtree(older / '.next/server')
    shutil.rmtree(older / '.next/cache')
    before = snapshot(root)
    assert compact([selected]) == 0 and snapshot(root) == before
    assert compact() > 0
    packed = Path(str(selected) + '.gz')
    assert gzip.decompress(packed.read_bytes()) == before.pop(str(selected.relative_to(root)))[1]
    before[str(packed.relative_to(root))] = ('file', packed.read_bytes(), packed.stat().st_mode)
    assert snapshot(root) == before
    checks.append('only-verified-retired-print-exports-packed-source-and-assessments-preserved')

print(json.dumps({'passed': True, 'checks': checks, 'productionWrites': 0, 'networkCalls': 0}))
