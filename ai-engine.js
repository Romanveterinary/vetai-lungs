window.VetAIEngine = (() => {
  const INPUT_SIZE = 640;
  const CLASSES = ["healthy", "hemoaspiration", "other_pathology", "pneumonia"];
  const COLORS = {
    healthy: "#10b981",
    hemoaspiration: "#a855f7",
    other_pathology: "#f59e0b",
    pneumonia: "#ef4444"
  };

  let session = null;

  async function init(modelPath = "models/best.onnx") {
    if (session) return true;
    ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
    ort.env.wasm.numThreads = 1;
    session = await ort.InferenceSession.create(modelPath, {
      executionProviders: ["wasm"]
    });
    return true;
  }

  function isReady() {
    return Boolean(session);
  }

  function preprocessLetterbox(imgSource) {
    const srcW = imgSource.videoWidth || imgSource.naturalWidth || imgSource.width;
    const srcH = imgSource.videoHeight || imgSource.naturalHeight || imgSource.height;
    const scale = Math.min(INPUT_SIZE / srcW, INPUT_SIZE / srcH);
    const newW = Math.round(srcW * scale);
    const newH = Math.round(srcH * scale);
    const padX = Math.floor((INPUT_SIZE - newW) / 2);
    const padY = Math.floor((INPUT_SIZE - newH) / 2);

    const off = document.createElement("canvas");
    off.width = INPUT_SIZE;
    off.height = INPUT_SIZE;
    const ctx = off.getContext("2d");
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
    ctx.drawImage(imgSource, padX, padY, newW, newH);

    const { data } = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE);
    const float32 = new Float32Array(3 * INPUT_SIZE * INPUT_SIZE);
    const area = INPUT_SIZE * INPUT_SIZE;
    for (let i = 0; i < area; i++) {
      float32[i] = data[i * 4] / 255.0;
      float32[area + i] = data[i * 4 + 1] / 255.0;
      float32[2 * area + i] = data[i * 4 + 2] / 255.0;
    }

    return {
      tensor: new ort.Tensor("float32", float32, [1, 3, INPUT_SIZE, INPUT_SIZE]),
      rgba: data,
      srcW,
      srcH,
      scale,
      padX,
      padY
    };
  }

  function computeTissueRatio(rgba, x1, y1, x2, y2, prep) {
    // Map source box coordinates back to 640x640 letterbox coordinates
    const lx1 = Math.max(0, Math.floor(x1 * prep.scale + prep.padX));
    const ly1 = Math.max(0, Math.floor(y1 * prep.scale + prep.padY));
    const lx2 = Math.min(INPUT_SIZE, Math.ceil(x2 * prep.scale + prep.padX));
    const ly2 = Math.min(INPUT_SIZE, Math.ceil(y2 * prep.scale + prep.padY));
    let total = 0;
    let tissue = 0;
    for (let y = ly1; y < ly2; y += 2) {
      for (let x = lx1; x < lx2; x += 2) {
        const idx = (y * INPUT_SIZE + x) * 4;
        const r = rgba[idx];
        const g = rgba[idx + 1];
        const b = rgba[idx + 2];
        total++;
        // Biological lung/blood tissue: pink-red dominates yellow/beige/grey tones
        if (r > 65 && r >= g * 1.25 && r >= b * 1.25 && r - g >= 25) {
          tissue++;
        }
      }
    }
    return total > 0 ? tissue / total : 0;
  }

  function iou(a, b) {
    const x1 = Math.max(a.x1, b.x1);
    const y1 = Math.max(a.y1, b.y1);
    const x2 = Math.min(a.x2, b.x2);
    const y2 = Math.min(a.y2, b.y2);
    const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    const areaA = (a.x2 - a.x1) * (a.y2 - a.y1);
    const areaB = (b.x2 - b.x1) * (b.y2 - b.y1);
    return inter / (areaA + areaB - inter + 1e-6);
  }

  function nms(boxes, iouThresh = 0.45) {
    boxes.sort((a, b) => b.score - a.score);
    const kept = [];
    while (boxes.length) {
      const cur = boxes.shift();
      kept.push(cur);
      boxes = boxes.filter(b => b.cls !== cur.cls || iou(cur, b) < iouThresh);
    }
    return kept;
  }

  async function detect(imgSource, confThresh = 0.25) {
    if (!session) throw new Error("Model not loaded");
    const prep = preprocessLetterbox(imgSource);
    const inputName = session.inputNames[0];
    const feeds = { [inputName]: prep.tensor };
    const results = await session.run(feeds);
    const output = results[session.outputNames[0]];
    const data = output.data;
    const dims = output.dims; // [1, 8, 8400]

    const numChannels = dims[1];
    const numBoxes = dims[2];
    const rawBoxes = [];

    for (let i = 0; i < numBoxes; i++) {
      let bestCls = -1;
      let bestScore = 0;
      for (let c = 0; c < CLASSES.length; c++) {
        const score = data[(4 + c) * numBoxes + i];
        if (score > bestScore) {
          bestScore = score;
          bestCls = c;
        }
      }
      if (bestScore < confThresh) continue;

      const cx = data[0 * numBoxes + i];
      const cy = data[1 * numBoxes + i];
      const w = data[2 * numBoxes + i];
      const h = data[3 * numBoxes + i];

      const x1 = Math.max(0, (cx - w / 2 - prep.padX) / prep.scale);
      const y1 = Math.max(0, (cy - h / 2 - prep.padY) / prep.scale);
      const x2 = Math.min(prep.srcW, (cx + w / 2 - prep.padX) / prep.scale);
      const y2 = Math.min(prep.srcH, (cy + h / 2 - prep.padY) / prep.scale);

      if (x2 <= x1 || y2 <= y1) continue;
      const clsName = CLASSES[bestCls];
      if (clsName === "healthy" && bestScore < 0.60) continue;

      rawBoxes.push({
        cls: clsName,
        clsIdx: bestCls,
        score: bestScore,
        x1, y1, x2, y2
      });
    }

    let detections = nms(rawBoxes, 0.45);
    // Filter out false detections on non-biological backgrounds (landscapes, walls, paper)
    detections = detections.filter(d => computeTissueRatio(prep.rgba, d.x1, d.y1, d.x2, d.y2, prep) >= 0.14);

    const centerTissue = computeTissueRatio(
      prep.rgba,
      prep.srcW * 0.15,
      prep.srcH * 0.15,
      prep.srcW * 0.85,
      prep.srcH * 0.85,
      prep
    );
    const organDetected = detections.length > 0 || centerTissue >= 0.15;

    const classMaxProb = {};
    CLASSES.forEach(c => (classMaxProb[c] = 0));

    let healthyArea = 0;
    let pathArea = 0;
    for (const d of detections) {
      if (d.score > classMaxProb[d.cls]) classMaxProb[d.cls] = d.score;
      const boxArea = (d.x2 - d.x1) * (d.y2 - d.y1);
      if (d.cls === "healthy") healthyArea += boxArea;
      else pathArea += boxArea;
    }

    const totalOrganArea = Math.max(healthyArea + pathArea, prep.srcW * prep.srcH * 0.55);
    const affectedPct = Math.min(100, Math.round((pathArea / totalOrganArea) * 100));

    return {
      organDetected,
      detections,
      classMaxProb,
      affectedPct,
      srcW: prep.srcW,
      srcH: prep.srcH
    };
  }

  function drawOverlay(canvas, imgSource, detections, langDict) {
    const w = imgSource.videoWidth || imgSource.naturalWidth || imgSource.width;
    const h = imgSource.videoHeight || imgSource.naturalHeight || imgSource.height;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(imgSource, 0, 0, w, h);

    const lineW = Math.max(3, Math.round(Math.min(w, h) / 220));
    const fontSize = Math.max(15, Math.round(Math.min(w, h) / 36));
    ctx.font = `bold ${fontSize}px sans-serif`;

    for (const d of detections) {
      const color = COLORS[d.cls] || "#38bdf8";
      const labelName = langDict.classes[d.cls]?.short || d.cls;
      const text = `${labelName} ${Math.round(d.score * 100)}%`;

      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      ctx.strokeRect(d.x1, d.y1, d.x2 - d.x1, d.y2 - d.y1);

      const tw = ctx.measureText(text).width + 12;
      const th = fontSize + 10;
      const ly = Math.max(0, d.y1 - th);
      ctx.fillStyle = color;
      ctx.fillRect(d.x1, ly, tw, th);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(text, d.x1 + 6, ly + fontSize + 2);
    }
  }

  return { init, isReady, detect, drawOverlay, CLASSES, COLORS };
})();
