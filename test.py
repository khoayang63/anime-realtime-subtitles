# test.py
# Script kiểm tra khả năng hoạt động của Kotoba-Whisper-v2.2 Standard ASR trên máy của bạn.

import sys
import os
import time
import numpy as np
import torch

# Cấu hình UTF-8 cho Terminal Windows để tránh lỗi hiển thị tiếng Việt
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

print("=" * 60)
print("BẮT ĐẦU KIỂM TRA PHIÊN BẢN KOTOBA-WHISPER-V2.2 STANDARD ASR")
print("=" * 60)

try:
    from transformers import pipeline
except ImportError:
    print("❌ LỖI: Chưa cài đặt thư viện 'transformers'.")
    print("Hãy chạy lệnh: .\\venv\\Scripts\\pip install transformers")
    sys.exit(1)

# 1. Khởi tạo Pipeline Standard ASR giống hệt server.py
model_id = "kotoba-tech/kotoba-whisper-v2.2"
torch_dtype = torch.float16 if torch.cuda.is_available() else torch.float32
device = "cuda:0" if torch.cuda.is_available() else "cpu"
model_kwargs = {"attn_implementation": "sdpa"} if torch.cuda.is_available() else {}

print(f"[*] Thiết bị phát hiện: {device}")
print(f"[*] Kiểu dữ liệu Tensor: {torch_dtype}")
print(f"[*] Đang tải mô hình Standard ASR '{model_id}' (trust_remote_code=False)...")

start_load = time.time()
try:
    pipe = pipeline(
        "automatic-speech-recognition",
        model=model_id,
        dtype=torch_dtype,
        device=device,
        model_kwargs=model_kwargs,
        batch_size=8,
        trust_remote_code=False,  # Dùng bộ nạp chuẩn siêu ổn định
    )
    load_time = time.time() - start_load
    print(f"✅ TẢI MÔ HÌNH THÀNH CÔNG! (Thời gian: {load_time:.2f} giây)")
    print(f"[*] Tên lớp Pipeline: {pipe.__class__.__name__}")
except Exception as load_err:
    print("\n❌ LỖI KHI TẢI PIPELINE:")
    import traceback
    traceback.print_exc()
    sys.exit(1)

# 2. Tạo dữ liệu âm thanh giả lập (2 giây, tần số 16kHz) để dịch thử nghiệm
print("\n[*] Đang tạo dữ liệu âm thanh giả lập (2 giây, tần số 16kHz)...")
sample_rate = 16000
duration = 2.0
t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
# Tạo sóng sin tần số 440Hz (tiếng bíp chuẩn)
dummy_audio = np.sin(2 * np.pi * 440 * t).astype(np.float32)

input_data = {"array": dummy_audio, "sampling_rate": sample_rate}

# 3. Tiến hành chạy thử dịch thuật (Inference)
print("[*] Đang chạy thử nghiệm dịch thuật (Inference)...")
start_infer = time.time()
try:
    # Gọi dịch thuật theo chuẩn Standard
    result = pipe(input_data, generate_kwargs={"language": "japanese", "task": "transcribe"})
    infer_time = time.time() - start_infer
    active_text = result.get("text", "").strip()
    
    print(f"✅ DỊCH THỬ THÀNH CÔNG! (Thời gian xử lý: {infer_time:.3f} giây)")
    print("\n" + "=" * 40)
    print("KẾT QUẢ DỊCH ĐƯỢC (TEXT):")
    print("=" * 40)
    print(f'"{active_text}"' if active_text else "(Âm thanh lặng / Không có chữ)")
    print("=" * 40)
    print(f"[!] CPU/GPU của bạn xử lý đoạn âm thanh 2.0s trong vòng chỉ {infer_time:.3f} giây!")
    
except Exception as infer_err:
    print("\n❌ LỖI KHI CHẠY DỊCH THUẬT (INFERENCE):")
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("\n" + "=" * 60)
print("KIỂM TRA HOÀN TẤT! HỆ THỐNG STANDARD ĐÃ SẴN SÀNG HOẠT ĐỘNG!")
print("=" * 60)
