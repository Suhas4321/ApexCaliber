"""Interview prep sets for a track: content/prep_sets/<track>.yaml. Read-only, cached per process."""
from functools import lru_cache

import yaml

from app.config import settings
from app.prep_schema import Entry, PrepFile, PrepSet, resolve


@lru_cache
def load_sets(track: str) -> PrepFile | None:
    """Return the validated prep sets file for a track, or None if none exists."""
    path = settings.content_dir / "prep_sets" / f"{track}.yaml"
    if not path.exists():
        return None
    return PrepFile.model_validate(yaml.safe_load(path.read_text()))


def _chain_entries(sets_by_id: dict[str, PrepSet], sid: str) -> dict[str, Entry]:
    s = sets_by_id[sid]
    entries = _chain_entries(sets_by_id, s.extends) if s.extends else {}
    for entry in s.adds:
        entries[entry.slug] = entry
    return entries


@lru_cache
def resolved(track: str) -> dict[str, list[Entry]]:
    """Each set's full ordered Entry list (everything it extends first)."""
    pf = load_sets(track)
    if pf is None:
        return {}
    sets_by_id = {s.id: s for s in pf.sets}
    out: dict[str, list[Entry]] = {}
    for s in pf.sets:
        entries = _chain_entries(sets_by_id, s.id)
        out[s.id] = [entries[slug] for slug in resolve(sets_by_id, s.id)]
    return out


def in_any_prep_set(track: str, slug: str) -> bool:
    """True when the problem is in one of the track's interview sets (lessons are then offered, not required)."""
    return any(e.slug == slug for entries in resolved(track).values() for e in entries)
