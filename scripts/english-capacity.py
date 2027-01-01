PROTECTED, OLDER = ('previous-9dfe432628cc8d04a963e15918e2a21bef624f58-53113702855-1',PROTECTED)
COMMIT='9dfe432628cc8d04a963e15918e2a21bef624f58'
PRINT_DUPLICATES=(PRINT_BASELINE[1], *PRINT_DUPLICATES)
PRINT_BASELINE=(PROTECTED, OLDER)
validate_layout.__defaults__=(OLDER,)
duplicate_plan.__defaults__=(OLDER,)
device=validate_layout(LIVE,RELEASES,BACKUPS)
pins=list(dict.fromkeys((*COVERAGE_MEDIA,*REVIEW_EXTRA,(RETIRED_CLIP,RETIRED_CLIP_DIGEST))))
PRINT_DUPLICATES=tuple(dict.fromkeys((*PRINT_DUPLICATES,*COVERAGE_RETIRED)))
totals=0
additional=0
for entry in (OLDER,*PRINT_DUPLICATES,*DUPLICATE_RELEASES):
 if not (RELEASES/entry).is_dir():continue
 try:
  validate_layout(LIVE,RELEASES,BACKUPS,entry)
  if entry != OLDER and (os.path.lexists(RELEASES/entry/'node_modules') or os.listdir(RELEASES/entry/'.next')!=['BUILD_ID']): continue
 except (OSError,SpaceError):continue
 total=0
 for path,key in pins:
  try:
   candidate=inspect_duplicate(tuple(base/path for base in (RELEASES/entry,LIVE,RELEASES/PROTECTED)),device)
   if candidate['sha256']==key and len({info[2:5] for info in candidate['signatures']})==1:total+=candidate['allocated']
  except (OSError,SpaceError):pass
 if total:
  print('verified',entry[9:16],total//1024,flush=True)
  totals+=total
  if entry in DUPLICATE_RELEASES:additional+=total
print('totals',totals//1024,additional//1024,flush=True)
print('space',shutil.disk_usage(LIVE).free//2**20,shutil.disk_usage(BACKUPS).free//2**20,flush=True)
