PROTECTED, OLDER = ('previous-e59439b035269331b3d84441470856453bd20349-53036844860-1',PROTECTED)
COMMIT='e59439b035269331b3d84441470856453bd20349'
PRINT_DUPLICATES=(PRINT_BASELINE[1], *PRINT_DUPLICATES)
PRINT_BASELINE=(PROTECTED, OLDER)
validate_layout.__defaults__=(OLDER,)
duplicate_plan.__defaults__=(OLDER,)
device=validate_layout(LIVE,RELEASES,BACKUPS)
old=RELEASES/OLDER
data=read_regular(old/'src/data/math-final-choice-print.json')
manifest=json.loads(data)
print('manifest-digest',hashlib.sha256(data).hexdigest(),len(manifest['papers']),[a['id']for a in manifest['assets']],flush=True)
print('oldcommit',json.loads(read_regular(old/'release-metadata.json'))['commit'])
print('permissions',set((f.stat().st_uid,oct(f.stat().st_mode&511),f.stat().st_nlink)for f in (old/'content/grade-six-reviews').glob('math-choice-*')))
print('space',shutil.disk_usage(LIVE).free//2**20,shutil.disk_usage(BACKUPS).free//2**20,flush=True)
print('cache',sum(f.stat().st_blocks*512 for f in (old/'content/grade-six-reviews').glob('math-choice-*.encrypted.json'))//2**20,flush=True)
import subprocess
print('generated',sum(int(subprocess.check_output(['du','-sB1',str(old/s)]).split()[0]) for s in ('node_modules','.next'))//2**20,flush=True)
for entry in (OLDER,*PRINT_DUPLICATES):
 if not (RELEASES/entry).is_dir(): continue
 validate_layout(LIVE,RELEASES,BACKUPS,entry)
 rows,skipped=duplicate_plan(LIVE,RELEASES,device,entry)
 print('triple',entry[9:16],len(rows),sum(item['allocated'] for item in rows)//2**20,flush=True)
