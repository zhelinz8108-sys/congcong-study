"""Build the 11–40 written exam booklets from the site's canonical bank.
Pass --advanced to print the 21–30 set or --sprint for 31–40. Needs reportlab, fontTools,
Noto Sans, Noto Sans CJK SC and Liberation Serif (Debian/Ubuntu font paths).
"""
import argparse
import json
import re
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from english_print_layout import (
    Block, FONT, GRAY, GREEN, GHOST, INK, PALE, WARM, WIDTH, cn, letter, register_fonts, tw, wrap,
)

APP = Path(__file__).resolve().parents[1] / 'study-plan'
parser = argparse.ArgumentParser()
edition = parser.add_mutually_exclusive_group()
edition.add_argument('--advanced', action='store_true')
edition.add_argument('--sprint', action='store_true')
args = parser.parse_args() if __name__ == '__main__' else parser.parse_args([])
SPRINT = args.sprint
INPUT = APP / 'src/server/english-finals' / ('sprint.json' if SPRINT else 'written.json')
OUT = APP / 'content/english-finals'
D = json.loads(INPUT.read_text())
register_fonts(json.dumps(D, ensure_ascii=False) + Path(__file__).read_text())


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
