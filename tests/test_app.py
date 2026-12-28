import json
import random
import re
from pathlib import Path

import pandas as pd
import pytest

from app import CHOICES, PERCENTAGES, app, as_row, model
from export import export

DOCS = Path(__file__).parent.parent/"docs"
STUDENT = {
    "gender": "M", "ssc_percentage": 60, "ssc_board": "Central",
    "hsc_percentage": 70, "hsc_board": "Others", "hsc_subject": "Commerce",
    "degree_percentage": 65, "undergrad_degree": "Comm&Mgmt", "work_experience": "No",
    "emp_test_percentage": 71, "specialisation": "Mkt&Fin", "mba_percent": 64,
}


@pytest.fixture
def client():
    return app.test_client()


def test_every_answer_reaches_the_right_column():
    row = as_row({**STUDENT, "work_experience": "Yes", "hsc_subject": "Science", "specialisation": "Mkt&HR"}).iloc[0]
    assert list(row.index) == list(model.feature_names_in_)
    assert row["gender_M"] == 1 and row["work_experience_Yes"] == 1 and row["specialisation_Mkt&HR"] == 1
    assert row["hsc_subject_Science"] == 1 and row["hsc_subject_Commerce"] == 0
    assert row["ssc_board_Others"] == 0 and row["hsc_board_Others"] == 1


def test_the_choices_matter(client):
    # they used to be ignored: any choice gave the same answer
    without = client.post("/predict", json=STUDENT).get_json()
    having = client.post("/predict", json={**STUDENT, "work_experience": "Yes"}).get_json()
    assert having["chance"] > without["chance"] + 0.1


def test_wrong_input_is_refused(client):
    for wrong in ({"mba_percent": 101}, {"mba_percent": "nan"}, {"mba_percent": None}, {"gender": "X"}):
        assert client.post("/predict", json={**STUDENT, **wrong}).status_code == 400
    missing = client.post("/predict", json={"gender": "M"})
    assert missing.status_code == 400 and "ssc_percentage is missing" in missing.get_json()["error"]
    assert client.post("/predict", data="hello").status_code == 400


def test_the_page_has_all_its_files(client):
    page = client.get("/").get_data(as_text=True)
    style = (DOCS/"style.css").read_text()
    files = re.findall(r'(?:src|href)="([\w./-]+\.\w+)"', page) + re.findall(r"url\((fonts/[\w.-]+)\)", style)
    assert "model.js" in files and "fonts/bricolage-grotesque.woff2" in files
    for file in files:
        assert client.get(f"/{file}").status_code == 200, file


def test_the_page_uses_this_model():
    exported = json.loads((DOCS/"model.js").read_text().split("const MODEL = ")[1].rstrip(";\n"))
    assert exported == json.loads(json.dumps(export(model))), "run python export.py"


def test_the_model_never_looks_at_the_degree_type():
    # the page doesn't ask for it, so a new model that uses it needs a new page
    random.seed(1)
    students = [{
        **{name: random.randint(40, 95) for name in PERCENTAGES},
        **{name: random.choice(options) for name, options in CHOICES.items()},
    } for _ in range(200)]
    answers = [
        model.predict_proba(pd.concat([as_row({**student, "undergrad_degree": degree}) for student in students]))[:, 1].tolist()
        for degree in CHOICES["undergrad_degree"]
    ]
    assert answers[0] == answers[1] == answers[2]
