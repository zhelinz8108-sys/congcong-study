PROTECTED, OLDER = ('previous-9dfe432628cc8d04a963e15918e2a21bef624f58-53113702855-1',PROTECTED)
COMMIT='9dfe432628cc8d04a963e15918e2a21bef624f58'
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
rows,skipped=duplicate_plan(LIVE,RELEASES,device,OLDER)
print('triple',len(rows),sum(item['allocated'] for item in rows)//2**20,flush=True)
extras=tuple(name for name in COVERAGE_RETIRED if name not in PRINT_DUPLICATES)
PRINT_DUPLICATES=(*PRINT_DUPLICATES,*extras)
for entry in (OLDER,*PRINT_DUPLICATES,*DUPLICATE_RELEASES):
 if not (RELEASES/entry).is_dir():continue
 review=RELEASES/entry/'content/grade-six-reviews'
 if review.is_dir() and not review.is_symlink():
  out=[f for f in review.glob('math-final-*.encrypted.json') if f.is_file() and not f.is_symlink() and f.stat().st_nlink==1 and all(t not in f.name for t in ('assessment','original'))]
  if out:print('printed',entry[9:16],len(out),sum(f.stat().st_blocks for f in out)//2048,flush=True)
 if entry not in (OLDER,*PRINT_DUPLICATES):continue
 validate_layout(LIVE,RELEASES,BACKUPS,entry)
 total=0
 for path,key in [*COVERAGE_MEDIA,*REVIEW_EXTRA,(RETIRED_CLIP,RETIRED_CLIP_DIGEST)]:
  try:
   candidate=inspect_duplicate(tuple(base/path for base in (RELEASES/entry,LIVE,RELEASES/PROTECTED)),device)
   if candidate['sha256']==key and len({info[2:5] for info in candidate['signatures']})==1:total+=candidate['allocated']
  except (OSError,SpaceError):pass
 print('extra media',entry[9:16],total//1024,flush=True)
