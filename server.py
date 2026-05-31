# server.py

import warnings
warnings.filterwarnings("ignore")

import sys
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

import time
import tempfile
import numpy as np
import torch
from fastapi import FastAPI, Request, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from transformers import pipeline
import os

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Khởi tạo Kotoba-Whisper-v2.2 Standard ASR siêu tốc độ (Không cần Hugging Face Token, chạy dưới 50ms)
print("Initializing Kotoba-Whisper-v2.2 Standard ASR...")
model_id = "kotoba-tech/kotoba-whisper-v2.2"
torch_dtype = torch.float16 if torch.cuda.is_available() else torch.float32
device = "cuda:0" if torch.cuda.is_available() else "cpu"
model_kwargs = {"attn_implementation": "sdpa"} if torch.cuda.is_available() else {}

pipe = pipeline(
    "automatic-speech-recognition",
    model=model_id,
    dtype=torch_dtype,
    device=device,
    model_kwargs=model_kwargs,
    batch_size=8,
    trust_remote_code=False,  # Bỏ chế độ custom để tránh lỗi sập DLL C++ trên Windows
)
print(f"Kotoba-Whisper-v2.2 Standard ASR initialized successfully on {device} (Class: {pipe.__class__.__name__})!")


# --- 2. Bộ nhớ đệm phiên âm theo Session ID (VAD & Adaptive Noise Gate) ---
SILENCE_THRESHOLD = 0.012       # Ngưỡng năng lượng âm lặng (RMS) để nhận diện dừng nói
SILENCE_CHUNKS_LIMIT = 2        # Số lượng chunk lặng liên tiếp (2 chunk x 300ms = 0.6s) để ngắt câu

session_buffers = {}
session_last_active = {}
session_histories = {}          # Lưu lịch sử các câu thoại đã chốt
session_silence_counters = {}   # Bộ đếm các chunk im lặng liên tiếp

@app.post("/stream_pcm")
async def stream_pcm(request: Request, session_id: str = "default"):
    # Dọn dẹp các session không hoạt động > 30s để tránh rò rỉ RAM
    now = time.time()
    for sid in list(session_last_active.keys()):
        if now - session_last_active[sid] > 30:
            session_buffers.pop(sid, None)
            session_last_active.pop(sid, None)
            session_histories.pop(sid, None)
            session_silence_counters.pop(sid, None)
            
    # Nhận dữ liệu Float32 PCM từ request body
    data = await request.body()
    if not data:
        return {"history": "", "active": ""}
        
    chunk = np.frombuffer(data, dtype=np.float32)
    
    # Tính toán năng lượng âm lượng RMS của chunk hiện tại
    rms = np.sqrt(np.mean(chunk**2)) if len(chunk) > 0 else 0
    
    # Khởi tạo trạng thái cho session mới nếu chưa có
    if session_id not in session_histories:
        session_histories[session_id] = []
    if session_id not in session_silence_counters:
        session_silence_counters[session_id] = 0
        
    sample_rate = 16000
    max_duration = 7  # Giữ tối đa 7 giây ngữ cảnh
    max_samples = sample_rate * max_duration
    
    # Lấy hoặc khởi tạo buffer của session hiện tại
    buffer = session_buffers.get(session_id, np.zeros(0, dtype=np.float32))
    buffer = np.append(buffer, chunk)
    
    # Cập nhật bộ đếm âm lặng (VAD)
    if rms < SILENCE_THRESHOLD:
        session_silence_counters[session_id] += 1
    else:
        session_silence_counters[session_id] = 0
        
    # Phát hiện chốt câu thoại
    should_finalize = False
    if session_silence_counters[session_id] >= SILENCE_CHUNKS_LIMIT:
        should_finalize = True
    elif len(buffer) >= max_samples:
        should_finalize = True
        
    if len(buffer) > max_samples:
        buffer = buffer[-max_samples:]
        
    session_buffers[session_id] = buffer
    session_last_active[session_id] = now
    
    active_text = ""
    if len(buffer) >= (sample_rate * 1.0):
        start_time = time.time()
        input_data = {"array": buffer, "sampling_rate": sample_rate}
        result = pipe(input_data, generate_kwargs={"language": "japanese", "task": "transcribe"})
        active_text = result.get("text", "").strip()
            
        elapsed = time.time() - start_time
        print(f"[PCM] Device: {pipe.device} | Dtype: {pipe.torch_dtype} | Time: {elapsed:.3f}s | Audio: {len(buffer)/sample_rate:.1f}s | RMS: {rms:.4f} | Text: {active_text}")
        
    # Xử lý chốt câu thoại và làm sạch buffer
    if should_finalize and len(buffer) >= (sample_rate * 1.0) and active_text.strip():
        # Thêm vào mảng lịch sử vĩnh viễn
        session_histories[session_id].append(active_text)
        # Bơm rỗng buffer để chặn đứng hoàn toàn hiện tượng lặp từ!
        session_buffers[session_id] = np.zeros(0, dtype=np.float32)
        session_silence_counters[session_id] = 0
        active_text = ""
        print(f"--- [VAD FINALIZE] Sentence completed! Clearing buffer for session: {session_id} ---")
        
    # Giới hạn số dòng lịch sử lưu trữ để tối ưu hóa truyền tải và hiển thị
    history_lines = session_histories[session_id]
    if len(history_lines) > 50:
        history_lines = history_lines[-50:]
        session_histories[session_id] = history_lines
        
    history_text = " \n ".join(history_lines).strip()
    
    return {"history": history_text, "active": active_text}