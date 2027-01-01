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
kinds=Counter()
import inspect
for entry in (OLDER,*PRINT_DUPLICATES,*DUPLICATE_RELEASES):
 if not (RELEASES/entry).is_dir():continue
 try:
  validate_layout(LIVE,RELEASES,BACKUPS,entry)
  if entry != OLDER and (os.path.lexists(RELEASES/entry/'node_modules') or os.listdir(RELEASES/entry/'.next')!=['BUILD_ID']): continue
 except (OSError,SpaceError):continue
 root=RELEASES/entry
 for src in ('content','public','src'):
  def visit(path):
   ok=True
   for child in os.scandir(path):
    sub=Path(child.path)
    if not child.is_dir(follow_symlinks=False) or not duplicate_allowed(sub.relative_to(root)) or not visit(sub):ok=False
    if child.is_file(follow_symlinks=False) and src=='content' and not duplicate_allowed(sub.relative_to(root)):
     kinds[sub.suffix if sub.suffix in ('.json','.gz','.xz','.enc','.zip') else 'rest']+=sub.stat().st_blocks*512
   if ok and path!=root/src:
    sizes[src]+=path.lstat().st_blocks*512
   return ok
  if (root/src).is_dir() and not (root/src).is_symlink():visit(root/src)
 p=Path('scripts/print-font/SchoolPrint.woff')
 try:
  info=inspect_duplicate(tuple(b/p for b in (root,LIVE,RELEASES/PROTECTED)),device)
  if info['sha256']=='e87db3ba7e49c37124fe6c4cce330029b27c5756773b3cdfd019ec6718312a59':
   sizes['font']+=info['allocated']
 except (OSError,SpaceError):pass
print('totals',[(k,v//1024) for k,v in sizes.items()],[(k,v//1024) for k,v in kinds.items()],flush=True)
print('space',shutil.disk_usage(LIVE).free//2**20,shutil.disk_usage(BACKUPS).free//2**20,flush=True)
