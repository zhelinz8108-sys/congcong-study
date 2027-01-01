PROTECTED, OLDER = ('previous-7bad5a9451588cfd67b63cdbd25fb2355ad90669-53109082967-1',PROTECTED)
COMMIT='7bad5a9451588cfd67b63cdbd25fb2355ad90669'
PRINT_DUPLICATES=(PRINT_BASELINE[1], *PRINT_DUPLICATES)
PRINT_BASELINE=(PROTECTED, OLDER)
validate_layout.__defaults__=(OLDER,)
duplicate_plan.__defaults__=(OLDER,)
device=validate_layout(LIVE,RELEASES,BACKUPS)
pins = list(dict.fromkeys((*COVERAGE_MEDIA,*REVIEW_EXTRA, (RETIRED_CLIP,RETIRED_CLIP_DIGEST), *SECTION_RELEASE_CLIPS, *SECTION_ROLLBACK_CLIPS)))
additional=[p.name for p,d in pins if (p,d) not in (*COVERAGE_MEDIA, *REVIEW_EXTRA)]
print('extra paths',additional,flush=True)
totals=[0,0,0]
for entry in (OLDER,*PRINT_DUPLICATES):
 if not (RELEASES/entry).is_dir(): continue
 validate_layout(LIVE,RELEASES,BACKUPS,entry)
 total=[0,0]
 for path,key in pins:
  try:
   candidate=inspect_duplicate(tuple(base/path for base in (RELEASES/entry,LIVE,RELEASES/PROTECTED)),device)
   if candidate['sha256']==key and len({info[2:5] for info in candidate['signatures']})==1:
    total[int(path.name in additional)]+=candidate['allocated']
  except (OSError,SpaceError):pass
 print('pinned',entry[9:16],*[x//1024 for x in total],flush=True)
 totals[0]+=total[0]
 totals[1]+=total[1]
 totals[2]+=sum(total)
print('totals',*[x//1024 for x in totals])
print('space',shutil.disk_usage(LIVE).free//2**20,shutil.disk_usage(BACKUPS).free//2**20,flush=True)
