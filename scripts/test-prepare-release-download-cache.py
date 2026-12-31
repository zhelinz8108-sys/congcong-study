"""Synthetic cache objects only; no production paths, subprocesses or network."""
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
from types import SimpleNamespace
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('download_cache_fixture', Path(__file__).with_name('prepare-release-download-cache.py'))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
checks = []
owner = (os.getuid(), os.getgid())


def reject(label, callback):
    try:
        callback()
    except (ValueError, OSError):
        checks.append(label)
    else:
        raise AssertionError(label)


class Fixture:
    def __init__(self, folder):
        self.root = Path(folder)
        self.cache = self.root / 'cache'
        self.cache.mkdir()
        self.current, self.current_digest = self.object(b'current public package tarball' * 400)
        self.lock = self.root / 'package-lock.json'
        self.set_lock(self.current_digest)
        (self.cache / 'index-v5').mkdir()
        self.index = self.cache / 'index-v5/retained-index'
        self.index.write_bytes(b'synthetic index must remain')
        self.log = self.cache / 'retained-log'
        self.log.write_bytes(b'synthetic cache log must remain')
        self.outside = self.root / 'learner-data'
        self.outside.write_bytes(b'synthetic learning record must remain')

    def object(self, contents, addressed_digest=None):
        actual = hashlib.sha512(contents).hexdigest()
        digest = addressed_digest or actual
        path = self.cache / 'content-v2/sha512' / digest[:2] / digest[2:4] / digest[4:]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(contents)
        return path, actual

    def set_lock(self, digest):
        self.lock.write_text(json.dumps({'lockfileVersion': 3, 'packages': {
            '': {}, 'node_modules/synthetic-public-package': {
                'resolved': 'https://registry.npmjs.org/synthetic-public-package/-/package.tgz',
                'integrity': 'sha512-' + base64.b64encode(bytes.fromhex(digest)).decode(),
            },
        }}))

    def free_counter(self, initial=100):
        original = {path: path.lstat().st_blocks * 512 for path in self.cache.rglob('*')
                    if path.is_file() and not path.is_symlink()}
        return lambda: initial + sum(size for path, size in original.items() if not os.path.lexists(path))

    def retained(self):
        assert self.current.is_file()
        assert hashlib.sha512(self.current.read_bytes()).hexdigest() == self.current_digest
        assert self.index.read_bytes() == b'synthetic index must remain'
        assert self.log.read_bytes() == b'synthetic cache log must remain'
        assert self.outside.read_bytes() == b'synthetic learning record must remain'

    def recover(self, available, target, maximum=1024**2, **options):
        return helper.recover_cache(self.cache, self.lock, available, owner=owner,
                                    target=target, maximum=maximum, **options)


with tempfile.TemporaryDirectory() as folder:
    missing = Path(folder) / 'must-not-be-opened'
    with patch.object(helper, 'open_directory', side_effect=AssertionError('Cache inspected unnecessarily')):
        result = helper.recover_cache(missing, missing, lambda: helper.TARGET_FREE)
    assert result['cacheObjectsReleased'] == 0 and not result['cacheRecoveryNeeded']
    checks.append('sufficient-capacity-does-not-open-cache-or-active-lock')

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'unused public package download' * 200)
    allocated = unused.stat().st_blocks * 512
    available = f.free_counter()
    lock_before = f.lock.read_bytes()
    result = f.recover(available, 100 + allocated)
    assert result['cacheObjectsReleased'] == 1 and not unused.exists()
    f.retained()
    assert f.lock.read_bytes() == lock_before
    result = f.recover(available, 100 + allocated)
    assert result['cacheObjectsReleased'] == 0
    checks.append('only-unneeded-verified-content-reclaimed-current-lock-index-logs-and-data-preserved')
    checks.append('successful-recovery-is-idempotent')

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    valid, _ = f.object(b'eligible but insufficient' * 200)
    allocated = valid.stat().st_blocks * 512
    reject('insufficient-total-candidates-retains-every-object',
           lambda: f.recover(f.free_counter(), 100 + allocated + 4096))
    assert valid.exists()
    f.retained()
    reject('fixed-recovery-limit-rejects-before-cleanup',
           lambda: f.recover(f.free_counter(), 100 + allocated, maximum=allocated - 1))
    assert valid.exists()

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    valid, _ = f.object(b'only eligible object' * 200)
    bad_hash, _ = f.object(b'corrupt bytes', 'e' * 128)
    hardlink, _ = f.object(b'hard-linked object must stay')
    os.link(hardlink, f.root / 'outside-hardlink')
    symlink, _ = f.object(b'placeholder linked object')
    symlink.unlink()
    symlink.symlink_to(f.outside)
    fifo, _ = f.object(b'placeholder special file')
    fifo.unlink()
    os.mkfifo(fifo)
    owner_mismatch, _ = f.object(b'wrong owner object must stay')
    mismatch_inode = owner_mismatch.stat().st_ino
    original_fstat = os.fstat

    def owner_stat(descriptor):
        info = original_fstat(descriptor)
        if info.st_ino != mismatch_inode:
            return info
        fields = {key: getattr(info, key) for key in (
            'st_dev', 'st_ino', 'st_mode', 'st_uid', 'st_gid', 'st_nlink', 'st_size',
            'st_blocks', 'st_mtime_ns', 'st_ctime_ns')}
        return SimpleNamespace(**{**fields, 'st_uid': owner[0] + 1})

    allocated = valid.stat().st_blocks * 512
    with patch.object(helper.os, 'fstat', side_effect=owner_stat):
        result = f.recover(f.free_counter(), 100 + allocated)
    assert result['cacheObjectsReleased'] == 1 and not valid.exists()
    for target in (bad_hash, hardlink, symlink, fifo, owner_mismatch):
        assert os.path.lexists(target)
    f.retained()
    checks.append('digest-mismatch-hardlink-symlink-special-file-and-owner-mismatch-are-not-candidates')

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'candidate under linked cache path')
    actual = f.cache
    link = f.root / 'cache-link'
    link.symlink_to(actual, target_is_directory=True)
    reject('symbolic-link-cache-parent-is-rejected',
           lambda: helper.recover_cache(link, f.lock, lambda: 100, owner=owner, target=101))
    assert unused.exists()
    f.retained()

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'candidate with special active lock')
    f.lock.unlink()
    os.mkfifo(f.lock)
    reject('special-active-lock-is-rejected-without-blocking',
           lambda: f.recover(lambda: 100, 101))
    assert unused.exists()
    f.retained()

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'candidate requiring locked namespace')
    namespace = f.cache / 'content-v2/sha512'
    real = f.root / 'outside-namespace'
    namespace.rename(real)
    namespace.symlink_to(real, target_is_directory=True)
    reject('symbolic-link-namespace-is-rejected', lambda: f.recover(lambda: 100, 101))
    assert (real / unused.relative_to(namespace)).exists()
    assert f.outside.read_bytes() == b'synthetic learning record must remain'

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'candidate that changes during planning')
    original_collect = helper.collect_candidates

    def changed_candidates(*arguments):
        result = original_collect(*arguments)
        unused.write_bytes(b'concurrent change')
        return result

    with patch.object(helper, 'collect_candidates', side_effect=changed_candidates):
        reject('concurrent-object-change-before-deletion-retains-all-copies',
               lambda: f.recover(lambda: 100, 101))
    assert unused.read_bytes() == b'concurrent change'
    f.retained()

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'candidate with changing active dependency lock')
    original_collect = helper.collect_candidates

    def changed_lock(*arguments):
        result = original_collect(*arguments)
        f.set_lock(hashlib.sha512(b'new active lock object').hexdigest())
        return result

    with patch.object(helper, 'collect_candidates', side_effect=changed_lock):
        reject('active-lock-change-before-deletion-retains-all-cache-objects',
               lambda: f.recover(lambda: 100, 101))
    assert unused.exists()
    f.retained()

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    unused, _ = f.object(b'candidate with changed root owner')
    reject('unexpected-cache-owner-is-rejected',
           lambda: helper.recover_cache(f.cache, f.lock, lambda: 100,
                                        owner=(owner[0] + 1, owner[1]), target=101))
    reject('cache-on-wrong-filesystem-is-rejected',
           lambda: f.recover(lambda: 100, 101, device=f.cache.stat().st_dev + 1))
    assert unused.exists()
    f.retained()

with tempfile.TemporaryDirectory() as folder:
    f = Fixture(folder)
    first, _ = f.object(b'oldest recoverable object' * 300)
    second, second_digest = f.object(b'next recoverable object' * 300)
    os.utime(first, ns=(1, 1))
    allocated = first.stat().st_blocks * 512 + second.stat().st_blocks * 512
    measured = f.free_counter()
    changed = False

    def concurrent_lock_change():
        global changed
        if not first.exists() and not changed:
            f.set_lock(second_digest)
            changed = True
        return measured()

    reject('active-lock-change-during-cleanup-retains-newly-required-next-object',
           lambda: f.recover(concurrent_lock_change, 100 + allocated))
    assert not first.exists() and second.exists()
    f.retained()

with tempfile.TemporaryDirectory() as folder:
    import runpy
    archive = runpy.run_path(str(Path(__file__).with_name('archive-failed-release-stages.py')))
    assert helper.ARCHIVED_STAGES == archive['FAILED_RELEASES']
    assert helper.NO_TRANSFER_FREE == 10 * 1024**3 + archive['PREFLIGHT_LIMIT'] + 64 * 1024**2
    data = Path(folder)
    releases, archives = data / 'releases', data / 'failed-release-archives'
    releases.mkdir()
    archives.mkdir()
    for name in helper.ARCHIVED_STAGES:
        (archives / name).mkdir()
        (archives / (name + '.json')).write_text('{}')
        (releases / name).symlink_to(archives / name)
    def check(free):
        return helper.prepare_cache(releases, data, data.stat().st_dev, lambda: free)
    with patch.object(helper, 'recover_cache', return_value='normal') as normal:
        assert check(helper.NO_TRANSFER_FREE)['cacheObjectsReleased'] == 0
        normal.assert_not_called()
        assert check(helper.NO_TRANSFER_FREE - 1) == 'normal'
        pending = releases / ('.archiving-' + name)
        pending.mkdir()
        assert check(helper.NO_TRANSFER_FREE) == 'normal'
        pending.rmdir()
        (releases / name).unlink()
        (releases / name).symlink_to(data)
        assert check(helper.NO_TRANSFER_FREE) == 'normal'
        (releases / name).unlink()
        assert check(helper.NO_TRANSFER_FREE) == 'normal'
    checks.append('no-transfer-saves-cache-only-above-full-fallback-margin-and-for-exact-archived-stages')

with tempfile.TemporaryDirectory() as folder:
    assert (helper.MATH_STAGE, helper.REVIEW_PATH) == (archive['MATH_PREFLIGHT'], archive['REVIEW_PATH'])
    assert (helper.FIRST_REVIEW, helper.LAST_REVIEW) == archive['RETIRED_REVIEWS']
    data = Path(folder)
    releases, archives = data / 'releases', data / 'failed-release-archives'
    releases.mkdir()
    archives.mkdir()
    device = data.stat().st_dev

    def preserved(name, link):
        (archives / name).mkdir()
        (archives / (name + '.json')).write_text('{}')
        link.parent.mkdir(exist_ok=True, parents=True)
        link.symlink_to(archives / name)

    for name in (*helper.ARCHIVED_STAGES, helper.MATH_STAGE):
        preserved(name, releases / name)
    first, last = [releases / ('previous-' + name) / helper.REVIEW_PATH for name in archive['RETIRED_REVIEWS']]
    preserved('retired-reviews-' + helper.FIRST_REVIEW, first)
    last.mkdir(parents=True)
    for name in ('pack', 'student', 'answers'):
        (last / ('math-final-' + name + '.encrypted.json')).write_bytes(b'x' * 4101)
    budget = archive['archive_budget'](archive['tree'](last)) + 2 * 1024**2
    assert helper.remaining_review_budget(releases, data, device) == budget
    threshold = 10 * 1024**3 + 64 * 1024**2 + budget
    assert helper.prepare_cache(releases, data, device, lambda: threshold)['cacheObjectsReleased'] == 0
    with patch.object(helper, 'recover_cache', return_value={}) as recover:
        helper.prepare_cache(releases, data, device, lambda: threshold - 1)
        assert recover.call_args.kwargs['target'] == threshold
        helper.prepare_cache(releases, data, device, lambda: helper.DATA_FLOOR - 1)
        assert 'target' not in recover.call_args.kwargs
        def full_reserve():
            helper.prepare_cache(releases, data, device, lambda: threshold)
            assert 'target' not in recover.call_args.kwargs
        (last / 'unexpected').write_text('x')
        full_reserve()
        (last / 'unexpected').unlink()
        (last / 'math-final-answers-2.encrypted.json').symlink_to(last / 'math-final-student.encrypted.json')
        full_reserve()
        (last / 'math-final-answers-2.encrypted.json').unlink()
        pending = releases / ('.archiving-retired-reviews-' + helper.LAST_REVIEW)
        pending.mkdir()
        full_reserve()
        pending.rmdir()
        last.rename(archives / ('retired-reviews-' + helper.LAST_REVIEW))
        last.symlink_to(archives / ('retired-reviews-' + helper.LAST_REVIEW))
        (archives / ('retired-reviews-' + helper.LAST_REVIEW + '.json')).write_text('{}')
        assert helper.remaining_review_budget(releases, data, device) == 0
        helper.prepare_cache(releases, data, device, lambda: helper.DATA_FLOOR - 1)
        assert recover.call_args.kwargs['target'] == helper.DATA_FLOOR
        helper.prepare_cache(releases, data, device, lambda: 10 * 1024**3 - 1)
        assert recover.call_args.kwargs['target'] == helper.DATA_FLOOR
        first.unlink()
        full_reserve()
    checks.append('measured-last-review-includes-every-block-and-both-margins-only-for-verified-archive-links')

# A different lock or an installed copy must never qualify.
import hashlib
source = Path(__file__).resolve().parents[1] / 'study-plan/package-lock.json'
if hashlib.sha256(source.read_bytes()).hexdigest() == helper.PRINT_LOCK:
    packages = json.loads(source.read_bytes())["packages"]
    for name, digest in zip(('@next/swc-linux-x64-musl', '@sparticuz/chromium'), helper.PRINT_DOWNLOADS):
        item = packages["node_modules/" + name]
        assert item.get("dev") or (item.get("optional") and name.endswith("-musl"))
        assert item["resolved"].startswith("https://registry.npmjs.org/" + name + "/-/")
        assert item["integrity"] == "sha512-" + helper.base64.b64encode(bytes.fromhex(digest)).decode()
with tempfile.TemporaryDirectory() as tmp:
    lock = Path(tmp) / "package-lock.json"
    with patch.object(helper, "PACKAGE_LOCK", lock), patch.object(helper.os, "confstr", return_value="glibc"):
        assert not helper.retired_print_downloads(lock, helper.PRINT_LOCK)
        folder = Path(tmp) / "node_modules"
        folder.mkdir()
        assert not helper.retired_print_downloads(lock, "other")
        assert helper.retired_print_downloads(lock, helper.PRINT_LOCK) == helper.PRINT_DOWNLOADS
        (folder / "@sparticuz/chromium").mkdir(parents=True)
        assert not helper.retired_print_downloads(lock, helper.PRINT_LOCK)
checks.append('pinned-print-cache-only-when-not-installed')
print(json.dumps({'passed': True, 'checks': checks, 'productionWrites': 0, 'networkCalls': 0}))
