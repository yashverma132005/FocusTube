
from fastapi import APIRouter, HTTPException, Query
import requests

from app.services.youtube import search_youtube
from app.services.prediction import predict_videos

router = APIRouter()


@router.get("/youtube/search")
def search_and_classify(
    query: str = Query(min_length=1, max_length=200),
    max_results: int = Query(default=10, ge=1, le=50)
):

    try:
        # Step 1: Fetch videos from YouTube
        videos = search_youtube(
            query=query,
            max_results=max_results
        )

        # Step 2: Classify videos using our ML model
        classified_videos = predict_videos(videos)

        # Step 3: Count categories
        educational_count = sum(
            1 for video in classified_videos
            if video["category"] == "Educational"
        )

        entertainment_count = (
            len(classified_videos) - educational_count
        )

        return {
            "query": query,
            "total_videos": len(classified_videos),
            "educational_count": educational_count,
            "entertainment_count": entertainment_count,
            "results": classified_videos
        }

    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve videos from YouTube"
        )
