/**
 * @file onnx_inference.h
 * @brief ONNX Runtime inference engine for video upscaling
 */

#ifndef ONNX_INFERENCE_H
#define ONNX_INFERENCE_H

#include <memory>
#include <string>
#include <vector>
#include <chrono>

// Forward declarations
namespace Ort {
    class Env;
    class Session;
    class MemoryInfo;
    class Value;
    class IoBinding;
}

namespace VideoUpscaler {

class ONNXInference {
public:
    /**
     * @brief Constructor
     * @param model_path Path to ONNX model file
     * @param use_gpu Whether to use GPU execution provider
     */
    explicit ONNXInference(const std::string& model_path, bool use_gpu = false);
    
    /**
     * @brief Destructor
     */
    ~ONNXInference();
    
    /**
     * @brief Initialize the inference engine
     * @return true on success
     */
    bool initialize();
    
    /**
     * @brief Run inference on a single frame
     * @param input_data Input frame data (RGB, HWC format)
     * @param input_shape Input shape [1, 3, H, W]
     * @return Output frame data
     */
    std::vector<float> runInference(const std::vector<float>& input_data,
                                   const std::vector<int64_t>& input_shape);
    
    /**
     * @brief Run batch inference
     * @param input_data Batch of input frames
     * @param input_shape Input shape [batch, 3, H, W]
     * @return Batch of output frames
     */
    std::vector<float> runBatchInference(const std::vector<float>& input_data,
                                        const std::vector<int64_t>& input_shape);
    
    /**
     * @brief Get model input/output information
     * @return Model info string
     */
    std::string getModelInfo() const;
    
    /**
     * @brief Check if ready for inference
     * @return true if initialized
     */
    bool isReady() const;
    
    /**
     * @brief Get last inference time
     * @return Time in milliseconds
     */
    float getLastInferenceTime() const;

private:
    /**
     * @brief Preprocess input frame
     * @param input_data Raw input data
     * @param width Frame width
     * @param height Frame height
     * @return Preprocessed data
     */
    std::vector<float> preprocessFrame(const std::vector<uint8_t>& input_data,
                                      int width, int height);
    
    /**
     * @brief Postprocess output frame
     * @param output_data Raw output data
     * @param width Output width
     * @param height Output height
     * @return Postprocessed data
     */
    std::vector<uint8_t> postprocessFrame(const std::vector<float>& output_data,
                                         int width, int height);
    
    /**
     * @brief Create input tensor
     * @param data Input data
     * @param shape Input shape
     * @return ONNX tensor value
     */
    Ort::Value createInputTensor(const std::vector<float>& data,
                                const std::vector<int64_t>& shape);
    
    /**
     * @brief Extract output tensor data
     * @param output_tensor Output tensor
     * @return Extracted data
     */
    std::vector<float> extractOutputData(const Ort::Value& output_tensor);

private:
    std::string model_path_;
    bool use_gpu_;
    bool initialized_;
    
    // ONNX Runtime objects
    std::unique_ptr<Ort::Env> env_;
    std::unique_ptr<Ort::Session> session_;
    std::unique_ptr<Ort::MemoryInfo> memory_info_;
    std::unique_ptr<Ort::IoBinding> io_binding_;
    
    // Model metadata
    std::vector<int64_t> input_shape_;
    std::vector<int64_t> output_shape_;
    std::string input_name_;
    std::string output_name_;
    
    // Performance tracking
    mutable std::chrono::high_resolution_clock::time_point last_inference_start_;
    mutable float last_inference_time_ms_;
    
    // Preprocessing parameters
    static constexpr float mean_[3] = {0.5f, 0.5f, 0.5f};
    static constexpr float std_[3] = {0.5f, 0.5f, 0.5f};
};

} // namespace VideoUpscaler

#endif // ONNX_INFERENCE_H

