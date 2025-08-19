import cv2
import torch
import numpy as np
from RealESRGAN import RealESRGAN

# ===== Load Real-ESRGAN model =====
device = 'cuda' if torch.cuda.is_available() else 'cpu'
print(f"🔹 Using device: {device}")

# Scale=4 means 4x upscaling
model = RealESRGAN(device, scale=4)

# Load pretrained weights (auto-download)
model.load_weights('weights/RealESRGAN_x4.pth', download=True)  # defaults to RealESRGAN_x4.pth

# ===== Open input video =====
input_path = 'Samples/lowres_480p.mp4'
cap = cv2.VideoCapture(input_path)

if not cap.isOpened():
    raise FileNotFoundError(f"❌ Cannot open video file: {input_path}")

# Get original video properties
orig_width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
orig_height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps = cap.get(cv2.CAP_PROP_FPS)

# Output resolution after upscaling
width = orig_width * 4
height = orig_height * 4

# ===== Output video writer =====
out = cv2.VideoWriter(
    'output.mp4',
    cv2.VideoWriter_fourcc(*'mp4v'),
    fps,
    (width, height)
)

print(f"📹 Processing video: {orig_width}x{orig_height} -> {width}x{height} @ {fps} FPS")

# ===== Process frames =====
frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
processed = 0

while True:
    ret, frame = cap.read()
    if not ret:
        break
    
    # Upscale frame
    upscaled = model.predict(frame)

    # Convert RGB → BGR for OpenCV
    upscaled = np.array(upscaled)    # Convert to NumPy array (RGB)
    out.write(upscaled)

    processed += 1
    if processed % 10 == 0:
        print(f"✅ Processed {processed}/{frame_count} frames")

# ===== Cleanup =====
cap.release()
out.release()
print("🎯 Upscaling complete! Output saved as output.mp4")
