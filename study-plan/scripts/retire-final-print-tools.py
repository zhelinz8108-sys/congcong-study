"""Trim the isolated Linux release after exporting every PDF.

The production app serves the exported files. A fresh npm ci provides the
pinned browser tools again for the next isolated print build. On glibc,
independently verified musl variants cannot execute on this host.
"""
import hashlib
import json
import os
import platform
import subprocess
import sys
from pathlib import Path
import re
import shutil
import stat

TOOLS = {'@sparticuz/chromium': '143.0.4', 'puppeteer-core': '24.34.0'}
# npm may install both native Linux libc builds. Only glibc runs on this host.
LIBC_PAIRS = [
    ('@next/swc-linux-x64-musl', '@next/swc-linux-x64-gnu'),
    ('@next/safe-image-optimization-linux-x64-musl', '@next/safe-image-optimization-linux-x64-gnu'),
    ('@unrs/resolver-binding-linux-x64-musl', '@unrs/resolver-binding-linux-x64-gnu'),
    ('@img/sharp-libvips-linuxmusl-x64', '@img/sharp-libvips-linux-x64'),
    ('@img/sharp-linuxmusl-x64', '@img/sharp-linux-x64'),
    ('@tailwindcss/oxide-linux-x64-musl', '@tailwindcss/oxide-linux-x64-gnu'),
    ('lightningcss-linux-x64-musl', 'lightningcss-linux-x64-gnu'),
]


def validate_prints(stage):
    manifest = json.loads((stage / 'src/data/math-final-choice-print.json').read_bytes())
    papers = manifest['papers']
    assert [p['number'] for p in papers] == list(range(1, 53))
    assets = list(manifest['assets'])
    assert {r['id'] for r in assets} == {'math-choice-print-' + k for k in ('student', 'answers', 'pack')} | {'math-source-assessment'}
    for p in papers:
        keys = {'student', 'answers'} if p['number'] >= 7 else set()
        assert set(p['files']) == keys
        for key in keys:
            asset = p['files'][key]
            assert asset['id'] == f"math-choice-paper-{p['number']}-{key}"
            assets.append(asset)
    assert len(assets) == 96
    for resource in assets:
        assert re.fullmatch(r'[0-9a-f]{64}', resource['sha256'])
        assert 1 <= resource['parts'] <= 64
        for i in range(resource['parts']):
            part = resource['id'] + ('-' + str(i + 1) if i else '') + '.encrypted.json'
            path = stage / 'content/grade-six-reviews' / part
            assert path.resolve(strict=True) == path and stat.S_ISREG(path.lstat().st_mode) and path.stat().st_size > 0


def unused_debug_maps(stage, locked, mounts):
    """Only Next 16.5.1 dev tools, dev, Turbo and experimental source maps.

    This release uses production webpack. Keep the matching production maps,
    all JavaScript, and the application's own output. A clean npm ci reinstalls
    these optional debugging files for development. Skip any changed package.
    """
    if locked['node_modules/next']['version'] != '16.5.1':
        return []
    root = stage / 'node_modules/next/dist/compiled'
    paths = []
    manifest = hashlib.sha256()
    for folder in ('next-devtools', 'next-server'):
        parent = root / folder
        if parent.resolve() != parent or not parent.is_dir() or any(m.is_relative_to(parent) for m in mounts):
            return []
        for path in sorted(parent.glob('*.js.map')):
            if folder != 'next-devtools' and not (path.name.endswith('.dev.js.map') or
                                                  '-turbo' in path.name or '-experimental' in path.name):
                continue
            info = path.lstat()
            if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_dev != stage.stat().st_dev or
                    info.st_size > 6 * 1024**2 or not path.with_suffix('').is_file()):
                return []
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            manifest.update(f'{folder}/{path.name} {digest}\n'.encode())
            paths.append(path)
    if len(paths) != 33 or manifest.hexdigest() != '71ab09bda930731878901706274eb15e8f8d978c349766c67964065817679c62':
        return []
    return paths


def retire(stage):
    validate_prints(stage)
    manifest = json.loads((stage / 'package.json').read_bytes())
    locked = json.loads((stage / 'package-lock.json').read_bytes())['packages']
    paths = []
    device = stage.stat().st_dev
    candidates = dict(TOOLS)
    for name, version in TOOLS.items():
        assert manifest['devDependencies'][name] == version
        assert name not in manifest['dependencies'] and locked['node_modules/' + name]['version'] == version
    if sys.platform == 'linux' and platform.machine() == 'x86_64' and (os.confstr('CS_GNU_LIBC_VERSION') or '').startswith('glibc '):
        # Prove that native code and image conversion are functioning with the
        # installed glibc packages before retiring incompatible optional copies.
        check = """const a=require('node:assert/strict');a.ok(process.report.getReport().header.glibcVersionRuntime);
require('@next/swc-linux-x64-gnu'); require('@tailwindcss/oxide-linux-x64-gnu');
require('lightningcss').transform({filename:'check.css',code:Buffer.from('a{color:red}')});
require('sharp')({create:{width:1,height:1,channels:3,background:'white'}}).png().toBuffer().then(b=>a.ok(b.length));"""
        subprocess.run(['node', '-e', check], cwd=stage, check=True)
        for wrong, peer in LIBC_PAIRS:
            root = stage / 'node_modules' / wrong
            sibling = stage / 'node_modules' / peer
            if not root.exists():
                continue
            assert sibling.resolve(strict=True) == sibling and root.resolve(strict=True) == root
            meta = json.loads((root / 'package.json').read_bytes())
            native = json.loads((sibling / 'package.json').read_bytes())
            assert locked['node_modules/' + wrong].get('optional') is True
            assert (meta['name'], meta['os'], meta['cpu'], meta['libc']) == (wrong, ['linux'], ['x64'], ['musl'])
            assert native['name'] == peer and native['libc'] == ['glibc']
            candidates[wrong] = locked['node_modules/' + wrong]['version']
    mounts = [Path(row.split()[4]) for row in Path('/proc/self/mountinfo').read_text().splitlines()]
    for name, version in candidates.items():
        root = stage / 'node_modules' / name
        assert not any(mount.is_relative_to(root) for mount in mounts)
        if not os.path.lexists(root):
            continue
        assert root.resolve(strict=True) == root and root.is_dir() and root.stat().st_dev == device
        metadata = json.loads((root / 'package.json').read_bytes())
        assert (metadata['name'], metadata['version']) == (name, version)
        for parent, dirs, files in os.walk(root, followlinks=False):
            for entry in dirs + files:
                info = (Path(parent) / entry).lstat()
                assert info.st_dev == device and any(f(info.st_mode) for f in (stat.S_ISDIR, stat.S_ISREG, stat.S_ISLNK))
        paths.append(root)
    assert shutil.rmtree.avoids_symlink_attacks
    debug_maps = unused_debug_maps(stage, locked, mounts)
    before = shutil.disk_usage(stage).free
    for path in paths:
        shutil.rmtree(path)
    for path in debug_maps:
        path.unlink()
    print('Retired unused tools, incompatible binaries and optional debug maps:', len(debug_maps), 'freed MiB:', (shutil.disk_usage(stage).free - before) // 2**20)


if __name__ == '__main__':
    stage = Path.cwd()
    assert stage.parent == Path('/www/study-plan-releases') and stage.resolve(strict=True) == stage
    assert re.fullmatch(r'[a-f0-9]{40}-[0-9]+-[0-9]+', stage.name)
    retire(stage)
