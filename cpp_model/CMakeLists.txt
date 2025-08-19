cmake_minimum_required(VERSION 3.15)
project(VideoUpscaler)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Find required packages
find_package(PkgConfig REQUIRED)
find_package(OpenCV REQUIRED)

# ONNX Runtime paths (adjust these based on your installation)
set(ONNXRUNTIME_ROOT "/usr/local/onnxruntime" CACHE PATH "ONNX Runtime root directory")
set(ONNXRUNTIME_INCLUDE_DIRS "${ONNXRUNTIME_ROOT}/include")
set(ONNXRUNTIME_LIBRARY_DIRS "${ONNXRUNTIME_ROOT}/lib")

# Include directories
include_directories(
    ${CMAKE_CURRENT_SOURCE_DIR}/include
    ${OpenCV_INCLUDE_DIRS}
    ${ONNXRUNTIME_INCLUDE_DIRS}
)

# Source files
set(SOURCES
    src/video_upscaler.cpp
    src/onnx_inference.cpp
    src/frame_processor.cpp
)

# Create shared library
add_library(video_upscaler SHARED ${SOURCES})

# Link libraries
target_link_libraries(video_upscaler
    ${OpenCV_LIBS}
    ${ONNXRUNTIME_LIBRARY_DIRS}/libonnxruntime.so
)

# Set library properties
set_target_properties(video_upscaler PROPERTIES
    VERSION 1.0.0
    SOVERSION 1
    PUBLIC_HEADER include/video_upscaler.h
)

# Installation
install(TARGETS video_upscaler
    LIBRARY DESTINATION lib
    PUBLIC_HEADER DESTINATION include
)

# Create executable for testing
add_executable(test_upscaler src/test_main.cpp)
target_link_libraries(test_upscaler video_upscaler)

# WebAssembly build configuration
if(EMSCRIPTEN)
    set(CMAKE_EXECUTABLE_SUFFIX ".js")
    
    # Emscripten specific flags
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -s WASM=1 -s ALLOW_MEMORY_GROWTH=1")
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -s EXPORTED_FUNCTIONS=['_malloc','_free','_upscale_frame']")
    set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -s EXPORTED_RUNTIME_METHODS=['ccall','cwrap']")
    
    # Create WebAssembly library
    add_library(video_upscaler_wasm STATIC ${SOURCES})
    set_target_properties(video_upscaler_wasm PROPERTIES
        SUFFIX ".js"
        LINK_FLAGS "-s WASM=1 -s ALLOW_MEMORY_GROWTH=1"
    )
endif()

