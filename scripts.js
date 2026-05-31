// ==UserScript==
// @name         AI Subtitle Realtime (WebSocket PCM)
// @namespace    http://tampermonkey.net/
// @version      4.2
// @description  Dịch phụ đề Anime realtime siêu mượt 300ms, hỗ trợ co giãn blackboard responsive và dọn dẹp mã nguồn tối ưu
// @match        *://*.animevietsub.*/*
// @match        *://stream.googleapiscdn.com/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @connect      localhost
// ==/UserScript==

(function () {
    'use strict';

    const isTopWindow = (window.self === window.top);

    let sidebar = null;
    let listContainer = null;
    let textFlowContainer = null;
    let historySpan = null;
    let activeSpan = null;
    let resizeHandle = null;

    let isIntervalStarted = false;
    let isMinimized = false;

    // Các icon SVG chất lượng cao cho nút Thu nhỏ
    const minusSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
    const plusSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line><line x1="12" y1="5" x2="12" y2="19"></line></svg>`;

    // --- PHẦN 1: TẠO PANEL GIAO DIỆN GLASSMORPHISM RÌA TRÁI ---
    if (isTopWindow) {
        sidebar = document.createElement("div");
        sidebar.style.cssText = `
            position: fixed;
            left: 20px;
            top: 140px;
            width: 340px;
            height: 560px;
            background: rgba(10, 10, 16, 0.88);
            border: 1px solid rgba(0, 255, 213, 0.25);
            border-radius: 16px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.05);
            backdrop-filter: blur(20px);
            z-index: 2147483647;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            font-family: 'Outfit', 'Inter', system-ui, sans-serif;
            transition: height 0.4s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s ease;
        `;

        // Thanh tiêu đề tích hợp tính năng kéo thả & thu nhỏ
        const header = document.createElement("div");
        header.style.cssText = `
            padding: 12px 18px;
            background: rgba(255, 255, 255, 0.02);
            border-bottom: 1px solid rgba(255, 255, 255, 0.05);
            color: #00ffd5;
            font-size: 13px;
            font-weight: 800;
            letter-spacing: 1px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            cursor: grab;
            user-select: none;
            text-shadow: 0 0 10px rgba(0, 255, 213, 0.4);
        `;

        const titleWrapper = document.createElement("div");
        titleWrapper.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
        `;
        titleWrapper.innerHTML = `<span style="width: 8px; height: 8px; background: #00ffd5; border-radius: 50%; display: inline-block; box-shadow: 0 0 8px #00ffd5;"></span> JAPANESE TRANSCRIPT`;
        header.appendChild(titleWrapper);

        // Nút thu nhỏ
        const minBtn = document.createElement("div");
        minBtn.style.cssText = `
            width: 24px;
            height: 24px;
            border-radius: 6px;
            border: 1px solid rgba(0, 255, 213, 0.2);
            background: rgba(255, 255, 255, 0.03);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            color: #00ffd5;
            transition: all 0.2s ease;
        `;
        minBtn.innerHTML = minusSvg;

        minBtn.addEventListener("mouseenter", () => {
            minBtn.style.background = "rgba(0, 255, 213, 0.15)";
            minBtn.style.borderColor = "#00ffd5";
            minBtn.style.boxShadow = "0 0 8px rgba(0, 255, 213, 0.4)";
            minBtn.style.transform = "scale(1.05)";
        });
        minBtn.addEventListener("mouseleave", () => {
            minBtn.style.background = "rgba(255, 255, 255, 0.03)";
            minBtn.style.borderColor = "rgba(0, 255, 213, 0.2)";
            minBtn.style.boxShadow = "none";
            minBtn.style.transform = "scale(1)";
        });

        // Xử lý sự kiện thu nhỏ / phóng to
        minBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            isMinimized = !isMinimized;
            if (isMinimized) {
                sidebar.style.height = "48px";
                sidebar.style.borderColor = "rgba(0, 255, 213, 0.1)";
                listContainer.style.opacity = "0";
                listContainer.style.pointerEvents = "none";
                resizeHandle.style.display = "none"; // Ẩn góc co giãn khi thu nhỏ
                minBtn.innerHTML = plusSvg;
            } else {
                sidebar.style.height = "560px";
                sidebar.style.borderColor = "rgba(0, 255, 213, 0.25)";
                listContainer.style.opacity = "1";
                listContainer.style.pointerEvents = "auto";
                resizeHandle.style.display = "block"; // Hiện lại góc co giãn
                minBtn.innerHTML = minusSvg;
                setTimeout(() => {
                    listContainer.scrollTop = listContainer.scrollHeight;
                }, 100);
            }
        });

        header.appendChild(minBtn);
        sidebar.appendChild(header);

        listContainer = document.createElement("div");
        listContainer.style.cssText = `
            flex: 1;
            padding: 20px;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            scroll-behavior: smooth;
            transition: opacity 0.3s ease;
        `;

        const style = document.createElement('style');
        style.innerHTML = `
            ::-webkit-scrollbar { width: 4px; }
            ::-webkit-scrollbar-track { background: rgba(0,0,0,0.1); }
            ::-webkit-scrollbar-thumb { background: rgba(0, 255, 213, 0.25); border-radius: 2px; }
            ::-webkit-scrollbar-thumb:hover { background: rgba(0, 255, 213, 0.5); }
        `;
        document.head.appendChild(style);

        textFlowContainer = document.createElement("div");
        textFlowContainer.style.cssText = `
            line-height: 1.8;
            font-size: 16px;
            text-align: justify;
            word-break: break-word;
            white-space: pre-wrap;
        `;

        historySpan = document.createElement("span");
        historySpan.style.cssText = `
            color: rgba(243, 244, 246, 0.5);
            font-weight: 500;
        `;

        activeSpan = document.createElement("span");
        activeSpan.style.cssText = `
            color: #00ffd5;
            font-weight: 700;
            text-shadow: 0 0 8px rgba(0, 255, 213, 0.4);
        `;

        textFlowContainer.appendChild(historySpan);
        textFlowContainer.appendChild(activeSpan);
        listContainer.appendChild(textFlowContainer);
        sidebar.appendChild(listContainer);

        // --- GÓC KÉO CO GIÃN ĐA CHIỀU (RESIZE HANDLE) ---
        resizeHandle = document.createElement("div");
        resizeHandle.style.cssText = `
            position: absolute;
            right: 0;
            bottom: 0;
            width: 14px;
            height: 14px;
            cursor: se-resize;
            background: linear-gradient(135deg, transparent 40%, rgba(0, 255, 213, 0.5) 40%, rgba(0, 255, 213, 0.5) 60%, transparent 60%, transparent 80%, rgba(0, 255, 213, 0.5) 80%);
            border-bottom-right-radius: 16px;
            z-index: 2147483647;
        `;
        sidebar.appendChild(resizeHandle);

        document.body.appendChild(sidebar);

        // --- XỬ LÝ KÉO THẢ THANH TIÊU ĐỀ ---
        let isDragging = false;
        let dragOffsetX, dragOffsetY;

        header.addEventListener("mousedown", (e) => {
            if (e.button !== 0 || e.target.closest("div") === minBtn) return;
            isDragging = true;
            header.style.cursor = "grabbing";

            dragOffsetX = e.clientX - sidebar.offsetLeft;
            dragOffsetY = e.clientY - sidebar.offsetTop;

            document.addEventListener("mousemove", onMouseMoveDrag);
            document.addEventListener("mouseup", onMouseUpDrag);
        });

        function onMouseMoveDrag(e) {
            if (!isDragging) return;
            let newLeft = e.clientX - dragOffsetX;
            let newTop = e.clientY - dragOffsetY;

            const minX = 10;
            const maxX = window.innerWidth - sidebar.offsetWidth - 10;
            const minY = 10;
            const maxY = window.innerHeight - sidebar.offsetHeight - 10;

            newLeft = Math.max(minX, Math.min(newLeft, maxX));
            newTop = Math.max(minY, Math.min(newTop, maxY));

            sidebar.style.left = `${newLeft}px`;
            sidebar.style.top = `${newTop}px`;
        }

        function onMouseUpDrag() {
            isDragging = false;
            header.style.cursor = "grab";
            document.removeEventListener("mousemove", onMouseMoveDrag);
            document.removeEventListener("mouseup", onMouseUpDrag);
        }

        // --- XỬ LÝ KÉO ĐỂ THAY ĐỔI KÍCH THƯỚC (RESIZE) ---
        let isResizing = false;

        resizeHandle.addEventListener("mousedown", (e) => {
            e.stopPropagation();
            e.preventDefault();
            isResizing = true;

            const startWidth = sidebar.offsetWidth;
            const startHeight = sidebar.offsetHeight;
            const startX = e.clientX;
            const startY = e.clientY;

            function onMouseMoveResize(ev) {
                if (!isResizing) return;
                let newWidth = startWidth + (ev.clientX - startX);
                let newHeight = startHeight + (ev.clientY - startY);

                // Giới hạn tỉ lệ tối thiểu/tối đa an toàn
                newWidth = Math.max(260, Math.min(newWidth, window.innerWidth - sidebar.offsetLeft - 10));
                newHeight = Math.max(160, Math.min(newHeight, window.innerHeight - sidebar.offsetTop - 10));

                sidebar.style.width = `${newWidth}px`;
                sidebar.style.height = `${newHeight}px`;

                // Tự động cuộn màn hình hiển thị để khớp với size mới
                listContainer.scrollTop = listContainer.scrollHeight;
            }

            function onMouseUpResize() {
                isResizing = false;
                document.removeEventListener("mousemove", onMouseMoveResize);
                document.removeEventListener("mouseup", onMouseUpResize);
            }

            document.addEventListener("mousemove", onMouseMoveResize);
            document.addEventListener("mouseup", onMouseUpResize);
        });

        window.addEventListener("message", (event) => {
            if (event.data && event.data.type === "AI_SUBTITLE_REALTIME") {
                handleTextVAD(event.data.history, event.data.active);
            }
        });
    }

    // --- PHẦN 2: THUẬT TOÁN HIỂN THỊ VAD SIÊU SẠCH (ĐÃ LƯỢC BỎ MÃ THỪA) ---
    function handleTextVAD(history, active) {
        historySpan.textContent = history + (history ? " " : "");
        activeSpan.textContent = active;

        if (!isMinimized) {
            setTimeout(() => {
                listContainer.scrollTo({
                    top: listContainer.scrollHeight,
                    behavior: 'smooth'
                });
            }, 30);
        }
    }

    // --- PHẦN 3: THU THẬP & STREAM PCM 300ms TRỰC TIẾP ---
    const sessionId = Math.random().toString(36).substring(2, 10);
    let audioCtx = null;
    let audioSource = null;
    let processorNode = null;
    let isRecording = false;
    let audioChunks = [];
    let isSending = false;

    function downsampleBuffer(buffer, fromSampleRate, toSampleRate) {
        if (fromSampleRate === toSampleRate) return buffer;
        const ratio = fromSampleRate / toSampleRate;
        const newLength = Math.round(buffer.length / ratio);
        const result = new Float32Array(newLength);
        let offsetResult = 0;
        let offsetBuffer = 0;
        while (offsetResult < result.length) {
            const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
            let accum = 0, count = 0;
            for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
                accum += buffer[i];
                count++;
            }
            result[offsetResult] = count > 0 ? accum / count : 0;
            offsetResult++;
            offsetBuffer = nextOffsetBuffer;
        }
        return result;
    }

    function mergeBuffers(buffers) {
        let totalLength = 0;
        for (let i = 0; i < buffers.length; i++) {
            totalLength += buffers[i].length;
        }
        let result = new Float32Array(totalLength);
        let offset = 0;
        for (let i = 0; i < buffers.length; i++) {
            result.set(buffers[i], offset);
            offset += buffers[i].length;
        }
        return result;
    }

    function sendAudioData() {
        if (isSending || audioChunks.length === 0 || !audioCtx) return;

        isSending = true;
        const mergedBuffer = mergeBuffers(audioChunks);
        audioChunks = [];

        const inputSampleRate = audioCtx.sampleRate;
        const targetSampleRate = 16000;
        const downsampled = downsampleBuffer(mergedBuffer, inputSampleRate, targetSampleRate);

        GM_xmlhttpRequest({
            method: "POST",
            url: `http://127.0.0.1:8001/stream_pcm?session_id=${sessionId}`,
            headers: {
                "Content-Type": "application/octet-stream"
            },
            data: downsampled.buffer,
            binary: true,
            onload: function (response) {
                isSending = false;
                try {
                    const res = JSON.parse(response.responseText);
                    if (res.history !== undefined && res.active !== undefined) {
                        if (isTopWindow) {
                            handleTextVAD(res.history, res.active);
                        } else {
                            window.top.postMessage({
                                type: "AI_SUBTITLE_REALTIME",
                                history: res.history,
                                active: res.active
                            }, "*");
                        }
                    }
                } catch (e) { }
            },
            onerror: function (err) {
                isSending = false;
                console.error("Lỗi gửi PCM:", err);
            }
        });
    }

    function startRealtimeAudio(video) {
        if (isRecording) return;

        try {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            video.crossOrigin = "anonymous";

            audioSource = audioCtx.createMediaElementSource(video);
            audioSource.connect(audioCtx.destination);

            processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
            audioSource.connect(processorNode);
            processorNode.connect(audioCtx.destination);

            processorNode.onaudioprocess = (e) => {
                if (video.paused) return;
                const inputBuffer = e.inputBuffer.getChannelData(0);
                audioChunks.push(new Float32Array(inputBuffer));
            };

            isRecording = true;
            console.log("Realtime Audio Capturing started.");

            if (!isIntervalStarted) {
                isIntervalStarted = true;
                setInterval(sendAudioData, 300);
            }
        } catch (err) {
            console.warn("MediaElementSource failed, running fallback captureStream:", err);
            fallbackCaptureStream(video);
        }
    }

    function fallbackCaptureStream(video) {
        try {
            const stream = video.captureStream ? video.captureStream() : video.mozCaptureStream();
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            audioSource = audioCtx.createMediaStreamSource(stream);

            processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
            audioSource.connect(processorNode);
            processorNode.connect(audioCtx.destination);

            processorNode.onaudioprocess = (e) => {
                if (video.paused) return;
                const inputBuffer = e.inputBuffer.getChannelData(0);
                audioChunks.push(new Float32Array(inputBuffer));
            };

            isRecording = true;
            console.log("Fallback captureStream started.");

            if (!isIntervalStarted) {
                isIntervalStarted = true;
                setInterval(sendAudioData, 300);
            }
        } catch (e) {
            console.error("Audio capturing not available:", e);
        }
    }

    const timer = setInterval(() => {
        const video = document.querySelector("video");
        if (!video) return;

        if (!video.paused && video.readyState >= 3) {
            clearInterval(timer);
            console.log("VIDEO DETECTED & READY");
            startRealtimeAudio(video);
        }
    }, 1000);
})();
