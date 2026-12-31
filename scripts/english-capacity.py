device=validate_layout(LIVE,RELEASES,BACKUPS)
dir=RELEASES/OLDER
m=dir/'src/data/math-final-choice-print.json'
print('manifest-digest',hashlib.sha256(m.read_bytes()).hexdigest(),m.stat().st_size)
print('permissions',set((f.stat().st_uid,oct(f.stat().st_mode&511),f.stat().st_nlink)for f in (dir/'content/grade-six-reviews').glob('math-choice-*')))
print('original build',json.loads((dir/'release-metadata.json').read_bytes())['commit'])
print('retained',[(k[9:16],os.path.lexists(RELEASES/k)) for k in (COVERAGE_BASELINE[0],'previous-7654a6f44172747e077bb8a0a99f80380efade14-53011119138-1')])
