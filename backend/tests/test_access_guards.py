"""Guards from the PR #1 review: archived worlds stay hidden on every route, safe redirects, backup ownership."""
import json
from pathlib import Path

import pytest
from fastapi import HTTPException

from app.routers.backup import require_backup_owner
from app.routers.local_auth import _safe_next_path

CURRICULUM = json.loads((Path(__file__).resolve().parents[2] / "content" / "curriculum.json").read_text())
ARCHIVED = [w for w in CURRICULUM["worlds"] if w.get("status") == "archived"]
ARCHIVED_SLUGS = {q["slug"] for w in ARCHIVED for q in w["questions"]}


def test_archived_questions_are_hidden_on_every_route_for_non_owners(client):
    slug = sorted(ARCHIVED_SLUGS)[0]
    assert client.get(f"/api/questions/{slug}/demo-trace").status_code == 404
    assert client.put(f"/api/questions/{slug}/draft", json={"target": "main", "code": "x"}).status_code == 404
    assert client.post(f"/api/questions/{slug}/ask-coach", json={"mode": "hint"}).status_code == 404
    assert client.get(f"/api/worlds/{ARCHIVED[0]['id']}/cheatsheet").status_code == 404


def test_neighbours_and_totals_skip_archived_questions(client):
    worlds = sorted(CURRICULUM["worlds"], key=lambda w: w["id"])
    ordered = [(q["slug"], w.get("status") == "archived") for w in worlds for q in w["questions"]]
    # Visible questions sitting next to an archived one in curriculum order.
    edges = {ordered[i][0] for i in range(len(ordered)) if not ordered[i][1]
             and any(0 <= j < len(ordered) and ordered[j][1] for j in (i - 1, i + 1))}
    assert edges
    for slug in edges:
        q = client.get(f"/api/questions/{slug}").json()
        assert q["prev_slug"] not in ARCHIVED_SLUGS and q["next_slug"] not in ARCHIVED_SLUGS, slug
    summary = client.get("/api/learning-paths/summary").json()
    assert summary["total_challenges"] == len(ordered) - len(ARCHIVED_SLUGS)


@pytest.mark.parametrize("raw", ["/\\evil.example", "/\\/evil.example", "//evil.example", "https://evil.example", "/ok\r\nx"])
def test_unsafe_next_paths_fall_back_home(raw):
    assert _safe_next_path(raw) == "/app"


def test_safe_next_path_keeps_local_paths():
    assert _safe_next_path("/tracks/os_concurrency?x=1") == "/tracks/os_concurrency?x=1"


def test_only_the_first_local_account_may_use_the_backup():
    assert require_backup_owner("local") == "local"
    with pytest.raises(HTTPException) as err:
        require_backup_owner("local_0123456789abcdef")
    assert err.value.status_code == 403
