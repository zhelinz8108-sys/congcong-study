from hashlib import sha256
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory

helper = runpy.run_path(str(Path(__file__).with_name('seed-math-final-inputs.py')))
names = helper['NAMES']
seed = helper['seed']

with TemporaryDirectory() as folder:
    stage = Path(folder)
    output = stage / helper['REL']
    output.mkdir(parents=True)
    data = {name: name.encode() for name in names}
    manifest = {n: [len(value), sha256(value).hexdigest()] for n, value in data.items()}
    last = names[-1]

    def offered(_commit, name, *_):
        return data[name] if name != last else b'incorrect'

    assert seed(stage, 'a'*40, {}, offered) == 0
    assert seed(stage, 'a'*40, manifest, offered) == len(names)-1
    assert not (output / last).exists()
    assert seed(stage, 'a'*40, manifest, offered) == 0
    for name in names[:-1]:
        assert (output / name).read_bytes() == data[name]
    assert seed(stage, 'a'*40, {last: manifest[last]}, lambda _, name, *args: data[name]) == 1
    (output / last).unlink()
    assert seed(stage,'a'*40,{last:manifest[last]},lambda *args: None,lambda n,*args:data[n]) == 1
    (output / last).unlink()
    (output / last).symlink_to(output / names[0])
    try:
        seed(stage, 'a'*40, manifest, offered)
    except ValueError:
        pass
    else:
        raise AssertionError('A redirected destination must be rejected')
print('Verified checksum fallback, retained bytes, partial and repeated seeds, and symlink rejection.')
