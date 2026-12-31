"""Seed the five original print inputs from the exact public repository commit.

The failed and active builds contain compiled editions at the same paths. The
subsequent full rsync checksum pass remains authoritative if the CDN is slow.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import time
import urllib.request

NAMES = ('math-final-assessment.encrypted.json', 'math-final-student.encrypted.json',
         'math-final-answers.encrypted.json', 'math-final-pack.encrypted.json',
         'math-final-pack-2.encrypted.json')
REL = Path('content/grade-six-reviews')
BASE = 'https://raw.githubusercontent.com/zhelinz8108-sys/congcong-study/'
LIMIT = 8 * 1024**2


def sha(b):
    return hashlib.sha256(b).hexdigest()


def fetch(commit, name, size, digest, stop):
    url = BASE + commit + '/study-plan/' + REL.as_posix() + '/' + name
    try:
        with urllib.request.urlopen(url, timeout=6) as response:
            if response.geturl() != url or response.status != 200:
                return None
            value = bytearray()
            while len(value) <= size and time.monotonic() < stop:
                chunk = response.read(min(64 * 1024, size + 1 - len(value)))
                if not chunk:
                    if len(value) == size and sha(value) == digest:
                        return value
                    break
                value.extend(chunk)
    except (OSError, ValueError, http.client.HTTPException):
        pass
    return None


def from_cache(name, size, digest):
    cache = Path('/dev/shm/study-plan-math-print-inputs')
    try:
        info = cache.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700 or cache.resolve() != cache:
            return None
        fd = os.open(cache / name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, 'rb') as stream:
            info = os.fstat(stream.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.getuid() or info.st_size != size:
                return None
            data = stream.read(size + 1)
            return data if len(data) == size and sha(data) == digest else None
    except OSError:
        return None


def seed(stage, commit, values, loader=fetch, cache_reader=from_cache):
    folder = stage / REL
    if not values:
        return 0
    if folder.resolve(strict=True) != folder or not folder.is_dir() or not set(values).issubset(NAMES):
        raise ValueError('Invalid isolated print source directory or manifest')
    for size, digest in values.values():
        if type(size) is not int or not 0 < size <= LIMIT or not re.fullmatch('[0-9a-f]{64}', digest):
            raise ValueError('Invalid expected print source')
    pending = []
    for name in values:
        file = folder / name
        if os.path.lexists(file):
            info = file.lstat()
            if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid():
                raise ValueError('Unexpected isolated print input')
            if info.st_size == values[name][0] and sha(file.read_bytes()) == values[name][1]:
                continue
        pending.append(name)
    stop = time.monotonic() + 45
    installed = 0
    def materialize(name):
        size, digest = values[name]
        cached = cache_reader(name, size, digest)
        if cached is not None and len(cached) == size and sha(cached) == digest:
            return cached
        return loader(commit, name, size, digest, stop)
    with ThreadPoolExecutor(max_workers=5) as pool:
        jobs = {name: pool.submit(materialize, name) for name in pending}
        for name, job in jobs.items():
            data = job.result()
            if data is None or len(data) != values[name][0] or sha(data) != values[name][1]:
                continue
            with tempfile.NamedTemporaryFile(dir=folder, delete=False) as tmp:
                pathname = Path(tmp.name)
                try:
                    tmp.write(data)
                    tmp.flush()
                    os.fchmod(tmp.fileno(), 0o644)
                    os.replace(pathname, folder / name)
                    installed += 1
                finally:
                    pathname.unlink(missing_ok=True)
    return installed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('manifest', 'seed'))
    parser.add_argument('path')
    args = parser.parse_args()
    if args.mode == 'manifest':
        base = Path(args.path) / REL
        values = {}
        for name in NAMES:
            file = base / name
            if file.is_file() and not file.is_symlink() and 0 < file.stat().st_size <= LIMIT:
                values[name] = [file.stat().st_size, sha(file.read_bytes())]
        print(json.dumps(values))
    else:
        if not re.fullmatch('[a-f0-9]{40}-[1-9][0-9]{0,19}-[1-9][0-9]{0,5}', args.path):
            raise ValueError('Invalid release name')
        stage = Path('/www/study-plan-releases') / args.path
        if stage.resolve(strict=True) != stage or stage.stat().st_uid != os.getuid():
            raise ValueError('Invalid staging identity')
        values = json.loads(sys.stdin.buffer.read(16384))
        count = seed(stage, args.path.split('-')[0], values)
        print('Verified repository print inputs installed before checksum transfer:', count)


if __name__ == '__main__':
    main()
