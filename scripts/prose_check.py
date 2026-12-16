"""Check lesson prose against the house style: short sentences, short paragraphs.

Usage (from the project root):
  backend/.venv/bin/python scripts/prose_check.py "content/networking/m7-*/*.lesson.yaml"

Checks the teaching text (idea, analogy, example, real_life.use) and, in a v3.1 lesson, the
scenario text (worked_scenario story and goal, practice_scenario story and task). Fails a lesson when:
  - the lesson's average is over 16 words per sentence (M0 averages about 14), or
  - any sentence is over 40 words, or
  - any paragraph has more than 3 sentences.
Sentences of 26-40 words are listed as warnings: fine for a list after a colon, otherwise split them.
Code spans count as one word each. Exit code 1 if any lesson fails.
"""
import glob
import re
import sys

import yaml

WARN_SENTENCE, MAX_SENTENCE, MAX_PARA, MAX_AVG = 25, 40, 3, 16.0


def texts(d):
    for key in ('idea', 'analogy', 'example'):
        t = (d.get(key) or {}).get('text')
        if t:
            yield key, t
    use = (d.get('real_life') or {}).get('use')
    if use:
        yield 'real_life', use
    worked, practice = d.get('worked_scenario') or {}, d.get('practice_scenario') or {}
    for key, block, field in (('worked.story', worked, 'story'), ('practice.story', practice, 'story')):
        t = (block.get(field) or {}).get('text')
        if t:
            yield key, t
    for key, t in (('worked.goal', worked.get('goal')), ('practice.task', practice.get('task'))):
        if t:
            yield key, t


def sentences(paragraph):
    flat = re.sub(r'`[^`]*`', 'CODE', paragraph.replace('\n', ' '))
    flat = re.sub(r'\b(e\.g|i\.e|vs|etc)\.', r'\1', flat)
    return [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z*`"(])', flat) if s.strip()]


def check(path):
    d = yaml.safe_load(open(path))
    problems, warnings, lengths = [], [], []
    for key, t in texts(d):
        for para in [p for p in t.split('\n\n') if p.strip() and not p.lstrip().startswith(('-', '|'))]:
            ss = sentences(para)
            if len(ss) > MAX_PARA:
                problems.append(f'{key}: paragraph has {len(ss)} sentences: "{para[:60]}..."')
            for s in ss:
                n = len(s.split())
                lengths.append(n)
                if n > MAX_SENTENCE:
                    problems.append(f'{key}: {n} words: "{s[:90]}..."')
                elif n > WARN_SENTENCE:
                    warnings.append(f'{key}: {n} words: "{s[:90]}..."')
    avg = sum(lengths) / len(lengths) if lengths else 0
    if avg > MAX_AVG:
        problems.insert(0, f'average {avg:.1f} words per sentence (max {MAX_AVG})')
    return d.get('id', path), avg, problems, warnings


if __name__ == '__main__':
    failed = 0
    for p in sorted(glob.glob(sys.argv[1])):
        lid, avg, problems, warnings = check(p)
        print(f"{'ok  ' if not problems else 'FAIL'} {lid:40} avg {avg:4.1f}")
        for pr in problems:
            print('     -', pr)
        for w in warnings:
            print('     warn', w)
        failed += bool(problems)
    sys.exit(1 if failed else 0)
