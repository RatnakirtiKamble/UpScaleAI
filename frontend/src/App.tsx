import { useState, useEffect, useRef } from 'react';
import VideoUploader from './components/VideoUploader';
import VideoPlayer from './components/VideoPlayer';
import UpscalerControls from './components/UpscalerControls';
import type { VideoInfo } from './types';
import { VideoUpscalerAPI } from './api/videoUpscalerAPI';
import { WebAssemblyUpscaler } from './utils/webAssemblyUpscaler';
import './App.css';

function App() {
  const [currentVideo, setCurrentVideo] = useState<VideoInfo | null>(null);
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [upscaledVideo, setUpscaledVideo] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>('Ready');
  const [wasmLoaded, setWasmLoaded] = useState(false);
  
  const upscalerRef = useRef<WebAssemblyUpscaler | null>(null);
  const videoElementRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Initialize WebAssembly upscaler
    const initWasm = async () => {
      try {
        setProcessingStatus('Loading WebAssembly module...');
        upscalerRef.current = new WebAssemblyUpscaler();
        await upscalerRef.current.initialize();
        setWasmLoaded(true);
        setProcessingStatus('WebAssembly module loaded successfully');
      } catch (error) {
        console.error('Failed to load WebAssembly module:', error);
        setProcessingStatus('Failed to load WebAssembly module');
      }
    };

    initWasm();
  }, []);

  const handleVideoUpload = async (video: VideoInfo) => {
    setCurrentVideo(video);
    setUpscaledVideo(null);
    setProcessingStatus(`Video uploaded: ${video.filename}`);
  };

  const handleUpscale = async () => {
    if (!currentVideo || !upscalerRef.current || !wasmLoaded) {
      setProcessingStatus('Cannot upscale: missing video or upscaler');
      return;
    }

    setIsUpscaling(true);
    setProcessingStatus('Starting video upscaling...');

    try {
      // Get video stream from backend
      const videoBlob = await VideoUpscalerAPI.streamVideo(currentVideo.id);
      const videoUrl = URL.createObjectURL(videoBlob);

      // Process video frames
      const upscaledBlob = await upscalerRef.current.upscaleVideo(videoUrl);
      const upscaledUrl = URL.createObjectURL(upscaledBlob);

      setUpscaledVideo(upscaledUrl);
      setProcessingStatus('Video upscaling completed successfully!');
    } catch (error) {
      console.error('Upscaling failed:', error);
      setProcessingStatus(`Upscaling failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsUpscaling(false);
    }
  };

  const handleDownload = () => {
    if (upscaledVideo) {
      const link = document.createElement('a');
      link.href = upscaledVideo;
      link.download = `upscaled_${currentVideo?.filename || 'video.mp4'}`;
      link.click();
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1 className="title">Video Upscaler</h1>
        <p className="subtitle">Real-time 4K video upscaling with WebAssembly</p>
      </header>

      <main className="main-content">
        <div className="left-panel">
          <VideoUploader onVideoUpload={handleVideoUpload} />
          {currentVideo && (
            <UpscalerControls
              onUpscale={handleUpscale}
              onDownload={handleDownload}
              isUpscaling={isUpscaling}
              canUpscale={wasmLoaded && !!currentVideo}
              canDownload={!!upscaledVideo}
            />
          )}
        </div>

        <div className="right-panel">
          <VideoPlayer
            originalVideo={currentVideo}
            upscaledVideo={upscaledVideo}
            isUpscaling={isUpscaling}
            ref={videoElementRef}
          />
        </div>
      </main>

      <div className="status-bar">
        <strong>Status:</strong> {processingStatus}
        {wasmLoaded && <span className="status-success">✓ WebAssembly Ready</span>}
        {!wasmLoaded && <span className="status-error">✗ WebAssembly Loading...</span>}
      </div>
    </div>
  );
}

export default App;

