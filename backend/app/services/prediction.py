import joblib
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_PATH = BASE_DIR / "ml" / "classifier_pipeline.joblib"

artifact = joblib.load(MODEL_PATH)

model = artifact["model"]
# The training threshold favors recall and was too permissive for a feed that
# promises educational-only results. Keep the artifact value when stricter,
# otherwise require at least a 0.50 educational probability.
threshold = max(float(artifact["threshold"]), 0.5)

# Identify the correct class index
educational_index = list(model.classes_).index(1)


def predict_video(title: str, description: str):

    text = title + " " + description

    probabilities = model.predict_proba([text])[0]

    educational_probability = float(
        probabilities[educational_index]
    )

    if educational_probability >= threshold:
        category = "Educational"
    else:
        category = "Entertainment"

    return {
        "title": title,
        "category": category,
        "educational_probability": round(
            educational_probability, 4
        ),
        "threshold": threshold
    }

def predict_videos(videos: list):

    texts = [
        video["title"] + " " + video["description"]
        for video in videos
    ]

    all_probabilities = model.predict_proba(texts)

    results = []

    for video, probabilities in zip(videos, all_probabilities):

        educational_probability = float(
            probabilities[educational_index]
        )

        if educational_probability >= threshold:
            category = "Educational"
        else:
            category = "Entertainment"

        results.append({
            **video,
            "category": category,
            "educational_probability": round(
                educational_probability, 4
            )
        })

    return results
