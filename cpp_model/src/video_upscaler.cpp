/**
 * @file video_upscaler.cpp
 * @brief Main implementation of the Video Upscaler class
 */

#include "video_upscaler.h"
#include "onnx_inference.h"
#include <iostream>
#include <sstream>
#include <chrono>

namespace VideoUpscaler {

// Implementation class (PIMPL idiom)
class VideoUpscaler::Impl {
public:
    Impl(const std::string& model_path, int scale_factor, bool use_gpu)
        : model_path_(model_path)
        , scale_factor_(scale_factor)
        , use_gpu_(use_gpu)
        , initialized_(false)
        , total_frames_processed_(0)
        , total_processing_time_ms_(0.0f) {
    }
    
    ~Impl() = default;
    
    bool initialize() {
        try {
            // Create ONNX inference engine
            onnx_engine_ = std::make_unique<ONNXInference>(model_path_, use_gpu_);
            
            if (!onnx_engine_->initialize()) {
                last_error_ = "Failed to initialize ONNX inference engine";
                return false;
            }
            
            initialized_ = true;
            return true;
            
        } catch (const std::exception& e) {
            last_error_ = std::string("Initialization error: ") + e.what();
            return false;
        }
    }
    
    std::vector<uint8_t> upscaleFrame(const std::vector<uint8_t>& input_frame,
                                     int width, int height) {
        if (!initialized_) {
            throw std::runtime_error("Upscaler not initialized");
        }
        
        auto start_time = std::chrono::high_resolution_clock::now();
        
        try {
            // Run inference
            auto output_data = onnx_engine_->runInference(
                preprocessFrame(input_frame, width, height),
                {1, 3, static_cast<int64_t>(height), static_cast<int64_t>(width)}
            );
            
            // Postprocess output
            auto result = postprocessFrame(output_data, 
                                         width * scale_factor_, 
                                         height * scale_factor_);
            
            // Update statistics
            auto end_time = std::chrono::high_resolution_clock::now();
            auto duration = std::chrono::duration_cast<std::chrono::microseconds>(end_time - start_time);
            float processing_time_ms = duration.count() / 1000.0f;
            
            total_frames_processed_++;
            total_processing_time_ms_ += processing_time_ms;
            
            return result;
            
        } catch (const std::exception& e) {
            last_error_ = std::string("Frame processing error: ") + e.what();
            throw;
        }
    }
    
    std::vector<std::vector<uint8_t>> upscaleFrames(
        const std::vector<std::vector<uint8_t>>& frames,
        const std::vector<int>& widths,
        const std::vector<int>& heights) {
        
        if (!initialized_) {
            throw std::runtime_error("Upscaler not initialized");
        }
        
        if (frames.size() != widths.size() || frames.size() != heights.size()) {
            throw std::invalid_argument("Frame count mismatch with dimensions");
        }
        
        std::vector<std::vector<uint8_t>> results;
        results.reserve(frames.size());
        
        for (size_t i = 0; i < frames.size(); ++i) {
            try {
                auto upscaled = upscaleFrame(frames[i], widths[i], heights[i]);
                results.push_back(std::move(upscaled));
            } catch (const std::exception& e) {
                // Log error but continue with other frames
                std::cerr << "Error processing frame " << i << ": " << e.what() << std::endl;
                results.push_back({}); // Empty frame on error
            }
        }
        
        return results;
    }
    
    std::string getStats() const {
        std::ostringstream oss;
        oss << "Video Upscaler Statistics:\n"
            << "  Total frames processed: " << total_frames_processed_ << "\n"
            << "  Total processing time: " << total_processing_time_ms_ << " ms\n"
            << "  Average time per frame: " 
            << (total_frames_processed_ > 0 ? total_processing_time_ms_ / total_frames_processed_ : 0) 
            << " ms\n"
            << "  Scale factor: " << scale_factor_ << "x\n"
            << "  GPU acceleration: " << (use_gpu_ ? "Enabled" : "Disabled") << "\n"
            << "  Model: " << model_path_ << "\n";
        return oss.str();
    }
    
    bool isReady() const {
        return initialized_;
    }
    
    const std::string& getLastError() const {
        return last_error_;
    }

private:
    std::vector<float> preprocessFrame(const std::vector<uint8_t>& input_frame,
                                      int width, int height) {
        std::vector<float> processed;
        processed.reserve(width * height * 3);
        
        // Convert uint8 to float and normalize to [-1, 1]
        for (size_t i = 0; i < input_frame.size(); ++i) {
            float pixel = static_cast<float>(input_frame[i]) / 255.0f;
            processed.push_back(pixel * 2.0f - 1.0f);
        }
        
        return processed;
    }
    
    std::vector<uint8_t> postprocessFrame(const std::vector<float>& output_data,
                                         int width, int height) {
        std::vector<uint8_t> processed;
        processed.reserve(width * height * 3);
        
        // Convert float back to uint8 and clamp to [0, 255]
        for (float pixel : output_data) {
            // Denormalize from [-1, 1] to [0, 1]
            pixel = (pixel + 1.0f) * 0.5f;
            
            // Clamp to [0, 1] and convert to uint8
            pixel = std::max(0.0f, std::min(1.0f, pixel));
            processed.push_back(static_cast<uint8_t>(pixel * 255.0f));
        }
        
        return processed;
    }

private:
    std::string model_path_;
    int scale_factor_;
    bool use_gpu_;
    bool initialized_;
    std::unique_ptr<ONNXInference> onnx_engine_;
    std::string last_error_;
    
    // Statistics
    mutable int total_frames_processed_;
    mutable float total_processing_time_ms_;
};

// Public interface implementation
VideoUpscaler::VideoUpscaler(const std::string& model_path, int scale_factor, bool use_gpu)
    : pImpl(std::make_unique<Impl>(model_path, scale_factor, use_gpu)) {
}

VideoUpscaler::~VideoUpscaler() = default;

bool VideoUpscaler::initialize() {
    return pImpl->initialize();
}

std::vector<uint8_t> VideoUpscaler::upscaleFrame(const std::vector<uint8_t>& input_frame,
                                                 int width, int height) {
    return pImpl->upscaleFrame(input_frame, width, height);
}

std::vector<std::vector<uint8_t>> VideoUpscaler::upscaleFrames(
    const std::vector<std::vector<uint8_t>>& frames,
    const std::vector<int>& widths,
    const std::vector<int>& heights) {
    return pImpl->upscaleFrames(frames, widths, heights);
}

std::string VideoUpscaler::getStats() const {
    return pImpl->getStats();
}

bool VideoUpscaler::isReady() const {
    return pImpl->isReady();
}

} // namespace VideoUpscaler

// C interface implementation
extern "C" {

static std::string g_last_error;
static std::unique_ptr<VideoUpscaler::VideoUpscaler> g_upscaler;

int32_t upscaler_init(const char* model_path, int32_t scale_factor, int32_t use_gpu) {
    try {
        g_upscaler = std::make_unique<VideoUpscaler::VideoUpscaler>(
            std::string(model_path), scale_factor, use_gpu != 0);
        
        if (!g_upscaler->initialize()) {
            g_last_error = "Failed to initialize upscaler";
            return 0;
        }
        
        return 1;
    } catch (const std::exception& e) {
        g_last_error = std::string("Initialization error: ") + e.what();
        return 0;
    }
}

UpscaleResult upscale_frame(const FrameData* input_frame) {
    UpscaleResult result = {0};
    
    if (!g_upscaler || !g_upscaler->isReady()) {
        g_last_error = "Upscaler not initialized";
        result.success = 0;
        return result;
    }
    
    try {
        auto start_time = std::chrono::high_resolution_clock::now();
        
        // Convert input frame to vector
        std::vector<uint8_t> frame_data(
            input_frame->data,
            input_frame->data + input_frame->width * input_frame->height * input_frame->channels
        );
        
        // Upscale frame
        auto upscaled = g_upscaler->upscaleFrame(frame_data, input_frame->width, input_frame->height);
        
        // Calculate timing
        auto end_time = std::chrono::high_resolution_clock::now();
        auto duration = std::chrono::duration_cast<std::chrono::microseconds>(end_time - start_time);
        
        // Allocate output buffer
        result.data = static_cast<uint8_t*>(malloc(upscaled.size()));
        if (!result.data) {
            g_last_error = "Memory allocation failed";
            result.success = 0;
            return result;
        }
        
        // Copy data
        std::copy(upscaled.begin(), upscaled.end(), result.data);
        
        // Set result metadata
        result.width = input_frame->width * 4; // Assuming 4x scale
        result.height = input_frame->height * 4;
        result.channels = input_frame->channels;
        result.stride = result.width * result.channels;
        result.processing_time_ms = duration.count() / 1000.0f;
        result.success = 1;
        
    } catch (const std::exception& e) {
        g_last_error = std::string("Frame processing error: ") + e.what();
        result.success = 0;
    }
    
    return result;
}

int32_t upscale_frames_batch(const FrameData* input_frames, 
                            int32_t num_frames, 
                            UpscaleResult* output_frames) {
    if (!g_upscaler || !g_upscaler->isReady()) {
        g_last_error = "Upscaler not initialized";
        return 0;
    }
    
    int32_t success_count = 0;
    
    for (int32_t i = 0; i < num_frames; ++i) {
        try {
            output_frames[i] = upscale_frame(&input_frames[i]);
            if (output_frames[i].success) {
                success_count++;
            }
        } catch (...) {
            output_frames[i].success = 0;
        }
    }
    
    return success_count;
}

int32_t upscaler_get_info(int32_t* scale_factor, char* model_name, int32_t* max_batch_size) {
    if (!g_upscaler) {
        g_last_error = "Upscaler not initialized";
        return 0;
    }
    
    if (scale_factor) *scale_factor = 4; // Assuming 4x scale
    if (model_name) strcpy(model_name, "RealESRGAN_x4");
    if (max_batch_size) *max_batch_size = 1; // Current implementation supports single frame
    
    return 1;
}

void upscaler_cleanup() {
    g_upscaler.reset();
}

const char* upscaler_get_last_error() {
    return g_last_error.c_str();
}

} // extern "C"

