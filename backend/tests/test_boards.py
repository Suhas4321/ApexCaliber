"""Draw it yourself: the question files, saving a drawing, the first drawing, accounts and backup."""

from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
import yaml

from app.auth import LOCAL_USER_ID, optional_student
from app.config import settings
from app.curriculum_schema import DesignBoard
from app.db import SessionLocal
from app.main import app
from app.models import Lesson, StudentBoard
from app.services import backup_manager
from app.services.boards import load_boards, read_boards

URL = "/api/boards/search-box-ideas"
FILE = settings.content_dir / "sysdesign" / "boards" / "search-box-ideas.board.yaml"


def box(name: str, **more) -> dict:
    return {"id": name, "type": "rectangle", "x": 1.5, "y": 2, "points": [[0, 0]], **more}


@pytest.fixture
def student():
    user = str(uuid4())
    app.dependency_overrides[optional_student] = lambda: user
    yield user
    app.dependency_overrides.pop(optional_student, None)


# --- content ---

def test_every_board_belongs_to_a_real_lesson(client):
    with SessionLocal() as session:
        assert load_boards() and all(session.get(Lesson, b.lesson) for b in load_boards().values())


def test_search_board_gives_the_same_answer_as_its_lesson(client):
    board = load_boards()["search-box-ideas"]
    with SessionLocal() as session:
        lesson = session.get(Lesson, board.lesson).content
    answer = board.answer.model_dump(mode="json", by_alias=True, exclude_none=True)
    figure = lesson["visual"]["figure"]
    assert answer["parts"] == figure["parts"] and answer["links"] == figure["links"]
    assert answer["steps"][1:] == figure["steps"]
    assert board.say == lesson["deck"][0]["s45"]
    listed = [line[2:].replace("**", "") for line in lesson["real_life"]["use"].splitlines() if line.startswith("- ")]
    assert board.points == listed
    assert all(f"- {r}" in lesson["example"]["text"] for r in board.replies)


@pytest.mark.parametrize("change, message", [
    (lambda d: d["answer"]["steps"].pop(0), "whole design"),
    (lambda d: d["points"].pop(), "at least 8"),
    (lambda d: d.update(say="word " * 131), "131 words"),
    (lambda d: d["points"].__setitem__(1, d["points"][0]), "say the same"),
])
def test_broken_boards_are_refused(change, message):
    data = yaml.safe_load(FILE.read_text())
    change(data)
    with pytest.raises(ValueError, match=message):
        DesignBoard.model_validate(data)


def test_board_file_name_must_match_its_id(tmp_path):
    folder = tmp_path / "sysdesign" / "boards"
    folder.mkdir(parents=True)
    (folder / "other.board.yaml").write_text(FILE.read_text())
    with pytest.raises(ValueError, match="does not match the file name"):
        read_boards(tmp_path)


# --- API ---

def test_the_lesson_links_to_its_board(client):
    assert client.get("/api/lessons/sysdesign-m7-practice-big-system").json()["board"] == {"id": "search-box-ideas", "title": "Search box ideas"}
    assert client.get("/api/lessons/sysdesign-m1-cache").json()["board"] is None


def test_a_drawing_comes_back_as_it_was_saved(client, student):
    assert client.get(URL).json()["saved"] is None
    scene = [box("a", customData={"x": None}), {"id": "t", "type": "text", "text": "cache ಕ"}]
    assert client.put(URL, json={"scene": scene}).status_code == 200
    saved = client.get(URL).json()["saved"]
    assert saved["scene"] == scene and saved["first_scene"] is None and saved["opened_at"] is None


def test_the_first_drawing_is_kept_for_good(client, student):
    client.put(URL, json={"scene": [box("first")], "answered": True, "first_scene": [box("first")]})
    opened = client.get(URL).json()["saved"]["opened_at"]
    client.put(URL, json={"scene": [box("better")], "answered": True, "first_scene": [box("better")]})
    client.put(URL, json={"points": [4, 0, 4]})
    saved = client.get(URL).json()["saved"]
    assert [e["id"] for e in saved["first_scene"]] == ["first"] and [e["id"] for e in saved["scene"]] == ["better"]
    assert saved["points"] == [0, 4] and saved["opened_at"] == opened


def test_paper_round_opens_the_answer_without_a_drawing(client, student):
    client.put(URL, json={"answered": True})
    saved = client.get(URL).json()["saved"]
    assert saved["opened_at"] and saved["scene"] is None and saved["first_scene"] is None
    client.put(URL, json={"scene": [box("later")], "answered": True, "first_scene": [box("later")]})
    assert client.get(URL).json()["saved"]["first_scene"][0]["id"] == "later"


def test_list_shows_what_was_started_and_answered(client, student):
    def row():
        return next(b for b in client.get("/api/boards").json() if b["id"] == "search-box-ideas")
    assert (row()["started"], row()["answered"]) == (False, False)
    client.put(URL, json={"scene": [box("a")]})
    assert (row()["started"], row()["answered"]) == (True, False)
    client.put(URL, json={"answered": True})
    assert row()["answered"] is True


@pytest.mark.parametrize("body, status", [
    ({"scene": [box("a", type="image")]}, 422),
    ({"scene": [box("a", type="embeddable")]}, 422),
    ({"scene": ["text"]}, 422),
    ({"first_scene": [box("a", type="iframe")]}, 422),
    ({"points": [8]}, 422),
    ({"points": [-1]}, 422),
    ({"scene": [box("a", note="x" * 500_000)]}, 413),
])
def test_bad_saves_change_nothing(client, student, body, status):
    client.put(URL, json={"scene": [box("good")]})
    assert client.put(URL, json=body).status_code == status
    assert [e["id"] for e in client.get(URL).json()["saved"]["scene"]] == ["good"]


def test_accounts_are_apart_and_saving_needs_sign_in(client):
    alice, bob = str(uuid4()), str(uuid4())
    try:
        app.dependency_overrides[optional_student] = lambda: alice
        client.put(URL, json={"scene": [box("alice")]})
        app.dependency_overrides[optional_student] = lambda: bob
        assert client.get(URL).json()["saved"] is None
        app.dependency_overrides[optional_student] = lambda: None
        assert client.get(URL).json()["saved"] is None
        assert client.put(URL, json={"scene": []}).status_code == 401
    finally:
        app.dependency_overrides.pop(optional_student, None)
    assert client.get("/api/boards/nope").status_code == 404


def test_two_first_saves_at_once_both_succeed(client, student):
    with ThreadPoolExecutor(8) as pool:
        codes = list(pool.map(lambda i: client.put(URL, json={"scene": [box(f"n{i}")]}).status_code, range(8)))
    assert codes == [200] * 8


# --- backup ---

def test_backup_brings_drawings_back_and_old_backups_keep_them(client):
    with SessionLocal() as session:
        session.merge(StudentBoard(user_id=LOCAL_USER_ID, board_id="search-box-ideas", scene=[box("mine")], first_scene=[box("mine")], points=[2]))
        session.commit()
        data = backup_manager.export_user_data(session)
        try:
            row = session.get(StudentBoard, (LOCAL_USER_ID, "search-box-ideas"))
            row.scene, row.points = [box("lost")], []
            session.commit()
            backup_manager.import_user_data(session, data)
            session.expire_all()
            row = session.get(StudentBoard, (LOCAL_USER_ID, "search-box-ideas"))
            assert row.scene == [box("mine")] and row.first_scene == [box("mine")] and row.points == [2]

            old = {**data, "tables": {k: v for k, v in data["tables"].items() if k != "student_boards"}}
            backup_manager.import_user_data(session, old)
            session.expire_all()
            assert session.get(StudentBoard, (LOCAL_USER_ID, "search-box-ideas")).scene == [box("mine")]
        finally:
            session.delete(session.get(StudentBoard, (LOCAL_USER_ID, "search-box-ideas")))
            session.commit()
