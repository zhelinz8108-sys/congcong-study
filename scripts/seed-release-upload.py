"""Seed only current Git-tracked regular files into a new isolated release."""
import argparse
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import stat
import subprocess
import sys

MAX_MANIFEST = 16 * 1024 * 1024
SOURCE = Path('/www/study-plan')
RELEASES = Path('/www/study-plan-releases')
FINAL_AUDIO = frozenset(f'content/english-finals/audio/{i}.mp3' for i in range(1, 11))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def excluded(name):
    # Offline source recordings are versioned in Git, but are neither input to
    # the build nor played by the site. Keep every public playback file.
    if re.fullmatch(r'src/音频/100个句子记完2000个中考单词-配套音频/(?:0[1-9]|[1-9][0-9]|100|所有句子 01-100)\.mp3', name):
        return True
    parts = name.split('/')
    return any(p.startswith(('.env', '.next')) or p in ('.data', 'node_modules') or p.endswith('.log') for p in parts) or any(
        name == prefix or name.startswith(prefix + '/')
        for prefix in ('public/listening', 'public/uploads', 'content/english-six', 'content/toefl-listening'))


def valid_path(name):
    require(isinstance(name, str) and name and len(name.encode('utf-8')) <= 4096, 'Invalid manifest path')
    require(not name.startswith('/') and not any(p in ('', '.', '..') for p in name.split('/')), 'Unsafe manifest path')
    require(not any(ord(c) < 32 or ord(c) == 127 or c in '\\:' for c in name), 'Unsafe manifest characters')
    require(not excluded(name), 'Excluded manifest path')


def linked(path, info=None):
    try:
        info = info or path.lstat()
    except FileNotFoundError:
        return False
    return stat.S_ISLNK(info.st_mode) or bool(getattr(info, 'st_file_attributes', 0) & 0x400)


def no_link(path):
    for part in (path, *path.parents):
        require(not linked(part), 'Symbolic link rejected')


def source_file(root, name):
    current = root
    parts = name.split('/')
    for index, part in enumerate(parts):
        current /= part
        try:
            info = current.lstat()
        except FileNotFoundError:
            return None
        require(not linked(current, info), 'Symbolic link rejected')
        require(stat.S_ISREG(info.st_mode) if index == len(parts) - 1 else stat.S_ISDIR(info.st_mode), 'Source is not a regular file path')
    return current


def decode_manifest(raw):
    require(0 < len(raw) <= MAX_MANIFEST and raw.endswith(b'\0'), 'Invalid bounded NUL manifest')
    paths = raw[:-1].decode('utf-8', 'strict').split('\0')
    require(len(paths) <= 100000 and len(set(paths)) == len(paths), 'Duplicate or excessive manifest entries')
    for name in paths:
        valid_path(name)
    return paths


def make_manifest(repository, project='study-plan'):
    repository = repository.resolve()
    require(project == 'study-plan', 'Unexpected project')
    result = subprocess.run(['git', '-c', 'safe.directory=' + str(repository), '-c', 'core.autocrlf=false',
                             'ls-tree', '--full-tree', '-r', '-z', 'HEAD', '--', project + '/'],
                            cwd=repository, check=True, stdout=subprocess.PIPE)
    paths = []
    project_root = repository / project
    no_link(project_root)
    for entry in result.stdout.split(b'\0'):
        if not entry:
            continue
        metadata, filename = entry.split(b'\t', 1)
        mode, kind, _ = metadata.split(b' ')
        name = filename.decode('utf-8', 'strict')
        require(name.startswith(project + '/'), 'Unexpected Git path')
        name = name[len(project) + 1:]
        if excluded(name):
            continue
        valid_path(name)
        require(mode in (b'100644', b'100755') and kind == b'blob', 'Git path is not a regular file')
        require(source_file(project_root, name) is not None, 'Tracked checkout file is missing')
        paths.append(name)
    paths.sort()
    raw = b''.join(name.encode('utf-8') + b'\0' for name in paths)
    decode_manifest(raw)
    return raw


def release_payload(checkout, manifest, destination, deferred=()):
    """Omit only identical authoring copies already served under public/audio.

    Both files must be regular, tracked paths from this checkout. Measure and
    transfer one materialized directory so filters cannot disagree across tools.
    """
    keep = set(decode_manifest(manifest))
    omitted = 0
    for n in range(1, 101):
        name = f'{n:03d}.mp3'
        original = 'src/音频/1. 完整版：朗读句子和单词/' + name
        public = 'public/audio/' + name
        if original not in keep or public not in keep:
            continue
        authoring = source_file(checkout, original)
        served = source_file(checkout, public)
        require(authoring and served, 'Missing tracked English audio')
        if authoring.read_bytes() == served.read_bytes():
            keep.remove(original)
            omitted += 1
    # Only the pinned, unchanged media set can extend the post-build copy.
    # Compare the authoring copies first, while both Git paths are present.
    if deferred:
        playback = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'study-plan/scripts/stage-playback.py'))
        require(playback['valid_plan'](deferred), 'Unexpected deferred set')
    for name in deferred:
        require(name in keep, 'Unexpected deferred file')
        keep.remove(name)
    raw = b''.join(name.encode('utf-8') + b'\0' for name in sorted(keep))
    no_link(destination)
    destination.mkdir(mode=0o700, exist_ok=False)
    report = seed(checkout, destination, raw)
    require(report['missingFilesForRunner'] == 0, 'Checkout changed while preparing release')
    # The runner uses a private umask for the manifest. Restore the checkout
    # directory modes before rsync so nginx can traverse public asset paths.
    for directory, _, _ in os.walk(destination, topdown=False):
        source = checkout / Path(directory).relative_to(destination)
        os.chmod(directory, stat.S_IMODE(source.stat().st_mode) & 0o777)
    return raw, omitted


def seed(source, destination, raw):
    paths = decode_manifest(raw)
    source = Path(os.path.abspath(source))
    destination = Path(os.path.abspath(destination))
    no_link(source)
    no_link(destination)
    require(source.is_dir() and destination.is_dir() and source != destination, 'Invalid seed roots')
    require(not list(destination.iterdir()), 'Release stage must be empty')
    # Validate the entire allowlist before writing anything. Missing old files
    # are left for the authoritative runner rsync; directories/links fail.
    candidates = [(name, source_file(source, name)) for name in paths]
    copied = missing = copied_bytes = 0
    for name, filename in candidates:
        if filename is None:
            missing += 1
            continue
        no_link(filename)
        src_fd = os.open(filename, os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0))
        with os.fdopen(src_fd, 'rb') as incoming:
            before = os.fstat(incoming.fileno())
            require(stat.S_ISREG(before.st_mode), 'Source changed type')
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            no_link(target)
            fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0), 0o600)
            with os.fdopen(fd, 'wb') as outgoing:
                shutil.copyfileobj(incoming, outgoing, 1024 * 1024)
                outgoing.flush()
                after = os.fstat(incoming.fileno())
                require((before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) ==
                        (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns), 'Source changed during seed')
                require(os.fstat(outgoing.fileno()).st_size == before.st_size, 'Incomplete seed copy')
            # English recordings served through the app stay owner-only in both paths.
            private_audio = name in FINAL_AUDIO or name.startswith('content/english-focus/audio/')
            mask = 0o600 if private_audio else 0o777
            os.chmod(target, stat.S_IMODE(before.st_mode) & mask)
            os.utime(target, ns=(before.st_atime_ns, before.st_mtime_ns))
            copied += 1
            copied_bytes += before.st_size
    return {'status': 'seeded-isolated-release', 'manifestFiles': len(paths), 'copiedFiles': copied,
            'missingFilesForRunner': missing, 'copiedBytes': copied_bytes, 'activeModified': False}


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest='command', required=True)
    manifest = sub.add_parser('manifest')
    manifest.add_argument('--output', required=True)
    manifest.add_argument('--payload', type=Path)
    manifest.add_argument('--playback-inventory', type=Path)
    remote = sub.add_parser('seed')
    remote.add_argument('--release', required=True)
    args = parser.parse_args()
    if args.command == 'manifest':
        raw = make_manifest(Path.cwd())
        if args.payload:
            checkout = Path.cwd() / 'study-plan'
            deferred = {}
            if args.playback_inventory:
                playback = runpy.run_path(str(checkout / 'scripts/stage-playback.py'))
                names = set(decode_manifest(raw))
                require(playback['PLAN'] not in names, 'Playback plan must be created for this release')
                deferred = playback['matching_tracks'](checkout, names, json.loads(args.playback_inventory.read_bytes()))
            raw, omitted = release_payload(checkout, raw, args.payload, deferred)
            if args.playback_inventory:
                with (args.payload / playback['PLAN']).open('x') as plan:
                    json.dump(deferred, plan)
                print(json.dumps({'verifiedPostBuildTracks': len(deferred)}))
            print(json.dumps({'omittedDuplicateAuthoringTracks': omitted}))
        output = Path(args.output)
        no_link(output)
        with output.open('xb') as stream:
            stream.write(raw)
        print(json.dumps({'status': 'tracked-seed-manifest-created', 'files': len(decode_manifest(raw))}))
    else:
        require(re.fullmatch('[a-f0-9]{40}-[1-9][0-9]{0,19}-[1-9][0-9]{0,5}', args.release), 'Invalid release identity')
        print(json.dumps(seed(SOURCE, RELEASES / args.release, sys.stdin.buffer.read(MAX_MANIFEST + 1))))


if __name__ == '__main__':
    main()
