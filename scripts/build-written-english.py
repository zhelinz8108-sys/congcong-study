"""Build the 11–40 written exam booklets from the site's canonical bank.
Pass --advanced to print the 21–30 set or --sprint for 31–40. Needs reportlab, fontTools,
Noto Sans, Noto Sans CJK SC and Liberation Serif (Debian/Ubuntu font paths).
"""
import argparse
import hashlib
import json
import re
from tempfile import TemporaryDirectory
from pathlib import Path
from functools import lru_cache
from fontTools.fontBuilder import FontBuilder
from fontTools.ttLib import TTFont as SrcTT
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor

APP = Path(__file__).resolve().parents[1] / 'study-plan'
parser = argparse.ArgumentParser()
edition = parser.add_mutually_exclusive_group()
edition.add_argument('--advanced', action='store_true')
edition.add_argument('--sprint', action='store_true')
args = parser.parse_args() if __name__ == '__main__' else parser.parse_args([])
SPRINT = args.sprint
INPUT = APP / 'src/server/english-finals' / ('sprint.json' if SPRINT else 'written.json')
OUT = APP / 'content/english-finals'
TMP = TemporaryDirectory()
CACHE = Path(TMP.name)
D = json.loads(INPUT.read_text())
ALLCHARS = set(json.dumps(D,ensure_ascii=False) + Path(__file__).read_text())
def prepare_cjk(bold):
    """Convert only the used Noto Sans CJK SC outlines into a native TrueType subset."""
    src=Path('/usr/share/fonts/opentype/noto')/('NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc')
    points=sorted(ord(c) for c in ALLCHARS if ord(c)>0x2e7f)
    target=CACHE/('cjk-'+str(int(bold))+'-'+hashlib.sha256(str(points).encode()).hexdigest()[:10]+'.ttf')
    if target.exists():return target
    font=SrcTT(src,fontNumber=2)
    cmap=font.getBestCmap()
    missing=[chr(x) for x in points if x not in cmap]
    assert not missing, missing
    cmap={x:cmap[x] for x in points}
    glyphs=font.getGlyphSet()
    glyphOrder=['.notdef']+sorted(set(cmap.values()))
    units=font['head'].unitsPerEm
    fb=FontBuilder(units,isTTF=True)
    fb.setupGlyphOrder(glyphOrder)
    fb.setupCharacterMap(cmap)
    shapes={}
    for g in glyphOrder:
        pen=TTGlyphPen(None)
        glyphs[g].draw(Cu2QuPen(pen, max_err=1, reverse_direction=True))
        shapes[g]=pen.glyph()
    fb.setupGlyf(shapes)
    fb.setupHorizontalMetrics({g:font['hmtx'].metrics[g] for g in glyphOrder})
    fb.setupHorizontalHeader(ascent=880,descent=-120)
    name='ExamNotoSC'+('Bold' if bold else 'Regular')
    fb.setupNameTable({'familyName':name,'styleName':'Bold' if bold else 'Regular','uniqueFontIdentifier':name,'fullName':name,'psName':name})
    fb.setupOS2(sTypoAscender=880,sTypoDescender=-120,usWinAscent=1160,usWinDescent=290)
    fb.setupPost()
    fb.save(target)
    return target
for bold in [False,True]:
    suffix='B' if bold else ''
    weight='Bold' if bold else 'Regular'
    for family,f in [('C',prepare_cjk(bold)),('R','/usr/share/fonts/truetype/liberation/LiberationSerif-'+weight+'.ttf'),('S','/usr/share/fonts/truetype/noto/NotoSans-'+weight+'.ttf')]:
        pdfmetrics.registerFont(TTFont(family+suffix,str(f)))
W,H=A4
L=41
R=W-L
WIDTH=R-L
BOT=H-46
NAVY='#142B3A'
FONT='#14202D'
INK='#1A3647'
GRAY='#425B68'
GREEN='#07655E'
WARM='#8B421F'
RULE='#A2B4BA'
PALE='#EEF4F4'
GHOST='#F2F5F6'
ACCENT=GREEN
CHINESE='〇一二三四五六七八九十'
def cn(n):return CHINESE[n] if n<=10 else '十'+CHINESE[n-10]
def letter(idx):return chr(65+idx)
def norm(s):return str(s).replace('–','-').replace('—','-').replace('\u00a0',' ')
@lru_cache(None)
def sw(s,f,z):return pdfmetrics.stringWidth(s,f,z)
def iscn(ch):return ord(ch)>=0x2e7f
def font_for(ch,f):
    if iscn(ch):return 'CB' if f.endswith('B') else 'C'
    if ch in "ɑɒɔəɜɪʃː" and f[0]=='R':return 'S'+f[1:]
    return f
@lru_cache(100000)
def runs(t,f,z):
    result=[]
    start=0
    prev=None
    for i,ch in enumerate(t+'\0'):
        now=font_for(ch,f) if ch!='\0' else None
        if prev!=now:
            if prev and i>start:
                text=t[start:i]
                size=z*(.91 if f[0]=='R' and prev[0]=='C' else 1)
                result.append((text,prev,size,sw(text,prev,size)))
            prev=now;start=i
    return tuple(result)
def tw(t,f,z):
    return sum(r[3] for r in runs(norm(t),f,z))
def wrap(text,f,z,w,blank=0):
    """Keep English words, IPA and choice labels intact and avoid CJK hanging punctuation."""
    cooked=norm(text)
    result=[]
    for hard in cooked.split('\n'):
        tokens=re.findall(r'___|[^\s_\u2e80-\uffff]+|[\u2e80-\uffff]|[ \t]+|_',hard)
        line=[];used=0
        for t in tokens:
            if not line and t.isspace():continue
            width=blank if t=='___' else tw(t,f,z)
            # Keep a cloze number with its answer rule, including trailing punctuation.
            reserve = (blank+tw(' p.', 'R',z)+2) if blank and re.fullmatch(r'\([23][1-5]\)',t) else 0
            if line and used+width+reserve>w+.1 and not t.isspace():
                carry=[]
                while line and (line[-1][0].isspace() or line[-1][0][-1] in '（“《' or (not carry and t[0] in '，、！。？）”】》.,?!:')):
                    piece=line.pop()
                    if not piece[0].isspace():carry.insert(0,piece)
                if line:
                    result.append(line)
                    line=carry;used=sum(p[1] for p in carry)
                else:
                    line=carry;used=sum(p[1] for p in carry)
            line.append((t,width));used+=width
        if line:result.append(line)
    return result
class Block:
    def __init__(self):
        self.h=0;self.ops=[];self.slot=0
    def text(self,x,y,t,f='S',z=10,c=FONT,align='l'):
        if not t:return
        t=norm(t)
        parts=runs(t,f,z)
        w=sum(p[3] for p in parts)
        x=x-({'l':0,'r':w,'c':.5*w}[align])
        for s,font,size,width in parts:
            self.ops.append(('text',x,y,s,font,size,c,width))
            x+=width
    def line(self,x,y,u,v,col=RULE,wt=.52):self.ops.append(('line',x,y,u,v,col,wt))
    def rect(self,x,y,w,h,c):self.ops.append(('rect',x,y,w,h,c))
    def para(self,x,y,t,f,z,lh,w,c=FONT,blank=0):
        lines=wrap(t,f,z,w,blank)
        for li,parts in enumerate(lines):
            lineY=y+li*lh
            cursor=x
            buffer=''
            for txt,span in parts:
                if txt=='___':
                    self.text(cursor,lineY,buffer,f,z,c)
                    cursor+=tw(buffer,f,z)
                    self.line(cursor+1,lineY+2,cursor+span-1,lineY+2,GRAY,.65)
                    cursor+=span;buffer=''
                else:buffer+=txt
            self.text(cursor,lineY,buffer.rstrip(),f,z,c)
        return len(lines)*lh
    def add(self,b,y):
        self.ops.append(('sub',y,b))
    def render(self,cv,top):
        for op,*p in self.ops:
            if op=='text':
                x,y,t,f,z,col,wi=p
                assert x>=-1 and x+wi<=WIDTH+1.5,(cv.getPageNumber(),t,x,wi,WIDTH)
                assert top+y<H-14 and top+y>16,(cv.getPageNumber(),t,top+y)
                cv.setFillColor(HexColor(col));cv.setFont(f,z);cv.drawString(L+x,H-top-y,t)
            elif op=='line':
                x,y,u,v,c,wt=p
                cv.setStrokeColor(HexColor(c));cv.setLineWidth(wt);cv.line(L+x,H-top-y,L+u,H-top-v)
            elif op=='rect':
                x,y,w,h,c=p
                cv.setFillColor(HexColor(c));cv.rect(L+x,H-top-y-h,w,h,stroke=0,fill=1)
            else:y,b=p;b.render(cv,top+y)

def titlebar(p, page, teacher=False):
    b=Block()
    n=p['number']
    accent=WARM if teacher else GREEN
    label='教师解析' if teacher else '无听力卷'
    count=4
    b.rect(0,32,33,25,accent)
    b.text(16.5,50,str(n),'SB',14,'#ffffff','c')
    b.text(43,49,'译林版  /  六年级上册英语   ·   期末模拟卷','SB',10.2,INK)
    b.text(WIDTH,49,label+'    /    '+p['title'],'SB',10.4,accent,'r')
    b.line(0,67,WIDTH,67,accent,1)
    b.line(0,790,WIDTH,790,GRAY,.65)
    b.text(0,807,f"第 {n} 卷    /    {label}",'S',9,GRAY)
    if teacher:
        b.text(114,807,'选择题按选项计分，填空题按词形和拼写计分。','S',9,GRAY)
    else:
        b.text(109,807,'姓名','S',9,GRAY)
        b.text(216,807,'班级','S',9,GRAY)
    if not teacher:
        b.line(133,809,201,809)
        b.line(240,809,312,809)
    b.text(WIDTH,807,f"{page}   /   {count}",'SB',10,accent,'r')
    return b

def section(b,y,j,teacher=False):
    points=D['points'][j]
    value=points*len(D['papers'][0]['sections'][j]['items'])
    col=WARM if teacher else GREEN
    b.rect(0,y,3,18,col)
    b.text(11,y+14,cn(j+1)+'、'+D['names'][j],'SB',13.2,INK)
    b.text(WIDTH,y+13,f'每题 {points} 分    /    共 {value} 分','SB',10.2,col,'r')
    if teacher:return y+35
    return y+(36 if SPRINT else 43)+b.para(0,y+34,D['instructions'][j],'S',10.6,14,WIDTH,GRAY)

def write_page(cv,b,bookmark=None):
    if bookmark:
        key='paper-'+str(bookmark['number'])
        cv.bookmarkPage(key)
        cv.addOutlineEntry(f"第 {bookmark['number']} 卷  {bookmark['title']}",key)
    b.render(cv,0)
    cv.showPage()

def choices(b,q,y,z):
    """Keep a question intact. Stack longer reading choices in one column."""
    b.text(0,y,str(q['id'])+'.','SB',10.8,GREEN)
    stem=q['stem'].replace('→ ', '')
    row=z*(1.27 if SPRINT else 1.35)
    if not q['options']:
        return y+b.para(26,y,stem,'R',z,row,WIDTH-26,FONT,91)
    if not 31<=q['id']<=35:
        y+=b.para(26,y,stem,'R',z,row,WIDTH-26,FONT,38)+1
    widths=[tw(opt,'R',z)+18 for opt in q['options']]
    stack=sum(widths)+32>WIDTH-26
    x=26
    step=(WIDTH-26)/3
    for i,(opt,w) in enumerate(zip(q['options'],widths)):
        b.text(x,y,letter(i)+'.','SB',10,GRAY)
        size=b.para(x+17,y,opt,'R',z,row,WIDTH-x-17)
        if stack:
            y+=size
        else:
            x+=step if max(widths)<=step-5 else w+15
    return y if stack else y+row

def student_page(p,page,z,gap):
    b=titlebar(p,page)
    y=86
    if page==1:
        b.text(0,100,p['title'],'SB',18,INK)
        label='考前冲刺' if SPRINT else '综合提高' if p['number']>20 else '语法强化'
        b.text(WIDTH,98,label+'    /    60 分钟    /    100 分','SB',11,GREEN,'r')
        b.rect(0,112,WIDTH,27,PALE)
        b.text(8,130,'单选 25 题，圈出正确选项。填空 15 题，每空填 1-2 个单词。','SB',10.4,INK)
        b.text(WIDTH-79,130,'得分','S',10.4,INK)
        b.line(WIDTH-50,131,WIDTH-9,131,GRAY)
        y=153
    groups=([0,1],[2,3,4],[5,6],[7]) if SPRINT else ([0,1],[2,3],[4,5],[6])
    for j in groups[page-1]:
        s=p['sections'][j]
        y=section(b,y,j)
        if s['passage']:
            width=WIDTH-22
            line=z*1.43
            height=len(wrap(s['passage'],'R',z,width,29))*line
            b.rect(0,y-12,WIDTH,height+14,GHOST)
            b.para(11,y+4,s['passage'],'R',z,line,width,FONT,29)
            y+=height+28
        if j==(4 if SPRINT else 3):
            for k,q in enumerate(s['items']):
                x=k*(WIDTH+8)/5
                b.text(x,y,str(q['id'])+'.','SB',9.8,GREEN)
                b.line(x+17,y+3,x+(WIDTH+8)/5-9,y+3,GRAY,.65)
            y+=12
        else:
            for q in s['items']:
                y=choices(b,q,y,z)+gap
            y+=4
    return b,y

def student(cv,p):
    for page in range(1,5):
        for z in (13.5,13.2,13,12.7,12.4,12.1,11.9,11.6):
            _,end=student_page(p,page,z,0)
            slots=(10,10,10,5)[page-1]
            gap=(781-end)/slots
            if gap>=6:break
        assert gap>=5,(p['number'],page,z,gap)
        b,end=student_page(p,page,z,min(gap,25))
        assert end<783,(p['number'],page,end)
        write_page(cv,b,p if page==1 else None)

def key_item(b,q,y,z):
    b.text(0,y,str(q['id'])+'.','SB',10.5,WARM)
    refs='U'+q['ref']+(' + U'+q['also'] if q.get('also') else '')
    b.text(WIDTH,y,refs,'SB',8.6,GRAY,'r')
    answer=q['answer']
    if q['options']:
        answer=letter(q['options'].index(answer))+'.  '+answer
    y+=b.para(25,y,answer,'RB',z,z*1.21,WIDTH-(106 if q.get('also') else 78),INK)
    return y+b.para(25,y+1,q['why'],'S',z*.811,z*1.17,WIDTH-25,GRAY)+1

def teacher(cv,p):
    groups=([0,1],[2,3],[4,5],[6,7]) if SPRINT else ([0,1],[2],[3,4],[5,6])
    for page,ids in enumerate(groups,1):
        for z in [13.6,13.3,13,12.8,12.5,12.2,12,11.8,11.6,11.4]:
            b=titlebar(p,page,True)
            y=86
            if page==1:
                b.text(0,103,p['focus'],'SB',17,INK)
                b.text(WIDTH,101,'右侧数字对应本站单元和知识点编号','S',9.7,WARM,'r')
                y=128
            height=sum(key_item(Block(),q,0,z) for j in ids for q in p['sections'][j]['items'])
            gap=(779-y-height-45*len(ids))/10
            if gap>=7:break
        assert gap>=5,(p['number'],page,gap)
        for j in ids:
            y=section(b,y,j,True)
            qs=p['sections'][j]['items']
            for k,q in enumerate(qs):
                y=key_item(b,q,y,z)
                if k+1<len(qs):b.line(25,y+gap*.18,WIDTH,y+gap*.18,'#C9D3D6',.35)
                y+=gap
            y+=10
        assert y<=785,(p['number'],page,y)
        write_page(cv,b,p if page==1 else None)

def generate(name,papers,teachers=False):
    cv=Canvas(str(OUT/name),pagesize=A4,pageCompression=1,invariant=1)
    span=f"第 {papers[0]['number']} 卷" if len(papers)==1 else f"第 {papers[0]['number']}-{papers[-1]['number']} 卷"
    label='考前冲刺无听力卷' if SPRINT else '综合提高无听力卷' if papers[0]['number']>20 else '语法强化无听力卷'
    cv.setTitle('译林六上英语  /  '+span+('  教师解析' if teachers else '  '+label))
    cv.setAuthor('聪聪学习')
    for p in papers:
        (teacher if teachers else student)(cv,p)
    cv.save()

if __name__=='__main__':
    start = 31 if SPRINT else 21 if args.advanced else 11
    selected = [p for p in D['papers'] if start <= p['number'] < start + 10]
    assert [p['number'] for p in selected] == list(range(start, start + 10))
    prefix = 'written-sprint-' if SPRINT else 'written-advanced-' if args.advanced else 'written-'
    generate(prefix+'student.pdf',selected)
    generate(prefix+'answers.pdf',selected,True)
    for paper in selected:
        generate('written-{}.pdf'.format(paper['number']),[paper])
