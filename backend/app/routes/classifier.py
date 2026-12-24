from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.services.prediction import (
    predict_video,
    predict_videos
)

router = APIRouter()


class VideoRequest(BaseModel):
    title: str
    description: str


class BatchVideoRequest(BaseModel):
    videos: list[VideoRequest] = Field(
        min_length=1,
        max_length=100
    )


@router.post("/classify")
def classify_video(video: VideoRequest):

    return predict_video(
        video.title,
        video.description
    )


@router.post("/classify/batch")
def classify_videos(request: BatchVideoRequest):

    results = predict_videos(request.videos)

    educational_count = sum(
        1 for result in results
        if result["category"] == "Educational"
    )

    entertainment_count = len(results) - educational_count

    return {
        "total_videos": len(results),
        "educational_count": educational_count,
        "entertainment_count": entertainment_count,
        "results": results
    }
