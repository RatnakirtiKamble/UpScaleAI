export interface VideoInfo {
  id: string;
  filename: string;
  original_size: number;
  compressed_size: number;
  duration: number;
  resolution: string;
  fps: number;
  upload_time: string;
  status: string;
}

export interface UpscaleResult {
  data: Uint8Array;
  width: number;
  height: number;
  channels: number;
  processing_time_ms: number;
  success: boolean;
}

export interface FrameData {
  data: Uint8Array;
  width: number;
  height: number;
  channels: number;
  timestamp: number;
}

export interface ProcessingOptions {
  scale_factor: number;
  quality: 'fast' | 'balanced' | 'high';
  enable_gpu: boolean;
  batch_size: number;
}

export interface ProcessingStats {
  total_frames: number;
  processed_frames: number;
  total_time_ms: number;
  average_time_per_frame_ms: number;
  fps: number;
  memory_usage_mb: number;
}

