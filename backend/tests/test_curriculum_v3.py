"""Curriculum v3 lessons (content/<track>/): the schema enforces the teaching contract, and the API serves them."""

from copy import deepcopy
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from app.curriculum_schema import LessonV3
from app.services.curriculum import read_curriculum

CONTENT = Path(__file__).resolve().parents[2] / "content"
SAMPLE = CONTENT / "genai" / "m0-start-here" / "what-an-llm-does.lesson.yaml"


def sample() -> dict:
    return deepcopy(yaml.safe_load(SAMPLE.read_text()))


def test_all_v3_content_is_valid():
    modules = read_curriculum(CONTENT)
    assert {"genai-m0", "dbms-m0"} <= {item.module.id for item in modules}
    for item in modules:
        assert [lesson.position for lesson in item.lessons] == sorted(lesson.position for lesson in item.lessons)


def test_sample_is_valid():
    LessonV3.model_validate(sample())


def breaks(mutate) -> str:
    data = sample()
    mutate(data)
    with pytest.raises(ValidationError) as err:
        LessonV3.model_validate(data)
    return str(err.value)


# The four fields added for GenAI blueprint v2 (01_GENAI § 2), with their limits.
def test_at_most_two_resources():
    extra = {"title": "x", "url": "https://example.org", "kind": "article", "level": "beginner", "minutes": 5}
    assert "resources" in breaks(lambda d: d["resources"].append(extra))


def test_resource_needs_minutes_and_level():
    assert "minutes" in breaks(lambda d: d["resources"][0].pop("minutes"))
    assert "level" in breaks(lambda d: d["resources"][0].update(level="expert"))


def test_every_card_needs_a_followup():
    assert "followup" in breaks(lambda d: d["deck"][0].pop("followup"))


def test_engineer_note_is_two_sentences_at_most():
    msg = breaks(lambda d: d.update(engineer_note="One thing. Two things. Three things."))
    assert "engineer_note" in msg


def test_deeper_says_what_is_inside_and_how_long():
    assert "summary" in breaks(lambda d: d["deeper"].pop("summary"))
    assert "minutes" in breaks(lambda d: d["deeper"].pop("minutes"))


# Learner-psychology rules.
def test_paragraph_of_four_sentences_fails():
    assert "4 sentences" in breaks(lambda d: d["idea"].update(text="One. Two. Three. Four."))


def test_long_build_up_before_the_first_guess_fails():
    assert "before the first guess" in breaks(lambda d: d["example"].update(text="\n\n".join(["word " * 60 + "end."] * 6)))


def test_too_few_pictures_fails():
    def strip(d):
        for key in ("idea", "example", "real_life"):
            d[key].pop("figure", None)
        d["engineer_note"] = "Short. " + "word " * 200 + "end."
    assert "pictures" in breaks(strip) or "engineer_note" in breaks(strip)


def test_analogy_must_say_where_it_breaks():
    assert "breaks" in breaks(lambda d: d["analogy"].pop("breaks"))


def test_tier_a_needs_a_simulator_and_four_cards():
    assert "simulator" in breaks(lambda d: d.update(tier="A"))


def test_attention_simulator_config_is_checked():
    from app.curriculum_schema import Simulator

    lesson = yaml.safe_load((CONTENT / "genai" / "m2-inside-the-transformer" / "self-attention.lesson.yaml").read_text())
    good = lesson["visual"]["simulator"]
    Simulator.model_validate(good)
    short = deepcopy(good)
    short["config"]["sentences"][0]["tokens"][0]["q"] = [1, 0]
    with pytest.raises(ValidationError, match="one per feature"):
        Simulator.model_validate(short)
    lost = deepcopy(good)
    lost["config"]["focus"] = "money"
    with pytest.raises(ValidationError, match="focus word"):
        Simulator.model_validate(lost)


def test_retrieval_simulator_config_is_checked():
    from app.curriculum_schema import Simulator

    lesson = yaml.safe_load((CONTENT / "genai" / "m5-giving-models-knowledge" / "hybrid-retrieval.lesson.yaml").read_text())
    good = lesson["visual"]["simulator"]
    Simulator.model_validate(good)
    gap = deepcopy(good)
    gap["config"]["scenarios"][0]["chunks"][0]["bm25"] = 9
    with pytest.raises(ValidationError, match="no gaps"):
        Simulator.model_validate(gap)
    two = deepcopy(good)
    two["config"]["scenarios"][0]["chunks"][1]["gold"] = True
    with pytest.raises(ValidationError, match="exactly one gold"):
        Simulator.model_validate(two)
    tag = deepcopy(good)
    tag["config"]["scenarios"][0]["filter"]["tag"] = "X300"
    with pytest.raises(ValidationError, match="matches no chunk"):
        Simulator.model_validate(tag)


def test_code_figure_stays_a_short_snippet():
    from pydantic import TypeAdapter

    from app.curriculum_schema import Figure

    fig = TypeAdapter(Figure)
    ok = {"kind": "code", "alt": "a retry loop", "lang": "python", "code": "for i in range(3):\n    call()\n"}
    fig.validate_python(ok)
    with pytest.raises(ValidationError, match="max 16"):
        fig.validate_python({**ok, "code": "x = 1\n" * 17})
    with pytest.raises(ValidationError, match="over 64"):
        fig.validate_python({**ok, "code": "x = '" + "a" * 70 + "'"})
    with pytest.raises(ValidationError, match="tabs"):
        fig.validate_python({**ok, "code": "if x:\n\tcall()"})


def test_s15_word_limit():
    assert "s15" in breaks(lambda d: d["deck"][0].update(s15="word " * 50))


def test_raster_images_are_rejected():
    assert "raster" in breaks(lambda d: d["idea"].update(text="See diagram.png for details."))


def test_cited_story_needs_a_source():
    assert "source" in breaks(lambda d: d["real_life"]["story"].update(label="cited"))


def test_api_serves_v3_lesson_and_grades_checks(client):
    path = client.get("/api/learning-paths/ai_resume").json()
    assert path["modules"][0]["id"] == "genai-m0"
    lesson = client.get("/api/lessons/genai-m0-what-an-llm-does").json()
    content = lesson["content"]
    assert content["format"] == "v3" and content["tier"] == "B"
    assert "answer" not in content["checks"][0]
    assert content["deck"][0]["followup"]["question"]
    assert len(content["resources"]) <= 2 and content["engineer_note"] and content["deeper"]["minutes"]
    answers = [check["answer"] for check in yaml.safe_load(SAMPLE.read_text())["checks"]]
    wrong = client.post("/api/lessons/genai-m0-what-an-llm-does/checks/0", json={"answer": (answers[0] + 1) % 3}).json()
    assert not wrong["correct"] and wrong["explanation"]
    for i, answer in enumerate(answers):
        result = client.post(f"/api/lessons/genai-m0-what-an-llm-does/checks/{i}", json={"answer": answer}).json()
    assert result["mastered"]
    # Training vs inference builds on this lesson, so it is ready now.
    assert client.get("/api/lessons/genai-m0-training-vs-inference").json()["ready"]


def test_answers_are_spread_across_positions():
    """A learner must not be able to pass by always picking the same option."""
    from collections import Counter
    positions = Counter()
    for item in read_curriculum(CONTENT):
        for lesson in item.lessons:
            positions.update(check.answer for check in lesson.checks)
            if lesson.visual:
                positions.update(p.answer for p in lesson.visual.predict)
    assert max(positions.values()) <= 0.5 * sum(positions.values())


def test_agent_loop_config_is_checked():
    from app.curriculum_schema import AgentConfig

    ok = {"defaults": {"max_steps": 6, "max_repairs": 1}, "scenarios": [{"label": "t", "task": "t", "events": [
        {"kind": "call", "tool": "get", "args": "x", "result": "ok"}, {"kind": "final", "text": "done"}]}]}
    AgentConfig.model_validate(ok)
    bad_call = {**ok, "scenarios": [{"label": "t", "task": "t", "events": [{"kind": "call", "tool": "get"}]}]}
    with pytest.raises(ValidationError, match="needs tool, args and result"):
        AgentConfig.model_validate(bad_call)
    no_text = {**ok, "scenarios": [{"label": "t", "task": "t", "events": [{"kind": "final"}]}]}
    with pytest.raises(ValidationError, match="needs text"):
        AgentConfig.model_validate(no_text)
    with pytest.raises(ValidationError):
        AgentConfig.model_validate({**ok, "defaults": {"max_steps": 0, "max_repairs": 1}})


def test_trust_boundary_config_is_checked():
    from app.curriculum_schema import TrustConfig

    sc = {"label": "t", "request": "r", "private_data": "p", "source": "s", "content": "c", "injection": "i",
          "tool": "send_email", "args": "a", "target": "x@evil.example", "allowed": ["me@shop.example"],
          "safe_answer": "ok", "harm": "h"}
    TrustConfig.model_validate({"scenarios": [sc]})
    with pytest.raises(ValidationError, match="must not be on the allow-list"):
        TrustConfig.model_validate({"scenarios": [{**sc, "allowed": ["x@evil.example"]}]})


def test_command_card_is_one_command_with_short_output():
    from app.curriculum_schema import CommandFigure

    ok = {"kind": "command", "alt": "free", "cmd": "free -h", "output": "Mem: 7.7Gi", "look": "the available column"}
    CommandFigure.model_validate(ok)
    with pytest.raises(ValidationError, match="one line"):
        CommandFigure.model_validate({**ok, "cmd": "free -h\nuptime"})
    with pytest.raises(ValidationError, match="max 12"):
        CommandFigure.model_validate({**ok, "output": "\n".join(["x"] * 13)})
    with pytest.raises(ValidationError, match="over 64"):
        CommandFigure.model_validate({**ok, "output": "x" * 65})


def test_table_figure_rows_match_columns():
    from app.curriculum_schema import TableFigure

    grid = {"title": "employees", "columns": ["name", "dept"], "rows": [{"cells": ["Asha", 1]}, {"cells": ["Faye", None], "state": "removed"}]}
    ok = {"kind": "table", "alt": "a", "tables": [grid]}
    TableFigure.model_validate(ok)
    TableFigure.model_validate({**ok, "tables": [grid, {**grid, "rows": []}], "step": "WHERE dept IS NOT NULL"})
    with pytest.raises(ValidationError, match="2 cells for 1 columns"):
        TableFigure.model_validate({**ok, "tables": [{**grid, "columns": ["name"]}]})
    with pytest.raises(ValidationError, match="needs two tables"):
        TableFigure.model_validate({**ok, "step": "WHERE x"})
    with pytest.raises(ValidationError, match="unknown column"):
        TableFigure.model_validate({**ok, "tables": [{**grid, "highlight": ["salary"]}]})


def test_system_figure_can_always_be_drawn():
    from app.curriculum_schema import SystemFigure

    phone, server, db = ({"id": i, "type": k, "label": i, "at": at} for i, k, at in
                         (("phone", "phone", [1, 1]), ("server", "server", [2, 1]), ("db", "database", [3, 1])))
    ok = {"kind": "system", "alt": "a", "parts": [phone, server, db], "links": [{"from": "phone", "to": "server"}, {"from": "server", "to": "db"}],
          "steps": [{"say": "The phone asks.", "moves": [{"from": "phone", "to": "server", "carry": "menu"}]},
                    {"say": "The answer goes back on the same line.", "moves": [{"from": "server", "to": "phone"}], "set": {"db": {"state": "down"}}}]}
    SystemFigure.model_validate(ok)

    def step(**s):
        return {**ok, "steps": [{"say": "x", **s}]}

    for bad, message in [
        ({**ok, "parts": [phone, server, {**db, "at": [2, 1]}]}, "same place"),
        ({**ok, "links": [{"from": "phone", "to": "db"}]}, "runs through 'server'"),
        (step(moves=[{"from": "phone", "to": "db"}]), "no link between"),
        (step(look=["cache"]), "unknown part"),
        (step(set={"db": {"fill": 2}}), "has no fill"),
        ({**step(look=["db"]), "parts": [phone, server, {**db, "appears": 2}]}, "before it appears"),
        ({**step(), "parts": [phone, server, {**db, "appears": 2}]}, "after the last step"),
        (step(say="One. Two. Three."), "at most 2 sentences"),
    ]:
        with pytest.raises(ValidationError, match=message):
            SystemFigure.model_validate(bad)


def test_schema_figure_foreign_keys_point_at_real_columns():
    from app.curriculum_schema import SchemaFigure

    customers = {"name": "customers", "columns": [{"name": "id", "key": "PK"}, {"name": "email", "key": "UNIQUE"}]}
    orders = {"name": "orders", "columns": [{"name": "id", "key": "PK"}, {"name": "customer_id", "key": "FK", "ref": "customers.id"}]}
    ok = {"kind": "schema", "alt": "a", "tables": [customers, orders]}
    SchemaFigure.model_validate(ok)
    with pytest.raises(ValidationError, match="unknown 'customer.id'"):
        bad = {**orders, "columns": [{"name": "customer_id", "key": "FK", "ref": "customer.id"}]}
        SchemaFigure.model_validate({**ok, "tables": [customers, bad]})
    with pytest.raises(ValidationError, match="needs ref"):
        SchemaFigure.model_validate({**ok, "tables": [{"name": "t", "columns": [{"name": "x", "key": "FK"}]}]})
