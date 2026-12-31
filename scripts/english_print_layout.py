"""Shared canvas and CJK font subset for printable English exams."""
import hashlib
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
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor

TMP = TemporaryDirectory()
CACHE = Path(TMP.name)

def prepare_cjk(bold, chars):
    """Convert only the used Noto Sans CJK SC outlines into a native TrueType subset."""
    src=Path('/usr/share/fonts/opentype/noto')/('NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc')
    points=sorted(ord(c) for c in chars if iscn(c))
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


def register_fonts(text):
    chars = set(text + Path(__file__).read_text())
    for bold in [False,True]:
        suffix='B' if bold else ''
        weight='Bold' if bold else 'Regular'
        for family,f in [('C',prepare_cjk(bold, chars)),('R','/usr/share/fonts/truetype/liberation/LiberationSerif-'+weight+'.ttf'),('S','/usr/share/fonts/truetype/noto/NotoSans-'+weight+'.ttf')]:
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
def iscn(ch):return ord(ch)>=0x2e7f or ch in "→←"
def font_for(ch,f):
    # The sans face lacks arrows, while the original serif choice text has them.
    if iscn(ch) and not (ch in "→←" and f[0]=='R'):
        return 'CB' if f.endswith('B') else 'C'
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
        for pos,t in enumerate(tokens):
            if not line and t.isspace():continue
            width=blank if t=='___' else tw(t,f,z)
            # Keep a cloze number with its answer rule, including trailing punctuation.
            attached = pos + 1 < len(tokens) and tokens[pos+1] == '___' and re.fullmatch(r'[A-Za-z]', t)
            reserve = (blank+tw(' p.', 'R',z)+2) if blank and (attached or re.fullmatch(r'\(\d{1,2}\)',t)) else 0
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
