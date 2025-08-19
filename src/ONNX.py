# export_onnx_ai_forever.py
import torch
from RealESRGAN import RealESRGAN

device = 'cuda' if torch.cuda.is_available() else 'cpu'
scale = 4

torch.cuda.empty_cache()


# Initialize wrapper and load weights
wrapper = RealESRGAN(device, scale=scale)
wrapper.load_weights('weights/RealESRGAN_x4.pth', download=True)

model = wrapper.model  # <-- THIS is the actual nn.Module
model.eval()
model.to(device)

# Dummy input (NCHW)
dummy = torch.randn(1, 3, 360, 640, device=device)

# Export to ONNX
with torch.no_grad():
 

    torch.onnx.export(
        model,
        dummy,
        "realesrgan_x4.onnx",
        input_names=["input"],
        output_names=["output"],
        dynamic_axes={"input": {0: "N", 2: "H", 3: "W"},
                    "output": {0: "N", 2: "H", 3: "W"}},
        opset_version=17
    )

print("✅ Exported realesrgan_x4.onnx from AI-Forever model")
