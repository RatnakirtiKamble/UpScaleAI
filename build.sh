#!/bin/bash

# Video Upscaler Build Script
# This script builds the C++ model and sets up the project

set -e

echo "🚀 Building Video Upscaler System..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check for required tools
    local missing_tools=()
    
    if ! command -v cmake &> /dev/null; then
        missing_tools+=("cmake")
    fi
    
    if ! command -v make &> /dev/null; then
        missing_tools+=("make")
    fi
    
    if ! command -v python3 &> /dev/null; then
        missing_tools+=("python3")
    fi
    
    if ! command -v node &> /dev/null; then
        missing_tools+=("node")
    fi
    
    if ! command -v npm &> /dev/null; then
        missing_tools+=("npm")
    fi
    
    if ! command -v ffmpeg &> /dev/null; then
        missing_tools+=("ffmpeg")
    fi
    
    # Check for Emscripten
    if [ -z "$EMSDK" ]; then
        print_warning "Emscripten not found. WebAssembly build will be skipped."
        print_warning "Install Emscripten from: https://emscripten.org/docs/getting_started/downloads.html"
    fi
    
    if [ ${#missing_tools[@]} -ne 0 ]; then
        print_error "Missing required tools: ${missing_tools[*]}"
        print_error "Please install the missing tools and try again."
        exit 1
    fi
    
    print_success "All prerequisites satisfied"
}

# Build C++ model
build_cpp_model() {
    print_status "Building C++ model..."
    
    cd cpp_model
    
    # Create build directory
    mkdir -p build
    cd build
    
    # Configure with CMake
    if [ -n "$EMSDK" ]; then
        print_status "Configuring for WebAssembly build..."
        emcmake cmake .. -DCMAKE_BUILD_TYPE=Release
    else
        print_status "Configuring for native build..."
        cmake .. -DCMAKE_BUILD_TYPE=Release
    fi
    
    # Build
    print_status "Compiling C++ model..."
    make -j$(nproc)
    
    # Copy WebAssembly files to frontend public directory if available
    if [ -n "$EMSDK" ] && [ -f "libvideo_upscaler_wasm.js" ]; then
        print_status "Copying WebAssembly files to frontend..."
        cp libvideo_upscaler_wasm.* ../../frontend/public/
        print_success "WebAssembly files copied to frontend/public/"
    fi
    
    cd ../..
    print_success "C++ model built successfully"
}

# Install frontend dependencies
install_frontend_deps() {
    print_status "Installing frontend dependencies..."
    
    cd frontend
    npm install
    
    cd ..
    print_success "Frontend dependencies installed"
}

# Install backend dependencies
install_backend_deps() {
    print_status "Installing backend dependencies..."
    
    cd backend
    
    # Create virtual environment if it doesn't exist
    if [ ! -d "venv" ]; then
        print_status "Creating Python virtual environment..."
        python3 -m venv venv
    fi
    
    # Activate virtual environment and install dependencies
    source venv/bin/activate
    pip install --upgrade pip
    pip install -r requirements.txt
    
    cd ..
    print_success "Backend dependencies installed"
}

# Setup model files
setup_models() {
    print_status "Setting up model files..."
    
    # Copy ONNX model to backend models directory
    if [ -f "weights/realesrgan_x4.onnx" ]; then
        cp weights/realesrgan_x4.onnx backend/models/
        print_success "ONNX model copied to backend/models/"
    else
        print_warning "ONNX model not found. Please ensure weights/realesrgan_x4.onnx exists."
    fi
    
    # Copy ONNX model to frontend public directory for WebAssembly
    if [ -f "weights/realesrgan_x4.onnx" ]; then
        cp weights/realesrgan_x4.onnx frontend/public/
        print_success "ONNX model copied to frontend/public/"
    fi
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    mkdir -p backend/uploads
    mkdir -p backend/processed
    mkdir -p backend/models
    
    print_success "Directories created"
}

# Main build process
main() {
    print_status "Starting Video Upscaler build process..."
    
    # Check prerequisites
    check_prerequisites
    
    # Create directories
    create_directories
    
    # Setup models
    setup_models
    
    # Build C++ model
    build_cpp_model
    
    # Install dependencies
    install_frontend_deps
    install_backend_deps
    
    print_success "🎉 Video Upscaler build completed successfully!"
    echo
    echo "Next steps:"
    echo "1. Start the backend server: cd backend && source venv/bin/activate && python src/main.py"
    echo "2. Start the frontend: cd frontend && npm run dev"
    echo "3. Open http://localhost:5173 in your browser"
    echo
    echo "For WebAssembly support, ensure Emscripten is installed and EMSDK is set."
}

# Run main function
main "$@"

