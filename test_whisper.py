# test_whisper.py

import os
import sys
import ctypes

# Khắc phục lỗi hiển thị tiếng Nhật/ngoại ngữ trên Windows Terminal
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

# Tự động phát hiện và nạp các DLL CUDA/cuDNN từ môi trường ảo venv
try:
    import site
    for site_dir in site.getsitepackages():
        nvidia_dir = os.path.join(site_dir, "nvidia")
        if os.path.exists(nvidia_dir):
            for sub in os.listdir(nvidia_dir):
                bin_dir = os.path.join(nvidia_dir, sub, "bin")
                if os.path.exists(bin_dir):
                    os.add_dll_directory(bin_dir)
                    # Thêm vào PATH cho các thư viện C++ gọi LoadLibrary
                    os.environ["PATH"] = bin_dir + os.pathsep + os.environ["PATH"]
    
    # Load trước bằng ctypes để Windows giữ trong RAM (vượt qua giới hạn nạp DLL)
    try:
        ctypes.CDLL("cublasLt64_12.dll")
        ctypes.CDLL("cublas64_12.dll")
        ctypes.CDLL("cudnn64_9.dll")
        print("CUDA/cuDNN DLLs loaded successfully into memory.")
    except Exception as e:
        print(f"Lưu ý: Không thể load DLL trực tiếp: {e}")
except Exception as e:
    print(f"Lỗi cấu hình thư mục DLL: {e}")

from faster_whisper import WhisperModel

# Chạy trên GPU (cuda) với định dạng float16 (nhẹ và cực nhanh trên RTX 4060)
model = WhisperModel(
    "small",
    device="cuda",
    compute_type="float16"
)

segments, info = model.transcribe(
    "sample.webm"
)

print("Language:", info.language)

for seg in segments:
    print(
        f"[{seg.start:.2f} - {seg.end:.2f}]",
        seg.text
    )