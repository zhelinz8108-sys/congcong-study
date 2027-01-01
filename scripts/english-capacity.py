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
    count(*) filter(where scope ~ '^english:finals:score:v3:4[12]:') as unchanged,
    count(*) filter(where scope ~ '^english:finals:score:v3:(4[3-9]|5[0-5]):') as eligible,
    count(*) filter(where scope ~ '^english:finals:score:v3:(4[3-9]|5[0-5]):' and payload ? 'answers') as stored,
    count(*) filter(where scope like 'english:finals:%' and scope not like 'english:finals:score:%') as others
    FROM student_cloud_state WHERE scope like 'english:finals:%'`);
   console.log([rows[0].unchanged,rows[0].eligible,rows[0].stored,rows[0].others].join(' '));
 } finally {await c.query("ROLLBACK"); c.release()}
})().catch(e=>{console.log(['42P01','28P01','ECONNREFUSED'].includes(e.code)?e.code:'db-error');process.exitCode=1}).finally(()=>db.end());
"""
check=subprocess.run(['systemd-run','--quiet','--pipe','--wait','--collect','--uid=ubuntu','--gid=ubuntu','--working-directory='+str(LIVE),
                      '--property=EnvironmentFile=-/etc/study-plan.env','--property=RuntimeMaxSec=45','/usr/bin/node','-'],input=query,capture_output=True,text=True)
if check.returncode==0 and re.fullmatch(r'\d+ \d+ \d+ \d+',check.stdout.strip()):
 print('scope-counts',check.stdout.strip(),flush=True)
else:
 print('counts-unavailable',check.returncode,check.stdout.strip() if check.stdout.strip() in ('42P01','28P01','ECONNREFUSED','db-error') else 'other',flush=True)
 sql = "BEGIN READ ONLY; SET LOCAL statement_timeout = '10s'; " + query.split('c.query(`')[1].split('`)')[0] + "; ROLLBACK;"
 check=subprocess.run(['runuser','-u','postgres','--','psql','-XqAt','--no-password','-v','ON_ERROR_STOP=1','-d','study_plan'],input=sql,capture_output=True,text=True,timeout=25)
 if check.returncode==0 and re.fullmatch(r'\d+\|\d+\|\d+\|\d+',check.stdout.strip()):
  print('scope-counts',check.stdout.strip(),flush=True)
 else:
  print('psql-unavailable',flush=True)

old=RELEASES/OLDER
data=read_regular(old/'src/data/math-final-choice-print.json')
manifest=json.loads(data)
print('manifest-digest',__import__("base64").b64encode(hashlib.sha256(data).digest()).decode("ascii"),len(manifest['papers']),[a['id']for a in manifest['assets']],flush=True)
print('oldcommit',json.loads(read_regular(old/'release-metadata.json'))['commit'])
