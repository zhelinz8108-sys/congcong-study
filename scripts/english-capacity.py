from collections import Counter
device=validate_layout(LIVE,RELEASES,BACKUPS)
names=(OLDER,'previous-7654a6f44172747e077bb8a0a99f80380efade14-53011119138-1',COVERAGE_BASELINE[0],PROTECTED)
for name in names:
 base=RELEASES/name
 groups=Counter()
 for f in (base/'content/grade-six-reviews').glob("math-*.json*"):
  if f.is_symlink() or not f.is_file():continue
  groups[re.sub(r'[0-9]+','n',f.name.split('.')[0])]+=f.stat().st_blocks*512
 print('Print build',name[9:16],[(k,round(v/2**20,2))for k,v in groups.items()])
print('Available',*[shutil.disk_usage(v).free//2**20 for v in (LIVE,BACKUPS)])
