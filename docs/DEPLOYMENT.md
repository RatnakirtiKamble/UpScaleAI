# Video Upscaler Deployment Guide

## Prerequisites

Before deploying the Video Upscaler system, ensure you have the following:

### System Requirements
- **Operating System**: Linux (Ubuntu 20.04+ recommended), macOS, or Windows
- **CPU**: x86_64 architecture with AVX2 support
- **Memory**: Minimum 8GB RAM, 16GB+ recommended
- **Storage**: 10GB+ free space for models and temporary files
- **Network**: Stable internet connection for model downloads

### Required Software
- **Python**: 3.8 or higher
- **Node.js**: 18.0 or higher
- **npm**: 8.0 or higher
- **CMake**: 3.15 or higher
- **Make**: GNU Make or equivalent
- **FFmpeg**: Latest stable version
- **Emscripten**: 3.0+ (for WebAssembly builds)

## Development Environment Setup

### 1. Clone Repository
```bash
git clone <repository-url>
cd VideoUpscaler
```

### 2. Install System Dependencies

#### Ubuntu/Debian
```bash
sudo apt update
sudo apt install -y \
    python3 \
    python3-pip \
    python3-venv \
    nodejs \
    npm \
    cmake \
    build-essential \
    ffmpeg \
    git
```

#### macOS
```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install dependencies
brew install python3 node cmake ffmpeg
```

#### Windows
```bash
# Install Chocolatey if not already installed
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install dependencies
choco install python nodejs cmake ffmpeg git
```

### 3. Install Emscripten (for WebAssembly)

#### Linux/macOS
```bash
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
./emsdk install latest
./emsdk activate latest
source ./emsdk_env.sh
```

#### Windows
```bash
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
emsdk.bat install latest
emsdk.bat activate latest
emsdk_env.bat
```

### 4. Build and Setup
```bash
# Make build script executable
chmod +x build.sh

# Run build script
./build.sh
```

## Production Deployment

### Docker Deployment (Recommended)

#### 1. Create Dockerfile
```dockerfile
# Backend Dockerfile
FROM python:3.9-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY backend/ .

# Create necessary directories
RUN mkdir -p uploads processed models

# Expose port
EXPOSE 8000

# Start application
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

#### 2. Create docker-compose.yml
```yaml
version: '3.8'

services:
  backend:
    build:
      context: .
      dockerfile: Dockerfile.backend
    ports:
      - "8000:8000"
    volumes:
      - ./weights:/app/models
      - video_uploads:/app/uploads
      - video_processed:/app/processed
    environment:
      - MAX_VIDEO_SIZE=524288000
    restart: unless-stopped

  client:
    build:
      context: ./client
      dockerfile: Dockerfile.client
    ports:
      - "3000:3000"
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  video_uploads:
  video_processed:
```

#### 3. Deploy with Docker
```bash
# Build and start services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

### Manual Production Deployment

#### 1. Backend Server Setup

##### Create System User
```bash
sudo useradd -r -s /bin/false video_upscaler
sudo mkdir -p /opt/video_upscaler
sudo chown video_upscaler:video_upscaler /opt/video_upscaler
```

##### Install Python Dependencies
```bash
cd /opt/video_upscaler
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

##### Create Systemd Service
```ini
# /etc/systemd/system/video-upscaler.service
[Unit]
Description=Video Upscaler Backend
After=network.target

[Service]
Type=simple
User=video_upscaler
Group=video_upscaler
WorkingDirectory=/opt/video_upscaler
Environment=PATH=/opt/video_upscaler/venv/bin
ExecStart=/opt/video_upscaler/venv/bin/python src/main.py
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

##### Start Service
```bash
sudo systemctl daemon-reload
sudo systemctl enable video-upscaler
sudo systemctl start video-upscaler
sudo systemctl status video-upscaler
```

#### 2. Frontend Deployment

##### Build Production Version
```bash
cd client
npm run build
```

##### Deploy to Web Server
```bash
# Copy build files to web server directory
sudo cp -r build/* /var/www/html/

# Set permissions
sudo chown -R www-data:www-data /var/www/html/
sudo chmod -R 755 /var/www/html/
```

##### Nginx Configuration
```nginx
# /etc/nginx/sites-available/video-upscaler
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/html;
    index index.html;

    # Handle React routing
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebAssembly files
    location ~* \.(wasm|js)$ {
        add_header Cache-Control "public, max-age=31536000";
    }
}
```

##### Enable Site
```bash
sudo ln -s /etc/nginx/sites-available/video-upscaler /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## Environment Configuration

### Environment Variables

#### Backend (.env)
```bash
# Server Configuration
HOST=0.0.0.0
PORT=8000
DEBUG=false

# Video Processing
MAX_VIDEO_SIZE=524288000
UPLOAD_DIR=uploads
PROCESSED_DIR=processed
MODELS_DIR=models

# Security
CORS_ORIGINS=http://localhost:3000,https://your-domain.com
SECRET_KEY=your-secret-key-here

# Database (if using)
DATABASE_URL=sqlite:///./video_upscaler.db
```

#### Frontend (.env)
```bash
REACT_APP_API_URL=http://localhost:8000
REACT_APP_WASM_PATH=/video_upscaler_wasm.wasm
REACT_APP_MODEL_PATH=/realesrgan_x4.onnx
```

## SSL/TLS Configuration

### Let's Encrypt Setup
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### Nginx SSL Configuration
```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    
    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options DENY always;
    add_header X-Content-Type-Options nosniff always;
    
    # ... rest of configuration
}
```

## Monitoring and Logging

### Log Configuration
```python
# backend/src/main.py
import logging

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('video_upscaler.log'),
        logging.StreamHandler()
    ]
)
```

### Health Checks
```bash
# Backend health check
curl -f http://localhost:8000/ || exit 1

# Frontend health check
curl -f http://localhost:3000/ || exit 1
```

### System Monitoring
```bash
# Monitor system resources
htop
iotop
nethogs

# Monitor logs
tail -f /opt/video_upscaler/video_upscaler.log
journalctl -u video-upscaler -f
```

## Backup and Recovery

### Backup Strategy
```bash
#!/bin/bash
# backup.sh
BACKUP_DIR="/backup/video_upscaler"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p "$BACKUP_DIR/$DATE"

# Backup application files
cp -r /opt/video_upscaler "$BACKUP_DIR/$DATE/"

# Backup uploaded videos
cp -r /opt/video_upscaler/uploads "$BACKUP_DIR/$DATE/"

# Backup processed videos
cp -r /opt/video_upscaler/processed "$BACKUP_DIR/$DATE/"

# Compress backup
tar -czf "$BACKUP_DIR/video_upscaler_$DATE.tar.gz" -C "$BACKUP_DIR" "$DATE"

# Clean up
rm -rf "$BACKUP_DIR/$DATE"

# Keep only last 7 days of backups
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +7 -delete
```

### Recovery Process
```bash
# Stop services
sudo systemctl stop video-upscaler

# Restore from backup
tar -xzf backup/video_upscaler_YYYYMMDD_HHMM.tar.gz
cp -r backup/YYYYMMDD_HHMM/video_upscaler/* /opt/video_upscaler/

# Restart services
sudo systemctl start video-upscaler
```

## Troubleshooting

### Common Issues

#### Backend Won't Start
```bash
# Check logs
sudo journalctl -u video-upscaler -f

# Check dependencies
source /opt/video_upscaler/venv/bin/activate
python -c "import fastapi; print('FastAPI OK')"
```

#### WebAssembly Not Loading
```bash
# Check browser console for errors
# Verify WASM files are accessible
curl -I http://your-domain.com/video_upscaler_wasm.wasm

# Check CORS configuration
# Ensure proper MIME types
```

#### Video Processing Fails
```bash
# Check FFmpeg installation
ffmpeg -version

# Check disk space
df -h

# Check file permissions
ls -la /opt/video_upscaler/uploads/
```

### Performance Tuning

#### Backend Optimization
```python
# Increase worker processes
uvicorn src.main:app --host 0.0.0.0 --port 8000 --workers 4

# Enable compression
app.add_middleware(GZipMiddleware, minimum_size=1000)
```

#### Frontend Optimization
```bash
# Enable gzip compression in Nginx
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
```

## Security Considerations

### Firewall Configuration
```bash
# Allow only necessary ports
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### Regular Updates
```bash
# Update system packages
sudo apt update && sudo apt upgrade

# Update Python dependencies
source /opt/video_upscaler/venv/bin/activate
pip install --upgrade -r requirements.txt

# Update Node.js dependencies
cd client && npm update
```

