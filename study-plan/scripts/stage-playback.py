"""Stage identical tracked media after compilation, before Next starts."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import sys

LIVE = Path('/www/study-plan')
PLAN = 'scripts/staged-playback.json'
TRACKS = tuple(f'public/{folder}/{number:0{width}d}.mp3'
               for folder, width in (('audio', 3), ('audio2', 2), ('audio3', 3))
               for number in range(1, 101))
MAX_SIZE = 16 * 1024**2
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
FINAL_AUDIO = tuple(f'content/english-finals/audio/{i}.mp3' for i in range(1, 11))
MEDIA_NAMES = 'e8cab7f088af0113bafc2e84d67afae304cbaacde74c4df97f74a8267bd0f002'

# Static downloads and covers used only at runtime. In particular, never stage
# the math-final files (rebuilt in place) or the prebuild PEP reader this way.
REVIEW_FILES = tuple('content/grade-six-reviews/' + name + '.encrypted.json' for name in (
    'english', 'english-listening', 'english-atlas', 'math', 'math-2', 'math-reader',
    'pep-six-grammar', 'pep-six-grammar-2', 'pep-six-grammar-3', 'pep-six-grammar-4',
    'school-grammar', 'school-grammar-reader',
)) + tuple(f'public/{folder}/{name}.webp' for folder, names in (
    ('english-term', ('autumn', 'cover', 'tense', 'winter')),
    ('chinese-term', ('cover', 'first', 'second')),
    ('english-knowledge', ('cover', *range(1, 13), *(f'word-{n}' for n in range(1, 9)))),
) for name in names) + ('public/national-day-english/grammar-expanded.pdf',)


def digest(value):
    return hashlib.sha256(json.dumps(value).encode()).hexdigest()


def media_names(root):
    names = []
    for folder in MEDIA_FOLDERS:
        base = root / folder
        require(not any(p.is_symlink() for p in (base, *base.parents)))
        if not base.is_dir():
            return []
        names.extend(folder + '/' + path.name for path in base.iterdir())
    names.sort()
    return names if digest(names) == MEDIA_NAMES else []


def valid_plan(plan):
    return isinstance(plan, dict) and (set(plan).issubset(TRACKS) or digest(plan) in MEDIA_PLANS)


def require(condition):
    if not condition:
        raise ValueError('Unexpected public playback file or staging plan')


def regular(path):
    require(path.is_absolute() and not any(p.is_symlink() for p in (path, *path.parents)))
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and 0 < info.st_size <= MAX_SIZE)
    return info


def fingerprint(path):
    info = regular(path)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as track:
        require(os.path.samestat(info, os.fstat(track.fileno())))
        digest = hashlib.sha256(track.read(MAX_SIZE + 1)).hexdigest()
    return [info.st_size, digest]


def inventory(root):
    tracks = {name: fingerprint(root / name) for name in TRACKS if os.path.lexists(root / name)}
    media = {name: fingerprint(root / name) for name in media_names(root)}
    reviews = {name: fingerprint(root / name) for name in REVIEW_FILES if os.path.lexists(root / name)}
    base = {**tracks, **media, **reviews}
    if digest(base) != BASE_MEDIA_PLAN:
        return tracks
    # Only the fixed exam edition may join the post-build copies. New focus
    # recordings and any changed exam edition stay in the measured upload.
    finals = {name: fingerprint(root / name) for name in FINAL_AUDIO if os.path.lexists(root / name)}
    combined = {**tracks, **media, **finals, **reviews}
    return combined if digest(combined) == MEDIA_PLAN else base


def matching_tracks(checkout, paths, live):
    require(valid_plan(live))
    if digest(live) in MEDIA_PLANS:
        base = {name: record for name, record in live.items() if name not in FINAL_AUDIO}
        require(digest(base) == BASE_MEDIA_PLAN)
        if set(base).issubset(paths) and all(fingerprint(checkout / name) == record for name, record in base.items()):
            if all(name in live and name in paths and fingerprint(checkout / name) == live[name] for name in FINAL_AUDIO):
                return live
            return base
    # Any change in the base group keeps it in the measured upload.
    matches = {}
    for name in TRACKS:
        if name in paths and name in live:
            local = fingerprint(checkout / name)
            if local == live[name]:
                matches[name] = local
    return matches


def restore(stage, live, plan, available):
    require(valid_plan(plan))
    for name, record in plan.items():
        require(isinstance(record, list) and len(record) == 2 and type(record[0]) is int
                and 0 < record[0] <= MAX_SIZE and isinstance(record[1], str)
                and re.fullmatch('[0-9a-f]{64}', record[1]))
        target = stage / name
        require(not os.path.lexists(target) and not any(p.is_symlink() for p in target.parents))
        require(fingerprint(live / name) == record)
    # This separate copy starts after the build has finished. Budget for all
    # allocations, a transfer margin, and at least 2 GiB left on the app disk.
    required = sum((size + 4095) // 4096 * 4096 for size, _ in plan.values())
    floor = 2 * 1024**3 + 64 * 1024**2
    require(available() >= required + floor)
    for name, record in plan.items():
        target = stage / name
        target.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
        source = live / name
        info = regular(source)
        with os.fdopen(os.open(source, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as incoming:
            require(os.path.samestat(info, os.fstat(incoming.fileno())))
            mode = 0o600 if name.startswith('content/') else 0o644
            with os.fdopen(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode), 'wb') as outgoing:
                outgoing.write(incoming.read(record[0] + 1))
                os.fchmod(outgoing.fileno(), mode)
        require(fingerprint(target) == record and not source.samefile(target))
    require(available() >= floor)
    return len(plan)


if __name__ == '__main__':
    if sys.argv[1:] == ['--inventory']:
        print(json.dumps(inventory(LIVE)))
    elif sys.argv[1:] == ['--restore']:
        root = Path.cwd()
        regular(root / PLAN)
        count = restore(root, LIVE, json.loads((root / PLAN).read_bytes()), lambda: shutil.disk_usage(root).free)
        print(f'Verified {count} independent post-build media copies.')
    else:
        raise SystemExit('Expected --inventory or --restore')
