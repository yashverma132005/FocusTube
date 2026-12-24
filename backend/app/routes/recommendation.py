import requests
from fastapi import APIRouter, HTTPException, Query

from app.services.prediction import predict_videos
from app.services.recommendation import recommend_videos
from app.services.youtube import search_youtube_page

router = APIRouter()


@router.get("/recommendations")
def get_recommendations(
    query: str = Query(default="educational science math history programming tutorial", min_length=1, max_length=200),
    max_results: int = Query(default=50, ge=1, le=50),
    limit: int = Query(default=12, ge=1, le=12),
    offset: int = Query(default=0, ge=0, le=300),
):
    """Search, classify, then rank only educational and embeddable candidates."""
    candidates = []
    seen_ids = set()
    next_page_token = None
    pages_scanned = 0
    target_count = offset + limit + 1
    educational_count = 0
    # Keep the endpoint bounded while searching further when a page has too few passes.
    max_pages = 3

    try:
        while educational_count < target_count and pages_scanned < max_pages:
            page = search_youtube_page(query, max_results, next_page_token)
            pages_scanned += 1
            for video in page["videos"]:
                if video["video_id"] not in seen_ids:
                    seen_ids.add(video["video_id"])
                    candidates.append(video)

            classified = predict_videos(candidates) if candidates else []
            educational = [video for video in classified if video["category"] == "Educational"]
            educational_count = len(educational)

            next_page_token = page["next_page_token"]
            if educational_count >= target_count or not next_page_token:
                break

        classified = predict_videos(candidates) if candidates else []
        educational = [video for video in classified if video["category"] == "Educational"]
        ranked_videos = recommend_videos(educational, limit=len(educational))
    except ValueError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except requests.RequestException as error:
        raise HTTPException(status_code=502, detail="Unable to retrieve videos from YouTube") from error

    return {
        "query": query,
        "videos_analyzed": len(candidates),
        "recommendations_count": len(ranked_videos),
        "recommendations": ranked_videos[offset:offset + limit],
        "has_more": len(ranked_videos) > offset + limit or bool(next_page_token),
        "message": None if len(ranked_videos[offset:offset + limit]) == limit else "YouTube returned fewer qualifying videos than requested.",
    }
