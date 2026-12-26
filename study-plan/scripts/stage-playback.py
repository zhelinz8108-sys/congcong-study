"""Stage identical public playback tracks after compilation, before Next starts."""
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
    return {name: fingerprint(root / name) for name in TRACKS if os.path.lexists(root / name)}


def matching_tracks(checkout, paths, live):
    require(isinstance(live, dict) and set(live).issubset(TRACKS))
    matches = {}
    for name in TRACKS:
        if name in paths and name in live:
            local = fingerprint(checkout / name)
            if local == live[name]:
                matches[name] = local
    return matches


def restore(stage, live, plan, available):
    require(isinstance(plan, dict) and set(plan).issubset(TRACKS))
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
            with target.open('xb') as outgoing:
                outgoing.write(incoming.read(record[0] + 1))
                os.fchmod(outgoing.fileno(), 0o644)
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
        print(f'Verified {count} independent post-build playback copies.')
    else:
        raise SystemExit('Expected --inventory or --restore')
