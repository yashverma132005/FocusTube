
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes.classifier import router as classifier_router
from app.routes.youtube import router as youtube_router
from app.routes.recommendation import router as recommendation_router
from app.routes.auth import router as auth_router

app = FastAPI(
    title="FocusTube API",
    description="Educational Video Classification API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.getenv("FRONTEND_ORIGIN", "http://localhost:5173"),
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to FocusTube API!",
        "status": "running"
    }


@app.get("/api")
def api_home():
    return {
        "message": "Welcome to FocusTube API!",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


@app.get("/api/health")
def api_health_check():
    return {
        "status": "healthy"
    }


app.include_router(classifier_router)
app.include_router(youtube_router)
app.include_router(recommendation_router)
app.include_router(auth_router)
app.include_router(classifier_router, prefix="/api")
app.include_router(youtube_router, prefix="/api")
app.include_router(recommendation_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
