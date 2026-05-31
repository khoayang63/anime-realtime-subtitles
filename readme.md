# 🎙️ Real-time AI Subtitle (Kotoba-Whisper-v2.2 Standard ASR)

A real-time Japanese speech-to-text recognition system designed to display live subtitles directly in the browser when watching Anime.

The project consists of two core components:
1. **FastAPI Backend (Python):** Runs the highly optimized `Kotoba-Whisper-v2.2` model on your local GPU (NVIDIA CUDA) for blazing-fast inference.
2. **UserScript (Tampermonkey):** A sleek glassmorphic desktop panel that automatically captures audio stream from the HTML5 `<video>` tag and sends PCM data to the backend server every 300ms.

---

## 🔥 Key Features

* **High-Performance Inference:** Runs model inference directly on NVIDIA GPU (CUDA), minimizing latency to keep subtitles perfectly in sync.
* **Glassmorphic UI:** Translucent, frosted-glass blackboard panel designed to provide a premium, modern aesthetic that blends perfectly with video interfaces.
* **Smart Drag & Resize:** 
  * Drag the header to position the blackboard anywhere on the screen, preventing it from obstructing native subtitles.
  * Drag the bottom-right handle to dynamically resize the blackboard width and height.
* **Minimize Mode:** Collapse the panel into a compact, thin bar (`48px` high) with a single click while preserving full conversation history.
* **Integrated Dynamic VAD:** Automatic silence detection (VAD) handles sentence boundary finalization, clear buffers, and sweeps idle sessions after 30 seconds to prevent RAM leakage.
* **Security Bypass:** Built to natively bypass browser security constraints including CORS, CSP (Content Security Policy), and HTTPS Mixed Content.

---

## 🛠️ Step-by-Step Installation

### 1. Set Up Python Virtual Environment
Requires Python 3.10 or higher.

Open **PowerShell** or **Command Prompt (CMD)** in the project directory, then run:
```powershell
# Create virtual environment
python -m venv venv

# Activate (PowerShell):
.\venv\Scripts\Activate.ps1

# Activate (Command Prompt / CMD):
.\venv\Scripts\activate.bat
```

---

### 2. Install PyTorch with CUDA Support (Crucial for GPU Acceleration)
To utilize the power of your NVIDIA graphics card (e.g., RTX 4060) for high-speed local inference, you should install the CUDA-enabled version of PyTorch.

Run the following command to install PyTorch and TorchAudio with CUDA 12.1 support:
```powershell
pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu121
```

#### 🔍 Verify GPU Acceleration:
After installation, verify that PyTorch detects your GPU by running:
```powershell
python -c "import torch; print('CUDA Available:', torch.cuda.is_available())"
```
* If it prints **`CUDA Available: True`**, your GPU is successfully configured and ready!
* If it prints `False`, the system will fall back to CPU inference, which is significantly slower.

---

### 3. Install Additional Dependencies
After setting up PyTorch CUDA, install the remaining requirements:
```powershell
pip install -r requirements.txt
```

---

### 4. Run Pre-flight Diagnostic Check
Run the standalone diagnostic script to ensure the speech recognition model loads successfully on the GPU and performs inference correctly:
```powershell
python test.py
```
If the transcription output displays successfully, the system is 100% ready!

---

## 🚀 Launch & Usage

### Step 1: Start Backend Server
Run the FastAPI backend using the Uvicorn ASGI server:
```powershell
.\venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8001 --reload
```

### Step 2: Install browser UserScript
1. Ensure the **Tampermonkey** extension is installed in your browser.
2. Create a new script in Tampermonkey.
3. Copy all code from the local [scripts.js](file:///c:/Users/OS/Desktop/animevsub_subtitle/scripts.js) file, paste it into the editor, and save (`Ctrl + S`).

### Step 3: Enjoy Anime!
1. Go to `animevietsub` (e.g., `animevietsub.site` or its current active domain).
2. Open an episode and press **Play**.
3. The glassmorphic blackboard panel will automatically appear on the screen and render live subtitles matching the characters' speech in real-time.

Enjoy your viewing experience! 🎬
