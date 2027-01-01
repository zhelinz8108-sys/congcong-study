PROTECTED, OLDER = ('previous-4355090f583b894517e1e3fb44ebca7a1cf76be7-53041095631-1',PROTECTED)
COMMIT='4355090f583b894517e1e3fb44ebca7a1cf76be7'
PRINT_DUPLICATES=(PRINT_BASELINE[1], *PRINT_DUPLICATES)
PRINT_BASELINE=(PROTECTED, OLDER)
validate_layout.__defaults__=(OLDER,)
duplicate_plan.__defaults__=(OLDER,)
device=validate_layout(LIVE,RELEASES,BACKUPS)
# Read counts only. No scores, identifiers, answers or database errors reach the runner.
import subprocess
query = """
const {Pool}=require("pg");
const db = new Pool({connectionString: process.env.DATABASE_URL,host:process.env.PGHOST??"127.0.0.1",
 port:Number(process.env.PGPORT??5432),database:process.env.PGDATABASE??"study_plan",user:process.env.PGUSER??"study_plan",password:process.env.PGPASSWORD,
 connectionTimeoutMillis:10000,statement_timeout:12000});
(async()=>{
 const c=await db.connect();
 try {
   await c.query('BEGIN READ ONLY');
   const {rows} = await c.query(`SELECT
    count(*) filter(where scope ~ '^english:finals:score:v3:4[12]:') as excluded,
    count(*) filter(where scope ~ '^english:finals:score:v3:(4[3-9]|5[0-5]):') as eligible,
    count(*) filter(where scope ~ '^english:finals:score:v3:(4[3-9]|5[0-5]):' and payload ? 'answers') as stored,
    count(*) filter(where scope like 'english:finals:%' and scope not like 'english:finals:score:%') as other
    FROM student_cloud_state WHERE scope like 'english:finals:%'`);
   console.log([rows[0].excluded,rows[0].eligible,rows[0].stored,rows[0].other].join(' '));
 } finally {await c.query("ROLLBACK"); c.release()}
})().catch(()=>{process.exitCode=1}).finally(()=>db.end());
"""
check=subprocess.run(['systemd-run','--quiet','--pipe','--wait','--collect','--uid=ubuntu','--gid=ubuntu','--working-directory='+str(LIVE),
                      '--property=EnvironmentFile=-/etc/study-plan.env','--property=RuntimeMaxSec=45','/usr/bin/node','-e',query], capture_output=True,text=True)
if check.returncode==0 and re.fullmatch(r'\d+ \d+ \d+ \d+',check.stdout.strip()):
 print('scope-counts',check.stdout.strip(),flush=True)
else:
 print('counts-unavailable',flush=True)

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

print('apt-cache',[(p.name,p.stat().st_blocks//2048) for p in Path('/var/cache/apt').glob('*pkgcache.bin')],flush=True)
PRINT_DUPLICATES=tuple(dict.fromkeys((*PRINT_DUPLICATES,COVERAGE_BASELINE[1])))
for entry in (OLDER,*PRINT_DUPLICATES):
 if not (RELEASES/entry).is_dir(): continue
 validate_layout(LIVE,RELEASES,BACKUPS,entry)
 review=RELEASES/entry/'content/grade-six-reviews'
 if review.is_dir() and not review.is_symlink():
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
 if True:
  rows,skipped=duplicate_plan(LIVE,RELEASES,device,entry)
  print('triple',entry[9:16],len(rows),sum(item['allocated'] for item in rows)//2**20,flush=True)
