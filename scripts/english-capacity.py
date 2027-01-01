PROTECTED, OLDER = ('previous-7bad5a9451588cfd67b63cdbd25fb2355ad90669-53109082967-1',PROTECTED)
COMMIT='7bad5a9451588cfd67b63cdbd25fb2355ad90669'
PRINT_DUPLICATES=(PRINT_BASELINE[1], *PRINT_DUPLICATES)
PRINT_BASELINE=(PROTECTED, OLDER)
validate_layout.__defaults__=(OLDER,)
duplicate_plan.__defaults__=(OLDER,)
device=validate_layout(LIVE,RELEASES,BACKUPS)
old=RELEASES/OLDER
data=read_regular(old/'src/data/math-final-choice-print.json')
manifest=json.loads(data)
print('manifest-digest',__import__("base64").b64encode(hashlib.sha256(data).digest()).decode("ascii"),len(manifest['papers']),[a['id']for a in manifest['assets']],flush=True)
print('oldcommit',json.loads(read_regular(old/'release-metadata.json'))['commit'])
print('permissions',set((f.stat().st_uid,oct(f.stat().st_mode&511),f.stat().st_nlink)for f in (old/'content/grade-six-reviews').glob('math-choice-*')))
print('space',shutil.disk_usage(LIVE).free//2**20,shutil.disk_usage(BACKUPS).free//2**20,flush=True)
print('cache',sum(f.stat().st_blocks*512 for f in (old/'content/grade-six-reviews').glob('math-choice-*.encrypted.json'))//2**20,flush=True)
import subprocess
print('generated',sum(int(subprocess.check_output(['du','-sB1',str(old/s)]).split()[0]) for s in ('node_modules','.next'))//2**20,flush=True)

print('apt-cache',[(p.name,p.stat().st_blocks//2048) for p in Path('/var/cache/apt').glob('*pkgcache.bin')],flush=True)
PRINT_DUPLICATES=tuple(dict.fromkeys((*PRINT_DUPLICATES,COVERAGE_BASELINE[1])))
for entry in (OLDER,*PRINT_DUPLICATES):
 if not (RELEASES/entry).is_dir(): continue
 validate_layout(LIVE,RELEASES,BACKUPS,entry)
 review=RELEASES/entry/'content/grade-six-reviews'
 if review.is_dir() and not review.is_symlink():
  print('booklet groups MiB',entry[9:16],[(stem,sum(f.stat().st_blocks for f in review.glob(stem+'*.encrypted.json') if f.is_file() and not f.is_symlink() and f.stat().st_nlink==1)//2048) for stem in ['math-final-assessment','math-final-original','math-source-assessment']],flush=True)
  for prefix in ['math-final','math-choice']:
   files=[f for f in review.glob(prefix+'-*.encrypted.json') if f.is_file() and not f.is_symlink() and f.stat().st_nlink==1 and all(x not in f.name for x in ['assessment','original'])]
   if files:print('printed',entry[9:16],prefix,len(files),sum(f.stat().st_blocks for f in files)//2048,flush=True)
 total=0
 for path,key in [*COVERAGE_MEDIA,*REVIEW_EXTRA]:
  try:
   candidate=inspect_duplicate(tuple(base/path for base in (RELEASES/entry,LIVE,RELEASES/PROTECTED)),device)
   if candidate['sha256']==key:total+=candidate['allocated']
  except (OSError,SpaceError):pass
 print('extra media',entry[9:16],total//2**20,flush=True)
 rows,skipped=duplicate_plan(LIVE,RELEASES,device,entry)
 print('triple',entry[9:16],len(rows),sum(item['allocated'] for item in rows)//2**20,flush=True)
