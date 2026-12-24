import os

import requests
from dotenv import load_dotenv

load_dotenv()

YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")
YOUTUBE_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"
YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"


def search_youtube_page(query: str, max_results: int = 50, page_token: str | None = None):
    """Fetch a page of YouTube candidates and enrich them with playback and stats."""
    if not YOUTUBE_API_KEY:
        raise ValueError("YouTube API key is missing")

    params = {
        "part": "snippet",
        "q": query,
        "type": "video",
        "maxResults": max(1, min(max_results, 50)),
        "key": YOUTUBE_API_KEY,
    }
    if page_token:
        params["pageToken"] = page_token

    response = requests.get(YOUTUBE_SEARCH_URL, params=params, timeout=15)
    response.raise_for_status()
    data = response.json()

    candidates = []
    for item in data.get("items", []):
        video_id = item.get("id", {}).get("videoId")
        snippet = item.get("snippet", {})
        if not video_id:
            continue
        thumbnails = snippet.get("thumbnails", {})
        thumbnail = (
            thumbnails.get("maxres")
            or thumbnails.get("high")
            or thumbnails.get("medium")
            or thumbnails.get("default")
            or {}
        )
        candidates.append({
            "video_id": video_id,
            "title": snippet.get("title", ""),
            "description": snippet.get("description", ""),
            "channel_name": snippet.get("channelTitle", ""),
            "channel_id": snippet.get("channelId"),
            "thumbnail": thumbnail.get("url"),
            "published_at": snippet.get("publishedAt"),
        })

    details = get_video_details([video["video_id"] for video in candidates])
    videos = []
    for candidate in candidates:
        detail = details.get(candidate["video_id"])
        # Drop deleted, private, and non-embeddable videos before the UI can offer playback.
        if not detail or not detail["embeddable"]:
            continue
        candidate.update(detail)
        videos.append(candidate)

    return {"videos": videos, "next_page_token": data.get("nextPageToken")}


def search_youtube(query: str, max_results: int = 10):
    """Compatibility wrapper used by the direct search endpoint."""
    return search_youtube_page(query, max_results)["videos"]


def get_video_details(video_ids: list[str]):
    if not video_ids:
        return {}

    response = requests.get(
        YOUTUBE_VIDEOS_URL,
        params={
            "part": "statistics,contentDetails,status",
            "id": ",".join(video_ids),
            "key": YOUTUBE_API_KEY,
        },
        timeout=15,
    )
    response.raise_for_status()

    details = {}
    for item in response.json().get("items", []):
        stats = item.get("statistics", {})
        details[item["id"]] = {
            "view_count": int(stats.get("viewCount", 0)),
            "like_count": int(stats["likeCount"]) if "likeCount" in stats else None,
            "comment_count": int(stats["commentCount"]) if "commentCount" in stats else None,
            "duration": item.get("contentDetails", {}).get("duration"),
            "embeddable": item.get("status", {}).get("embeddable", False),
        }
    return details


def get_video_statistics(video_ids: list):
    """Kept for existing callers that only need statistics."""
    return {
        video_id: {
            key: value
            for key, value in detail.items()
            if key in {"view_count", "like_count", "comment_count"}
        }
        for video_id, detail in get_video_details(video_ids).items()
    }
