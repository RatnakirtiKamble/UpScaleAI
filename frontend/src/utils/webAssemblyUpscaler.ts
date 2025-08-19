import type { FrameData, UpscaleResult, ProcessingStats } from '../types';

// WebAssembly module interface
interface WasmModule {
  _malloc: (size: number) => number;
  _free: (ptr: number) => void;
  _upscale_frame: (inputPtr: number, width: number, height: number, channels: number) => number;
  _upscaler_init: (modelPathPtr: number, scaleFactor: number, useGpu: number) => number;
  _upscaler_cleanup: () => void;
  _upscaler_get_last_error: () => number;
  HEAPU8: Uint8Array;
  HEAPU32: Uint32Array;
  HEAPF32: Float32Array;
}

export class WebAssemblyUpscaler {
  private wasmModule: WasmModule | null = null;
  private isInitialized = false;
  private processingStats: ProcessingStats = {
    total_frames: 0,
    processed_frames: 0,
    total_time_ms: 0,
    average_time_per_frame_ms: 0,
    fps: 0,
    memory_usage_mb: 0,
  };

  /**
   * Initialize the WebAssembly module
   */
  async initialize(): Promise<void> {
    try {
      // Load the WebAssembly module
      const wasmPath = '/video_upscaler_wasm.wasm';
      const jsPath = '/video_upscaler_wasm.js';
      
      // Dynamic import of the WASM module
      const wasmModule = await this.loadWasmModule(wasmPath, jsPath);
      this.wasmModule = wasmModule;
      
      // Initialize with default model
      const modelPath = 'realesrgan_x4.onnx';
      const scaleFactor = 4;
      const useGpu = 0; // CPU for now, GPU support can be added later
      
      const initResult = this.wasmModule._upscaler_init(
        this.stringToPtr(modelPath),
        scaleFactor,
        useGpu
      );
      
      if (initResult === 0) {
        const errorPtr = this.wasmModule._upscaler_get_last_error();
        const error = this.ptrToString(errorPtr);
        throw new Error(`Failed to initialize upscaler: ${error}`);
      }
      
      this.isInitialized = true;
      console.log('WebAssembly upscaler initialized successfully');
      
    } catch (error) {
      console.error('Failed to initialize WebAssembly upscaler:', error);
      throw error;
    }
  }

  /**
   * Upscale a single frame
   */
  upscaleFrame(frameData: FrameData): UpscaleResult {
    if (!this.isInitialized || !this.wasmModule) {
      throw new Error('WebAssembly upscaler not initialized');
    }

    const startTime = performance.now();
    
    try {
      // Allocate memory for input frame
      const inputSize = frameData.data.length;
      const inputPtr = this.wasmModule._malloc(inputSize);
      
      if (inputPtr === 0) {
        throw new Error('Failed to allocate memory for input frame');
      }
      
      // Copy input data to WASM memory
      this.wasmModule.HEAPU8.set(frameData.data, inputPtr);
      
      // Call WASM function
      const outputPtr = this.wasmModule._upscale_frame(
        inputPtr,
        frameData.width,
        frameData.height,
        frameData.channels
      );
      
      if (outputPtr === 0) {
        const errorPtr = this.wasmModule._upscaler_get_last_error();
        const error = this.ptrToString(errorPtr);
        throw new Error(`Frame upscaling failed: ${error}`);
      }
      
      // Extract output data
      const outputWidth = frameData.width * 4; // Assuming 4x scale
      const outputHeight = frameData.height * 4;
      const outputSize = outputWidth * outputHeight * frameData.channels;
      
      const outputData = new Uint8Array(outputSize);
      outputData.set(this.wasmModule.HEAPU8.subarray(outputPtr, outputPtr + outputSize));
      
      // Free memory
      this.wasmModule._free(inputPtr);
      this.wasmModule._free(outputPtr);
      
      // Update statistics
      const processingTime = performance.now() - startTime;
      this.updateStats(processingTime);
      
      return {
        data: outputData,
        width: outputWidth,
        height: outputHeight,
        channels: frameData.channels,
        processing_time_ms: processingTime,
        success: true,
      };
      
    } catch (error) {
      console.error('Frame upscaling error:', error);
      return {
        data: new Uint8Array(),
        width: 0,
        height: 0,
        channels: 0,
        processing_time_ms: 0,
        success: false,
      };
    }
  }

  /**
   * Upscale an entire video
   */
  async upscaleVideo(videoUrl: string): Promise<Blob> {
    if (!this.isInitialized) {
      throw new Error('WebAssembly upscaler not initialized');
    }

    const startTime = performance.now();
    
    try {
      // Create video element to extract frames
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      
      // Wait for video to load
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Failed to load video'));
        video.src = videoUrl;
      });
      
      // Create canvas for frame extraction
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to get canvas context');
      }
      
      const frameRate = 30; // Target frame rate
      const frameInterval = 1000 / frameRate;
      const duration = video.duration * 1000; // Convert to milliseconds
      const totalFrames = Math.ceil(duration / frameInterval);
      
      this.processingStats.total_frames = totalFrames;
      this.processingStats.processed_frames = 0;
      
      // Process frames
      const upscaledFrames: UpscaleResult[] = [];
      
      for (let i = 0; i < totalFrames; i++) {
        const currentTime = (i * frameInterval) / 1000; // Convert to seconds
        video.currentTime = currentTime;
        
        // Wait for frame to be ready
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
        });
        
        // Extract frame
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const frameData: FrameData = {
          data: new Uint8Array(imageData.data),
          width: canvas.width,
          height: canvas.height,
          channels: 4, // RGBA
          timestamp: currentTime,
        };
        
        // Upscale frame
        const upscaled = this.upscaleFrame(frameData);
        if (upscaled.success) {
          upscaledFrames.push(upscaled);
          this.processingStats.processed_frames++;
        }
        
        // Update progress
        if (i % 10 === 0) {
          console.log(`Processed ${i + 1}/${totalFrames} frames`);
        }
      }
      
      // Create video from upscaled frames
      const outputBlob = await this.createVideoFromFrames(upscaledFrames);
      
      // Update final statistics
      const totalTime = performance.now() - startTime;
      this.processingStats.total_time_ms = totalTime;
      this.processingStats.average_time_per_frame_ms = totalTime / this.processingStats.processed_frames;
      this.processingStats.fps = 1000 / this.processingStats.average_time_per_frame_ms;
      
      return outputBlob;
      
    } catch (error) {
      console.error('Video upscaling error:', error);
      throw error;
    }
  }

  /**
   * Get processing statistics
   */
  getStats(): ProcessingStats {
    return { ...this.processingStats };
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.wasmModule && this.isInitialized) {
      this.wasmModule._upscaler_cleanup();
    }
    this.isInitialized = false;
    this.wasmModule = null;
  }

  /**
   * Check if upscaler is ready
   */
  isReady(): boolean {
    return this.isInitialized && this.wasmModule !== null;
  }

  private async loadWasmModule(wasmPath: string, jsPath: string): Promise<WasmModule> {
    // This is a simplified loader - in practice, you'd use a more robust WASM loader
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = jsPath;
      script.onload = () => {
        // The script should define a global function to create the WASM module
        if (typeof (window as any).createVideoUpscalerModule === 'function') {
          (window as any).createVideoUpscalerModule(wasmPath)
            .then(resolve)
            .catch(reject);
        } else {
          reject(new Error('WASM module creation function not found'));
        }
      };
      script.onerror = () => reject(new Error('Failed to load WASM JavaScript file'));
      document.head.appendChild(script);
    });
  }

  private stringToPtr(str: string): number {
    if (!this.wasmModule) return 0;
    
    const bytes = new TextEncoder().encode(str);
    const ptr = this.wasmModule._malloc(bytes.length + 1);
    this.wasmModule.HEAPU8.set(bytes, ptr);
    this.wasmModule.HEAPU8[ptr + bytes.length] = 0; // Null terminator
    return ptr;
  }

  private ptrToString(ptr: number): string {
    if (!this.wasmModule || ptr === 0) return '';
    
    let length = 0;
    while (this.wasmModule.HEAPU8[ptr + length] !== 0) {
      length++;
    }
    
    const bytes = this.wasmModule.HEAPU8.subarray(ptr, ptr + length);
    return new TextDecoder().decode(bytes);
  }

  private updateStats(processingTime: number): void {
    this.processingStats.total_time_ms += processingTime;
    this.processingStats.average_time_per_frame_ms = 
      this.processingStats.total_time_ms / this.processingStats.processed_frames;
  }

  private async createVideoFromFrames(frames: UpscaleResult[]): Promise<Blob> {
    // This is a simplified implementation
    // In practice, you'd use a proper video encoder like WebCodecs API or MediaRecorder
    
    // For now, return a placeholder blob
    // In a real implementation, you'd encode the frames into a video format
    const canvas = document.createElement('canvas');
    canvas.width = frames[0]?.width || 1920;
    canvas.height = frames[0]?.height || 1080;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }
    
    // Create a simple video by combining frames
    // This is just a placeholder - real implementation would use proper video encoding
    const imageData = new ImageData(
      new Uint8ClampedArray(frames[0]?.data || []),
      canvas.width,
      canvas.height
    );
    ctx.putImageData(imageData, 0, 0);
    
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob || new Blob());
      }, 'image/png');
    });
  }
}

