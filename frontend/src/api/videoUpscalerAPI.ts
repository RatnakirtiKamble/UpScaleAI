import axios from 'axios';
import type { VideoInfo } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Create axios instance with default configuration
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for logging
apiClient.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Response Error:', error);
    if (error.response) {
      // Server responded with error status
      const message = error.response.data?.detail || error.response.data?.message || 'Unknown error';
      throw new Error(`Server error: ${message}`);
    } else if (error.request) {
      // Request made but no response
      throw new Error('No response from server. Please check your connection.');
    } else {
      // Something else happened
      throw new Error(`Request error: ${error.message}`);
    }
  }
);

export class VideoUpscalerAPI {
  /**
   * Get list of available videos
   */
  static async getVideos(): Promise<VideoInfo[]> {
    const response = await apiClient.get('/api/videos');
    return response.data;
  }

  /**
   * Upload a video file
   */
  static async uploadVideo(file: File): Promise<VideoInfo> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post('/api/videos/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000, // 60 seconds for uploads
    });

    return response.data;
  }

  /**
   * Get video information
   */
  static async getVideoInfo(videoId: string): Promise<VideoInfo> {
    const response = await apiClient.get(`/api/videos/${videoId}/info`);
    return response.data;
  }

  /**
   * Stream video for processing
   */
  static async streamVideo(videoId: string): Promise<Blob> {
    const response = await apiClient.get(`/api/videos/${videoId}/stream`, {
      responseType: 'blob',
      timeout: 120000, // 2 minutes for video streaming
    });

    return response.data;
  }

  /**
   * Delete a video
   */
  static async deleteVideo(videoId: string): Promise<void> {
    await apiClient.delete(`/api/videos/${videoId}`);
  }

  /**
   * Get server health status
   */
  static async getHealthStatus(): Promise<{ status: string; timestamp: string }> {
    const response = await apiClient.get('/');
    return {
      status: response.data.message,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Wait for video to be ready for streaming
   */
  static async waitForVideoReady(videoId: string, maxWaitTimeMs: number = 60000): Promise<VideoInfo> {
    const startTime = Date.now();
    const pollInterval = 2000; // Poll every 2 seconds

    while (Date.now() - startTime < maxWaitTimeMs) {
      try {
        const videoInfo = await this.getVideoInfo(videoId);
        
        if (videoInfo.status === 'ready') {
          return videoInfo;
        } else if (videoInfo.status === 'error') {
          throw new Error(`Video processing failed: ${videoInfo.status}`);
        }
        
        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        
      } catch (error) {
        console.warn('Error polling video status:', error);
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }

    throw new Error(`Video not ready after ${maxWaitTimeMs}ms`);
  }

  /**
   * Get video processing progress
   */
  static async getProcessingProgress(videoId: string): Promise<{
    status: string;
    progress?: number;
    estimatedTimeRemaining?: number;
  }> {
    const videoInfo = await this.getVideoInfo(videoId);
    
    let progress: number | undefined;
    let estimatedTimeRemaining: number | undefined;

    switch (videoInfo.status) {
      case 'uploaded':
        progress = 25;
        estimatedTimeRemaining = 30; // 30 seconds for compression
        break;
      case 'compressing':
        progress = 75;
        estimatedTimeRemaining = 15; // 15 seconds remaining
        break;
      case 'ready':
        progress = 100;
        estimatedTimeRemaining = 0;
        break;
      case 'error':
        progress = 0;
        break;
      default:
        progress = 0;
    }

    return {
      status: videoInfo.status,
      progress,
      estimatedTimeRemaining,
    };
  }
}

export default VideoUpscalerAPI;

