"""
Video Upscaler Backend Server

A FastAPI server that provides video streaming and management capabilities
for the client-side upscaling system.
"""

import os
import uuid
import asyncio
from pathlib import Path
from typing import List, Optional
from datetime import datetime

import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Configuration
VIDEO_UPLOAD_DIR = Path("uploads")
VIDEO_PROCESSING_DIR = Path("processed")
ALLOWED_VIDEO_TYPES = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
MAX_VIDEO_SIZE = 500 * 1024 * 1024  # 500MB

# Ensure directories exist
VIDEO_UPLOAD_DIR.mkdir(exist_ok=True)
VIDEO_PROCESSING_DIR.mkdir(exist_ok=True)

app = FastAPI(
    title="Video Upscaler Backend",
    description="Backend server for video streaming and management",
    version="1.0.0"
)

# CORS middleware for client communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Data models
class VideoInfo(BaseModel):
    id: str
    filename: str
    original_size: int
    compressed_size: int
    duration: float
    resolution: str
    fps: float
    upload_time: datetime
    status: str

class VideoUploadResponse(BaseModel):
    message: str
    video_id: str
    status: str

# In-memory storage for video metadata (in production, use a database)
videos_db = {}

@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "message": "Video Upscaler Backend API",
        "version": "1.0.0",
        "endpoints": {
            "videos": "/api/videos",
            "upload": "/api/videos/upload",
            "stream": "/api/videos/{id}/stream",
            "info": "/api/videos/{id}/info"
        }
    }

@app.get("/api/videos", response_model=List[VideoInfo])
async def list_videos():
    """List all available videos"""
    return list(videos_db.values())

@app.post("/api/videos/upload", response_model=VideoUploadResponse)
async def upload_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """Upload and compress a video file"""
    
    # Validate file type
    file_ext = Path(file.filename).suffix.lower()
    if file_ext not in ALLOWED_VIDEO_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported video format. Allowed: {', '.join(ALLOWED_VIDEO_TYPES)}"
        )
    
    # Generate unique ID
    video_id = str(uuid.uuid4())
    upload_path = VIDEO_UPLOAD_DIR / f"{video_id}{file_ext}"
    
    try:
        # Save uploaded file
        with open(upload_path, "wb") as buffer:
            content = await file.read()
            if len(content) > MAX_VIDEO_SIZE:
                raise HTTPException(status_code=413, detail="File too large")
            buffer.write(content)
        
        # Get video information
        cap = cv2.VideoCapture(str(upload_path))
        if not cap.isOpened():
            raise HTTPException(status_code=400, detail="Invalid video file")
        
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        duration = frame_count / fps if fps > 0 else 0
        
        cap.release()
        
        # Create video info
        video_info = VideoInfo(
            id=video_id,
            filename=file.filename,
            original_size=len(content),
            compressed_size=len(content),  # Will be updated after compression
            duration=duration,
            resolution=f"{width}x{height}",
            fps=fps,
            upload_time=datetime.now(),
            status="uploaded"
        )
        
        videos_db[video_id] = video_info
        
        # Start background compression task
        background_tasks.add_task(compress_video, video_id, upload_path)
        
        return VideoUploadResponse(
            message="Video uploaded successfully",
            video_id=video_id,
            status="processing"
        )
        
    except Exception as e:
        # Cleanup on error
        if upload_path.exists():
            upload_path.unlink()
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/videos/{video_id}/stream")
async def stream_video(video_id: str):
    """Stream a compressed video file"""
    if video_id not in videos_db:
        raise HTTPException(status_code=404, detail="Video not found")
    
    video_info = videos_db[video_id]
    if video_info.status != "ready":
        raise HTTPException(status_code=400, detail="Video not ready for streaming")
    
    # Find the compressed video file
    compressed_path = None
    for ext in ALLOWED_VIDEO_TYPES:
        potential_path = VIDEO_PROCESSING_DIR / f"{video_id}{ext}"
        if potential_path.exists():
            compressed_path = potential_path
            break
    
    if not compressed_path:
        raise HTTPException(status_code=404, detail="Compressed video not found")
    
    return FileResponse(
        path=compressed_path,
        media_type="video/mp4",
        filename=f"compressed_{video_info.filename}"
    )

@app.get("/api/videos/{video_id}/info", response_model=VideoInfo)
async def get_video_info(video_id: str):
    """Get detailed information about a video"""
    if video_id not in videos_db:
        raise HTTPException(status_code=404, detail="Video not found")
    return videos_db[video_id]

@app.delete("/api/videos/{video_id}")
async def delete_video(video_id: str):
    """Delete a video and its files"""
    if video_id not in videos_db:
        raise HTTPException(status_code=404, detail="Video not found")
    
    # Remove files
    for ext in ALLOWED_VIDEO_TYPES:
        upload_path = VIDEO_UPLOAD_DIR / f"{video_id}{ext}"
        compressed_path = VIDEO_PROCESSING_DIR / f"{video_id}{ext}"
        
        if upload_path.exists():
            upload_path.unlink()
        if compressed_path.exists():
            compressed_path.unlink()
    
    # Remove from database
    del videos_db[video_id]
    
    return {"message": "Video deleted successfully"}

async def compress_video(video_id: str, input_path: Path):
    """Compress video in background for efficient streaming"""
    try:
        videos_db[video_id].status = "compressing"
        
        output_path = VIDEO_PROCESSING_DIR / f"{video_id}.mp4"
        
        # Use FFmpeg for compression (you can adjust parameters for quality/size balance)
        import subprocess
        
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-c:v", "libx264",  # H.264 codec
            "-preset", "fast",   # Fast encoding
            "-crf", "28",        # Constant Rate Factor (lower = better quality, higher = smaller size)
            "-c:a", "aac",       # Audio codec
            "-b:a", "128k",      # Audio bitrate
            "-movflags", "+faststart",  # Optimize for streaming
            "-y",                # Overwrite output
            str(output_path)
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True)
        
        if result.returncode == 0:
            # Update video info
            compressed_size = output_path.stat().st_size
            videos_db[video_id].compressed_size = compressed_size
            videos_db[video_id].status = "ready"
        else:
            videos_db[video_id].status = "error"
            print(f"Compression failed for {video_id}: {result.stderr}")
            
    except Exception as e:
        videos_db[video_id].status = "error"
        print(f"Error compressing video {video_id}: {e}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )

