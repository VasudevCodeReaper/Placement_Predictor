"""
Checks the model on students it has never seen, and saves the result for the website in docs/test.js.

python measure.py Job_Placement_Data.csv

The data is the "Job Placement Dataset" from Kaggle: 215 students, 172 of them were used for training.
"""
import json
import sys
from pathlib import Path

import pandas as pd
from sklearn.metrics import accuracy_score, precision_score, recall_score
from sklearn.model_selection import train_test_split

from app import model

data = pd.read_csv(sys.argv[1])
placed = (data.pop("status") == "Placed").astype(int)
students = pd.get_dummies(data, dtype=int)[model.feature_names_in_]

# the same split as in training, so these 43 are new to the model
_, new, _, truth = train_test_split(students, placed, test_size=0.2, random_state=42)
said = model.predict(new)
print(f"{len(new)} new students: right for {(said == truth).sum()}")
print(f"always answering 'placed' would be right for {truth.sum()}")
print(f"accuracy {accuracy_score(truth, said):.1%}, precision {precision_score(truth, said):.1%}, recall {recall_score(truth, said):.1%}")

chances = model.predict_proba(new)[:, 1].astype(float).round(3)
result = {"placed": sorted(chances[truth == 1].tolist()), "notPlaced": sorted(chances[truth == 0].tolist())}
text = "// Made by measure.py: the model's answer for 43 students it had never seen. Do not edit.\n"
Path(__file__).with_name("docs").joinpath("test.js").write_text(text + f"const TEST = {json.dumps(result)};\n")
