#!/usr/bin/env python3
"""Add paperback wrap PDFs to the Brantvale cover store.

Usage (run from the brantvale folder):
    python3 -I scripts/add_wraps.py path/to/Wrap_book_041.pdf path/to/Series_2_wrap_book_091.pdf ...

For each PDF it:
  - keeps a copy in covers/ (Wraps_book_NN.pdf or Series_2_wrap_book_NNN.pdf)
  - reads the index page (cover ids + genre lines)
  - cuts the front cover off each wrap and saves public/covers/{id}-pb.jpg (500x758)
  - adds a catalog entry to src/data/covers-catalog.js
Covers already in the catalog are skipped, so it is safe to re-run.
"""
import os, re, shutil, subprocess, sys, tempfile
from PIL import Image

ROOT = os.getcwd()
CATALOG = os.path.join(ROOT, 'src/data/covers-catalog.js')
OUT = os.path.join(ROOT, 'public/covers')
STORE = os.path.join(ROOT, 'covers')
FRONT_LEFT = 858          # x where the front cover starts on a 1651x1203 wrap
SIZE = (500, 758)

GENRES = [
    ('childrens', ["children", "kids", "picture book"]),
    ('youngadult', ["young adult", "ya ", "teen"]),
    ('christian', ["christian", "faith", "inspirational", "devotional", "bible"]),
    ('horror', ["horror", "ghost", "haunt"]),
    ('romance', ["romance", "romcom", "rom-com", "love story"]),
    ('scifi', ["sci-fi", "science fiction", "scifi", "space", "cyberpunk", "mecha", "dystopia", "post-apoc"]),
    ('fantasy', ["fantasy", "witch", "dragon", "fairy", "myth"]),
    ('thriller', ["thriller", "mystery", "crime", "spy", "suspense", "noir", "detective", "cozy", "heist"]),
    ('nonfiction', ["memoir", "cookbook", "business", "self-help", "journal", "non-fiction", "nonfiction",
                    "guide", "health", "fitness", "finance", "leadership", "productivity", "planner",
                    "wellness", "parenting", "how-to", "workbook", "essays", "biography"]),
]


def genre_of(label):
    low = ' ' + label.lower() + ' '
    for g, words in GENRES:
        if any(w in low for w in words):
            return g
    return 'other'


def js(s):
    return s.replace('\\', '\\\\').replace("'", "\\'")


def pretty(cid):
    base = re.sub(r'-\d+$', '', cid)
    return ' '.join(w.capitalize() for w in base.split('-'))


def parse_index(pdf):
    text = subprocess.run(['pdftotext', '-l', '1', pdf, '-'], capture_output=True, text=True).stdout
    head = text.splitlines()[0] if text else ''
    m = re.search(r'BOOK\s+(\d+)', head)
    series2 = 'SERIES 2' in head.upper()
    items, cur = [], None
    for line in text.splitlines()[1:]:
        mm = re.match(r'^\s*(\d+)\.\s+([a-z0-9-]+)\s*$', line)
        if mm:
            cur = {'id': mm.group(2), 'text': ''}
            items.append(cur)
        elif cur is not None and line.strip():
            cur['text'] = (cur['text'] + ' ' + line.strip()).strip()
    return (int(m.group(1)) if m else None), series2, items


def main(pdfs):
    cat = open(CATALOG).read()
    existing = set(re.findall(r"id: '([^']+)'", cat))
    blocks, added, skipped, problems = [], 0, 0, []
    for pdf in pdfs:
        num, series2, items = parse_index(pdf)
        if num is None or not items:
            problems.append(f'{os.path.basename(pdf)}: no index page found')
            continue
        name = f'Series_2_wrap_book_{num:03d}.pdf' if series2 else f'Wraps_book_{num}.pdf'
        dest = os.path.join(STORE, name)
        if os.path.abspath(pdf) != os.path.abspath(dest):
            shutil.copyfile(pdf, dest)
        tmp = tempfile.mkdtemp()
        subprocess.run(['pdfimages', '-j', '-f', '2', pdf, os.path.join(tmp, 'p')], check=True)
        imgs = sorted(os.listdir(tmp))
        if len(imgs) != len(items):
            problems.append(f'{name}: {len(items)} covers listed but {len(imgs)} pictures')
            continue
        entries = []
        for it, img in zip(items, imgs):
            cid = it['id'] + '-pb'
            if cid in existing:
                skipped += 1
                continue
            wrap = Image.open(os.path.join(tmp, img)).convert('RGB')
            W, H = wrap.size
            left = round(FRONT_LEFT * W / 1651)
            wrap.crop((left, 0, W, H)).resize(SIZE, Image.LANCZOS).save(
                os.path.join(OUT, cid + '.jpg'), quality=88)
            if ' — ' in it['text']:
                label, desc = it['text'].split(' — ', 1)
            else:
                label, desc = it['text'], ''
            label = label.strip()
            subject = label.split(' — ')[0] if ' — ' in label else label
            name_ = pretty(it['id'])
            title = f"{name_} — {label}" if label and name_.lower() not in label.lower() else (label or name_)
            if not desc:
                desc = f'{label} paperback wrap cover — back, spine and front, ready for 6x9 print.'
            entries.append({'id': cid, 'title': title, 'genre': genre_of(label + ' ' + subject),
                            'image': f'/covers/{cid}.jpg', 'desc': desc.strip()})
            existing.add(cid)
        if entries:
            label = f'Series 2 Paperback Wraps — Book {num}' if series2 else f'Paperback Wraps — Book {num}'
            b = f"  // ── {label} " + '─' * max(3, 74 - len(label)) + '\n'
            for e in entries:
                b += (f"  {{\n    id: '{e['id']}',\n    title: '{js(e['title'])}',\n"
                      f"    genre: '{e['genre']}',\n    type: 'paperback',\n"
                      f"    image: '{e['image']}',\n    desc: '{js(e['desc'])}',\n  }},\n")
            blocks.append(b)
            added += len(entries)
    if blocks:
        i = cat.rstrip().rfind('];')
        cat = cat[:i] + ''.join(blocks) + cat[i:]
        open(CATALOG, 'w').write(cat)
    print(f'added {added}, already there {skipped}')
    for p in problems:
        print('PROBLEM:', p)


if __name__ == '__main__':
    main(sys.argv[1:])
