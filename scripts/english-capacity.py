PROTECTED, OLDER = ('previous-9dfe432628cc8d04a963e15918e2a21bef624f58-53113702855-1',PROTECTED)
COMMIT='9dfe432628cc8d04a963e15918e2a21bef624f58'
PRINT_DUPLICATES=(PRINT_BASELINE[1], *PRINT_DUPLICATES)
PRINT_BASELINE=(PROTECTED, OLDER)
validate_layout.__defaults__=(OLDER,)
duplicate_plan.__defaults__=(OLDER,)
device=validate_layout(LIVE,RELEASES,BACKUPS)
pins=list(dict.fromkeys((*COVERAGE_MEDIA,*REVIEW_EXTRA,(RETIRED_CLIP,RETIRED_CLIP_DIGEST))))
PRINT_DUPLICATES=tuple(dict.fromkeys((*PRINT_DUPLICATES,*COVERAGE_RETIRED)))
from collections import Counter
sizes=Counter()
for entry in (OLDER,*PRINT_DUPLICATES,*DUPLICATE_RELEASES):
 if not (RELEASES/entry).is_dir():continue
 try:
  validate_layout(LIVE,RELEASES,BACKUPS,entry)
  if entry != OLDER and (os.path.lexists(RELEASES/entry/'node_modules') or os.listdir(RELEASES/entry/'.next')!=['BUILD_ID']): continue
 except (OSError,SpaceError):continue
 root=RELEASES/entry
 for p in ('tsconfig.tsbuildinfo','scripts/print-font/SchoolPrint.woff','package-lock.json','README.md','CLOUD_DEPLOYMENT.md'):
  try:
   info=(root/p).lstat()
   if p=='tsconfig.tsbuildinfo' and stat.S_ISREG(info.st_mode) and info.st_nlink==1:
    sizes['tscache']+=info.st_blocks*512
   candidate=inspect_duplicate(tuple(base/p for base in (root,LIVE,RELEASES/PROTECTED)),device)
   sizes[p]+=candidate['allocated']
  except (OSError,SpaceError):pass
 for part in ('content','public','scripts','src'):
  for folder,dirs,files in os.walk(root/part,followlinks=False):
   dirs[:]=[name for name in dirs if not name.startswith('.') and name not in ('media','uploads','english-six','toefl-listening','listening','node_modules')]
   if not files and not dirs:
    sizes['empty-'+part]+=Path(folder).lstat().st_blocks*512
   for name in files:
    if name.startswith('.'):continue
    p=Path(folder)/name
    rel=p.relative_to(root)
    if not duplicate_allowed(rel) and p.is_file() and not p.is_symlink():
     sizes['other-'+part]+=p.lstat().st_blocks*512
print('totals',[(k,v//1024) for k,v in sizes.items()],flush=True)
print('space',shutil.disk_usage(LIVE).free//2**20,shutil.disk_usage(BACKUPS).free//2**20,flush=True)
