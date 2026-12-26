"""Build the 11–20 handwritten exam booklets from the site's canonical bank.
Run python3 scripts/build-written-english.py. Needs reportlab, fontTools,
Noto Sans, Noto Sans CJK SC and Liberation Serif (Debian/Ubuntu font paths).
"""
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
INPUT = APP / 'src/server/english-finals/written.json'
OUT = APP / 'content/english-finals'
TMP = TemporaryDirectory()
CACHE = Path(TMP.name)
D = json.loads(INPUT.read_text())
ALLCHARS = set(INPUT.read_text() + Path(__file__).read_text())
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
            reserve = (blank+tw(' p.', 'R',z)+2) if blank and re.fullmatch(r'\(1[1-5]\)',t) else 0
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
    label='教师解析' if teacher else '手写卷'
    count=4 if teacher else 6
    b.rect(0,32,33,25,accent)
    b.text(16.5,50,str(n),'SB',14,'#ffffff','c')
    b.text(43,49,'译林版  /  六年级上册英语   ·   期末模拟卷','SB',10.2,INK)
    b.text(WIDTH,49,label+'    /    '+p['title'],'SB',10.4,accent,'r')
    b.line(0,67,WIDTH,67,accent,1)
    b.line(0,790,WIDTH,790,GRAY,.65)
    b.text(0,807,f"第 {n} 卷    /    {label}",'S',9,GRAY)
    if teacher:
        b.text(105,807,'按要点给分，意思相同的正确表达也可得分。','S',9,GRAY)
    else:
        b.text(90,807,'姓名','S',9,GRAY)
        b.text(216,807,'班级','S',9,GRAY)
    if not teacher:
        b.line(114,809,196,809)
        b.line(240,809,312,809)
    b.text(WIDTH,807,f"{page}   /   {count}",'SB',10,accent,'r')
    return b

def section(b,y,j,teacher=False):
    value=[20,10,15,15,15,15,10][j]
    col=WARM if teacher else GREEN
    b.rect(0,y,3,18,col)
    b.text(11,y+14,cn(j+1)+'、'+D['names'][j],'SB',13.4,INK)
    note=f'{value} 分' if j==6 else f'每题 {2 if j<2 else 3} 分    /    共 {value} 分'
    b.text(WIDTH,y+13,note,'SB',10.2,col,'r')
    note=D['guides'][j] if teacher else D['instructions'][j]
    return y+40+b.para(0,y+35,note,'S',10.3 if teacher else 11,15.6,WIDTH,GRAY)

def question(b,q,y,size=13.5,blank=0):
    b.text(0,y,str(q['id'])+'.','SB',11.4,GREEN)
    stem=q['stem']
    if 21<=q['id']<=25:
        stem=stem.replace(' （','\n（',1)
    return y+b.para(27,y,stem,'R',size,19.8,WIDTH-27,FONT,blank)

def writing_lines(b,x,y,num,gap=27):
    for i in range(num):
        b.line(x,y+i*gap,WIDTH,y+i*gap,'#8D9FA5',.59)

def write_page(cv,b,bookmark=None):
    if bookmark:
        key='paper-'+str(bookmark['number'])
        cv.bookmarkPage(key)
        cv.addOutlineEntry(f"第 {bookmark['number']} 卷  {bookmark['title']}",key)
    b.render(cv,0)
    cv.showPage()

def student(cv,p):
    ss=p['sections']
    b=titlebar(p,1)
    b.text(0,103,p['title'],'SB',21,INK)
    b.text(WIDTH,101,'语法强化    /    60 分钟    /    100 分','SB',11,GREEN,'r')
    b.rect(0,119,WIDTH,31,PALE)
    b.text(9,139,'词形与短文填空 30     整句改错 15     句型转换 15     汉译英 15     阅读 15     写作 10','SB',10.2,INK)
    for x,word,end in [(0,'姓名',151),(169,'班级',304),(324,'日期',418),(433,'得分',WIDTH)]:
        b.text(x,176,word,'S',10.5,INK)
        b.line(x+26,179,end,179)
    y=section(b,200,0)+7
    for j,q in enumerate(ss[0]['items']):
        top=y+j*52
        height=question(b,q,top,13.4,101)-top
        assert height<=40 and top+height<786,(p['number'],q['id'],height)
    write_page(cv,b,p)

    b=titlebar(p,2)
    y=section(b,85,1)
    text=ss[1]['passage']
    lh=19
    for z in (13.3,13,12.6,12.2):
        height=len(wrap(text,'R',z,WIDTH-22,26))*lh
        if height<=152:break
    b.rect(0,y-4,WIDTH,height+12,GHOST)
    b.para(11,y+12,text,'R',z,lh,WIDTH-22,FONT,26)
    y+=height+44
    for k in range(5):
        x=k*(WIDTH+8)/5
        b.text(x,y,f'{11+k}.','SB',9.8,GREEN)
        b.line(x+17,y+3,x+(WIDTH+8)/5-9,y+3,GRAY,.65)
    y=section(b,y+32,2)+6
    spacing=(783-y)/5
    for k,q in enumerate(ss[2]['items']):
        top=y+k*spacing
        end=question(b,q,top,13.5)
        assert top+spacing-end>=27,(p['number'],q['id'],spacing,end-top)
        if top+spacing-end>=42:
            writing_lines(b,27,top+spacing-40,2,24)
        else:
            writing_lines(b,27,top+spacing-18,1)
    write_page(cv,b)

    for j in [3,4]:
        b=titlebar(p,j)
        y=section(b,85,j)+12
        for k,q in enumerate(ss[j]['items']):
            top=y+k*124
            end=question(b,q,top,13.6)
            assert end-top<=60
            writing_lines(b,27,top+65,2,29)
        write_page(cv,b)

    b=titlebar(p,5)
    y=section(b,85,5)
    reading=ss[5]['passage']
    for z in [13.6,13.3,13,12.8,12.5]:
        lh=z*1.42
        height=len(wrap(reading,'R',z,WIDTH-22))*lh
        if height<=228:break
    b.rect(0,y-3,WIDTH,height+15,GHOST)
    b.para(11,y+12,reading,'R',z,lh,WIDTH-22,FONT)
    y+=height+39
    questions=ss[5]['items']
    heights=[len(wrap(q['stem'],'R',13.2,WIDTH-27))*19.8 for q in questions]
    extra=(791-y-sum(heights))/5
    assert extra>43, (p['number'],extra,heights)
    for q,h in zip(questions,heights):
        end=question(b,q,y,13.2)
        writing_lines(b,27,end+8,2,min(23,extra-24))
        y+=h+extra
    write_page(cv,b)

    b=titlebar(p,6)
    y=section(b,85,6)
    w=p['writing']
    b.text(0,y+4,'36.','SB',11.4,GREEN)
    y+=b.para(27,y+4,w['task'],'SB',12.1,18.6,WIDTH-27,INK)+15
    for k,target in enumerate(w['targets']):
        b.text(27,y,f'({k+1})','SB',10.6,GREEN)
        y+=b.para(50,y,target,'S',11.4,17,WIDTH-50,FONT)+5
    start=max(y+22,288)
    assert (724-start)/15>25,(p['number'],start)
    writing_lines(b,0,start,16,(724-start)/15)
    b.rect(0,748,WIDTH,26,PALE)
    b.text(11,765,'交卷前自查      三个要点写全了吗？      动词和时间一致吗？      检查大小写和标点。','S',10,INK)
    write_page(cv,b)

def key_item(b,q,y,z):
    b.text(0,y,str(q['id'])+'.','SB',10.5,WARM)
    y+=b.para(25,y,q['answer'],'RB',z,z*1.21,WIDTH-78,INK)
    b.text(WIDTH,y-len(wrap(q['answer'],'RB',z,WIDTH-78))*z*1.21,
           'U'+q['ref'],'SB',8.6,GRAY,'r')
    return y+b.para(25,y+1,q['why'],'S',z*.811,z*1.17,WIDTH-25,GRAY)+1

def teacher(cv,p):
    for page,ids in enumerate(([0],[1,2],[3,4],[5,6]),1):
        for z in [12.4,12.2,12,11.7,11.5,11.2,11,10.8,10.6]:
            b=titlebar(p,page,True)
            y=85
            if page==1:
                b.text(0,103,p['focus'],'SB',17,INK)
                b.text(WIDTH,101,'右侧数字对应本站单元和知识点编号','S',9.7,WARM,'r')
                y=128
            for j in ids:
                y=section(b,y,j,True)+5
                if j==6:
                    w=p['writing']
                    b.text(0,y,'36.','SB',10.5,WARM)
                    b.text(25,y,'参考范文','SB',11.6,INK)
                    y+=20
                    y+=b.para(25,y,w['model'],'R',z,z*1.30,WIDTH-25,FONT)+4
                    y+=b.para(25,y,w['tip'],'S',z*.82,z*1.19,WIDTH-25,GRAY)
                else:
                    qs=p['sections'][j]['items']
                    gap=11 if j==0 else 6 if page!=4 else 5
                    if j==0:
                        height=sum(key_item(Block(),q,0,z) for q in qs)
                        gap=min(24,max(5,(777-y-height)/len(qs)))
                    for k,q in enumerate(qs):
                        y=key_item(b,q,y,z)
                        if k+1<len(qs):b.line(25,y+gap*.25,WIDTH,y+gap*.25,'#C9D3D6',.35)
                        y+=gap
                if j!=ids[-1]:y+=7
            if y<=785:break
        assert y<=785,(p['number'],page,y)
        write_page(cv,b,p if page==1 else None)

def generate(name,papers,teachers=False):
    cv=Canvas(str(OUT/name),pagesize=A4,pageCompression=1,invariant=1)
    span=f"第 {papers[0]['number']} 卷" if len(papers)==1 else '第 11-20 卷'
    cv.setTitle('译林六上英语  /  '+span+('  教师解析' if teachers else '  语法强化手写卷'))
    cv.setAuthor('聪聪学习')
    for p in papers:
        (teacher if teachers else student)(cv,p)
    cv.save()

if __name__=='__main__':
    generate('written-student.pdf',D['papers'])
    generate('written-answers.pdf',D['papers'],True)
    for paper in D['papers']:
        generate('written-{}.pdf'.format(paper['number']),[paper])
