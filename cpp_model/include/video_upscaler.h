/**
 * @file video_upscaler.h
 * @brief Main header for the Video Upscaler C++ library
 * 
 * This library provides high-performance video upscaling using ONNX Runtime
 * and optimized C++ implementations for real-time processing.
 */

#ifndef VIDEO_UPSCALER_H
#define VIDEO_UPSCALER_H

#include <cstdint>
#include <memory>
#include <vector>
#include <string>

#ifdef __cplusplus
extern "C" {
#endif

// Forward declarations
struct FrameData;
struct UpscaleResult;

/**
 * @brief Frame data structure for input/output
 */
struct FrameData {
    uint8_t* data;           // RGB pixel data
    int32_t width;           // Frame width
    int32_t height;          // Frame height
    int32_t channels;        // Number of channels (3 for RGB)
    int32_t stride;          // Row stride in bytes
};

/**
 * @brief Result structure for upscaled frames
 */
struct UpscaleResult {
    uint8_t* data;           // Upscaled RGB pixel data
    int32_t width;           // Upscaled width
    int32_t height;          // Upscaled height
    int32_t channels;        // Number of channels
    int32_t stride;          // Row stride in bytes
    float processing_time_ms; // Processing time in milliseconds
    int32_t success;         // Success flag (1 = success, 0 = failure)
};

/**
 * @brief Initialize the video upscaler
 * 
 * @param model_path Path to the ONNX model file
 * @param scale_factor Upscaling factor (2, 3, or 4)
 * @param use_gpu Whether to use GPU acceleration if available
 * @return 1 on success, 0 on failure
 */
int32_t upscaler_init(const char* model_path, int32_t scale_factor, int32_t use_gpu);

/**
 * @brief Upscale a single frame
 * 
 * @param input_frame Input frame data
 * @return Upscaled frame result (caller must free result.data)
 */
UpscaleResult upscale_frame(const FrameData* input_frame);

/**
 * @brief Process a batch of frames
 * 
 * @param input_frames Array of input frames
 * @param num_frames Number of frames to process
 * @param output_frames Array to store output frames (must be pre-allocated)
 * @return Number of successfully processed frames
 */
int32_t upscale_frames_batch(const FrameData* input_frames, 
                            int32_t num_frames, 
                            UpscaleResult* output_frames);

/**
 * @brief Get upscaler information
 * 
 * @param scale_factor Output: current scale factor
 * @param model_name Output: model name
 * @param max_batch_size Output: maximum batch size
 * @return 1 on success, 0 on failure
 */
int32_t upscaler_get_info(int32_t* scale_factor, char* model_name, int32_t* max_batch_size);

/**
 * @brief Cleanup and release resources
 */
void upscaler_cleanup();

/**
 * @brief Get last error message
 * 
 * @return Error message string (do not free)
 */
const char* upscaler_get_last_error();

#ifdef __cplusplus
}

// C++ interface
namespace VideoUpscaler {

class VideoUpscaler {
public:
    /**
     * @brief Constructor
     * @param model_path Path to ONNX model
     * @param scale_factor Upscaling factor
     * @param use_gpu GPU acceleration flag
     */
    explicit VideoUpscaler(const std::string& model_path, 
                          int scale_factor = 4, 
                          bool use_gpu = false);
    
    /**
     * @brief Destructor
     */
    ~VideoUpscaler();
    
    /**
     * @brief Initialize the upscaler
     * @return true on success
     */
    bool initialize();
    
    /**
     * @brief Upscale a single frame
     * @param input_frame Input frame
     * @return Upscaled frame
     */
    std::vector<uint8_t> upscaleFrame(const std::vector<uint8_t>& input_frame,
                                     int width, int height);
    
    /**
     * @brief Process multiple frames
     * @param frames Input frames
     * @param widths Frame widths
     * @param heights Frame heights
     * @return Upscaled frames
     */
    std::vector<std::vector<uint8_t>> upscaleFrames(
        const std::vector<std::vector<uint8_t>>& frames,
        const std::vector<int>& widths,
        const std::vector<int>& heights);
    
    /**
     * @brief Get processing statistics
     * @return Statistics string
     */
    std::string getStats() const;
    
    /**
     * @brief Check if initialized
     * @return true if ready
     */
    bool isReady() const;

private:
    class Impl;
    std::unique_ptr<Impl> pImpl;
};

} // namespace VideoUpscaler

#endif // __cplusplus

#endif // VIDEO_UPSCALER_H

