from app.services.youtube import search_youtube

videos = search_youtube(
    query="Python programming tutorial",
    max_results=5
)

print("\n===== FocusTube YouTube Search =====")

for video in videos:

    print("\nTitle:", video["title"])
    print("Channel:", video["channel_name"])
    print("Video ID:", video["video_id"])
    print("Description:", video["description"][:150])
    print("Thumbnail:", video["thumbnail"])
