# Video Upscaler - Quick Start Guide

Get your video upscaling system running in under 10 minutes! 🚀

## 🎯 What You'll Build

A real-time video upscaling system with:
- **Backend**: Fast video streaming server
- **Frontend**: Beautiful web interface
- **AI Engine**: 4x upscaling with RealESRGAN
- **Performance**: WebAssembly-optimized C++ inference

## ⚡ Quick Start (5 minutes)

### 1. Prerequisites Check
```bash
# Check if you have the required tools
python3 --version  # Should be 3.8+
node --version     # Should be 18+
npm --version      # Should be 8+
ffmpeg -version    # Should be installed
```

**Missing something?** Install with:
```bash
# Ubuntu/Debian
sudo apt update && sudo apt install python3 python3-pip nodejs npm ffmpeg

# macOS
brew install python3 node ffmpeg

# Windows
choco install python nodejs ffmpeg
```

### 2. Clone & Setup
```bash
git clone <your-repo-url>
cd VideoUpscaler
chmod +x build.sh
./build.sh
```

### 3. Start the System
```bash
# Terminal 1: Start backend
cd backend
source venv/bin/activate
python src/main.py

# Terminal 2: Start frontend
cd frontend
npm run dev
```

### 4. Open Your Browser
Navigate to `http://localhost:5173` and start upscaling videos! 🎉

## 🔧 What Just Happened?

The build script automatically:
- ✅ Installed Python dependencies
- ✅ Installed Node.js dependencies  
- ✅ Built the C++ model
- ✅ Set up WebAssembly compilation
- ✅ Copied model files to the right places

## 📁 Project Structure

```
VideoUpscaler/
├── frontend/          # Vite React app
├── backend/           # Python FastAPI server
├── cpp_model/         # C++ upscaling engine
├── weights/           # AI models
└── docs/             # Documentation
```

## 🎬 How to Use

### 1. Upload a Video
- Drag & drop any video file (MP4, AVI, MOV, etc.)
- Max size: 500MB
- Supported formats: MP4, AVI, MOV, MKV, WebM

### 2. Wait for Processing
- Backend compresses your video for streaming
- Status updates in real-time
- Usually takes 30 seconds to 2 minutes

### 3. Upscale with AI
- Click "Upscale Video" button
- WebAssembly engine processes frames
- Real-time progress tracking
- 4x resolution increase (e.g., 720p → 2880p)

### 4. Download Result
- High-quality upscaled video
- Same format as input
- Ready for professional use

## 🚀 Performance Tips

### For Best Results
- **Input Quality**: Higher quality input = better output
- **Resolution**: Works best with 480p+ videos
- **Format**: MP4 gives best compression/quality balance
- **Length**: Shorter videos process faster

### Expected Performance
- **Processing Speed**: ~30ms per frame
- **Memory Usage**: ~500MB for model
- **Quality**: Comparable to RealESRGAN
- **Output**: 4x resolution increase

## 🐛 Common Issues & Fixes

### "WebAssembly not loading"
```bash
# Check if Emscripten is installed
echo $EMSDK

# If not set, install Emscripten:
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
./emsdk install latest
./emsdk activate latest
source ./emsdk_env.sh
```

### "Backend won't start"
```bash
# Check if port 8000 is free
lsof -i :8000

# Kill process if needed
kill -9 <PID>

# Or use different port
python src/main.py --port 8001
```

### "Video upload fails"
```bash
# Check file size (max 500MB)
ls -lh your_video.mp4

# Check file format
file your_video.mp4

# Ensure FFmpeg is installed
ffmpeg -version
```

## 🔍 What's Happening Under the Hood?

### Backend (Python/FastAPI)
- Accepts video uploads
- Compresses with FFmpeg
- Streams compressed video
- Manages video metadata

### Frontend (Vite + React)
- Beautiful drag & drop interface
- Real-time progress tracking
- Video playback controls
- Download management

### AI Engine (C++/WebAssembly)
- Loads RealESRGAN model
- Processes frames in real-time
- Optimized memory management
- Hardware acceleration ready

## 📊 System Requirements

### Minimum
- **CPU**: 4 cores, 2.5GHz
- **RAM**: 8GB
- **Storage**: 10GB free
- **OS**: Linux/macOS/Windows

### Recommended
- **CPU**: 8 cores, 3.0GHz+
- **RAM**: 16GB+
- **Storage**: 50GB+ free
- **GPU**: NVIDIA GPU (optional)

## 🎯 Next Steps

### Immediate
1. **Test with sample video**: Try the samples in `/Samples/`
2. **Adjust quality settings**: Modify compression parameters
3. **Monitor performance**: Check processing times

### Advanced
1. **Custom models**: Add your own ONNX models
2. **Batch processing**: Process multiple videos
3. **GPU acceleration**: Enable CUDA support
4. **Production deployment**: Use Docker/cloud

## 📚 Learn More

- **Architecture**: See `docs/ARCHITECTURE.md`
- **Deployment**: See `docs/DEPLOYMENT.md`
- **API Reference**: Visit `http://localhost:8000/docs`
- **Code Structure**: Explore the source code

## 🤝 Getting Help

### Debug Mode
```bash
# Backend with debug
cd backend
source venv/bin/activate
python src/main.py --log-level debug

# Frontend with debug
cd frontend
npm run dev
```

### Logs
```bash
# Backend logs
tail -f backend/video_upscaler.log

# Frontend logs
# Check browser console (F12)
```

### Community
- **Issues**: GitHub Issues
- **Discussions**: GitHub Discussions
- **Wiki**: Project Wiki

## 🎉 You're All Set!

Your video upscaling system is now running! 

**Quick test**: Upload a video from `/Samples/` and watch the magic happen.

**Questions?** Check the documentation or open an issue.

**Happy upscaling!** 🚀✨

