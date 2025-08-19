import { forwardRef, useState, useEffect } from 'react';
import type { VideoInfo } from '../types';
import './VideoPlayer.css';

interface VideoPlayerProps {
  originalVideo: VideoInfo | null;
  upscaledVideo: string | null;
  isUpscaling: boolean;
}

const VideoPlayer = forwardRef<HTMLVideoElement, VideoPlayerProps>(
  ({ originalVideo, upscaledVideo, isUpscaling }, ref) => {
    const [originalVideoUrl, setOriginalVideoUrl] = useState<string | null>(null);
    const [isOriginalLoading, setIsOriginalLoading] = useState(false);

    useEffect(() => {
      if (originalVideo) {
        setIsOriginalLoading(true);
        // In a real implementation, you'd get the video stream URL from the backend
        // For now, we'll use a placeholder
        setOriginalVideoUrl(null);
        setIsOriginalLoading(false);
      } else {
        setOriginalVideoUrl(null);
      }
    }, [originalVideo]);

    const formatDuration = (seconds: number): string => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const formatFileSize = (bytes: number): string => {
      if (bytes === 0) return '0 Bytes';
      const k = 1024;
      const sizes = ['Bytes', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
      <div className="player-container">
        <div className="video-section">
          <h3 className="section-title">
            🎬 Original Video
            {originalVideo && (
              <span className="resolution-info">
                ({originalVideo.resolution})
              </span>
            )}
          </h3>
          
          <div className="video-wrapper">
            {originalVideoUrl ? (
              <video
                ref={ref}
                src={originalVideoUrl}
                controls
                preload="metadata"
                className="video-element"
              />
            ) : originalVideo ? (
              <div className="placeholder">
                {isOriginalLoading ? 'Loading video...' : 'Video ready for upscaling'}
              </div>
            ) : (
              <div className="placeholder">
                Upload a video to get started
              </div>
            )}
          </div>

          {originalVideo && (
            <div className="video-info">
              <div><strong>Filename:</strong> {originalVideo.filename}</div>
              <div><strong>Duration:</strong> {formatDuration(originalVideo.duration)}</div>
              <div><strong>FPS:</strong> {originalVideo.fps.toFixed(2)}</div>
              <div><strong>Size:</strong> {formatFileSize(originalVideo.original_size)}</div>
              <div><strong>Status:</strong> {originalVideo.status}</div>
            </div>
          )}
        </div>

        <div className="video-section">
          <h3 className="section-title">
            🚀 Upscaled Video
            {upscaledVideo && (
              <span className="resolution-info">
                (4x upscaled)
              </span>
            )}
          </h3>
          
          <div className="video-wrapper">
            {upscaledVideo ? (
              <video
                src={upscaledVideo}
                controls
                preload="metadata"
                className="video-element"
              />
            ) : isUpscaling ? (
              <div className="loading-overlay">
                <div className="spinner"></div>
                Upscaling in progress...
              </div>
            ) : (
              <div className="placeholder">
                {originalVideo ? 'Click "Upscale Video" to start processing' : 'Upload a video first'}
              </div>
            )}
          </div>

          {upscaledVideo && (
            <div className="video-info">
              <div><strong>Status:</strong> ✅ Upscaling completed</div>
              <div><strong>Quality:</strong> 4x RealESRGAN upscaling</div>
              <div><strong>Processing:</strong> WebAssembly optimized</div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

VideoPlayer.displayName = 'VideoPlayer';

export default VideoPlayer;

