"""Build student and teacher A4 finals from a private source-paper export.

python3 scripts/build-source-english.py /private/print.json /private/print
node study-plan/scripts/package-english-source-print.mjs /private/print /private/recipient.pem

Use ReportLab, fontTools, PyMuPDF and the same fonts as build-written-english.py.
Never write unsealed booklets into the checkout.
"""
import argparse
from functools import cache
import json
from pathlib import Path
import re

import fitz
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4

from english_print_layout import (
    Block, FONT, GRAY, GREEN, GHOST, INK, PALE, WARM, WIDTH,
    cn, letter, norm, register_fonts, tw, wrap,
)


def blanks(text):
    return re.sub(r'[_＿]{2,}', '___', text)


def header(paper, page, pages, teacher):
    n = paper['number'] - 40
    b = Block()
    label = '教师解析' if teacher else '学生卷'
    color = WARM if teacher else GREEN
    b.rect(0, 32, 33, 25, color)
    b.text(16.5, 50, f'{n:02}', 'SB', 14, '#ffffff', 'c')
    b.text(44, 49, '译林版  /  六年级上册英语    ·    期末模拟', 'SB', 10.4, INK)
    b.text(WIDTH, 49, '教辅原题    /    ' + label, 'SB', 10.4, color, 'r')
    b.line(0, 67, WIDTH, 67, color, 1)
    if page == 1:
        b.text(0, 99, paper['title'], 'SB', 17.5, INK)
        spec = '八单元综合   /   40 题   /   100 分' if teacher else '40 题   /   60 分钟   /   100 分'
        assert tw(spec, 'SB', 10.6) + tw(paper['title'], 'SB', 17.5) + 8 < WIDTH
        b.text(WIDTH, 98, spec, 'SB', 10.6, color, 'r')
        b.rect(0, 112, WIDTH, 27, GHOST if teacher else PALE)
        if teacher:
            b.text(9, 130, '右侧为教辅出处。选择题按本卷选项顺序标注答案。', 'S', 10.2, INK)
        else:
            b.text(9, 130, '选择题圈出正确选项，填空题在横线上作答。', 'S', 10.4, INK)
            b.text(WIDTH-85, 130, '得分', 'S', 10.4, INK)
            b.line(WIDTH-54, 131, WIDTH-9, 131, GRAY)
    b.line(0, 790, WIDTH, 790, GRAY, .6)
    b.text(0, 807, f'第 {n} 卷    /    {label}', 'S', 9.4, GRAY)
    if teacher:
        b.text(123, 807, paper['title'], 'S', 9.3, GRAY)
    else:
        for x, text in ((118, '姓名'), (241, '班级')):
            b.text(x, 807, text, 'S', 9.4, GRAY)
            b.line(x+26, 809, x+102, 809)
    b.text(WIDTH, 807, f'{page}   /   {pages}', 'SB', 10, color, 'r')
    return b


def heading(section, index, teacher, size, continued=False):
    b = Block()
    color = WARM if teacher else GREEN
    items = section['items']
    strengths = {q['points'] for q in items}
    score = f"共 {sum(q['points'] for q in items)} 分"
    if len(strengths) == 1:
        score = f"每题 {items[0]['points']} 分    /    " + score
    b.rect(0, 0, 3, 18, color)
    title = cn(index+1) + '、' + section['title'] + ('（续）' if continued else '')
    assert tw(title, 'SB', 12.8) + tw(score, 'SB', 10) < WIDTH - 20
    b.text(11, 14, title, 'SB', 12.8, INK)
    b.text(WIDTH, 13, score, 'SB', 10, color, 'r')
    b.h = 29
    if not teacher:
        if section['instruction']:
            b.h += b.para(0, 34, blanks(section['instruction']), 'S', 10.4, 14, WIDTH, GRAY, 26)
        if section['passage']:
            passage = blanks(section['passage'])
            h = len(wrap(passage, 'R', size, WIDTH-22, 31)) * size * 1.37
            b.rect(0, b.h-2, WIDTH, h+13, GHOST)
            b.para(11, b.h+size, passage, 'R', size, size*1.37, WIDTH-22, FONT, 31)
            b.h += h + 21
    return b


def choices(b, x0, y, options, size):
    width = WIDTH - x0
    leading = size * 1.34
    longest = max(tw(opt, 'R', size) for opt in options) + 22
    # Keep the dialogue bank easy to scan and use the same letter order as the web.
    cols = next(c for c in (len(options), 2, 1) if (c <= 4 and width/c >= longest) or c == 1)
    for row in range(0, len(options), cols):
        h = 0
        for col, opt in enumerate(options[row:row+cols]):
            x = x0 + col * width / cols
            b.text(x, y+size, letter(row+col)+'.', 'SB', 10, GRAY)
            h = max(h, b.para(x+17, y+size, opt, 'R', size, leading, width/cols-17, FONT, 31))
        y += h
    return y


def dialogue_bank(items, size):
    b = Block()
    options = items[0]['options']
    assert all(q['options'] == options for q in items)
    y = choices(b, 0, 0, options, size) + 21
    slots = min(len(items), 5)
    step = WIDTH / slots
    for i, q in enumerate(items):
        x = step * (i % slots)
        if i and i % slots == 0:
            y += size * 1.6
        b.text(x, y, f"{q['id']}.", 'SB', 10.5, GREEN)
        left = 25 + tw(q['stem'], 'S', 9.5)
        assert step - left >= 30
        b.text(x+20, y, q['stem'], 'S', 9.5, GRAY)
        b.line(x+left, y+2, x+step-10, y+2, GRAY, .6)
    b.h = y + 6
    return b


def question_block(q, size, cloze):
    b = Block()
    b.text(0, size, f"{q['id']}.", 'SB', 10.8, GREEN)
    options = q['options']
    width, leading = WIDTH - 26, size * 1.34
    stem = blanks(q['stem'])
    if options == ['正确', '错误']:
        b.h = b.para(26, size, stem, 'R', size, leading, width - 118, FONT, 37)
        for i, option in enumerate(options):
            b.text(WIDTH-100+i*54, size, letter(i) + '. ' + option, 'S', 10.4, GRAY)
        return b
    if cloze:
        assert tw(stem, 'S', 9.5) < 48
        b.text(25, size, stem, 'S', 9.5, GRAY)
        b.h = choices(b, 76, 0, options, size)
        return b
    y = b.para(26, size, stem, 'R', size, leading, width, FONT, 37 if options else 83)
    if options:
        y = choices(b, 26, y+1, options, size)
    elif '___' not in stem:
        b.line(26, y+21, WIDTH, y+21, GRAY, .6)
        y += 24
    b.h = y
    return b


def answer_block(q, size):
    b = Block()
    b.text(0, size, f"{q['id']}.", 'SB', 10.5, WARM)
    answer = q['answer']
    if q['options']:
        answer = letter(q['options'].index(answer)) + '.  ' + answer
    source = f"U{q['unit']}   /   {q['sourceTitle']}   /   第 {q['page']} 页"
    sw = tw(source, 'S', 8.5)
    assert sw < WIDTH - 30
    side = tw(answer, 'RB', size) + sw < WIDTH - 44
    y = b.para(25, size, blanks(answer), 'RB', size, size*1.26, WIDTH-25, INK, 26)
    b.text(WIDTH, size if side else y+9, source, 'S', 8.5, GRAY, 'r')
    if not side:
        y += 12
    notes = size * .81
    y += b.para(25, y+notes+1, blanks(q['why']), 'S', notes, notes*1.4, WIDTH-25, GRAY, 26)
    b.h = y
    return b


def layout(paper, teacher, size, pages):
    """Balance page bottoms without splitting questions or separating a passage from its items."""
    heads, continuations, blocks = {}, {}, []
    for j, section in enumerate(paper['sections']):
        heads[j] = heading(section, j, teacher, size)
        continuations[j] = heading(section, j, teacher, size, continued=True)
        if not teacher and section['title'] == '补全对话':
            blocks.append((j, 0, dialogue_bank(section['items'], size)))
            continue
        for k, item in enumerate(section['items']):
            block = answer_block(item, size) if teacher else question_block(item, size, section['title'] == '完形填空')
            blocks.append((j, k, block))

    @cache
    def solve(page, start):
        if page > pages:
            return (0, []) if start == len(blocks) else None
        top = 151 if page == 1 else 81
        height = 0
        best = None
        stacked = []
        for i in range(start, len(blocks)):
            j, k, block = blocks[i]
            if k == 0 or i == start:
                h = (heads if k == 0 else continuations)[j]
                stacked.append((True, h))
                height += h.h
            height += block.h
            stacked.append((False, block))
            extra = 780 - top - height
            count = i + 1 - start
            if extra < count * (6 if teacher else 8):
                break
            split = i + 1 < len(blocks) and blocks[i+1][1] > 0
            if split and not teacher and paper['sections'][j]['passage']:
                continue
            tail = solve(page+1, i+1)
            if tail is None:
                continue
            # Avoid leaving a single question under a new section at a page edge.
            orphan = split and (k == 0 or k+2 == len(paper['sections'][j]['items']))
            penalty = tail[0] + extra**2 + (12000 if split else 0) + (40000 if orphan else 0)
            if best is None or penalty < best[0]:
                gap = min(extra/count, 29)
                best = penalty, [(top, gap, stacked.copy())] + tail[1]
        return best

    solution = solve(1, 0)
    if not solution:
        return None
    result = []
    for i, (y, gap, stack) in enumerate(solution[1]):
        b = header(paper, i+1, pages, teacher)
        for is_head, content in stack:
            b.add(content, y)
            y += content.h + (0 if is_head else gap)
        assert y <= 780.1
        result.append(b)
    return result


def render(paper, teacher):
    for count in (4, 6):
        for size in (13.5, 13, 12.5, 12, 11.6):
            result = layout(paper, teacher, size, count)
            if result:
                return result
    raise ValueError(f"Cannot fit paper {paper['number']} ({teacher=})")


def save(path, layouts, teacher):
    cv = Canvas(str(path), pagesize=A4, invariant=1, pageCompression=1)
    cv.setTitle('六上英语期末模拟 · 教辅原题 · ' + ('教师解析' if teacher else '学生卷'))
    cv.setAuthor('聪聪学习')
    for paper, pages in layouts:
        n = paper['number']-40
        key = f"paper-{n}"
        cv.bookmarkPage(key)
        cv.addOutlineEntry(f"第 {n} 卷  {paper['title']}", key)
        for page in pages:
            page.render(cv, 0)
            cv.showPage()
    cv.save()

    def normalized(s):
        return re.sub(r'[\s_＿]+', '', norm(s))
    with fitz.open(path) as doc:
        cursor = 0
        for paper, pages in layouts:
            text = normalized(''.join(doc[i].get_text() for i in range(cursor, cursor+len(pages))))
            assert '\ufffd' not in text and '\x00' not in text
            ink = int((WARM if teacher else GREEN)[1:], 16)
            serials = [int(span['text'][:-1])
                       for i in range(cursor, cursor+len(pages))
                       for block in doc[i].get_text('dict')['blocks'] if 'lines' in block
                       for line in block['lines'] for span in line['spans']
                       if span['color'] == ink and re.fullmatch(r'\d+\.', span['text'])]
            assert serials == list(range(1, 41)), (paper['number'], path.name, serials)
            for section in paper['sections']:
                if not teacher:
                    assert normalized(section['passage']) in text
                for q in section['items']:
                    check = [q['answer'], q['why'], q['sourceTitle']] if teacher else [q['stem'], *q['options']]
                    for target in check:
                        assert normalized(target) in text, (paper['number'], q['id'], path.name)
            cursor += len(pages)
        assert cursor == doc.page_count


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    if args.out.resolve().is_relative_to(Path(__file__).resolve().parents[1]):
        parser.error('Use a private output directory outside the checkout.')
    args.out.mkdir(parents=True, exist_ok=True)
    raw = args.input.read_text()
    papers = json.loads(raw)['papers']
    assert [p['number'] for p in papers] == list(range(41, 56))
    register_fonts(raw + json.dumps(papers, ensure_ascii=False) + Path(__file__).read_text())
    for p in papers:
        items = [q for section in p['sections'] for q in section['items']]
        assert [q['id'] for q in items] == list(range(1, 41))
        assert sum(q['points'] for q in items) == 100
        assert {q['unit'] for q in items} == set(range(1, 9))
    for teacher, label in ((False, 'student'), (True, 'answers')):
        layouts = [(p, render(p, teacher)) for p in papers]
        save(args.out / f"written-source-{label}.pdf", layouts, teacher)
        if not teacher:
            for p, pages in layouts:
                save(args.out / f"written-{p['number']}.pdf", [(p, pages)], False)
        print(f"{label}: {sum(len(pages) for p, pages in layouts)} verified A4 pages")


if __name__ == '__main__':
    main()
