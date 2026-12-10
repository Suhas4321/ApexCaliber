"""Rotate single-line choice lists so correct answers are spread over positions 0, 1, 2.

Writers tend to put the right answer in the same slot. Run this once per module, then re-read
every explanation and reveal: none may refer to a choice by its position ("the second option").
Lists containing "both", "all of", "none of" or "neither" are left alone.

Usage (from the project root):
  python3 scripts/spread_answers.py "content/networking/m2-*/*.lesson.yaml"
"""
import sys, glob, re
BLOCK = re.compile(r"(?P<ind>[ ]*)choices:\n(?P<items>(?:(?P=ind)- .*\n)+)(?P=ind)answer: (?P<ans>\d)\n")
KEEP = re.compile(r"\b(both|all of|none of|neither)\b", re.I)
k = 0
for p in sorted(glob.glob(sys.argv[1])):
    s = open(p).read()
    def fix(m):
        global k
        items = m.group('items').rstrip('\n').split('\n'); ans = int(m.group('ans')); n = len(items)
        if any(KEEP.search(i) for i in items):
            return m.group(0)
        target = [0, 2, 1][k % 3] % n; k += 1
        shift = (target - ans) % n
        new = [items[(i - shift) % n] for i in range(n)]
        assert new[target] == items[ans]
        return f"{m.group('ind')}choices:\n" + '\n'.join(new) + f"\n{m.group('ind')}answer: {target}\n"
    s2 = BLOCK.sub(fix, s)
    k += 1  # shift the cycle per file, so lessons with 3 questions don't all get the same pattern
    if s2 != s: open(p, 'w').write(s2)
print("spread", k)
