from pathlib import Path
import json, os, stat, hashlib, collections
root=Path('/www/study-plan-releases')
for tag in ['37adda11','9a0beac0','01b3467c','06cd7b98','60e9a733','be86fb9e','c946824e','5df675e3']:
    found=list(root.glob('previous-'+tag+'*-1'))
    if len(found)!=1 or found[0].is_symlink():continue
    rd=found[0]
    data=collections.Counter()
    for folder in ['content','src','scripts','public']:
        here=rd/folder
        if here.is_symlink():continue
        for home,dirs,files in os.walk(here,followlinks=False):
            for name in files:
                p=Path(home)/name
                info=p.lstat()
                if stat.S_ISREG(info.st_mode):
                    rel=p.relative_to(rd)
                    kind='/'.join(rel.parts[:2]) if len(rel.parts)>=3 else folder
                    data[(kind,rel.suffix.lower())]+=info.st_blocks//2
    print(json.dumps({'releasePrefix':tag,'footprintKiB':[[k[0],k[1],v]for k,v in data.most_common(18)]}))
