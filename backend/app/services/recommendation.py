import math
def recommend_videos(videos: list, limit: int = 10):

    # Keep only educational videos
    educational_videos = [
        video for video in videos
        if video["category"] == "Educational"
    ]

    if not educational_videos:
        return []

    # Find maximum views and likes
    max_views = max(
        video.get("view_count", 0)
        for video in educational_videos
    )

    max_likes = max(
        (video.get("like_count") or 0)
        for video in educational_videos
    )

    # Calculate popularity score
    for video in educational_videos:

        views = video.get("view_count", 0)
        likes = video.get("like_count") or 0

        view_score = (
            math.log1p(views) / math.log1p(max_views)
            if max_views > 0 else 0
        )

        like_score = (
            math.log1p(likes) / math.log1p(max_likes)
            if max_likes > 0 else 0
        )

        popularity_score = (
            0.6 * view_score +
            0.4 * like_score
        )

        video["popularity_score"] = round(
            popularity_score, 4
        )

    # Sort by popularity, highest first
    educational_videos.sort(
        key=lambda video: video["popularity_score"],
        reverse=True
    )

    return educational_videos[:limit]
