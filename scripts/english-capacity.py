device=validate_layout(LIVE,RELEASES,BACKUPS)
target=4291 * 2**20
available=lambda:shutil.disk_usage(LIVE).free
plan=deletion_plan(LIVE,RELEASES,device)
estimated=sum( (p.stat().st_blocks*512 if p.is_file() else int(__import__('subprocess').check_output(['du','-sB1',str(p)]).split()[0])) for _,p,rows in plan)
print("Candidates",summary(plan),estimated//2**20,flush=True)
try:
 print('Extra',prune_duplicates(LIVE,RELEASES,BACKUPS,device,lambda:available()+estimated,target,apply=False),flush=True)
except SpaceError as e:print('Extra failed',str(e),e.metrics)
