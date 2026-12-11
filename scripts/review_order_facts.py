#!/usr/bin/env python3
"""Claude's review helper: compare lessons with their work order and run every Python figure.

For each *.lesson.yaml in FOLDER it prints: id, level, minutes; whether the hook equals the order's
"**Hook (exact):**"; whether each "**Predict N (exact):**" question text is present; every
question with its marked answer (to check facts by hand); the output of every python figure
(run isolated with -I); and the signals count (or TODO(owner)).

Usage (from the project root):
  python3 scripts/review_order_facts.py docs/work-orders/WO-13-m1-coding-round-basics.md <worktree>/content/dsa/m1-coding-round-basics
"""
import re, sys, yaml, glob, subprocess
order, folder = sys.argv[1], sys.argv[2]
t=open(order).read()
secs=re.split(r'^## Lesson \d+: `([^`]+)`.*$',t,flags=re.M)
spec={secs[i]:secs[i+1] for i in range(1,len(secs),2)}
for f in sorted(glob.glob(folder+'/*.lesson.yaml')):
    d=yaml.safe_load(open(f)); lid=d['id']; s=spec.get(lid,'')
    raw=open(f).read(); flat=' '.join(yaml.safe_dump(d,allow_unicode=True,width=10**6).split())
    print('=====',lid, d['level'], d['minutes'])
    h=re.search(r'\*\*Hook \(exact\):\*\* "(.*?)"(?: \(|\s*$)',s,re.M)
    if h: print('  hook', 'EXACT' if ' '.join(h.group(1).split())==' '.join(d['question'].split()) else 'DIFF:\n    want '+h.group(1)+'\n    got  '+d['question'])
    for q in re.findall(r'\*\*Predict \d \(exact\):\*\* "(.*?)" Choices',s):
        qq=' '.join(q.replace('\\"','"').split())
        print('  predict', 'found' if qq[:40] in flat else 'MISSING: '+qq[:70])
    preds=[]
    def walk(x):
        if isinstance(x,dict):
            if 'choices' in x and 'answer' in x: preds.append(x)
            for v in x.values(): walk(v)
        elif isinstance(x,list):
            for v in x: walk(v)
    walk(d)
    for p in preds:
        ch=p['choices']; a=p['answer']
        print('   Q:',str(p.get('prompt') or p.get('q') or p.get('question'))[:90],'| ans',a,'=',str(ch[a])[:60] if isinstance(a,int) and a<len(ch) else a)
    figs=[]
    def wf(x):
        if isinstance(x,dict):
            if x.get('lang')=='python' and 'code' in x: figs.append(x['code'])
            for v in x.values(): wf(v)
        elif isinstance(x,list):
            for v in x: wf(v)
    wf(d)
    for c in figs:
        r=subprocess.run([sys.executable,'-I','-c',c],capture_output=True,text=True,timeout=20)
        print('   RUN>', (r.stdout.strip() or r.stderr.strip()[-200:]).replace('\n',' | ')[:300])
    print('   signals', d['practice']['signals'] if not isinstance(d['practice']['signals'],list) else len(d['practice']['signals']))
