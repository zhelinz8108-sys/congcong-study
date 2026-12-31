import json,os,subprocess,shutil,re
from pathlib import Path
R=Path('/www/study-plan-releases')
D=Path('/www/study-plan-data')
B=D/'backups'
def size(p):
 return int(subprocess.check_output(['du','-smx',str(p)]).split()[0]) if p.is_dir() and not p.is_symlink() else 0
print('Available',*[shutil.disk_usage(p).free//2**20 for p in [R,D]])
for d in sorted(R.iterdir(),key=lambda d:d.lstat().st_mtime,reverse=True):
 if d.is_symlink() or not d.is_dir() or not re.fullmatch(r'(previous-)?[a-f0-9]{40}-[0-9]+-[0-9]+',d.name): continue
 vals=[size(d/k) for k in ('.next','node_modules','content','public','src','scripts')]
 if sum(vals)>50:print(d.name,*vals)
print('data sizes',[(k,size(D/k)) for k in ('backups','failed-release-archives','english-six','retained-release-archives')])
for sub in sorted(B.glob('before-main-*'),key=lambda d:d.lstat().st_mtime,reverse=True)[:12]:
 if sub.is_dir() and not sub.is_symlink() and re.fullmatch('before-main-[a-f0-9]{40}-[0-9]+-[0-9]+',sub.name):print('backup',sub.name[12:19],size(sub),size(sub/'build'))
print('available end',*[shutil.disk_usage(p).free//2**20 for p in [R,D]])
