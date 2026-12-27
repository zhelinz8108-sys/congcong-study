"""Local synthetic files only; no SSH or real project files are changed."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import runpy
import shutil
import stat
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
helper_path = HERE / 'seed-release-upload.py'
if not helper_path.exists():
    helper_path = HERE / 'scripts/seed-release-upload.py'
spec = importlib.util.spec_from_file_location('seed_release', helper_path)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
root = Path(tempfile.mkdtemp(prefix='fixture-', dir=HERE))
results = []
links = []


def write(base, name, text):
    target = base / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding='utf-8')


def git(*args):
    subprocess.run(['git', '-c', 'safe.directory=' + str(repo), '-c', 'core.autocrlf=false',
                    '-c', 'user.name=Synthetic fixture', '-c', 'user.email=fixture@example.invalid', *args],
                   cwd=repo, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def expect_reject(name, fn):
    try:
        fn()
    except (ValueError, FileExistsError):
        results.append(name)
    else:
        raise AssertionError(name + ': unexpectedly accepted')


def empty(name):
    dest = root / name
    dest.mkdir()
    return dest


def make_link(target, link):
    if os.name == 'nt':
        subprocess.run(['cmd', '/c', 'mklink', '/J', str(link), str(target)],
                       check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    else:
        link.symlink_to(target, target_is_directory=True)
    links.append(link)


def remove_readonly(function, filename, error):
    os.chmod(filename, stat.S_IRUSR | stat.S_IWUSR | stat.S_IXUSR)
    function(filename)


try:
    repo = empty('repo')
    checkout = repo / 'study-plan'
    checkout.mkdir()
    expected = {'keep.txt': 'same', 'changed.txt': 'new version', 'brand-new.txt': 'new file',
                '资料/题目 one.txt': '同一份题目'}
    excluded = ['.env.local', 'nested/.env.fixture', '.data/db', 'node_modules/pkg/a', '.next/cache/a',
                '.next-old/a', 'debug.log', 'public/listening/a.mp3', 'public/uploads/a.txt',
                'content/english-six/a.json', 'content/toefl-listening/a.json']
    for name, text in expected.items():
        write(checkout, name, text)
    for name in excluded:
        write(checkout, name, 'synthetic excluded bytes')
    git('init', '-q')
    git('add', '-f', '--', 'study-plan')
    git('commit', '-qm', 'Synthetic fixture')
    write(checkout, 'untracked.txt', 'not in Git')
    raw = helper.make_manifest(repo)
    names = helper.decode_manifest(raw)
    assert set(names) == set(expected)
    results.append('HEAD-regular-whitelist-excludes-runtime-and-untracked')
    offline = 'src/音频/100个句子记完2000个中考单词-配套音频/'
    masters = [offline + f'{i:02d}.mp3' for i in range(1, 101)] + [offline + '所有句子 01-100.mp3']
    kept_audio = [offline + 'notes.txt', offline + '101.mp3', 'public/audio/001.mp3',
                  'public/audio2/01.mp3', 'public/audio3/001.mp3', 'public/generated-audio/01.mp3']
    for name in masters + kept_audio:
        write(checkout, name, 'fixture ' + name)
    git('add', '-f', '--', *('study-plan/' + p for p in masters + kept_audio))
    git('commit', '-qm', 'Synthetic offline and playback tracks')
    assert set(helper.decode_manifest(helper.make_manifest(repo))) == set(expected) | set(kept_audio)
    assert all((checkout / name).read_text() == 'fixture ' + name for name in masters)
    results.append('offline-source-tracks-only-remain-in-git-and-all-playback-tracks-are-in-the-manifest')
    samples = empty('audio-fixture')
    originals = 'src/音频/1. 完整版：朗读句子和单词/'
    tracks = {originals + '001.mp3': 'same', 'public/audio/001.mp3': 'same',
              originals + '020.mp3': 'other take', 'public/audio/020.mp3': 'published',
              originals + '021.mp3': 'unique', 'src/other/001.mp3': 'same'}
    finals = {f'content/english-finals/audio/{i}.mp3': f'new recording {i}' for i in range(1, 11)}
    private_audio = {**finals, 'content/english-focus/audio/t01.mp3': 'new focus recording'}
    tracks.update(private_audio)
    for name, value in tracks.items():
        write(samples, name, value)
        if name in private_audio:
            (samples / name).chmod(0o644)
    write(samples, 'public/audio/021.mp3', 'unique')  # untracked
    initial = b''.join(name.encode() + b'\0' for name in tracks)
    output = root / 'release-input'
    mask = os.umask(0o077)
    try:
        payload, omitted = helper.release_payload(samples, initial, output)
    finally:
        os.umask(mask)
    assert omitted == 1
    kept = set(helper.decode_manifest(payload))
    assert kept == set(tracks) - {originals + '001.mp3'}
    assert {p.relative_to(output).as_posix() for p in output.rglob('*') if p.is_file()} == kept
    assert all((output / name).read_bytes() == (samples / name).read_bytes() for name in kept)
    assert stat.S_IMODE((output / 'public/audio').stat().st_mode) == stat.S_IMODE((samples / 'public/audio').stat().st_mode)
    expect_reject('release-payload-cannot-reuse-an-existing-directory', lambda: helper.release_payload(samples, initial, output))
    assert all((samples / name).read_text() == value for name, value in tracks.items())
    results.append('only-identical-tracked-authoring-track-omitted-and-all-public-tracks-retained')
    playback = runpy.run_path(str(helper_path.parent.parent / 'study-plan/scripts/stage-playback.py'))
    live = empty('live-public-audio')
    first = 'public/audio/001.mp3'
    changed = 'public/audio/020.mp3'
    write(live, first, 'same')
    write(live, changed, 'previous!')
    write(live, 'public/audio/021.mp3', 'unique')
    write(live, 'public/audio/999.mp3', 'unrelated')
    for name in private_audio:
        write(live, name, 'previous recording')
    inventory = playback['inventory'](live)
    matches = playback['matching_tracks'](samples, set(tracks), inventory)
    assert set(matches) == {first}
    partial = root / 'partial'
    early, skipped = helper.release_payload(samples, initial, partial, matches)
    assert skipped == 1 and set(helper.decode_manifest(early)) == kept - {first}
    assert (partial / changed).read_text() == 'published'
    assert not (partial / first).exists()
    for name, current in private_audio.items():
        assert (partial / name).read_text() == current and (live / name).read_text() == 'previous recording'
        if os.name != 'nt':
            assert stat.S_IMODE((partial / name).stat().st_mode) == 0o600
            assert stat.S_IMODE((samples / name).stat().st_mode) == 0o644
    results.append('english-finals-and-focus-recordings-private-in-upload-and-independent-of-live-audio')
    restore = playback['restore']
    enough = lambda: 4 * 1024**3
    expect_reject('postbuild-space-checked-before-any-copy', lambda: restore(partial, live, matches, lambda: 1))
    expect_reject('postbuild-cannot-touch-other-paths', lambda: restore(partial, live, {'../unsafe': matches[first]}, enough))
    write(live, first, 'diff')
    expect_reject('postbuild-rechecks-source-hash', lambda: restore(partial, live, matches, enough))
    write(live, first, 'same')
    assert not (partial / first).exists()
    assert restore(partial, live, matches, enough) == 1
    assert not (partial / first).samefile(live / first)
    assert all((partial / name).read_bytes() == (samples / name).read_bytes() for name in kept)
    expect_reject('postbuild-no-overwrite', lambda: restore(partial, live, matches, enough))
    symlinked = empty('symlinked-playback')
    make_link(live / 'public', symlinked / 'public')
    expect_reject('postbuild-no-live-link', lambda: playback['inventory'](symlinked))
    expect_reject('postbuild-no-stage-link', lambda: restore(symlinked, live, matches, enough))
    results.append('all-public-tracks-independent-after-build-and-different-tracks-uploaded')
    old = empty('active')
    for name, text in expected.items():
        if name != 'brand-new.txt':
            write(old, name, 'old version' if name == 'changed.txt' else text)
    for name in [*excluded, 'deleted-from-new-commit.txt', 'private/answer.json', 'untracked.txt']:
        write(old, name, 'synthetic server-only bytes')
    stage = empty('stage')
    report = helper.seed(old, stage, raw)
    assert report['copiedFiles'] == 3 and report['missingFilesForRunner'] == 1
    assert {p.relative_to(stage).as_posix() for p in stage.rglob('*') if p.is_file()} == set(expected) - {'brand-new.txt'}
    results.append('missing-left-for-runner-and-server-private-deleted-paths-absent')
    (stage / 'keep.txt').write_text('changed in stage', encoding='utf-8')
    assert (old / 'keep.txt').read_text(encoding='utf-8') == 'same'
    (stage / 'keep.txt').write_text('same', encoding='utf-8')
    results.append('copies-use-independent-inodes-not-hardlinks')
    # Model the existing rsync --checksum decision with SHA256, not mtimes.
    delta = [name for name in names if not (stage / name).exists() or
             hashlib.sha256((stage / name).read_bytes()).digest() != hashlib.sha256((checkout / name).read_bytes()).digest()]
    assert set(delta) == {'changed.txt', 'brand-new.txt'}
    for name in delta:
        (stage / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(checkout / name, stage / name)
    assert {p.relative_to(stage).as_posix() for p in stage.rglob('*') if p.is_file()} == set(expected)
    assert all((stage / name).read_bytes() == (checkout / name).read_bytes() for name in names)
    results.append('checksum-model-updates-only-changed-new-files-with-exact-final-content')
    expect_reject('nonempty-stage-rejected', lambda: helper.seed(old, stage, raw))
    for index, invalid in enumerate([b'../outside\0', b'/absolute\0', b'a//b\0', b'a/./b\0', b'a\\b\0',
                                      b'C:/bad\0', b'a\0a\0', b'a', b'.env.local\0', b'public/listening/a\0']):
        expect_reject('invalid-manifest-' + str(index), lambda invalid=invalid: helper.seed(old, empty('bad-' + str(index)), invalid))
    source_directory = empty('source-directory')
    (source_directory / 'directory.txt').mkdir()
    expect_reject('directory-source-rejected', lambda: helper.seed(source_directory, empty('directory-stage'), b'directory.txt\0'))
    real = empty('real')
    write(real, 'secret.txt', 'synthetic private target')
    linked_source = empty('linked-source')
    make_link(real, linked_source / 'linked')
    link_stage = empty('link-stage')
    expect_reject('symlink-or-junction-parent-rejected-before-copy', lambda: helper.seed(linked_source, link_stage, b'linked/secret.txt\0'))
    assert not list(link_stage.iterdir())
    make_link(real, root / 'linked-stage')
    expect_reject('symlink-or-junction-stage-rejected', lambda: helper.seed(old, root / 'linked-stage', raw))
    assert (real / 'secret.txt').read_text(encoding='utf-8') == 'synthetic private target'
    assert (old / 'changed.txt').read_text(encoding='utf-8') == 'old version'
    print(json.dumps({'status': 'passed', 'tests': len(results), 'checks': results, 'copiedFiles': report['copiedFiles'],
                      'missingFiles': report['missingFilesForRunner'], 'checksumModelTransfers': len(delta),
                      'realRsyncExecuted': False, 'networkConnections': 0, 'productionWrites': 0}, ensure_ascii=False))
finally:
    for link in links:
        if link.exists() or helper.linked(link):
            link.rmdir() if os.name == 'nt' else link.unlink()
    assert root.parent == HERE and not helper.linked(root)
    shutil.rmtree(root, onerror=remove_readonly)
