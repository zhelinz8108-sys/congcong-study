from collections import Counter
import subprocess
def size(p):
 return int(subprocess.check_output(['du','-smx',str(p)]).split()[0]) if p.is_dir() and not p.is_symlink() else 0
device=validate_layout(LIVE,RELEASES,BACKUPS)
print('Root MB',shutil.disk_usage(LIVE).free//2**20,'Data MB',shutil.disk_usage(BACKUPS).free//2**20,'Cache MB',size(BACKUPS.parent/'npm-cache'))
print('Generated MB',summary(deletion_plan(LIVE,RELEASES,device)))
for d in sorted(RELEASES.iterdir(),key=lambda d:d.lstat().st_mtime,reverse=True):
 if d.name==PROTECTED or d.is_symlink() or not d.is_dir() or not re.fullmatch(r'previous-[a-f0-9]{40}-[0-9]+-[0-9]+',d.name): continue
 dup,_=duplicate_plan(LIVE,RELEASES,device,d.name)
 known={x['paths'][0] for x in dup}
 extra=Counter()
 for sub in DUPLICATE_ROOTS:
  if not (d/sub).is_dir() or (d/sub).is_symlink(): continue
  for folder,dirs,files in os.walk(d/sub):
   for file in files:
    path=Path(folder)/file
    if path in known:continue
    st=path.lstat()
    if not stat.S_ISREG(st.st_mode):continue
    rel=path.relative_to(d)
    extra['/'.join(rel.parts[:2])]+=st.st_blocks*512
 m=sum(x['allocated'] for x in dup)/2**20
 if m>1 or sum(extra.values())>15*2**20: print('Summary',d.name[9:16],round(m,1),[(k,round(v/2**20,1))for k,v in extra.most_common(6)if v>2**20],flush=True)
print('Root cache sizes',size(Path('/var/cache/apt')),size(Path('/var/log/journal')),size(Path('/www/study-plan-retained-compressed')))
