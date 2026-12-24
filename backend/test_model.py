
import joblib
from pathlib import Path

MODEL_PATH = Path("ml/classifier_pipeline.joblib")

artifact = joblib.load(MODEL_PATH)

model = artifact["model"]
threshold = artifact["threshold"]

print("\n===== FocusTube Model Information =====")

print("Threshold:", threshold)
print("Model classes:", model.classes_)

print("\n===== Testing Predictions =====")

test_videos = [
    {
        "title": "Python Programming Tutorial for Beginners",
        "description": "Learn Python variables, loops, functions and programming fundamentals."
    },
    {
        "title": "My Morning Routine Vlog",
        "description": "Come spend a day with me and see my daily lifestyle."
    },
    {
        "title": "Machine Learning Explained",
        "description": "Understand supervised learning, regression and classification."
    }
]

for video in test_videos:

    text = video["title"] + " " + video["description"]

    probabilities = model.predict_proba([text])[0]

    educational_index = list(model.classes_).index(1)

    educational_probability = probabilities[educational_index]

    if educational_probability >= threshold:
        category = "Educational"
    else:
        category = "Entertainment"

    print("\nTitle:", video["title"])
    print("Educational probability:", round(float(educational_probability), 4))
    print("Prediction:", category)
