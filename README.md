# Placed or not?

Drag a student's marks and watch a trained model change its mind. **[Try it in your browser](https://vasudevcodereaper.github.io/Placement_Predictor/)**

<a href="https://vasudevcodereaper.github.io/Placement_Predictor/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/VasudevCodeReaper/Placement_Predictor/main/docs/img/page.png">
    <img src="docs/img/film.webp" alt="Dragging a mark moves all five curves and the chance of a placement">
  </picture>
</a>

Each curve is the model itself: its answer for every mark from 35 to 100. It runs right in the page, so there is no server to wait for and nothing you enter goes anywhere.

## How good is it?

Checked on 43 students it had never seen:

| What was checked | Result |
|---|---|
| Right answers | **36 of 43** (84%) |
| Always answering "placed" | 31 of 43 |
| Placed students it found | 29 of 31 |
| Not placed students it found | 7 of 12 |

It learned from only 172 students. That's why some curves dip: part of what it learned is noise. Take it as a look inside a model, not as advice.

## How it works

- **The model** is XGBoost: 300 small trees, tuned with a grid search on the [Job Placement Dataset](https://www.kaggle.com/datasets/ahsan81/job-placement-dataset).
- **The page** walks through those trees in a few lines of JavaScript and gives the same answers as Python. `export.py` writes the model for it, 31 KB in total.
- **The API** in `app.py` answers the same question for other programs.

## Run it

Open `docs/index.html`, that's all. For the API:

```bash
pip install -r requirements.txt
```

```bash
python app.py
```

```bash
curl -X POST http://127.0.0.1:5000/predict -H "Content-Type: application/json" -d '{"gender": "F", "ssc_percentage": 67, "ssc_board": "Central", "hsc_percentage": 66, "hsc_board": "Others", "hsc_subject": "Commerce", "degree_percentage": 66, "undergrad_degree": "Comm&Mgmt", "work_experience": "Yes", "emp_test_percentage": 72, "specialisation": "Mkt&Fin", "mba_percent": 62}'
```

`python -m pytest` runs the tests, and `python measure.py Job_Placement_Data.csv` repeats the check above.

MIT licence, made by [Vasudev Varshney](https://vasudevcodereaper.github.io).
