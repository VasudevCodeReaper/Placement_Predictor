"""
Writes the trained model into docs/model.js, so that the website can run it in the browser.

python export.py
"""
import json
from pathlib import Path

import joblib

HERE = Path(__file__).parent


def nested(tree, i=0):
    """A leaf becomes a number, a split becomes [column, limit, if smaller, if not]."""
    left, right = tree["left_children"][i], tree["right_children"][i]
    if left == -1:
        return tree["split_conditions"][i]
    return [tree["split_indices"][i], tree["split_conditions"][i], nested(tree, left), nested(tree, right)]


def export(model):
    learner = json.loads(model.get_booster().save_raw("json"))["learner"]
    return {
        "columns": list(model.feature_names_in_),
        "start": float(learner["learner_model_param"]["base_score"].strip("[]")),
        "trees": [nested(tree) for tree in learner["gradient_booster"]["model"]["trees"]],
    }


if __name__ == "__main__":
    exported = export(joblib.load(HERE/"model_xgb.pkl"))
    text = "// Made by export.py from model_xgb.pkl. Do not edit.\nconst MODEL = " + json.dumps(exported, separators=(",", ":")) + ";\n"
    (HERE/"docs"/"model.js").write_text(text)
    print(f"{len(exported['trees'])} trees, {len(text)//1024} KB")
