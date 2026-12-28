"""
Shows the page in docs/ and answers the same question as an API.

python app.py, then open http://127.0.0.1:5000
"""
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request

HERE = Path(__file__).parent

PERCENTAGES = ["ssc_percentage", "hsc_percentage", "degree_percentage", "emp_test_percentage", "mba_percent"]
CHOICES = {
    "gender": ["F", "M"],
    "ssc_board": ["Central", "Others"],
    "hsc_board": ["Central", "Others"],
    "hsc_subject": ["Arts", "Commerce", "Science"],
    "undergrad_degree": ["Comm&Mgmt", "Others", "Sci&Tech"],
    "work_experience": ["No", "Yes"],
    "specialisation": ["Mkt&Fin", "Mkt&HR"],
}

app = Flask(__name__, static_folder="docs", static_url_path="")
model = joblib.load(HERE/"model_xgb.pkl")


def as_row(student):
    """
    Turns one student into the 14 numbers the model was trained on.

    Every option has its own column with a 0 or a 1. The first option of each list has none:
    it is what's left when all the others are 0.
    """
    row = {}
    for name in PERCENTAGES:
        row[name] = float(student[name])
        if not 0 <= row[name] <= 100:
            raise ValueError(f"{name} must be between 0 and 100")

    for name, options in CHOICES.items():
        if student[name] not in options:
            raise ValueError(f"{name} must be one of: {', '.join(options)}")
        for option in options[1:]:
            row[f"{name}_{option}"] = int(student[name] == option)

    # picking the columns by name fails loudly if one is missing
    return pd.DataFrame([row])[model.feature_names_in_]


@app.get("/")
def page():
    return app.send_static_file("index.html")


@app.post("/predict")
def predict():
    student = request.get_json(silent=True)
    if not isinstance(student, dict):
        return jsonify(error="send the student as JSON"), 400
    try:
        chance = float(model.predict_proba(as_row(student))[0, 1])
    except KeyError as missing:
        return jsonify(error=f"{missing.args[0]} is missing"), 400
    except (TypeError, ValueError) as wrong:
        return jsonify(error=str(wrong)), 400
    return jsonify(placed=chance >= 0.5, chance=round(chance, 4))


if __name__ == "__main__":
    app.run()
