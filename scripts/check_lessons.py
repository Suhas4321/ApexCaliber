"""Validate some v3 lesson files on their own (faster than validate_curriculum.py while writing).

Usage (from the project root):
  backend/.venv/bin/python scripts/check_lessons.py "content/networking/m2-*/*.lesson.yaml"
Run scripts/validate_curriculum.py before committing: it also checks prerequisites and modules.
"""
import sys, glob, yaml
sys.path.insert(0, 'backend')
from app.curriculum_schema import LessonV3
for p in sorted(glob.glob(sys.argv[1])):
    try:
        l = LessonV3.model_validate(yaml.safe_load(open(p)))
        print(f"ok  {l.id:40} {l.tier}")
    except Exception as e:
        print("FAIL", p, str(e).split('\n')[1:3])
