import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import type { VideoInfo } from '../types';
import VideoUpscalerAPI from '../api/videoUpscalerAPI';
import './VideoUploader.css';

interface VideoUploaderProps {
  onVideoUpload: (video: VideoInfo) => void;
}

const VideoUploader: React.FC<VideoUploaderProps> = ({ onVideoUpload }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    setUploadedFile(file);
    setIsUploading(true);
    setUploadProgress(0);
    setUploadStatus('Starting upload...');

    try {
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      // Upload video to backend
      const videoInfo = await VideoUpscalerAPI.uploadVideo(file);
      
      clearInterval(progressInterval);
      setUploadProgress(100);
      setUploadStatus('Upload completed! Processing video...');

      // Wait for video to be ready
      const readyVideo = await VideoUpscalerAPI.waitForVideoReady(videoInfo.id);
      
      setUploadStatus('Video ready for upscaling!');
      onVideoUpload(readyVideo);

    } catch (error) {
      console.error('Upload failed:', error);
      setUploadStatus(`Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  }, [onVideoUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'video/*': ['.mp4', '.avi', '.mov', '.mkv', '.webm']
    },
    multiple: false,
    disabled: isUploading,
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div>
      <h2 style={{ marginBottom: '20px', color: '#333' }}>Upload Video</h2>
      
      <div
        {...getRootProps()}
        className={`upload-container ${isDragActive ? 'drag-active' : ''} ${isUploading ? 'uploading' : ''}`}
      >
        <input {...getInputProps()} />
        
        {!isUploading ? (
          <>
            <div className="upload-icon">📁</div>
            <div className="upload-text">
              {isDragActive ? 'Drop the video here' : 'Drag & drop a video file here'}
            </div>
            <div className="upload-subtext">
              or click to select a file
            </div>
            <div className="upload-subtext">
              Supported formats: MP4, AVI, MOV, MKV, WebM (max 500MB)
            </div>
          </>
        ) : (
          <>
            <div className="upload-icon">⏳</div>
            <div className="upload-text">Uploading video...</div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${uploadProgress}%` }}></div>
            </div>
            <div className="status-text">{uploadStatus}</div>
          </>
        )}
      </div>

      {uploadedFile && (
        <div className="file-info">
          <div className="file-name">📹 {uploadedFile.name}</div>
          <div className="file-size">Size: {formatFileSize(uploadedFile.size)}</div>
          <div className="file-size">Type: {uploadedFile.type || 'Unknown'}</div>
        </div>
      )}

      {uploadStatus && (
        <div className={`status-text ${uploadStatus.includes('failed') ? 'error' : ''}`}>
          {uploadStatus}
        </div>
      )}
    </div>
  );
};

export default VideoUploader;

