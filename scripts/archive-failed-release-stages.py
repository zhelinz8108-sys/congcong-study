"""Preserve explicitly reviewed failed stages and inactive Git copies on the data disk."""
import argparse
from contextlib import contextmanager
import fcntl
import hashlib
import json
import os
import pwd
from pathlib import Path
import shutil
import stat
import subprocess
import threading
import time

FAILED_RELEASES = (
    '0b904ef68fb8ba4eb3a4bc0d8e1c09525e0dc1c3-39028619168-1',
    '5ea125771d897dc04da0cb87b67f2240364f2068-39028897397-1',
    '20cf84affaf384a0e46830642dbe5459021389dc-39029146667-1',
    '65fea257f62a880737c78add19283958b88d7dee-39034886777-1',
)
RELEASES = Path('/www/study-plan-releases')
DATA = Path('/www/study-plan-data')
INTERRUPTED_UPLOAD = 'd3a1e66e432f333997a68fa21af461bd5977f303-38989518044-1'
UPLOAD_PACKAGE_SHA256 = '9aa32988be1d126fa79c8b070d0abf5a2309393a3b2150be09ba141606695237'
PROGRESS = {'phase': 'starting', 'filesHashed': 0}


@contextmanager
def report_progress(interval=20):
    stopped = threading.Event()
    started = time.monotonic()

    def report():
        while not stopped.wait(interval):
            print('Release storage progress: ' + json.dumps({**PROGRESS, 'elapsedSeconds': int(time.monotonic() - started)}), flush=True)

    print('Release storage check started.', flush=True)
    reporter = threading.Thread(target=report, daemon=True)
    reporter.start()
    try:
        yield
    finally:
        stopped.set()
        reporter.join()


def acquire_lock(lock, timeout=600):
    PROGRESS['phase'] = 'waiting-for-existing-release'
    deadline = time.monotonic() + timeout
    while True:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return
        except BlockingIOError:
            require(time.monotonic() < deadline, 'An existing release still holds the lock; leave it untouched')
            time.sleep(2)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def no_links(path):
    require(all(not p.is_symlink() for p in (path, *path.parents)), 'Symlinked archive parent rejected')


def tree(path):
    no_links(path)
    result = {}
    for entry in [path, *sorted(path.rglob('*'))]:
        info = entry.lstat()
        require(stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode) or stat.S_ISLNK(info.st_mode), 'Special files cannot be archived')
        relative = entry.relative_to(path).as_posix()
        digest = link = None
        if stat.S_ISLNK(info.st_mode):
            link = os.readlink(entry)
            if not os.path.isabs(link):
                target = os.path.normpath(entry.parent / link)
                require(os.path.commonpath([str(path), target]) == str(path), 'External relative link needs manual review')
        if stat.S_ISREG(info.st_mode):
            with entry.open('rb') as stream:
                digest = hashlib.file_digest(stream, 'sha256').hexdigest()
            PROGRESS['filesHashed'] += 1
        result[relative] = [stat.S_IMODE(info.st_mode), info.st_uid, info.st_gid, info.st_size if digest else 0, digest, link]
    return result


def digest(manifest):
    return hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()


def sync_directory(path):
    descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def ensure_inactive(source, identity, app=Path('/www/study-plan')):
    require(not app.resolve().is_relative_to(source.resolve()), 'The active application cannot be archived')
    process = subprocess.run(['systemctl', 'list-units', '--no-legend', '--plain', '--state=active,activating,deactivating',
                              'study-plan-release-' + identity + '-*', 'study-plan-preflight-' + identity + '*'], capture_output=True, text=True, check=True)
    require(not process.stdout.strip(), 'A worker still uses this stage; leave it untouched')


# Match the exact ordered, independently verified plan written by seed-release-upload.
# Retain the full historic estimate if even one fingerprint differs.
PLAYBACK_PLAN = "d963c15042a7c5fcfc75b60f4d5b9c4b0ef0027efb0d8bb4a4dcf373e3f1ae4f"
PLAYBACK_NAMES = tuple(f'public/{folder}/{number:0{width}d}.mp3'
                       for folder, width in (('audio', 3), ('audio2', 2), ('audio3', 3))
                       for number in range(1, 101))


# Fixed, Git-tracked illustrations and recordings, including sealed illustrations.
# Accept this group only in full, with its exact paths, byte sizes and hashes.
# Independently maintained materials and student uploads are never included.
MEDIA_FOLDERS = (
    'public/generated-audio/grammar', 'public/generated-audio/math', 'public/math-review',
    'content/grade6-bank/public/sync/question-images', 'content/grade6-bank/public/tests/images',
    'content/grade6-bank/public/enrichment/questions',
    'content/grade6-bank/sealed/private/enrichment/answers',
    'content/grade6-bank/sealed/private/sync/answer-images',
    'content/grade6-bank/sealed/private/tests/images',
    'content/chinese-six/sealed/pages/lessons', 'content/chinese-six/sealed/pages/reading',
    'content/chinese-six/sealed/pages/sentences', 'content/chinese-six/sealed/pages/writing',
    'content/toefl-temp/audio',
)
BASE_MEDIA_PLAN = '839c80a0a8b7b3908a6f347a0165fc27f3bad48ca01b52aa593084eb57e5c7dd'
MEDIA_PLAN = '265655a73ce6eba62fbbfedcc1d2cfa082250b840e9c90fbacf24cd7983dbf0a'
MEDIA_PLANS = (BASE_MEDIA_PLAN, MEDIA_PLAN)


# These archives predate the final exam and TOEFL practice MP3s. Verify the
# exact older inventory before adjusting its estimate. Never reduce actual transfer bytes.
ARCHIVE_MEDIA_PLAN = '9f242ff8df3d85e469965b92e9f0fe6b71abca57c9cadbdc5905dfdf314077d7'


def code_bytes(manifest, playback_sha=None):
    excluded = ('content/english-six', 'content/toefl-listening', 'public/uploads', 'public/listening', 'content/chinese-six/pages', 'content/grade6-bank/private')
    total = sum(metadata[3] for name, metadata in manifest.items()
               if not any(part.startswith(('.env', '.next')) or part in ('.data', 'node_modules') for part in name.split('/'))
               and not name.endswith('.private.json') and not any(name == prefix or name.startswith(prefix + '/') for prefix in excluded))
    if playback_sha in (PLAYBACK_PLAN, *MEDIA_PLANS):
        tracks = {name: manifest[name][3:5] for name in PLAYBACK_NAMES if name in manifest}
        if playback_sha in MEDIA_PLANS:
            for name in sorted(manifest):
                if name.rpartition('/')[0] in MEDIA_FOLDERS:
                    tracks[name] = manifest[name][3:5]
        expected = ARCHIVE_MEDIA_PLAN if playback_sha in MEDIA_PLANS else PLAYBACK_PLAN
        if hashlib.sha256(json.dumps(tracks).encode()).hexdigest() == expected:
            # Match release_payload: a historical authoring copy already
            # represented by a verified public track is not another upload.
            # Leave changed or missing pairs and the distinct 020 recording alone.
            redundant = 0
            if playback_sha in MEDIA_PLANS:
                for i in range(1, 101):
                    if i == 20:
                        continue
                    original = f'src/音频/1. 完整版：朗读句子和单词/{i:03d}.mp3'
                    public = tracks[f'public/audio/{i:03d}.mp3']
                    if original in manifest and manifest[original][3:5] == public:
                        redundant += public[0]
            return total - sum(item[0] for item in tracks.values()) - redundant
    return total


def measured_budget(upload_bytes, largest_file_bytes, playback_sha):
    if upload_bytes is None and largest_file_bytes is None and playback_sha is None:
        return 0
    require(upload_bytes and largest_file_bytes and 0 < largest_file_bytes <= upload_bytes,
            'Expected positive byte counts for the measured payload and its largest file')
    return upload_bytes + largest_file_bytes


def relocate(releases, archives, identity):
    require(identity in FAILED_RELEASES, 'Only failed releases explicitly listed for this task are allowed')
    no_links(releases); no_links(archives)
    source = releases / identity
    destination = archives / identity
    pending = releases / ('.archiving-' + identity)
    receipt = archives / (identity + '.json')
    if source.exists() and not source.is_symlink():
        require((source / 'package.json').is_file() and (source / 'scripts/release-production.sh').is_file(), 'Not an unused application stage')
    return move_verified(source, destination, pending, receipt, identity)


def preserve_interrupted_upload(releases, data):
    # Run 38989518044 was cancelled in rsync before the build or activation.
    source = releases / INTERRUPTED_UPLOAD
    pending = releases / ('.archiving-' + INTERRUPTED_UPLOAD)
    archives = data / 'failed-release-archives'
    no_links(archives)
    require(archives.is_dir() and archives.stat().st_uid == os.geteuid() and
            stat.S_IMODE(archives.stat().st_mode) == 0o700, 'Expected the existing private stage archive')
    destination = archives / INTERRUPTED_UPLOAD
    receipt = archives / (INTERRUPTED_UPLOAD + '.json')
    if source.is_symlink():
        require(source.readlink() == destination, 'Unexpected archived upload link')
    else:
        item = source if source.exists() else pending
        if item.exists():
            ensure_inactive(item, INTERRUPTED_UPLOAD)
            contents = tree(item)
            require(not any(name in contents for name in ('.next', '.env.production', '.data', 'release-metadata.json')),
                    'Expected an interrupted upload without production state')
            package = contents.get('package.json')
            require(package and package[4] == UPLOAD_PACKAGE_SHA256, 'Interrupted upload does not match the reviewed checkout')
            size = sum(row[3] for row in contents.values())
            needed = 0 if destination.exists() else size
            require(size <= 128 * 1024**2 and shutil.disk_usage(data).free >= 10 * 1024**3 + needed,
                    'Insufficient data headroom to preserve the interrupted upload')
    return move_verified(source, destination, pending, receipt, INTERRUPTED_UPLOAD)


# An inactive preflight which failed before the activation rename. Never
# select a stage by age, size, name pattern or user input.
FAILED_PREFLIGHT = '5e2cad2db88f85c6c387ae4c2133b8236cbaf481-48934109502-1'
MATH_PREFLIGHT = 'dfb70ece5f6fc63cd3d83a1847433581dee3b686-51882191851-1'
MATH_BASELINE = 'ea6d7cca663b42f31494c8567e93bc96fc5f092a-51876640413-1'
PREFLIGHT_LIMIT = 128 * 1024**2


def verify_math_baseline(releases, data, state):
    """The exact prior app and its intact rollback must still be present."""
    require(verify_baseline(releases, data, MATH_BASELINE) == state['oldBuildId'],
            'Preflight baseline changed; keep the complete stage')


def verify_baseline(releases, data, baseline):
    live = releases.parent / 'study-plan'
    rollback = releases / ('previous-' + baseline)
    record = data / 'backups' / ('before-main-' + baseline) / 'receipt.json'
    meta = live / 'release-metadata.json'
    build = live / '.next/BUILD_ID'
    old = rollback / '.next/BUILD_ID'
    for path in (record, meta, build, old):
        no_links(path)
        require(path.is_file() and path.stat().st_nlink == 1 and path.stat().st_size <= 65536,
                'Missing or unsafe release baseline')
    require(record.stat().st_uid == os.geteuid() and not record.stat().st_mode & 0o077,
            'Private baseline receipt required')
    deployed = json.loads(record.read_text())
    active = json.loads(meta.read_text())
    require(deployed.get('status') == 'deployed' and deployed.get('release') == baseline and
            deployed.get('commit') == active.get('commit') == baseline.split('-')[0] and
            deployed.get('previousDirectory') == str(rollback) and
            deployed.get('oldBuildId') == old.read_text().strip() and deployed.get('oldBuildId') and
            deployed.get('newBuildId') == active.get('buildId') == build.read_text().strip() and active.get('buildId'),
            'Preflight baseline changed; keep the complete stage')
    return active['buildId']


def archive_budget(manifest):
    return sum((v[3] + 4095) // 4096 * 4096 + 4096 for v in manifest.values())


def split_math_residual(source, archives, releases):
    """If needed, move one bounded subtree first and preserve its absolute link."""
    identity = MATH_PREFLIGHT
    remaining = archive_budget(tree(source))
    roots = ('content', 'public', 'src')
    def paths(name):
        tag = identity + '-' + name
        return source / name, archives / tag, releases / ('.archiving-' + tag), tag
    # Never start a second subtree on retry. Resume or verify the first one,
    # including the interval between renaming its source and placing its link.
    started = [n for n in roots if any(os.path.lexists(p) for p in paths(n)[1:3])]
    require(len(started) <= 1, 'Ambiguous preflight archive; retain all copies')
    if not started and remaining <= PREFLIGHT_LIMIT:
        return
    for name in started or roots:
        part, target, pending, tag = paths(name)
        if not started and (part.is_symlink() or not part.is_dir()):
            continue
        no_links(target); no_links(pending)
        if part.is_symlink():
            require(part.readlink() == target and target.is_dir(), 'Unexpected private subtree link')
        original = target if part.is_symlink() else part if part.exists() else pending
        no_links(original)
        require(original.is_dir(), 'Missing private subtree source')
        size = archive_budget(tree(original))
        rest = remaining if part.is_symlink() else remaining - (size if part.exists() else 0) + 4096
        if size > PREFLIGHT_LIMIT or rest > PREFLIGHT_LIMIT:
            continue
        needed = rest + (0 if target.exists() else size)
        require(shutil.disk_usage(archives).free >= 10 * 1024**3 + needed + 2 * 1024**2,
                'Insufficient space for both verified preflight copies')
        ensure_inactive(source, identity)
        ensure_inactive(original, identity)
        move_verified(part, target, pending, archives / (tag + '.json'), tag)
        return
    raise ValueError('Preflight exceeds bounded verified archive capacity')


def verify_math_parts(candidate, archives):
    for name in ('content', 'public', 'src'):
        tag = MATH_PREFLIGHT + '-' + name
        target, receipt = archives / tag, archives / (tag + '.json')
        part = candidate / name
        if not (os.path.lexists(target) or os.path.lexists(receipt) or part.is_symlink()):
            continue
        no_links(target); no_links(receipt)
        require(part.is_symlink() and part.readlink() == target and target.is_dir() and
                receipt.is_file() and receipt.stat().st_uid == os.geteuid() and
                not receipt.stat().st_mode & 0o077, 'Unexpected split preflight archive')
        contents = tree(target)
        require(json.loads(receipt.read_text()) == {'release': tag, 'sha256': digest(contents),
                'files': len(contents)}, 'Split preflight archive changed; keep both copies')


def preserve_failed_preflight(releases, data):
    identity = (MATH_PREFLIGHT if any(os.path.lexists(releases / (prefix + MATH_PREFLIGHT))
                                      for prefix in ('', '.archiving-')) else FAILED_PREFLIGHT)
    archives = data / 'failed-release-archives'
    no_links(archives)
    require(archives.is_dir() and archives.stat().st_uid == os.geteuid()
            and stat.S_IMODE(archives.stat().st_mode) == 0o700, 'Expected private stage archive')
    source = releases / identity
    pending = releases / ('.archiving-' + identity)
    target = archives / identity
    previous = releases / ('previous-' + identity)
    require(not os.path.lexists(previous), 'Activation history detected')
    if source.is_symlink():
        require(source.readlink() == target, 'Unexpected stage link')
    candidate = target if source.is_symlink() else source if source.exists() else pending
    no_links(candidate)
    ensure_inactive(candidate, identity)
    if pending.exists():
        ensure_inactive(pending, identity)
    record = data / 'backups' / ('before-main-' + identity) / 'receipt.json'
    metadata = candidate / 'release-metadata.json'
    build = candidate / '.next/BUILD_ID'
    for filename in (record, metadata, build):
        no_links(filename)
        require(filename.is_file() and filename.stat().st_nlink == 1 and
                filename.stat().st_size <= 65536, 'Invalid release identity file')
    require(record.stat().st_uid == os.geteuid() and not record.stat().st_mode & 0o077,
            'Expected a private release receipt')
    state = json.loads(record.read_text())
    release = json.loads(metadata.read_text())
    build_id = build.read_text().strip()
    require(build_id and state.get('status') == 'preparation-failed' and
            state.get('release') == identity and state.get('previousDirectory') == str(previous) and
            state.get('commit') == release.get('commit') == identity.split('-')[0] and
            state.get('newBuildId') == release.get('buildId') == build_id and
            state.get('oldBuildId') and state.get('oldBuildId') != build_id,
            'Expected the reviewed preflight failure')
    if identity == MATH_PREFLIGHT:
        verify_math_baseline(releases, data, state)
        no_links(target); no_links(pending)
        require(not os.path.lexists(candidate / 'node_modules') and
                {p.name for p in (candidate / '.next').iterdir()} == {'BUILD_ID'},
                'The failed build still requires verified preparation')
        if candidate == source and not target.exists():
            split_math_residual(source, archives, releases)
        verify_math_parts(candidate, archives)
        verify_math_baseline(releases, data, state)
        require(not os.path.lexists(previous), 'Activation history detected during preservation')
        ensure_inactive(candidate, identity)
    if not target.exists():
        manifest = tree(candidate)
        size = archive_budget(manifest)
        margin = 2 * 1024**2 if identity == MATH_PREFLIGHT else 0
        require(size <= PREFLIGHT_LIMIT and shutil.disk_usage(data).free >= 10 * 1024**3 + size + margin,
                'Insufficient space to retain the preflight in full')
    return move_verified(source, target, pending, archives / (identity + '.json'), identity)


# Only these two obsolete, already stripped source trees retain the same
# offline recordings. seed-release-upload.py excludes this exact directory.
# The digest covers every Git filename, byte length and file SHA-256.
OFFLINE_BASELINE = 'f58592918f1ce477a16a5183d1ea645e282aa0ce-53021354614-1'
OFFLINE_RELEASES = ('9a0beac07fc741f55675d4e1b7a310ed84b4affa-50580252926-1',
                    '5df675e3870a3dcccdd3e5108dedc1a6739e50e0-51863207270-1')
OFFLINE_PATH = Path('src/音频/100个句子记完2000个中考单词-配套音频')
OFFLINE_DIGEST = '6983a52f41608ae40e996736edcc92f474e428605af09b236154d19948f5ff6f'


def offline_tree(path, device):
    no_links(path)
    require(path.is_dir() and path.stat().st_dev == device, 'Unexpected offline source root')
    entries = list(path.iterdir())
    require(len(entries) == 101, 'Expected a complete Git authoring directory')
    for entry in entries:
        info = entry.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_dev == device and
                entry.suffix == '.mp3' and info.st_size <= 32 * 1024**2, 'Unexpected offline source entry')
    rows = tree(path)
    require(digest({name: row[3:5] for name, row in rows.items() if name != '.'}) == OFFLINE_DIGEST,
            'Offline authoring bytes differ from Git; keep every copy')
    return rows


# These two non-runnable, already retired trees contain generated, individually
# encrypted exam booklets. Their bytes vary by release, so they cannot be
# dropped as duplicates. Preserve them intact using the same verified move.
RETIRED_REVIEWS = ('a810779f721d8bc4010d09707cfa7cd45d3dad0d-51902658921-1',
                   'cfa85399cbbaa403e5f9a25fb6fd0b614c7b6efc-51896165335-1')
REVIEW_PATH = Path('content/grade-six-reviews')
REVIEW_NAMES = frozenset('math-final-' + asset + suffix + '.encrypted.json'
                         for asset in ('assessment', 'student', 'answers', 'pack', 'original')
                         for suffix in ('', '-2', '-3', '-4', '-5', '-6', '-7', '-8'))


def retired_review_tree(path, device):
    no_links(path)
    require(path.is_dir() and path.stat().st_dev == device, 'Unexpected review archive device')
    entries = list(path.iterdir())
    names = {entry.name for entry in entries}
    required = {'math-final-' + key + '.encrypted.json' for key in ('student', 'answers', 'pack')}
    require(required <= names <= REVIEW_NAMES,
            f'Unexpected retired review files (missing={len(required-names)}, other={len(names-REVIEW_NAMES)}); keep all originals')
    for entry in entries:
        info = entry.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_dev == device and
                0 < info.st_size <= 12 * 1024**2, 'Unexpected review file identity')
    rows = tree(path)
    require(archive_budget(rows) <= PREFLIGHT_LIMIT, 'Review archive exceeds the approved bound')
    return rows


def check_offline_release(releases, data, release):
    require(release in (*OFFLINE_RELEASES, *RETIRED_REVIEWS) and release != OFFLINE_BASELINE, 'Unreviewed authoring source')
    verify_baseline(releases, data, OFFLINE_BASELINE)
    directory = releases / ('previous-' + release)
    receipt = data / 'backups' / ('before-main-' + release) / 'receipt.json'
    marker = directory / '.next/BUILD_ID'
    for path in (receipt, marker):
        no_links(path)
        require(path.is_file() and path.stat().st_nlink == 1 and path.stat().st_size <= 65536,
                'Missing or unsafe offline release identity')
    require(receipt.stat().st_uid == os.geteuid() and not receipt.stat().st_mode & 0o077,
            'Expected private previous release receipt')
    deployed = json.loads(receipt.read_text())
    require(deployed.get('status') == 'deployed' and deployed.get('release') == release
            and deployed.get('commit') == release.split('-')[0] and deployed.get('previousDirectory') == str(directory)
            and deployed.get('oldBuildId') == marker.read_text().strip() and deployed.get('oldBuildId')
            and not os.path.lexists(directory / 'node_modules')
            and {entry.name for entry in marker.parent.iterdir()} == {'BUILD_ID'},
            'Expected the exact retired release with no runnable build')
    ensure_inactive(directory, release, releases.parent / 'study-plan')
    for process in Path('/proc').iterdir():
        if process.name.isdigit() and int(process.name) != os.getpid():
            try:
                require(not (process / 'cwd').resolve(strict=True).is_relative_to(directory)
                        and os.fsencode(directory) not in (process / 'cmdline').read_bytes(),
                        'A process still references the retired release')
            except (FileNotFoundError, PermissionError, ProcessLookupError):
                continue
    return directory


def preserve_offline_copy(releases, data, release):
    """Move one reviewed copy only after a measured capacity check failed."""
    directory = check_offline_release(releases, data, release)
    archives = data / 'failed-release-archives'
    no_links(archives)
    require(archives.is_dir() and archives.stat().st_uid == os.geteuid() and stat.S_IMODE(archives.stat().st_mode) == 0o700
            and archives.stat().st_dev == data.stat().st_dev != releases.stat().st_dev,
            'Separate private data archive required')
    reviews = release in RETIRED_REVIEWS
    validate = retired_review_tree if reviews else offline_tree
    identity = ('retired-reviews-' if reviews else 'offline-') + release
    source = directory / (REVIEW_PATH if reviews else OFFLINE_PATH)
    target = archives / identity
    pending = releases / ('.archiving-' + identity)
    receipt = archives / (identity + '.json')
    for path in (source.parent, target, pending, receipt):
        no_links(path)
    if receipt.exists():
        require(receipt.is_file() and receipt.stat().st_nlink == 1 and receipt.stat().st_size <= 65536
                and receipt.stat().st_uid == os.geteuid() and not receipt.stat().st_mode & 0o077,
                'Invalid private offline archive receipt')
    if source.is_symlink():
        require(source.readlink() == target and target.is_dir() and receipt.is_file(), 'Unexpected authoring link')
    else:
        copy = source if source.exists() else pending
        rows = validate(copy, releases.stat().st_dev)
        size = archive_budget(rows)
        require(size <= PREFLIGHT_LIMIT and shutil.disk_usage(data).free >=
                10 * 1024**3 + 2 * 1024**2 + (0 if target.exists() else size),
                'Insufficient space for a complete private offline copy')
    if target.exists():
        validate(target, data.stat().st_dev)

    def verify_preservation(original):
        check_offline_release(releases, data, release)
        validate(target, data.stat().st_dev)
        require(shutil.disk_usage(data).free >= 10 * 1024**3, 'Insufficient data reserve; keep both copies')
        for path in [original, *original.iterdir()]:
            destination = target / path.relative_to(original)
            require((path.is_dir() if path == original else stat.S_ISREG(path.lstat().st_mode) and path.lstat().st_nlink == 1)
                    and path.lstat().st_dev == releases.stat().st_dev, 'Offline copy identity changed')
            def details(entry):
                return (entry.lstat().st_mtime_ns, {attr: os.getxattr(entry, attr, follow_symlinks=False)
                    for attr in os.listxattr(entry, follow_symlinks=False)})
            require(details(path) == details(destination), 'Offline copy metadata changed; keep both copies')

    return move_verified(source, target, pending, receipt, identity, verify_copies=verify_preservation)


def offline_fallback(releases, data):
    # These two workflow fallback slots run only on exit 75, with a new
    # measured capacity check between them. The failed preflight was already
    # preserved in full before this exact release became the live baseline.
    prior = releases / MATH_PREFLIGHT
    archived = data / 'failed-release-archives' / MATH_PREFLIGHT
    if not prior.is_symlink() or prior.readlink() != archived:
        return False
    record = data / 'backups' / ('before-main-' + OFFLINE_BASELINE) / 'receipt.json'
    if not record.exists():
        return False
    verify_baseline(releases, data, OFFLINE_BASELINE)
    no_links(archived)
    require(archived.is_dir() and not os.path.lexists(releases / ('.archiving-' + MATH_PREFLIGHT)),
            'Prior preflight archive is incomplete')
    return True


def move_verified(source, destination, pending, receipt, identity, mutable=False, verify_copies=None):
    def verify_receipt(manifest):
        expected = {'release': identity, 'sha256': digest(manifest), 'files': len(manifest)}
        if receipt.exists():
            require(not receipt.is_symlink() and json.loads(receipt.read_text()) == expected, 'Existing archive verification failed')
            return
        temporary_receipt = receipt.with_suffix('.json.pending')
        require(not os.path.lexists(temporary_receipt), 'Interrupted receipt needs review; retain all copies')
        with temporary_receipt.open('x') as out:
            os.chmod(temporary_receipt, 0o600)
            json.dump(expected, out)
            out.flush(); os.fsync(out.fileno())
        temporary_receipt.rename(receipt)
        sync_directory(receipt.parent)

    def remove_verified_duplicate(manifest):
        if pending.exists():
            remaining = tree(pending)
            require(all(name in manifest and metadata == manifest[name] for name, metadata in remaining.items()),
                    'Interrupted archive differs; retain both copies')
            if verify_copies:
                verify_copies(pending)
            PROGRESS['phase'] = 'releasing-verified-duplicate'
            shutil.rmtree(pending)
            sync_directory(pending.parent)

    if source.is_symlink():
        require(source.readlink() == destination and destination.is_dir(), 'Unexpected stage symlink')
        if mutable:
            if pending.exists():
                remove_verified_duplicate(tree(destination))
            return 'already-on-data-disk'
        manifest = tree(destination)
        verify_receipt(manifest)
        remove_verified_duplicate(manifest)
        return 'already-archived'
    if not source.exists() and not pending.exists():
        return 'absent'
    if not source.exists():
        before = tree(pending)
        require(destination.is_dir() and tree(destination) == before, 'Interrupted source rename differs; retain both copies')
        verify_receipt(before)
        source.symlink_to(destination, target_is_directory=True)
        sync_directory(source.parent)
        remove_verified_duplicate(before)
        return 'archived-and-verified'
    require(not pending.exists(), 'Interrupted source rename needs recovery; leave both copies intact')
    PROGRESS['phase'] = 'hashing-original'
    before = tree(source)
    temporary = destination.parent / (identity + '.partial')
    if destination.exists():
        require(tree(destination) == before, 'Archive destination differs; retain both copies')
    else:
        require(not os.path.lexists(destination) and not os.path.lexists(receipt), 'Unexpected archive destination; retain all copies')
        if os.path.lexists(temporary):
            no_links(temporary)
            # Keep any interrupted copy in full; restart from the intact source.
            saved = destination.parent / (identity + '.interrupted-' + str(time.time_ns()))
            temporary.rename(saved)
            sync_directory(destination.parent)
    try:
        if not destination.exists():
            PROGRESS['phase'] = 'copying-to-data-disk'
            shutil.copytree(source, temporary, symlinks=True)
            for name, metadata in before.items():
                target = temporary / name
                if (target.lstat().st_uid, target.lstat().st_gid) != tuple(metadata[1:3]):
                    os.chown(target, metadata[1], metadata[2], follow_symlinks=False)
                if metadata[4] is not None:
                    with target.open('rb') as stream:
                        os.fsync(stream.fileno())
            for target in sorted((p for p in temporary.rglob('*') if not p.is_symlink() and p.is_dir()), key=lambda p: len(p.parts), reverse=True):
                sync_directory(target)
            sync_directory(temporary)
            PROGRESS['phase'] = 'verifying-data-disk-copy'
            require(tree(temporary) == before and tree(source) == before, 'Copied stage verification failed; retain the original')
            temporary.rename(destination)
            sync_directory(destination.parent)
        verify_receipt(before)
        require(tree(source) == before, 'Source changed before relocation; retain both copies')
        if verify_copies:
            verify_copies(source)
        source.rename(pending)
        sync_directory(source.parent)
        try:
            source.symlink_to(destination, target_is_directory=True)
            sync_directory(source.parent)
        except BaseException:
            pending.rename(source)
            raise
        require(tree(pending) == tree(destination), 'Archive changed before source space release; retain both copies')
        remove_verified_duplicate(before)
        return 'archived-and-verified'
    finally:
        if temporary.exists():
            shutil.rmtree(temporary)


def relocate_npm_cache(data):
    # Only npm's reproducible package-download cache is eligible. npmrc,
    # credentials, logs, installed dependencies and the active app are untouched.
    source = Path('/home/ubuntu/.npm/_cacache')
    if not source.exists() or source.is_symlink():
        return 'absent-or-already-external'
    no_links(source)
    user = pwd.getpwnam('ubuntu')
    require(source.stat().st_uid == user.pw_uid, 'Unexpected npm download-cache owner')
    contents = tree(source)
    require(shutil.disk_usage(data).free >= 10 * 1024**3 + sum(item[3] for item in contents.values()), 'Retain 10 GiB on data disk after npm cache relocation')
    base = data / 'npm-cache'
    no_links(base)
    if not base.exists():
        base.mkdir(mode=0o755); base.chmod(0o755)
    require(base.stat().st_uid == 0 and stat.S_IMODE(base.stat().st_mode) == 0o755, 'Invalid npm cache base')
    profile = base / 'ubuntu'
    no_links(profile)
    if not profile.exists():
        profile.mkdir(mode=0o700); os.chown(profile, user.pw_uid, user.pw_gid)
    require(profile.stat().st_uid == user.pw_uid and stat.S_IMODE(profile.stat().st_mode) == 0o700, 'Invalid npm cache profile')
    return move_verified(source, profile / '_cacache', source.parent / '.archiving-cacache',
                         profile / 'relocation.json', 'ubuntu-npm-cacache', mutable=True)


def release_generated_apt_indexes(cache=Path('/var/cache/apt'), owner_uid=0):
    """Only APT's two rebuildable binary index accelerators, never its lists,
    package database, configuration, application data or rollback artifacts."""
    no_links(cache)
    if not cache.is_dir():
        return []
    require(cache.stat().st_uid == owner_uid, 'Unexpected APT cache directory owner')
    released = []
    for name in ('pkgcache.bin', 'srcpkgcache.bin'):
        target = cache / name
        try:
            info = target.lstat()
        except FileNotFoundError:
            continue
        require(stat.S_ISREG(info.st_mode) and info.st_uid == owner_uid and info.st_nlink == 1, 'Unexpected APT index cache type or owner')
        descriptor = os.open(target, os.O_RDONLY | os.O_NOFOLLOW)
        try:
            opened = os.fstat(descriptor)
            current = target.lstat()
            require((opened.st_dev, opened.st_ino, opened.st_uid, opened.st_nlink) == (info.st_dev, info.st_ino, owner_uid, 1) and (current.st_dev, current.st_ino) == (info.st_dev, info.st_ino), 'APT cache changed; leave it for its owner')
            target.unlink()
            released.append({'file': name, 'MiB': info.st_size // 1024**2})
        finally:
            os.close(descriptor)
    sync_directory(cache)
    return released


def prepare_generated_apt_indexes():
    # The same two existing, rebuildable indexes may be released before the
    # longer archive preparation. All later upload/build gates remain in place.
    threshold = 5 * 1024**3 + 64 * 1024**2
    released = release_generated_apt_indexes() if shutil.disk_usage(RELEASES).free < threshold else []
    return {'released': released, 'rootFreeMiB': shutil.disk_usage(RELEASES).free // 1024**2}


def storage_diagnostics():
    """Only sizes and known release IDs, never private filenames or file text."""
    PROGRESS['phase'] = 'read-only-storage-diagnostics'
    targets = [Path('/tmp'), Path('/var/cache'), Path('/var/log')]
    entries = []
    active = Path('/www/study-plan').resolve()
    for candidate in sorted(RELEASES.iterdir()):
        if candidate.is_symlink() or not candidate.is_dir():
            continue
        # Log only known hexadecimal release identities, never arbitrary names.
        import re
        if not re.fullmatch(r'(?:previous-)?[a-f0-9]{40}-[0-9]+-[0-9]+', candidate.name):
            continue
        targets.append(candidate)
        for directory in candidate.iterdir():
            if directory.is_dir() and not directory.is_symlink() and directory.name.startswith('.next'):
                targets.append(directory / 'cache')
        entries.append({'release': candidate.name, 'active': candidate.resolve() == active})
    sizes = []
    for target in targets:
        if not target.is_dir() or target.is_symlink():
            continue
        measured = subprocess.run(['du', '-sx', '-B1', str(target)], capture_output=True, text=True)
        if measured.returncode == 0:
            sizes.append({'path': str(target), 'MiB': int(measured.stdout.split()[0]) // 1024**2})
    print('::notice title=Read-only release storage diagnosis::' + json.dumps({'releases': entries, 'sizes': sizes}), flush=True)


def main():
    parser = argparse.ArgumentParser()
    operation = parser.add_mutually_exclusive_group(required=True)
    operation.add_argument('--apply', action='store_true')
    operation.add_argument('--prepare-indexes', action='store_true')
    operation.add_argument('--preserve-interrupted-upload', action='store_true')
    operation.add_argument('--preserve-failed-preflight', action='store_true')
    parser.add_argument('--upload-bytes', type=int)
    parser.add_argument('--largest-file-bytes', type=int)
    parser.add_argument('--playback-sha')
    args = parser.parse_args()
    require(os.geteuid() == 0, 'Archive relocation must run as root')
    no_links(RELEASES); no_links(DATA)
    require(RELEASES.is_dir() and DATA.is_dir(), 'Existing release and data directories are required')
    require(RELEASES.stat().st_dev != DATA.stat().st_dev, 'The existing data disk must be mounted separately')
    lockdir = Path('/run/study-plan-release')
    no_links(lockdir)
    lockdir.mkdir(mode=0o700, exist_ok=True)
    require(lockdir.stat().st_uid == 0 and stat.S_IMODE(lockdir.stat().st_mode) == 0o700, 'Invalid release lock directory')
    with os.fdopen(os.open(lockdir / 'lock', os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600), 'w') as lock:
        acquire_lock(lock)
        if args.prepare_indexes:
            print(json.dumps({'generatedAptPreparation': prepare_generated_apt_indexes()}), flush=True)
            return
        if (args.preserve_failed_preflight or args.preserve_interrupted_upload) and offline_fallback(RELEASES, DATA):
            release = RETIRED_REVIEWS[0 if args.preserve_interrupted_upload else 1]
            result = preserve_offline_copy(RELEASES, DATA, release)
            # A verified, previously completed move reclaims nothing. Avoid
            # rescanning all retired files before the only remaining move.
            if args.preserve_interrupted_upload and result == 'already-archived':
                result = preserve_offline_copy(RELEASES, DATA, RETIRED_REVIEWS[1])
            print(json.dumps({'preservedRetiredReviews': result}), flush=True)
            return
        if args.preserve_failed_preflight:
            print(json.dumps({'preservedPreflight': preserve_failed_preflight(RELEASES, DATA)}), flush=True)
            return
        if args.preserve_interrupted_upload:
            print(json.dumps({'reviewedInterruptedUpload': preserve_interrupted_upload(RELEASES, DATA)}), flush=True)
            return
        PROGRESS['phase'] = 'checking-failed-stages'
        needed = 0
        largest = measured_budget(args.upload_bytes, args.largest_file_bytes, args.playback_sha)
        for identity in FAILED_RELEASES:
            candidate = RELEASES / identity
            pending = RELEASES / ('.archiving-' + identity)
            if candidate.exists() or candidate.is_symlink():
                ensure_inactive(candidate, identity)
            if pending.exists():
                ensure_inactive(pending, identity)
            if candidate.is_symlink():
                target = DATA / 'failed-release-archives' / identity
                require(candidate.readlink() == target, 'Unexpected existing stage symlink')
                largest = max(largest, code_bytes(tree(target), args.playback_sha))
            elif candidate.exists():
                contents = tree(candidate)
                if not (DATA / 'failed-release-archives' / identity).exists():
                    needed += sum(item[3] for item in contents.values())
                largest = max(largest, code_bytes(contents, args.playback_sha))
            elif pending.exists():
                largest = max(largest, code_bytes(tree(pending), args.playback_sha))
        print('::notice title=Release storage before archiving::' + json.dumps({'rootFreeMiB': shutil.disk_usage(RELEASES).free // 1024**2, 'dataFreeMiB': shutil.disk_usage(DATA).free // 1024**2, 'archiveMiB': needed // 1024**2}), flush=True)
        require(shutil.disk_usage(DATA).free >= 10 * 1024**3 + needed, 'Retain 10 GiB of data-disk headroom after archiving')
        archives = DATA / 'failed-release-archives'
        no_links(archives)
        archives.mkdir(mode=0o700, exist_ok=True)
        require(archives.stat().st_uid == 0 and stat.S_IMODE(archives.stat().st_mode) == 0o700, 'Invalid private archive directory')
        outcomes = [relocate(RELEASES, archives, identity) for identity in FAILED_RELEASES]
        free = shutil.disk_usage(RELEASES).free
        cache = 'not-needed'
        if free < 4 * 1024**3 + largest + 64 * 1024**2:
            cache = relocate_npm_cache(DATA)
            free = shutil.disk_usage(RELEASES).free
        apt_indexes = []
        if free < 4 * 1024**3 + largest + 64 * 1024**2:
            apt_indexes = release_generated_apt_indexes()
            free = shutil.disk_usage(RELEASES).free
        print('::notice title=Generated APT index cache::' + json.dumps({'released': apt_indexes}), flush=True)
        print('::notice title=Release storage::' + json.dumps({'rootFreeMiB': free // 1024**2, 'dataFreeMiB': shutil.disk_usage(DATA).free // 1024**2, 'stages': outcomes, 'npmDownloadCache': cache, 'requiredRootMiB': (4 * 1024**3 + largest + 64 * 1024**2 + 1024**2 - 1) // 1024**2, 'estimatedCodeMiB': largest // 1024**2}), flush=True)
        if free < 4 * 1024**3 + largest + 64 * 1024**2:
            storage_diagnostics()
        require(free >= 4 * 1024**3 + largest + 64 * 1024**2, 'Root disk still lacks room for a new upload and 4 GiB build headroom; existing application and archives are retained')


if __name__ == '__main__':
    try:
        with report_progress():
            main()
    except ValueError as error:
        print('::error title=Release storage::' + str(error))
        raise
