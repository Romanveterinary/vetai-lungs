(() => {
  let currentLang = localStorage.getItem("vetai_lang") || "uk";
  let cameraStream = null;
  let recognition = null;
  let isListening = false;
  let currentPhotoDataUrl = null;
  let currentRawPhotoDataUrl = null;
  let currentAiResult = null;
  let checkedClasses = new Set();
  let currentDecision = "approved";
  let docPhotos = [];
  let violationPhotos = [];
  let batchMediaUrl = null;
  let batchMediaType = null;

  // IndexedDB setup
  const DB_NAME = "VetAILungsDB";
  const DB_VER = 3;
  let db = null;

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = e => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains("inspections")) {
          d.createObjectStore("inspections", { keyPath: "id", autoIncrement: true });
        }
        if (!d.objectStoreNames.contains("trainBank")) {
          d.createObjectStore("trainBank", { keyPath: "id", autoIncrement: true });
        }
        if (!d.objectStoreNames.contains("expertCases")) {
          d.createObjectStore("expertCases", { keyPath: "caseId" });
        }
        if (!d.objectStoreNames.contains("shiftMedia")) {
          d.createObjectStore("shiftMedia", { keyPath: "key" });
        }
      };
      req.onsuccess = () => { db = req.result; resolve(db); };
      req.onerror = () => reject(req.error);
    });
  }

  async function saveShiftMedia() {
    if (!db) return;
    try {
      await dbPut("shiftMedia", { key: "docPhotos", data: docPhotos });
      await dbPut("shiftMedia", { key: "violationPhotos", data: violationPhotos });
      if (batchMediaUrl && batchMediaType?.startsWith("image/")) {
        await dbPut("shiftMedia", { key: "batchMedia", data: { url: batchMediaUrl, type: batchMediaType } });
      } else {
        await dbPut("shiftMedia", { key: "batchMedia", data: null });
      }
    } catch (_) {}
  }

  async function loadShiftMedia() {
    if (!db) return;
    try {
      const items = await dbGetAll("shiftMedia");
      items.forEach(item => {
        if (item.key === "docPhotos" && Array.isArray(item.data)) docPhotos = item.data;
        if (item.key === "violationPhotos" && Array.isArray(item.data)) violationPhotos = item.data;
        if (item.key === "batchMedia" && item.data?.url) {
          batchMediaUrl = item.data.url;
          batchMediaType = item.data.type || "image/jpeg";
        }
      });
      renderThumbGallery("docPhotoPreview", docPhotos);
      renderThumbGallery("violationPhotoPreview", violationPhotos);
      if (batchMediaUrl && batchMediaType?.startsWith("image/")) {
        const prev = document.getElementById("batchMediaPreview");
        if (prev) prev.innerHTML = `<img src="${batchMediaUrl}" alt="batch" />`;
      }
    } catch (_) {}
  }

  function dbAdd(storeName, item) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).add(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function dbPut(storeName, item) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function dbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function dbClear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function dbDelete(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function t(path) {
    const dict = window.VETAI_I18N[currentLang] || window.VETAI_I18N.uk;
    return path.split(".").reduce((o, k) => (o ? o[k] : undefined), dict) || path;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll("[data-i18n]").forEach(el => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    const stencilText = document.getElementById("stencilText");
    if (stencilText) stencilText.textContent = t("stencilHint");

    const statusText = document.getElementById("modelStatusText");
    if (window.VetAIEngine.isReady()) {
      statusText.textContent = t("modelReady");
    }
    renderChecklist();
    renderRecommendations();
    renderReport();
  }

  // Tabs
  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${tabName}`));
    if (tabName === "report") renderReport();
  }

  // Save/load shift metadata
  const SHIFT_FIELDS = ["inputFarm", "inputBatch", "inputMovementReg", "inputAnimalId", "inputHeads", "inputVet", "inputOwner", "inputSupervisor", "inputSpecies", "inputLocation", "inputDeclaration", "inputHealthMark", "inputViolationNote", "inputShopName", "inputLabReport", "inputWorkshopHead", "inputTransport", "inputDriveScriptUrl"];
  function loadShiftMeta() {
    SHIFT_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const val = localStorage.getItem("vetai_" + id);
      if (val !== null) el.value = val;
    });
    const speciesEl = document.getElementById("inputSpecies");
    if (speciesEl && !speciesEl.value.trim()) speciesEl.value = t("speciesDefault");
    const hmEl = document.getElementById("inputHealthMark");
    if (hmEl && !hmEl.value.trim()) hmEl.value = "UA 22-17-31";
    const shopEl = document.getElementById("inputShopName");
    if (shopEl && !shopEl.value.trim()) shopEl.value = "м-н М'яско, вул. Панаса Мирного 2, м. Хмельницький";
    const labEl = document.getElementById("inputLabReport");
    if (labEl && !labEl.value.trim()) labEl.value = "НВЦ СМС м. Хмельницький, вул. Свободи 7, № 529 від 11/05/2026 р.";
    const whEl = document.getElementById("inputWorkshopHead");
    if (whEl && !whEl.value.trim()) whEl.value = "Стельмах Д.О.";

    const preOk = localStorage.getItem("vetai_preOk");
    document.getElementById("chkPreSlaughterOk").checked = preOk === null ? true : preOk === "1";

    const trichEl = document.getElementById("chkTrichinellaOk");
    if (trichEl) trichEl.checked = localStorage.getItem("vetai_trichOk") === "1";

    const hmOkEl = document.getElementById("chkHealthMarkOk");
    if (hmOkEl) hmOkEl.checked = localStorage.getItem("vetai_hmOk") === "1";

    const hasViol = localStorage.getItem("vetai_hasViol") === "1";
    document.getElementById("chkHasViolation").checked = hasViol;
    document.getElementById("violationBox").classList.toggle("hidden", !hasViol);

    const autoSave = localStorage.getItem("vetai_autoSavePhone");
    document.getElementById("chkAutoSavePhone").checked = autoSave === null ? true : autoSave === "1";

    const comm = localStorage.getItem("vetai_commission") === "1";
    document.getElementById("chkCommissionAct").checked = comm;

    const visRestEl = document.getElementById("chkVisualNormalRest");
    if (visRestEl) visRestEl.checked = localStorage.getItem("vetai_visualRest") === "1";
    const visCntEl = document.getElementById("inputVisualNormalCount");
    if (visCntEl) {
      const savedCnt = localStorage.getItem("vetai_visualNormalCount");
      visCntEl.value = savedCnt !== null ? savedCnt : "0";
    }
    const declRepEl = document.getElementById("inputDeclarationReport");
    const declMainEl = document.getElementById("inputDeclaration");
    if (declRepEl && declMainEl) declRepEl.value = declMainEl.value;
  }
  function bindShiftMeta() {
    SHIFT_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", e => {
        localStorage.setItem("vetai_" + id, e.target.value);
        if (id === "inputDeclaration") {
          const declRep = document.getElementById("inputDeclarationReport");
          if (declRep) declRep.value = e.target.value;
          renderReport();
        }
        if (id === "inputHeads") {
          syncVisualNormalAuto();
        }
      });
    });
    document.getElementById("inputDeclarationReport")?.addEventListener("input", e => {
      const declMain = document.getElementById("inputDeclaration");
      if (declMain) declMain.value = e.target.value;
      localStorage.setItem("vetai_inputDeclaration", e.target.value);
      renderReport();
    });
    document.getElementById("chkVisualNormalRest")?.addEventListener("change", e => {
      localStorage.setItem("vetai_visualRest", e.target.checked ? "1" : "0");
      if (e.target.checked) syncVisualNormalAuto(true);
      else renderReport();
    });
    document.getElementById("inputVisualNormalCount")?.addEventListener("input", e => {
      localStorage.setItem("vetai_visualNormalCount", e.target.value);
      renderReport();
    });
    document.getElementById("chkPreSlaughterOk").addEventListener("change", e => {
      localStorage.setItem("vetai_preOk", e.target.checked ? "1" : "0");
    });
    document.getElementById("chkTrichinellaOk")?.addEventListener("change", e => {
      localStorage.setItem("vetai_trichOk", e.target.checked ? "1" : "0");
      renderReport();
    });
    document.getElementById("chkHealthMarkOk")?.addEventListener("change", e => {
      localStorage.setItem("vetai_hmOk", e.target.checked ? "1" : "0");
      renderReport();
    });
    document.getElementById("inputHealthMark")?.addEventListener("input", () => {
      renderReport();
    });
    document.getElementById("chkHasViolation").addEventListener("change", e => {
      localStorage.setItem("vetai_hasViol", e.target.checked ? "1" : "0");
      document.getElementById("violationBox").classList.toggle("hidden", !e.target.checked);
    });
    document.getElementById("chkAutoSavePhone").addEventListener("change", e => {
      localStorage.setItem("vetai_autoSavePhone", e.target.checked ? "1" : "0");
    });
    document.getElementById("chkCommissionAct").addEventListener("change", e => {
      localStorage.setItem("vetai_commission", e.target.checked ? "1" : "0");
      renderReport();
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function resizeDataUrl(imgSource, maxDim = 900) {
    const w = imgSource.videoWidth || imgSource.naturalWidth || imgSource.width;
    const h = imgSource.videoHeight || imgSource.naturalHeight || imgSource.height;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    c.getContext("2d").drawImage(imgSource, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  }

  // Camera & Voice
  async function startCamera() {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false
      });
      const video = document.getElementById("cameraVideo");
      video.srcObject = cameraStream;
      video.classList.remove("hidden");
      document.getElementById("resultCanvas").classList.add("hidden");
      document.getElementById("lungStencil").classList.remove("hidden");
      document.getElementById("btnCapture").classList.remove("hidden");
      document.getElementById("btnVoice").classList.remove("hidden");
      document.getElementById("btnTimer").classList.remove("hidden");
      document.getElementById("btnToggleCam").innerHTML = `⏹️ <span>${t("stopCamera")}</span>`;
    } catch (err) {
      showToast("Camera error: " + err.message);
    }
  }

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach(tr => tr.stop());
      cameraStream = null;
    }
    stopVoice();
    document.getElementById("cameraVideo").classList.add("hidden");
    document.getElementById("resultCanvas").classList.remove("hidden");
    document.getElementById("lungStencil").classList.add("hidden");
    document.getElementById("btnCapture").classList.add("hidden");
    document.getElementById("btnVoice").classList.add("hidden");
    document.getElementById("btnTimer").classList.add("hidden");
    document.getElementById("btnToggleCam").innerHTML = `📷 <span>${t("startCamera")}</span>`;
  }

  async function captureFromCamera() {
    const video = document.getElementById("cameraVideo");
    if (!cameraStream || video.readyState < 2) return;
    const capturedUrl = resizeDataUrl(video, 1024);
    stopCamera();
    await loadAndAnalyzeUrl(capturedUrl);
  }

  function startTimerCapture() {
    const overlay = document.getElementById("countdownOverlay");
    let count = 3;
    overlay.textContent = count;
    overlay.classList.remove("hidden");
    const timer = setInterval(() => {
      count--;
      if (count <= 0) {
        clearInterval(timer);
        overlay.classList.add("hidden");
        captureFromCamera();
      } else {
        overlay.textContent = count;
      }
    }, 1000);
  }

  function toggleVoice() {
    if (isListening) {
      stopVoice();
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(t("voiceUnsupported"));
      return;
    }
    recognition = new SpeechRec();
    recognition.lang = currentLang === "uk" ? "uk-UA" : currentLang === "pt" ? "pt-BR" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = event => {
      const last = event.results[event.results.length - 1];
      const text = last[0].transcript.toLowerCase();
      const cmds = t("voiceCommands");
      if (cmds.some(c => text.includes(c))) {
        stopVoice();
        captureFromCamera();
      }
    };
    recognition.onerror = () => stopVoice();
    recognition.start();
    isListening = true;
    document.getElementById("btnVoice").innerHTML = `🔴 <span>${t("voiceListening")}</span>`;
  }

  function stopVoice() {
    if (recognition) {
      try { recognition.stop(); } catch (_) {}
      recognition = null;
    }
    isListening = false;
    const btn = document.getElementById("btnVoice");
    if (btn) btn.innerHTML = `🎙️ <span>${t("voiceBtn")}</span>`;
  }

  async function loadAndAnalyzeUrl(url) {
    stopCamera();
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = async () => {
      currentRawPhotoDataUrl = resizeDataUrl(img, 1024);
      await analyzeImageSource(img);
    };
    img.src = url;
  }

  async function analyzeImageSource(imgSource) {
    const canvas = document.getElementById("resultCanvas");
    canvas.classList.remove("hidden");

    if (!window.VetAIEngine.isReady()) {
      showToast(t("modelLoading"));
      return;
    }

    const res = await window.VetAIEngine.detect(imgSource, 0.25);
    currentAiResult = res;
    const dict = window.VETAI_I18N[currentLang];
    window.VetAIEngine.drawOverlay(canvas, imgSource, res.detections, dict);
    currentPhotoDataUrl = canvas.toDataURL("image/jpeg", 0.82);

    document.getElementById("affectedAreaVal").textContent = `${res.affectedPct}%`;
    const alertBox = document.getElementById("aiAlertEmpty");
    if (!res.organDetected) {
      alertBox.textContent = t("organNotFound");
      alertBox.classList.remove("hidden");
    } else if (res.detections.length === 0) {
      alertBox.textContent = t("noDetections");
      alertBox.classList.remove("hidden");
    } else {
      alertBox.classList.add("hidden");
    }

    // Auto-check classes detected by AI
    checkedClasses = new Set();
    if (res.organDetected) {
      const pathClasses = window.VetAIEngine.CLASSES.filter(c => c !== "healthy" && res.classMaxProb[c] > 0);
      if (pathClasses.length > 0) {
        pathClasses.forEach(c => checkedClasses.add(c));
      } else if (res.classMaxProb.healthy > 0) {
        checkedClasses.add("healthy");
      }
    }

    // Default sanitary decision suggestion
    if (checkedClasses.has("pneumonia") || checkedClasses.has("other_pathology")) {
      setDecision("trimmed");
    } else {
      setDecision("approved");
    }

    document.getElementById("btnSaveInspection").disabled = false;
    document.getElementById("btnAskExpertFromInspect").disabled = false;
    renderChecklist();
    renderRecommendations();
  }

  function renderChecklist() {
    const container = document.getElementById("diagnosisChecklist");
    if (!container) return;
    const dict = window.VETAI_I18N[currentLang];
    const probs = currentAiResult ? currentAiResult.classMaxProb : { healthy: 0, hemoaspiration: 0, other_pathology: 0, pneumonia: 0 };

    // Sort: AI-detected highest probability first
    const ordered = [...window.VetAIEngine.CLASSES].sort((a, b) => (probs[b] || 0) - (probs[a] || 0));
    container.innerHTML = "";

    for (const cls of ordered) {
      const pct = Math.round((probs[cls] || 0) * 100);
      const isChecked = checkedClasses.has(cls);
      const isAiFound = pct > 0;

      const label = document.createElement("label");
      label.className = `check-item ${isChecked ? "checked" : ""}`;
      label.innerHTML = `
        <div class="check-left">
          <input type="checkbox" ${isChecked ? "checked" : ""} data-cls="${cls}" />
          <span class="check-name">${dict.classes[cls].name}</span>
        </div>
        <div class="check-right">
          ${isAiFound ? `<span class="source-tag">${dict.aiFoundTag}</span>` : ""}
          <span class="prob-pill ${cls !== "healthy" && pct >= 25 ? "high" : pct >= 25 ? "ok" : ""}">${pct}%</span>
        </div>
      `;
      label.querySelector("input").addEventListener("change", e => {
        if (e.target.checked) {
          if (cls === "healthy") {
            checkedClasses.clear();
            checkedClasses.add("healthy");
          } else {
            checkedClasses.delete("healthy");
            checkedClasses.add(cls);
          }
          renderChecklist();
          renderRecommendations();
          return;
        } else {
          checkedClasses.delete(cls);
        }
        label.classList.toggle("checked", e.target.checked);
        renderRecommendations();
      });
      container.appendChild(label);
    }
  }

  function renderRecommendations() {
    const list = document.getElementById("recList");
    if (!list) return;
    const dict = window.VETAI_I18N[currentLang];
    if (checkedClasses.size === 0) {
      list.innerHTML = `<div class="hint">${dict.recEmpty}</div>`;
      return;
    }
    list.innerHTML = "";
    for (const cls of checkedClasses) {
      const item = document.createElement("div");
      item.className = "rec-item";
      item.innerHTML = `<strong>${dict.classes[cls].short}</strong>${dict.classes[cls].rec}`;
      list.appendChild(item);
    }
  }

  function setDecision(dec) {
    currentDecision = dec;
    document.querySelectorAll(".decision-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.decision === dec);
    });
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  let isSavingInspection = false;

  async function syncVisualNormalAuto(force = false) {
    const chk = document.getElementById("chkVisualNormalRest");
    const inp = document.getElementById("inputVisualNormalCount");
    if (!chk || !inp) return;
    if (!chk.checked && !force) return;
    const heads = parseInt(document.getElementById("inputHeads")?.value || "0", 10) || 0;
    const all = db ? await dbGetAll("inspections") : [];
    const photoCnt = all.filter(r => !r.quickNormal).length;
    const quickCnt = all.filter(r => r.quickNormal).length;
    const val = Math.max(0, heads - photoCnt - quickCnt);
    inp.value = String(val);
    localStorage.setItem("vetai_visualNormalCount", String(val));
    renderReport();
  }

  async function saveQuickNormal() {
    const farm = document.getElementById("inputFarm").value.trim() || "—";
    const batch = document.getElementById("inputBatch").value.trim() || "—";
    const record = {
      timestamp: new Date().toISOString(),
      farm,
      batch,
      quickNormal: true,
      aiDetected: ["healthy"],
      aiProbs: { healthy: 1 },
      affectedPct: 0,
      vetSelected: ["healthy"],
      agreed: true,
      decision: "approved",
      comment: "",
      photoOverlay: null
    };
    await dbAdd("inspections", record);
    showToast(t("quickNormalToast"));
    await updateBadges();
    await syncVisualNormalAuto();
  }

  async function saveCurrentInspection() {
    if (!currentPhotoDataUrl || isSavingInspection) return;
    const btn = document.getElementById("btnSaveInspection");
    isSavingInspection = true;
    if (btn) btn.disabled = true;

    try {
      const existing = await dbGetAll("inspections");
      const photoExisting = existing.filter(r => !r.quickNormal);
      const last = photoExisting[photoExisting.length - 1];
      if (last && Date.now() - Date.parse(last.timestamp) < 15000) {
        const sameImg = last.photoOverlay === currentPhotoDataUrl;
        const curProbs = currentAiResult ? JSON.stringify(currentAiResult.classMaxProb) : "{}";
        const lastProbs = JSON.stringify(last.aiProbs || {});
        const sameAi = curProbs === lastProbs && (currentAiResult?.affectedPct || 0) === (last.affectedPct || 0);
        if (sameImg || sameAi) {
          if (!confirm(t("duplicateConfirm"))) return;
        }
      }

      const farm = document.getElementById("inputFarm").value.trim() || "—";
      const batch = document.getElementById("inputBatch").value.trim() || "—";
      const vetSelected = Array.from(checkedClasses);
      if (vetSelected.length === 0) vetSelected.push("healthy");
      if (vetSelected.length > 1 && vetSelected.includes("healthy")) {
        vetSelected.splice(vetSelected.indexOf("healthy"), 1);
      }

      const aiDetected = currentAiResult
        ? window.VetAIEngine.CLASSES.filter(c => currentAiResult.classMaxProb[c] > 0)
        : [];

      const aiSet = new Set(aiDetected);
      const vetSet = new Set(vetSelected);
      const agreed = aiSet.size === vetSet.size && [...aiSet].every(x => vetSet.has(x));

      const record = {
        timestamp: new Date().toISOString(),
        farm,
        batch,
        quickNormal: false,
        aiDetected,
        aiProbs: currentAiResult ? currentAiResult.classMaxProb : {},
        affectedPct: currentAiResult ? currentAiResult.affectedPct : 0,
        vetSelected,
        agreed,
        decision: currentDecision,
        comment: document.getElementById("vetComment").value.trim(),
        photoOverlay: currentPhotoDataUrl
      };

      await dbAdd("inspections", record);

      // Silently store clean original image in training bank for future labeling
      if (currentRawPhotoDataUrl) {
        await dbAdd("trainBank", {
          timestamp: record.timestamp,
          farm,
          aiDetected,
          vetLabels: vetSelected,
          status: agreed ? "confirmed" : "corrected_by_vet",
          rawImage: currentRawPhotoDataUrl
        });
      }

      // Save highlighted photo locally to phone Downloads if enabled
      if (document.getElementById("chkAutoSavePhone").checked) {
        const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        const label = vetSelected[0] || "lung";
        downloadDataUrl(currentPhotoDataUrl, `VetAI_AI_${label}_${ts}.jpg`);
      }

      document.getElementById("vetComment").value = "";
      showToast(t("savedToast"));
      await updateBadges();
      await syncVisualNormalAuto();
    } finally {
      setTimeout(() => {
        isSavingInspection = false;
        if (btn && currentPhotoDataUrl) btn.disabled = false;
      }, 1200);
    }
  }

  async function updateBadges() {
    const all = await dbGetAll("inspections");
    document.getElementById("reportCountBadge").textContent = all.length;
  }

  async function renderReport() {
    if (!db) return;
    const records = await dbGetAll("inspections");
    const trainItems = await dbGetAll("trainBank");
    const dict = window.VETAI_I18N[currentLang];

    const photoRecords = records.filter(r => !r.quickNormal);
    const quickNormals = records.filter(r => r.quickNormal).length;
    const visualNormalCount = Math.max(0, parseInt(document.getElementById("inputVisualNormalCount")?.value || "0", 10) || 0);
    const normalNoPhoto = quickNormals + visualNormalCount;
    const totalInspected = normalNoPhoto + photoRecords.length;

    document.getElementById("reportCountBadge").textContent = records.length;
    document.getElementById("statTotalVal").textContent = totalInspected;
    document.getElementById("statTrainVal").textContent = trainItems.length;

    const withPathology = records.filter(r => r.vetSelected.some(c => c !== "healthy")).length;
    const pathPctRaw = totalInspected ? (withPathology / totalInspected) * 100 : 0;
    const pathPctStr = Number.isInteger(pathPctRaw) ? String(pathPctRaw) : pathPctRaw.toFixed(1).replace(/\.0$/, "");
    // AI Agreement is strictly measured on photo records only
    const agreedCount = photoRecords.filter(r => r.agreed).length;
    const agreePct = photoRecords.length ? Math.round((agreedCount / photoRecords.length) * 100) : 0;

    document.getElementById("statPathologyVal").textContent = `${pathPctStr}%`;
    document.getElementById("statAgreementVal").textContent = `${agreePct}%`;

    // Farm risk table
    const farms = {};
    for (const r of records) {
      if (!farms[r.farm]) farms[r.farm] = { total: 0, path: 0, counts: {} };
      farms[r.farm].total++;
      const paths = r.vetSelected.filter(c => c !== "healthy");
      if (paths.length > 0) farms[r.farm].path++;
      for (const p of paths) {
        farms[r.farm].counts[p] = (farms[r.farm].counts[p] || 0) + 1;
      }
    }

    const tbody = document.querySelector("#farmRiskTable tbody");
    tbody.innerHTML = "";
    for (const [farmName, st] of Object.entries(farms)) {
      const pct = Math.round((st.path / st.total) * 100);
      const topEntry = Object.entries(st.counts).sort((a, b) => b[1] - a[1])[0];
      const topIssue = topEntry ? `${dict.classes[topEntry[0]].short} (${topEntry[1]})` : "—";
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><strong>${escapeHtml(farmName)}</strong></td><td>${st.total}</td><td>${st.path} (${pct}%)</td><td>${topIssue}</td>`;
      tbody.appendChild(tr);
    }

    // Printable Official Act
    const actEl = document.getElementById("printableAct");
    const isCommission = document.getElementById("chkCommissionAct").checked;
    const farm = document.getElementById("inputFarm").value.trim() || "—";
    const batch = document.getElementById("inputBatch").value.trim() || "—";
    const movementReg = document.getElementById("inputMovementReg")?.value.trim() || "";
    const animalId = document.getElementById("inputAnimalId")?.value.trim() || "";
    const heads = document.getElementById("inputHeads").value.trim() || "—";
    const vet = document.getElementById("inputVet").value.trim() || "________________";
    const owner = document.getElementById("inputOwner").value.trim() || "________________";
    const supervisor = document.getElementById("inputSupervisor").value.trim() || "________________";
    const species = document.getElementById("inputSpecies").value.trim() || dict.speciesDefault;
    const location = document.getElementById("inputLocation").value.trim() || "—";
    const declaration = document.getElementById("inputDeclaration").value.trim();
    const healthMark = document.getElementById("inputHealthMark")?.value.trim() || "UA 22-17-31";
    const preOk = document.getElementById("chkPreSlaughterOk").checked;
    const trichOk = Boolean(document.getElementById("chkTrichinellaOk")?.checked);
    const healthMarkOk = Boolean(document.getElementById("chkHealthMarkOk")?.checked);
    const hasViolation = document.getElementById("chkHasViolation").checked;
    const violationNote = document.getElementById("inputViolationNote").value.trim();
    const nowStr = new Date().toLocaleString(currentLang === "uk" ? "uk-UA" : currentLang === "pt" ? "pt-BR" : "en-GB");

    const decCounts = { approved: 0, trimmed: 0, processing: 0, condemned: 0 };
    let hemoCount = 0;
    records.forEach(r => {
      if (decCounts[r.decision] !== undefined) decCounts[r.decision]++;
      if (r.vetSelected && r.vetSelected.includes("hemoaspiration")) hemoCount++;
    });
    const approvedTotal = decCounts.approved + visualNormalCount;

    let rowsHtml = "";
    photoRecords.forEach((r, idx) => {
      const timeStr = new Date(r.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const aiTxt = r.aiDetected.length
        ? r.aiDetected.map(c => `${dict.classes[c].short} (${Math.round((r.aiProbs[c] || 0) * 100)}%)`).join(", ")
        : "—";
      const vetTxt = r.vetSelected.map(c => dict.classes[c].short).join(", ");
      const decTxt = dict.decisions[r.decision] || r.decision;
      rowsHtml += `
        <tr>
          <td>${idx + 1} (${timeStr}) <button type="button" class="btn-del-row no-print" data-id="${r.id}" title="Delete" style="border:none;background:transparent;cursor:pointer;padding:0 2px;font-size:13px;">🗑️</button></td>
          <td>${escapeHtml(r.farm)} / ${escapeHtml(r.batch)}</td>
          <td>${aiTxt}<br/><small>${dict.affectedArea}: ${r.affectedPct}%</small></td>
          <td><strong>${vetTxt}</strong>${r.comment ? `<br/><small>${escapeHtml(r.comment)}</small>` : ""}</td>
          <td>${decTxt}</td>
          <td>${r.photoOverlay ? `<img src="${r.photoOverlay}" class="act-thumb" alt="lung" />` : "—"}</td>
        </tr>
      `;
    });

    let attachmentsHtml = "";
    if (docPhotos.length > 0) {
      const imgs = docPhotos.map(u => `<img src="${u}" style="max-height:140px;border:1px solid #ccc;margin:4px 6px 0 0;"/>`).join("");
      attachmentsHtml += `<div style="margin-bottom:10px;"><strong>${dict.docPhotoLabel} (${docPhotos.length}):</strong><br/>${imgs}</div>`;
    }
    if (batchMediaUrl && batchMediaType?.startsWith("image/")) {
      attachmentsHtml += `<div style="margin-bottom:10px;"><strong>${dict.batchMediaLabel}:</strong><br/><img src="${batchMediaUrl}" style="max-height:140px;border:1px solid #ccc;margin-top:4px;"/></div>`;
    }

    const preCheckHtml = `
      <div class="act-section-title">${dict.actSec1}</div>
      <div class="act-precheck">
        <strong>${preOk ? "✅" : "⚠️"}</strong> ${preOk ? dict.preSlaughterOkLabel : dict.preSlaughterNotConfirmed}
      </div>
      ${hasViolation ? `
        <div class="act-violation">
          <strong>⚠️ ${dict.violationTitle}:</strong> ${escapeHtml(violationNote || "—")}
          ${violationPhotos.length ? `<br/>${violationPhotos.map(u => `<img src="${u}" style="max-height:150px;border:1px solid #dc2626;margin:6px 6px 0 0;"/>`).join("")}` : ""}
        </div>
      ` : ""}
    `;

    // Corrective actions appear ONLY when deviations occurred
    const correctiveItems = [];
    if (hasViolation) correctiveItems.push(dict.corrIntake);
    if (decCounts.trimmed > 0) correctiveItems.push(`${dict.decisions.trimmed}: ${decCounts.trimmed}`);
    if (decCounts.processing > 0) correctiveItems.push(`${dict.decisions.processing}: ${decCounts.processing}`);
    if (decCounts.condemned > 0) correctiveItems.push(`${dict.decisions.condemned}: ${decCounts.condemned}`);
    if (totalInspected >= 3 && hemoCount >= 2 && hemoCount / totalInspected >= 0.1) {
      correctiveItems.push(dict.corrHemoTech);
    }
    const correctiveHtml = correctiveItems.length > 0
      ? `<div class="act-corrective"><strong>⚠️ ${dict.corrTitle}:</strong> ${correctiveItems.map(escapeHtml).join("; ")}</div>`
      : "";

    const slaughterDate = new Date().toLocaleDateString("uk-UA");
    const abattoirName = owner !== "________________" ? `ФОП ${owner}` : "ФОП Стельмах В.Д.";
    const tracePayload = {
      f: farm,
      b: batch,
      mr: movementReg,
      aid: animalId,
      d: declaration || "—",
      hm: healthMarkOk ? healthMark : "",
      hmOk: healthMarkOk ? 1 : 0,
      s: species,
      h: heads,
      n: totalInspected,
      p: withPathology,
      o: owner,
      ab: `${abattoirName} (a-UA-22-17-31-SH-SP-V-MM-MP)`,
      sd: slaughterDate,
      v: vet,
      l: location,
      t: new Date().toISOString().slice(0, 16).replace("T", " "),
      ok: preOk && !hasViolation ? 1 : 0,
      tr: trichOk ? 1 : 0,
      docs: docPhotos.length
    };
    const qrImgUrl = buildTraceQrDataUrl(tracePayload);
    const releaseParts = [];
    if (trichOk) releaseParts.push(dict.trichinellaActText);
    if (healthMarkOk) releaseParts.push(dict.healthMarkActText.replace("{mark}", escapeHtml(healthMark)));
    const releaseHtml = releaseParts.length > 0 ? `
      <div class="act-precheck" style="margin-top:8px;">
        <strong>🔬 ${dict.releaseTitle}:</strong> ${releaseParts.join(" ")}
      </div>
    ` : "";
    const traceQrHtml = qrImgUrl ? `
      <div class="act-qr-row">
        <div>
          <strong>🔍 ${dict.traceQrTitle}:</strong><br/>
          <small>${escapeHtml(farm)} (${escapeHtml(batch)}) → ${escapeHtml(owner)} → ${declaration ? escapeHtml(declaration) : dict.traceNoDecl}</small><br/>
          <small style="color:#4b5563;">${dict.traceQrHint}</small><br/>
          <button type="button" class="btn btn-secondary no-print" id="btnDownloadTraceQr" style="margin-top:6px;padding:5px 10px;font-size:12px;">💾 ${dict.downloadQrBtn}</button>
        </div>
        <div class="act-qr-box"><img src="${qrImgUrl}" alt="QR" /></div>
      </div>
    ` : "";

    actEl.innerHTML = `
      <div class="act-header">
        <h2>${isCommission ? dict.commissionActTitle : dict.actTitle}</h2>
        <div>${dict.dateLabel}: ${nowStr}</div>
      </div>
      <div class="act-meta">
        <div><strong>${dict.farmLabel}:</strong> ${escapeHtml(farm)}</div>
        <div><strong>${dict.signOwner}:</strong> ${escapeHtml(owner)}</div>
        <div><strong>${dict.speciesLabel}:</strong> ${escapeHtml(species)}</div>
        <div><strong>${dict.batchLabel}:</strong> ${escapeHtml(batch)}</div>
        ${movementReg ? `<div><strong>${dict.movementRegLabel}:</strong> ${escapeHtml(movementReg)}</div>` : ""}
        ${animalId ? `<div><strong>${dict.animalIdLabel}:</strong> ${escapeHtml(animalId)}</div>` : ""}
        <div><strong>${dict.headCountLabel}:</strong> ${escapeHtml(heads)}</div>
        <div><strong>${dict.locationLabel}:</strong> ${escapeHtml(location)}</div>
        ${declaration ? `<div><strong>${dict.declarationLabel}:</strong> ${escapeHtml(declaration)}</div>` : ""}
      </div>
      ${preCheckHtml}
      ${attachmentsHtml}
      <div class="act-section-title">${dict.actSec2}</div>
      <div class="act-summary-box">
        <strong>${dict.statTotal}:</strong> ${totalInspected}
        (${dict.quickNormalShort}: ${normalNoPhoto} | ${dict.withPhotoShort}: ${photoRecords.length} | ${dict.statPathology}: ${withPathology} / ${pathPctStr}%)<br/>
        <small>
          ${dict.decisions.approved}: <strong>${approvedTotal}</strong> |
          ${dict.decisions.trimmed}: <strong>${decCounts.trimmed}</strong> |
          ${dict.decisions.processing}: <strong>${decCounts.processing}</strong> |
          ${dict.decisions.condemned}: <strong>${decCounts.condemned}</strong>
        </small>
      </div>
      ${correctiveHtml}
      ${totalInspected === 0 ? `<p>${dict.noRecords}</p>` : photoRecords.length === 0 ? "" : `
        <table class="act-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${dict.farmLabel}</th>
              <th>AI</th>
              <th>${dict.signVet}</th>
              <th>${dict.decisionTitle}</th>
              <th>Photo</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `}
      ${traceQrHtml}
      ${releaseHtml}
      <div class="act-law"><strong>${dict.lawRefLabel}:</strong> ${dict.lawRefText}</div>
      <div class="act-signatures">
        <div class="sig-box"><strong>${dict.signVet}:</strong> ${escapeHtml(vet)}</div>
        ${isCommission ? `
          <div class="sig-box"><strong>${dict.signOwner}:</strong> ${escapeHtml(owner)}</div>
          <div class="sig-box"><strong>${dict.signSupervisor}:</strong> ${escapeHtml(supervisor)}</div>
        ` : ""}
      </div>
    `;

    const btnQr = document.getElementById("btnDownloadTraceQr");
    if (btnQr && qrImgUrl) {
      btnQr.addEventListener("click", async () => {
        const res = await fetch(qrImgUrl);
        const blob = await res.blob();
        const safeBatch = (batch || "batch").replace(/[^\w\d_-]+/g, "_");
        await shareOrDownload(blob, `VetAI_QR_${safeBatch}_${new Date().toISOString().slice(0, 10)}.png`, "image/png");
      });
    }

    actEl.querySelectorAll(".btn-del-row").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.id);
        if (!id || !confirm(t("confirmDeleteRow"))) return;
        await dbDelete("inspections", id);
        await updateBadges();
        await syncVisualNormalAuto();
        renderReport();
      });
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s]));
  }

  function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach(b => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeUtf8Base64(b64) {
    const pad = b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4);
    const bin = atob(pad);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function buildTraceQrDataUrl(payload) {
    if (typeof window.qrcode !== "function") return null;
    try {
      const encoded = encodeUtf8Base64(JSON.stringify(payload));
      const url = `https://romanveterinary.github.io/vetai-lungs/#trace=${encoded}`;
      const qr = window.qrcode(0, "L");
      qr.addData(url);
      qr.make();
      return qr.createDataURL(8, 12);
    } catch (_) {
      return null;
    }
  }

  function checkTraceHash() {
    const h = window.location.hash || "";
    if (!h.startsWith("#trace=")) return;
    try {
      const payload = JSON.parse(decodeUtf8Base64(h.slice(7)));
      const dict = window.VETAI_I18N[currentLang] || window.VETAI_I18N.uk;
      const body = document.getElementById("traceCardBody");
      body.innerHTML = `
        <div class="trace-step"><strong>1. ${dict.farmLabel} (Україна):</strong> ${escapeHtml(payload.f)}<br/><small>${dict.batchLabel}: ${escapeHtml(payload.b)}${payload.mr ? ` | ${dict.movementRegLabel}: ${escapeHtml(payload.mr)}` : ""}${payload.aid ? ` | ${dict.animalIdLabel}: ${escapeHtml(payload.aid)}` : ""} | ${dict.docPhotoLabel}: ${payload.docs || 0}</small></div>
        <div class="trace-step"><strong>2. Забійний пункт та дата забою:</strong> ${escapeHtml(payload.ab || payload.o)}<br/><small>Дата забою: ${escapeHtml(payload.sd || payload.t)} | ${dict.locationLabel}: ${escapeHtml(payload.l)}</small></div>
        <div class="trace-step"><strong>3. ${dict.actSec2}:</strong> ${escapeHtml(payload.s)} (${escapeHtml(payload.h)})<br/><small>${dict.statTotal}: ${payload.n} | ${dict.statPathology}: ${payload.p} | ${payload.ok ? "✅ OK" : "⚠️"}</small></div>
        <div class="trace-step"><strong>4. ${dict.declarationLabel}:</strong> ${escapeHtml(payload.d)}<br/><small>${dict.healthMarkLabel}: ${payload.hmOk && payload.hm ? escapeHtml(payload.hm) : "—"} | ${dict.signVet}: ${escapeHtml(payload.v)}${payload.tr ? " | 🔬 Трихінелоскопія (-)" : ""}</small></div>
      `;
      document.getElementById("traceOverlay").classList.remove("hidden");
    } catch (_) {}
  }

  function renderThumbGallery(containerId, arr) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = "";
    arr.forEach((url, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "thumb-item";
      wrap.innerHTML = `<img src="${url}" alt="doc" /><button type="button" class="thumb-del" title="Delete">✖</button>`;
      wrap.querySelector(".thumb-del").addEventListener("click", () => {
        arr.splice(idx, 1);
        renderThumbGallery(containerId, arr);
        saveShiftMedia();
      });
      box.appendChild(wrap);
    });
  }

  async function compressImageFile(file) {
    const raw = await readFileAsDataUrl(file);
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = raw;
    });
    return resizeDataUrl(img, 1024);
  }

  function exportReportHtml() {
    const actHtml = document.getElementById("printableAct").innerHTML;
    const fullDoc = `<!DOCTYPE html><html lang="${currentLang}"><head><meta charset="UTF-8"><title>VetAI Report</title>
      <style>
        body{font-family:Arial,sans-serif;padding:24px;color:#111827;max-width:960px;margin:0 auto;}
        .act-header{text-align:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:14px;}
        .act-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 16px;font-size:13px;margin-bottom:14px;}
        .act-table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;}
        .act-table th,.act-table td{border:1px solid #999;padding:6px 8px;text-align:left;vertical-align:top;}
        .act-table th{background:#f3f4f6;}
        .act-thumb{max-width:110px;max-height:85px;}
        .act-law{font-size:12px;background:#f9fafb;padding:8px;border-left:3px solid #0284c7;margin-bottom:20px;}
        .act-signatures{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:20px;margin-top:24px;}
        .sig-box{border-top:1px solid #111;padding-top:6px;font-size:12px;margin-top:32px;}
      </style></head><body>${actHtml}</body></html>`;
    const blob = new Blob([fullDoc], { type: "text/html;charset=utf-8" });
    const fileName = `VetAI_Report_${new Date().toISOString().slice(0, 10)}.html`;
    shareOrDownload(blob, fileName, "text/html");
  }

  function findWhiteRowCut(ctx, width, startY, minY) {
    const stepX = Math.max(1, Math.floor(width / 160));
    for (let y = startY; y >= minY; y--) {
      const row = ctx.getImageData(0, y, width, 1).data;
      let isWhite = true;
      for (let x = 0; x < width; x += stepX) {
        const i = x * 4;
        if (row[i] < 242 || row[i + 1] < 242 || row[i + 2] < 242) {
          isWhite = false;
          break;
        }
      }
      if (isWhite) return y;
    }
    return startY;
  }

  async function renderElementToPdf(el, filename) {
    const canvas = await window.html2canvas(el, {
      scale: 1.5,
      backgroundColor: "#ffffff",
      useCORS: true
    });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF("p", "mm", "a4");
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const usableW = pageW - margin * 2;
    const usableH = pageH - margin * 2;
    const sliceMaxH = Math.floor((canvas.width * usableH) / usableW);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    let y = 0;
    let pageIdx = 0;
    while (y < canvas.height) {
      let cutY = Math.min(canvas.height, y + sliceMaxH);
      if (cutY < canvas.height) {
        cutY = findWhiteRowCut(ctx, canvas.width, cutY, Math.max(y + 40, cutY - 180));
        if (cutY <= y) cutY = Math.min(canvas.height, y + sliceMaxH);
      }
      const sliceH = cutY - y;
      const sliceCanvas = document.createElement("canvas");
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceH;
      sliceCanvas.getContext("2d").drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

      if (pageIdx > 0) pdf.addPage();
      const renderH = (sliceH * usableW) / canvas.width;
      pdf.addImage(sliceCanvas.toDataURL("image/jpeg", 0.86), "JPEG", margin, margin, usableW, renderH);
      y = cutY;
      pageIdx++;
    }

    const blob = pdf.output("blob");
    await shareOrDownload(blob, filename, "application/pdf");
  }

  async function canvasToPdfPageBlocks(pdf, node, state, scale = 1.6, usePng = false) {
    const canvas = await window.html2canvas(node, {
      scale,
      backgroundColor: "#ffffff",
      useCORS: true
    });
    const imgFmt = usePng ? "PNG" : "JPEG";
    const imgData = usePng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.9);
    const imgH = (canvas.height * state.usableW) / canvas.width;
    if (imgH <= state.usableH) {
      if (state.y > state.margin && state.y + imgH > state.pageH - state.margin) {
        pdf.addPage();
        state.y = state.margin;
      }
      pdf.addImage(imgData, imgFmt, state.margin, state.y, state.usableW, imgH);
      state.y += imgH + 3;
      return;
    }

    // Fallback for an unusually tall single block
    const sliceMaxH = Math.floor((canvas.width * state.usableH) / state.usableW);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let y = 0;
    while (y < canvas.height) {
      if (y > 0 || state.y > state.margin) {
        pdf.addPage();
        state.y = state.margin;
      }
      let cutY = Math.min(canvas.height, y + sliceMaxH);
      if (cutY < canvas.height) {
        cutY = findWhiteRowCut(ctx, canvas.width, cutY, Math.max(y + 40, cutY - 180));
        if (cutY <= y) cutY = Math.min(canvas.height, y + sliceMaxH);
      }
      const sliceH = cutY - y;
      const sliceCanvas = document.createElement("canvas");
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceH;
      sliceCanvas.getContext("2d").drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      const renderH = (sliceH * state.usableW) / canvas.width;
      pdf.addImage(sliceCanvas.toDataURL("image/jpeg", 0.9), "JPEG", state.margin, state.y, state.usableW, renderH);
      state.y += renderH + 3;
      y = cutY;
    }
  }

  function loadImageDims(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function buildReportPdfBlob() {
    const actEl = document.getElementById("printableAct");
    if (!window.html2canvas || !window.jspdf) {
      window.print();
      return null;
    }
    const dict = window.VETAI_I18N[currentLang] || window.VETAI_I18N.uk;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF("p", "mm", "a4");
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const state = {
      pageW,
      pageH,
      margin,
      usableW: pageW - margin * 2,
      usableH: pageH - margin * 2,
      y: margin
    };

    const stage = document.createElement("div");
    stage.style.cssText = "position:fixed;left:-9999px;top:0;width:780px;background:#fff;color:#111827;font-family:Arial,sans-serif;box-sizing:border-box;";
    const pdfStyle = document.createElement("style");
      pdfStyle.textContent = `
        .pdf-block { width: 780px; background: #fff; color: #111827; padding: 4px 10px; box-sizing: border-box; font-family: Arial, sans-serif; font-size: 12px; line-height: 1.4; }
        .pdf-block .act-header { text-align: center; border-bottom: 2px solid #111827; padding-bottom: 8px; margin-bottom: 10px; }
        .pdf-block .act-header h2 { margin: 0 0 4px; font-size: 16px; }
        .pdf-block .act-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 12px; margin-bottom: 10px; }
        .pdf-block .act-section-title { font-size: 13px; font-weight: 700; margin: 10px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #cbd5e1; }
        .pdf-block .act-precheck { background: #f0fdf4; border-left: 4px solid #16a34a; padding: 7px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 8px; }
        .pdf-block .act-violation { background: #fef2f2; border-left: 4px solid #dc2626; padding: 7px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 8px; }
        .pdf-block .act-summary-box { background: #f3f4f6; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px; }
        .pdf-block .act-corrective { background: #fffbeb; border-left: 4px solid #d97706; padding: 7px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 8px; }
        .pdf-block .act-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 11px; margin-bottom: 6px; }
        .pdf-block .act-table tr { page-break-inside: avoid; break-inside: avoid; }
        .pdf-block .act-table th, .pdf-block .act-table td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; word-wrap: break-word; overflow-wrap: break-word; word-break: break-word; }
        .pdf-block .act-table th { background: #f1f5f9; font-weight: 700; }
        .pdf-block .act-table th:nth-child(1) { width: 8%; }
        .pdf-block .act-table th:nth-child(2) { width: 18%; }
        .pdf-block .act-table th:nth-child(3) { width: 22%; }
        .pdf-block .act-table th:nth-child(4) { width: 18%; }
        .pdf-block .act-table th:nth-child(5) { width: 18%; }
        .pdf-block .act-table th:nth-child(6) { width: 16%; }
        .pdf-block .act-thumb { width: 88px; height: 68px; object-fit: cover; border-radius: 4px; border: 1px solid #94a3b8; display: block; }
        .pdf-block .act-qr-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; margin: 8px 0; background: #f8fafc; }
        .pdf-block .act-qr-box img { width: 140px; height: 140px; display: block; image-rendering: pixelated; }
        .pdf-block .act-law { background: #f8fafc; border-left: 4px solid #0284c7; padding: 7px 10px; font-size: 11px; margin: 8px 0; }
        .pdf-block .act-signatures { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 16px; padding-top: 8px; }
        .pdf-block .sig-box { flex: 1 1 220px; border-top: 1px solid #334155; padding-top: 4px; font-size: 12px; }
      `;
      stage.appendChild(pdfStyle);
      document.body.appendChild(stage);

      try {
        const clone = actEl.cloneNode(true);
        clone.querySelectorAll(".no-print").forEach(n => n.remove());

        // Separate high-res appendix photos from inline thumbnails so they render crisp full-page A4
        const hasViolation = document.getElementById("chkHasViolation").checked;
        const appendixImages = [];
        docPhotos.forEach((u, i) => appendixImages.push({ title: `${dict.docPhotoLabel} #${i + 1}`, url: u }));
        if (batchMediaUrl && batchMediaType?.startsWith("image/")) {
          appendixImages.push({ title: dict.batchMediaLabel, url: batchMediaUrl });
        }
        if (hasViolation) {
          violationPhotos.forEach((u, i) => appendixImages.push({ title: `${dict.violationPhotoLabel} #${i + 1}`, url: u }));
        }

        // Remove raw inline attachment/violation photo thumbs from main body (they go full-size to Appendix)
        clone.querySelectorAll(".act-violation img").forEach(img => img.remove());
        Array.from(clone.children).forEach(ch => {
          if (ch.tagName === "DIV" && !ch.className && ch.querySelector("img")) {
            ch.remove();
          }
        });

        // Group main content into atomic blocks
        const tableEl = clone.querySelector(".act-table");
        const preTableNodes = [];
        const postTableNodes = [];
        let seenTable = false;
        Array.from(clone.children).forEach(ch => {
          if (ch === tableEl) {
            seenTable = true;
            return;
          }
          if (!seenTable) preTableNodes.push(ch);
          else postTableNodes.push(ch);
        });

        const makeBlock = nodes => {
          const b = document.createElement("div");
          b.className = "pdf-block";
          nodes.forEach(n => b.appendChild(n));
          stage.appendChild(b);
          return b;
        };

        // Block 1: Header + Section 1 + Section 2 summary
        if (preTableNodes.length) {
          if (appendixImages.length > 0) {
            const note = document.createElement("div");
            note.style.cssText = "font-size:11px;color:#475569;margin:4px 0 8px;";
            note.textContent = `📎 Додатки у повному розмірі А4 наприкінці документа: ${appendixImages.length} фото.`;
            const sec2Idx = preTableNodes.findIndex(n => n.classList?.contains("act-section-title") && preTableNodes.indexOf(n) > 1);
            if (sec2Idx > 0) preTableNodes.splice(sec2Idx, 0, note);
            else preTableNodes.push(note);
          }
          const b1 = makeBlock(preTableNodes);
          await canvasToPdfPageBlocks(pdf, b1, state, 1.6);
          b1.remove();
        }

        // Table: split rows into page-safe chunks with repeated <thead>
        if (tableEl) {
          const theadHtml = tableEl.querySelector("thead")?.outerHTML || "";
          const rows = Array.from(tableEl.querySelectorAll("tbody tr"));
          // Measure row heights inside stage
          const measWrap = makeBlock([tableEl]);
          const rowHeights = rows.map(r => r.getBoundingClientRect().height || 90);
          measWrap.remove();

          let idx = 0;
          while (idx < rows.length) {
            const remMm = state.pageH - state.margin - state.y;
            let remPx = Math.floor((remMm * 780) / state.usableW) - 52;
            if (remPx < rowHeights[idx] + 20) {
              if (state.y > state.margin) {
                pdf.addPage();
                state.y = state.margin;
              }
              remPx = 940;
            }
            const chunk = [];
            let accH = 42;
            const maxChunkPx = Math.min(940, remPx);
            while (idx < rows.length && (chunk.length === 0 || accH + rowHeights[idx] <= maxChunkPx)) {
              chunk.push(rows[idx]);
              accH += rowHeights[idx];
              idx++;
            }
            const subTable = document.createElement("table");
            subTable.className = "act-table";
            subTable.innerHTML = theadHtml;
            const tb = document.createElement("tbody");
            chunk.forEach(r => tb.appendChild(r));
            subTable.appendChild(tb);
            const bTbl = makeBlock([subTable]);
            await canvasToPdfPageBlocks(pdf, bTbl, state, 1.6);
            bTbl.remove();
          }
        }

        // Closing block: QR + Trichinella/HealthMark + Law + Signatures (lossless PNG for razor-sharp QR)
        if (postTableNodes.length) {
          const bEnd = makeBlock(postTableNodes);
          await canvasToPdfPageBlocks(pdf, bEnd, state, 1.8, true);
          bEnd.remove();
        }

        // Full-page A4 Appendices for documents & violation photos (direct crisp addImage)
        for (let i = 0; i < appendixImages.length; i++) {
          const item = appendixImages[i];
          pdf.addPage();
          const hdr = document.createElement("div");
          hdr.className = "pdf-block";
          hdr.innerHTML = `<div style="font-size:13px;font-weight:700;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">${escapeHtml(item.title)}</div>`;
          stage.appendChild(hdr);
          const hdrCanvas = await window.html2canvas(hdr, { scale: 1.6, backgroundColor: "#ffffff" });
          hdr.remove();
          const hdrH = (hdrCanvas.height * state.usableW) / hdrCanvas.width;
          pdf.addImage(hdrCanvas.toDataURL("image/png"), "PNG", margin, margin, state.usableW, hdrH);

          const dims = await loadImageDims(item.url);
          const maxImgW = state.usableW;
          const maxImgH = state.usableH - hdrH - 4;
          const ratio = Math.min(maxImgW / dims.w, maxImgH / dims.h);
          const drawW = dims.w * ratio;
          const drawH = dims.h * ratio;
          const drawX = margin + (maxImgW - drawW) / 2;
          const drawY = margin + hdrH + 4;
          const imgFmt = item.url.startsWith("data:image/png") ? "PNG" : "JPEG";
          pdf.addImage(item.url, imgFmt, drawX, drawY, drawW, drawH);
        }
    } finally {
      stage.remove();
    }
    return pdf.output("blob");
  }

  async function exportReportPdf() {
    showToast(t("pdfGenerating"));
    try {
      const blob = await buildReportPdfBlob();
      if (blob) {
        await shareOrDownload(blob, `VetAI_Act_${new Date().toISOString().slice(0, 10)}.pdf`, "application/pdf");
      }
    } catch (err) {
      showToast("PDF error: " + err.message);
    }
  }

  async function exportTrainingBank() {
    const items = await dbGetAll("trainBank");
    if (!items.length) {
      showToast("0");
      return;
    }
    if (window.JSZip) {
      const zip = new window.JSZip();
      const meta = [];
      items.forEach((it, idx) => {
        const folder = (it.vetLabels && it.vetLabels[0]) || "unlabeled";
        const fname = `${folder}/lung_${String(idx + 1).padStart(4, "0")}_${it.status}.jpg`;
        const b64 = (it.rawImage || "").split(",")[1];
        if (b64) zip.file(fname, b64, { base64: true });
        meta.push({
          file: fname,
          timestamp: it.timestamp,
          farm: it.farm,
          aiDetected: it.aiDetected,
          vetLabels: it.vetLabels,
          status: it.status
        });
      });
      zip.file("labels.json", JSON.stringify(meta, null, 2));
      const blob = await zip.generateAsync({ type: "blob" });
      await shareOrDownload(blob, `VetAI_Train_${items.length}img_${new Date().toISOString().slice(0, 10)}.zip`, "application/zip");
      return;
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      classes: window.VetAIEngine.CLASSES,
      count: items.length,
      items
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    shareOrDownload(blob, `VetAI_RetrainBank_${items.length}img_${new Date().toISOString().slice(0, 10)}.json`, "application/json");
  }

  async function shareOrDownload(blob, filename, mime) {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return;
      } catch (_) {}
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Init
  window.addEventListener("DOMContentLoaded", async () => {
    await openDB();
    await loadShiftMedia();
    loadShiftMeta();
    bindShiftMeta();
    await updateBadges();

    // Language switch
    document.querySelectorAll(".lang-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.lang === currentLang);
      btn.addEventListener("click", () => {
        currentLang = btn.dataset.lang;
        localStorage.setItem("vetai_lang", currentLang);
        document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("active", b === btn));
        applyTranslations();
      });
    });

    // Tabs
    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("btnGoInspect").addEventListener("click", () => switchTab("inspect"));

    // Shift attachments (multi-photo support, persisted in IndexedDB)
    document.getElementById("inputDocPhoto").addEventListener("change", async e => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        docPhotos.push(await compressImageFile(f));
      }
      renderThumbGallery("docPhotoPreview", docPhotos);
      await saveShiftMedia();
      e.target.value = "";
    });
    document.getElementById("inputBatchMedia").addEventListener("change", async e => {
      const f = e.target.files[0];
      if (!f) return;
      batchMediaType = f.type;
      batchMediaUrl = await readFileAsDataUrl(f);
      document.getElementById("batchMediaPreview").innerHTML = f.type.startsWith("video/")
        ? `<video src="${batchMediaUrl}" controls></video>`
        : `<img src="${batchMediaUrl}" alt="batch" />`;
      await saveShiftMedia();
    });

    document.getElementById("inputViolationPhoto").addEventListener("change", async e => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        violationPhotos.push(await compressImageFile(f));
      }
      renderThumbGallery("violationPhotoPreview", violationPhotos);
      await saveShiftMedia();
      e.target.value = "";
    });
    document.getElementById("btnCloseTrace").addEventListener("click", () => {
      document.getElementById("traceOverlay").classList.add("hidden");
    });
    document.getElementById("btnGetGps").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("GPS unsupported");
        return;
      }
      navigator.geolocation.getCurrentPosition(
        pos => {
          const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
          const el = document.getElementById("inputLocation");
          el.value = coords;
          localStorage.setItem("vetai_inputLocation", coords);
          showToast("GPS OK");
        },
        () => showToast("GPS unavailable")
      );
    });

    // Camera & controls
    document.getElementById("btnQuickNormal").addEventListener("click", saveQuickNormal);
    document.getElementById("btnToggleCam").addEventListener("click", () => {
      if (cameraStream) stopCamera();
      else startCamera();
    });
    document.getElementById("btnCapture").addEventListener("click", captureFromCamera);
    document.getElementById("btnVoice").addEventListener("click", toggleVoice);
    document.getElementById("btnTimer").addEventListener("click", startTimerCapture);

    document.getElementById("inputLungFile").addEventListener("change", async e => {
      const f = e.target.files[0];
      if (!f) return;
      const url = await readFileAsDataUrl(f);
      await loadAndAnalyzeUrl(url);
      e.target.value = "";
    });

    document.querySelectorAll("[data-demo]").forEach(btn => {
      btn.addEventListener("click", () => loadAndAnalyzeUrl(btn.dataset.demo));
    });

    document.querySelectorAll(".decision-btn").forEach(btn => {
      btn.addEventListener("click", () => setDecision(btn.dataset.decision));
    });

    async function resetBatchForNextShift() {
      await dbClear("inspections");
      await dbClear("shiftMedia");
      docPhotos = [];
      violationPhotos = [];
      batchMediaUrl = null;
      batchMediaType = null;
      renderThumbGallery("docPhotoPreview", docPhotos);
      renderThumbGallery("violationPhotoPreview", violationPhotos);
      const bmPrev = document.getElementById("batchMediaPreview");
      if (bmPrev) bmPrev.innerHTML = "";

      const BATCH_FIELDS = ["inputFarm", "inputBatch", "inputMovementReg", "inputAnimalId", "inputHeads", "inputDeclaration", "inputViolationNote"];
      BATCH_FIELDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = "";
        localStorage.removeItem("vetai_" + id);
      });

      const violEl = document.getElementById("chkHasViolation");
      if (violEl) violEl.checked = false;
      localStorage.setItem("vetai_hasViol", "0");
      document.getElementById("violationBox")?.classList.add("hidden");

      const trichEl = document.getElementById("chkTrichinellaOk");
      if (trichEl) trichEl.checked = false;
      localStorage.setItem("vetai_trichOk", "0");

      const hmOkEl = document.getElementById("chkHealthMarkOk");
      if (hmOkEl) hmOkEl.checked = false;
      localStorage.setItem("vetai_hmOk", "0");

      const visRestEl = document.getElementById("chkVisualNormalRest");
      if (visRestEl) visRestEl.checked = false;
      localStorage.setItem("vetai_visualRest", "0");
      const visCntEl = document.getElementById("inputVisualNormalCount");
      if (visCntEl) visCntEl.value = "0";
      localStorage.setItem("vetai_visualNormalCount", "0");
      const declRepEl = document.getElementById("inputDeclarationReport");
      if (declRepEl) declRepEl.value = "";

      await updateBadges();
      renderReport();
    }

    document.getElementById("btnSaveInspection").addEventListener("click", saveCurrentInspection);
    document.getElementById("btnPrintPdf").addEventListener("click", exportReportPdf);

    async function buildDeclarationAsset(type) {
      if (!window.VetAIDeclaration) return null;
      const records = db ? await dbGetAll("inspections") : [];
      const dict = window.VETAI_I18N[currentLang] || window.VETAI_I18N.uk;
      const farm = document.getElementById("inputFarm").value.trim() || "—";
      const batch = document.getElementById("inputBatch").value.trim() || "—";
      const movementReg = document.getElementById("inputMovementReg")?.value.trim() || "";
      const animalId = document.getElementById("inputAnimalId")?.value.trim() || "";
      const heads = document.getElementById("inputHeads").value.trim() || "—";
      const vet = document.getElementById("inputVet").value.trim() || "—";
      const owner = document.getElementById("inputOwner").value.trim() || "Стельмах В.Д.";
      const species = document.getElementById("inputSpecies").value.trim() || dict.speciesDefault;
      const location = document.getElementById("inputLocation").value.trim() || "—";
      const declarationNo = document.getElementById("inputDeclaration").value.trim();
      const healthMark = document.getElementById("inputHealthMark")?.value.trim() || "UA 22-17-31";
      const trichOk = Boolean(document.getElementById("chkTrichinellaOk")?.checked);
      const hmOk = Boolean(document.getElementById("chkHealthMarkOk")?.checked);
      const preOk = document.getElementById("chkPreSlaughterOk").checked;
      const hasViolation = document.getElementById("chkHasViolation").checked;
      const shopName = document.getElementById("inputShopName")?.value.trim() || "м-н «М'яско», вул. Панаса Мирного 2, м. Хмельницький";
      const labReport = document.getElementById("inputLabReport")?.value.trim() || "НВЦ СМС м. Хмельницький, вул. Свободи 7, № 1419 від 04.11.2026 р.";
      const workshopHead = document.getElementById("inputWorkshopHead")?.value.trim() || "Стельмах Д.О.";
      const transport = document.getElementById("inputTransport")?.value.trim() || "";
      const slaughterDate = new Date().toLocaleDateString("uk-UA");
      const visualNormalCount = Math.max(0, parseInt(document.getElementById("inputVisualNormalCount")?.value || "0", 10) || 0);
      const totalInspected = visualNormalCount + records.length;
      const withPathology = records.filter(r => r.vetSelected.some(c => c !== "healthy")).length;

      const payload = {
        f: farm,
        b: batch,
        mr: movementReg,
        aid: animalId,
        d: declarationNo || "—",
        hm: healthMark,
        hmOk: hmOk ? 1 : 0,
        s: species,
        h: heads,
        n: totalInspected,
        p: withPathology,
        o: owner,
        ab: `ФОП ${owner} (a-UA-22-17-31-SH-SP-V-MM-MP)`,
        sd: slaughterDate,
        v: vet,
        l: location,
        t: new Date().toISOString().slice(0, 16).replace("T", " "),
        ok: preOk && !hasViolation ? 1 : 0,
        tr: trichOk ? 1 : 0,
        docs: docPhotos.length
      };
      const qrDataUrl = buildTraceQrDataUrl(payload);
      const meta = {
        type,
        declarationNo,
        farm,
        batch,
        movementReg,
        animalId,
        slaughterDate,
        abattoirName: `ФОП ${owner}`,
        permitNo: "a-UA-22-17-31-SH-SP-V-MM-MP",
        abattoirAddress: "Хмельницька обл., с. Малиничі, вул. Львів–Кіровоград–Знам'янка, 230 км",
        healthMark,
        trichinellaOk: trichOk,
        shopName,
        labReport,
        workshopHead,
        transport
      };
      const slug = type === "markets" ? "Rynky_2naA4" : type === "retail" ? "Torgova_Merezha" : "Postachalnyky";
      const dt = new Date().toISOString().slice(0, 10);
      const blob = await window.VetAIDeclaration.buildXlsxBlob(meta, qrDataUrl);
      return {
        filename: `Deklaratsiya_${slug}_${dt}.xlsx`,
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        blob
      };
    }

    async function exportStoreDeclaration(type) {
      const asset = await buildDeclarationAsset(type);
      if (asset) await shareOrDownload(asset.blob, asset.filename, asset.mime);
    }

    function blobToBase64(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    async function uploadShiftToDrive() {
      const url = document.getElementById("inputDriveScriptUrl")?.value.trim();
      if (!url) {
        showToast(t("driveNoUrl"));
        return;
      }
      showToast(t("driveUploading"));
      try {
        const dt = new Date().toISOString().slice(0, 10);
        const batch = document.getElementById("inputBatch")?.value.trim() || "partiya";
        const farm = document.getElementById("inputFarm")?.value.trim() || "";
        const pdfBlob = await buildReportPdfBlob();
        const assets = await Promise.all([
          buildDeclarationAsset("markets"),
          buildDeclarationAsset("retail"),
          buildDeclarationAsset("suppliers")
        ]);
        const files = [];
        if (pdfBlob) {
          files.push({
            name: `VetAI_Act_${dt}.pdf`,
            mimeType: "application/pdf",
            data: await blobToBase64(pdfBlob)
          });
        }
        for (const a of assets) {
          if (a) {
            files.push({
              name: a.filename,
              mimeType: a.mime,
              data: await blobToBase64(a.blob)
            });
          }
        }
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ date: dt, batch, farm, files })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        showToast(t("driveSavedOk"));
      } catch (err) {
        showToast("Drive error: " + err.message);
      }
    }

    document.getElementById("btnDeclMarketsXlsx")?.addEventListener("click", () => exportStoreDeclaration("markets"));
    document.getElementById("btnDeclRetailXlsx")?.addEventListener("click", () => exportStoreDeclaration("retail"));
    document.getElementById("btnDeclSuppliersXlsx")?.addEventListener("click", () => exportStoreDeclaration("suppliers"));
    document.getElementById("btnSaveDrive")?.addEventListener("click", uploadShiftToDrive);
    document.getElementById("btnFinishShift").addEventListener("click", async () => {
      if (!confirm(t("confirmFinishShift"))) return;
      await exportReportPdf();
      await resetBatchForNextShift();
      showToast(t("shiftFinishedToast"));
      switchTab("shift");
    });
    document.getElementById("btnPrintNative").addEventListener("click", () => window.print());
    document.getElementById("btnExportHtml").addEventListener("click", exportReportHtml);
    document.getElementById("btnExportTrain").addEventListener("click", exportTrainingBank);
    document.getElementById("btnClearShift").addEventListener("click", async () => {
      if (!confirm(t("confirmClear"))) return;
      await resetBatchForNextShift();
    });

    document.getElementById("btnExit").addEventListener("click", () => {
      stopCamera();
      stopVoice();
      document.getElementById("exitOverlay").classList.remove("hidden");
      try { window.close(); } catch (_) {}
    });
    document.getElementById("btnReturnApp").addEventListener("click", () => {
      document.getElementById("exitOverlay").classList.add("hidden");
    });

    applyTranslations();
    checkTraceHash();
    initExpertBotUI();

    // Load ONNX Model
    const dot = document.getElementById("modelDot");
    const statusText = document.getElementById("modelStatusText");
    try {
      await window.VetAIEngine.init("models/best.onnx");
      dot.className = "dot ready";
      statusText.textContent = t("modelReady");
    } catch (err) {
      dot.className = "dot error";
      statusText.textContent = `${t("modelError")}: ${err.message}`;
    }

    // Register Service Worker for offline PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  });

  function initExpertBotUI() {
    if (!window.VetAIExpert) return;

    let expertHistory = [];
    let pendingMedia = null;
    let currentCaseId = `case_${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;
    let currentCaseLog = [];
    let expertRec = null;
    let isExpertListening = false;

    const keyBox = document.getElementById("expertKeyBox");
    const keyInput = document.getElementById("inputGeminiKey");
    const modelSel = document.getElementById("selectGeminiModel");
    const chkSearch = document.getElementById("chkExpertSearch");
    const chatLog = document.getElementById("expertChatLog");
    const mediaPreview = document.getElementById("expertMediaPreview");
    const expertInput = document.getElementById("expertInput");
    const btnSend = document.getElementById("btnExpertSend");
    const btnVoice = document.getElementById("btnExpertVoice");

    keyInput.value = window.VetAIExpert.getApiKey();
    const MODEL_HINTS = {
      "gemini-4-hydrogen": "Щоденна в цеху (рекомендовано)",
      "gemini-4-neon": "Складні випадки / консиліум",
      "gemini-4-carbon": "Максимальна глибина (важка/дорога)",
      "gemini-3.6-flash": "Швидкий мультимодальний аналіз",
      "gemini-3.5-flash-lite": "Економ (швидкий текст)",
      "gemini-2.5-flash": "Запасна стабільна (фото/відео)",
      "gemini-2.5-pro": "Запасна Pro"
    };

    function populateModelsSelect(modelsList) {
      if (!modelsList || !modelsList.length) return;
      const prev = window.VetAIExpert.getModel();
      modelSel.innerHTML = "";
      modelsList.forEach(m => {
        const opt = document.createElement("option");
        opt.value = m.id;
        const hint = MODEL_HINTS[m.id] || m.displayName || "Доступна на ключі";
        opt.textContent = `${m.id} — ${hint}`;
        modelSel.appendChild(opt);
      });
      if ([...modelSel.options].some(o => o.value === prev)) {
        modelSel.value = prev;
      }
    }

    try {
      const cachedModels = JSON.parse(localStorage.getItem("vetai_cached_models") || "null");
      if (cachedModels) populateModelsSelect(cachedModels);
    } catch (_) {}

    if ([...modelSel.options].some(o => o.value === window.VetAIExpert.getModel())) {
      modelSel.value = window.VetAIExpert.getModel();
    }
    modelSel.addEventListener("change", () => {
      window.VetAIExpert.setModel(modelSel.value);
      showToast(modelSel.value);
    });

    document.getElementById("btnRefreshModels").addEventListener("click", async () => {
      window.VetAIExpert.setApiKey(keyInput.value);
      try {
        showToast("⏳");
        const list = await window.VetAIExpert.fetchAvailableModels();
        if (list.length) {
          localStorage.setItem("vetai_cached_models", JSON.stringify(list));
          populateModelsSelect(list);
          showToast(`OK (${list.length})`);
        }
      } catch (err) {
        showToast(err.message === "NO_API_KEY" ? t("expertNoKeyErr") : err.message);
      }
    });

    if (!window.VetAIExpert.getApiKey()) {
      keyBox.classList.remove("hidden");
    }

    document.getElementById("btnToggleKeyBox").addEventListener("click", () => {
      keyBox.classList.toggle("hidden");
    });
    document.getElementById("btnToggleKeyVis").addEventListener("click", () => {
      keyInput.type = keyInput.type === "password" ? "text" : "password";
    });
    document.getElementById("btnSaveApiKey").addEventListener("click", () => {
      window.VetAIExpert.setApiKey(keyInput.value);
      window.VetAIExpert.setModel(modelSel.value);
      keyBox.classList.add("hidden");
      showToast(t("keySavedToast"));
    });

    // Optional temperature slider (ignored completely unless checkbox is checked)
    const chkTemp = document.getElementById("chkUseTemp");
    const tempControls = document.getElementById("tempControls");
    const tempSlider = document.getElementById("inputTempSlider");
    const tempBadge = document.getElementById("tempValBadge");
    chkTemp.addEventListener("change", () => {
      tempControls.classList.toggle("hidden", !chkTemp.checked);
    });
    tempSlider.addEventListener("input", () => {
      tempBadge.textContent = `${Number(tempSlider.value).toFixed(1)} °C`;
    });

    function appendChatMsg(role, text, sources = [], mediaNote = "") {
      const div = document.createElement("div");
      div.className = `chat-msg ${role}`;
      div.textContent = mediaNote ? `[${mediaNote}]\n${text}` : text;

      if (sources && sources.length > 0) {
        const srcDiv = document.createElement("div");
        srcDiv.className = "chat-sources";
        srcDiv.innerHTML = `<strong>${escapeHtml(t("expertSourcesLabel"))}:</strong><br/>`;
        sources.forEach(s => {
          const a = document.createElement("a");
          a.href = s.uri;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = s.title || s.uri;
          srcDiv.appendChild(a);
        });
        div.appendChild(srcDiv);
      }
      chatLog.appendChild(div);
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    function renderPendingMedia() {
      if (!pendingMedia) {
        mediaPreview.classList.add("hidden");
        mediaPreview.innerHTML = "";
        return;
      }
      mediaPreview.classList.remove("hidden");
      const thumb = pendingMedia.kind === "video"
        ? `<video src="${pendingMedia.previewUrl}" muted playsinline></video>`
        : `<img src="${pendingMedia.previewUrl}" alt="media" />`;
      mediaPreview.innerHTML = `
        ${thumb}
        <span style="flex:1;">${escapeHtml(pendingMedia.note || (pendingMedia.kind === "video" ? "Video" : "Photo"))}</span>
        <button type="button" class="btn btn-secondary" id="btnRemoveExpertMedia">✖</button>
      `;
      document.getElementById("btnRemoveExpertMedia").addEventListener("click", () => {
        pendingMedia = null;
        renderPendingMedia();
      });
    }

    document.getElementById("inputExpertMedia").addEventListener("change", async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        showToast("⏳");
        pendingMedia = await window.VetAIExpert.prepareMediaFromFile(f);
        renderPendingMedia();
      } catch (err) {
        showToast(err.message);
      }
      e.target.value = "";
    });

    document.getElementById("btnExpertClear").addEventListener("click", () => {
      expertHistory = [];
      pendingMedia = null;
      currentCaseId = `case_${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;
      currentCaseLog = [];
      renderPendingMedia();
      chatLog.innerHTML = "";
      appendChatMsg("bot", t("expertWelcome"));
    });

    // Big voice input button for hands-free dictation to Expert
    function stopExpertVoice() {
      if (expertRec) {
        try { expertRec.stop(); } catch (_) {}
        expertRec = null;
      }
      isExpertListening = false;
      btnVoice.classList.remove("recording");
      btnVoice.textContent = "🎙️";
    }

    btnVoice.addEventListener("click", () => {
      if (isExpertListening) {
        stopExpertVoice();
        return;
      }
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        showToast(t("voiceUnsupported"));
        return;
      }
      const baseText = expertInput.value.trim();
      expertRec = new SpeechRec();
      expertRec.lang = currentLang === "uk" ? "uk-UA" : currentLang === "pt" ? "pt-BR" : "en-US";
      expertRec.continuous = true;
      expertRec.interimResults = true;
      expertRec.onresult = event => {
        let spoken = "";
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0].transcript + " ";
        }
        expertInput.value = (baseText ? baseText + " " : "") + spoken.trim();
      };
      expertRec.onerror = () => stopExpertVoice();
      expertRec.onend = () => {
        if (isExpertListening) stopExpertVoice();
      };
      expertRec.start();
      isExpertListening = true;
      btnVoice.classList.add("recording");
      btnVoice.textContent = "🔴";
    });

    document.getElementById("btnAskExpertFromInspect").addEventListener("click", () => {
      const imgData = currentRawPhotoDataUrl || currentPhotoDataUrl;
      if (!imgData) return;
      pendingMedia = window.VetAIExpert.prepareMediaFromDataUrl(imgData);
      renderPendingMedia();
      const dict = window.VETAI_I18N[currentLang];
      const selected = Array.from(checkedClasses).map(c => dict.classes[c]?.short || c).join(", ") || "—";
      const area = document.getElementById("affectedAreaVal").textContent || "0%";
      expertInput.value = `Огляд легень (свиня). Попередній вибір: ${selected}. Площа уражень за ШІ: ${area}. Підкажи, що ще уточнити/перевірити та яке рішення по Наказу №28?`;
      document.getElementById("expertSpecies").value = "pigs";
      switchTab("expert");
    });

    async function handleSend() {
      const mode = document.getElementById("expertMode")?.value || "vseznayka";
      const hasApiKey = Boolean(window.VetAIExpert.getApiKey());
      if (isExpertListening) stopExpertVoice();
      const text = expertInput.value.trim();
      if (!text && !pendingMedia) return;

      // Offline / keyless fallback for "ВетВсезнайка" text lookup
      if (mode === "vseznayka" && !pendingMedia && (!hasApiKey || !navigator.onLine)) {
        expertInput.value = "";
        appendChatMsg("user", text);
        const localReply = window.VetAIExpert.searchLocalBooks(text);
        appendChatMsg("bot", localReply);
        return;
      }

      if (!navigator.onLine) {
        showToast(t("expertOfflineMsg"));
        return;
      }

      const mediaToSend = pendingMedia;
      pendingMedia = null;
      renderPendingMedia();
      expertInput.value = "";

      appendChatMsg("user", text || "📎", [], mediaToSend?.note || (mediaToSend ? "Фото/Відео" : ""));
      btnSend.disabled = true;

      const typingDiv = document.createElement("div");
      typingDiv.className = "bot-thinking-box";
      typingDiv.innerHTML = `
        <div class="robot-reader">
          <span class="robot-head">🤖</span>
          <span class="book-pages">📖</span>
        </div>
        <div class="thinking-meta">
          <div class="thinking-status" id="thinkingStatusTxt">Експерт вивчає випадок...</div>
          <div class="thinking-timer" id="thinkingTimerTxt">0 с / до 120 с</div>
        </div>
      `;
      chatLog.appendChild(typingDiv);
      chatLog.scrollTop = chatLog.scrollHeight;

      const phases = [
        "Вивчаю фото та анамнез...",
        "Гортаю Наказ №28 та Закон №3447-IV...",
        "Звіряю з атласами FAO / USDA / WOAH...",
        "Формую санітарний вердикт..."
      ];
      let sec = 0;
      const thinkTimer = setInterval(() => {
        sec++;
        const stEl = typingDiv.querySelector("#thinkingStatusTxt");
        const tmEl = typingDiv.querySelector("#thinkingTimerTxt");
        if (tmEl) tmEl.textContent = `${sec} с / до 120 с`;
        if (stEl) stEl.textContent = phases[Math.min(phases.length - 1, Math.floor(sec / 7))];
      }, 1000);

      const speciesKey = document.getElementById("expertSpecies").value;
      const tempInfo = chkTemp.checked
        ? {
            value: Number(tempSlider.value).toFixed(1),
            method: document.querySelector('input[name="tempMethod"]:checked')?.value || "rectal"
          }
        : null;

      try {
        const res = await window.VetAIExpert.sendChat({
          history: expertHistory,
          userText: text,
          media: mediaToSend,
          speciesKey,
          tempInfo,
          useSearch: chkSearch.checked,
          mode: document.getElementById("expertMode")?.value || "consilium"
        });
        clearInterval(thinkTimer);
        typingDiv.remove();
        expertHistory.push({ role: "user", parts: res.userParts });
        expertHistory.push({ role: "model", parts: [{ text: res.replyText }] });
        appendChatMsg("bot", res.replyText, res.sources);

        // Save case locally for sorted Google Drive ZIP export
        currentCaseLog.push({
          time: new Date().toISOString(),
          userText: text || "",
          mediaParts: mediaToSend?.parts || [],
          mediaKind: mediaToSend?.kind || null,
          botReply: res.replyText,
          sources: res.sources || []
        });
        if (db) {
          await dbPut("expertCases", {
            caseId: currentCaseId,
            updatedAt: new Date().toISOString(),
            species: speciesKey,
            tempInfo,
            entries: currentCaseLog
          });
        }
      } catch (err) {
        clearInterval(thinkTimer);
        typingDiv.remove();
        if (err.message === "NO_API_KEY") {
          keyBox.classList.remove("hidden");
          appendChatMsg("bot", t("expertNoKeyErr"));
        } else {
          appendChatMsg("bot", `⚠️ ${err.message}`);
        }
      } finally {
        btnSend.disabled = false;
      }
    }

    btnSend.addEventListener("click", handleSend);
    expertInput.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    document.getElementById("btnExportExpertPdf").addEventListener("click", async () => {
      if (!currentCaseLog.length) {
        showToast("0");
        return;
      }
      if (!window.html2canvas || !window.jspdf) return;
      showToast(t("pdfGenerating"));

      const speciesLabel = document.getElementById("expertSpecies").selectedOptions[0]?.textContent || "";
      const tempTxt = chkTemp.checked
        ? `${Number(tempSlider.value).toFixed(1)} °C (${document.querySelector('input[name="tempMethod"]:checked')?.value || "rectal"})`
        : "—";

      const wrap = document.createElement("div");
      wrap.style.cssText = "position:fixed;left:-9999px;top:0;width:780px;background:#fff;color:#111827;padding:24px;font-family:Arial,sans-serif;font-size:13px;line-height:1.45;";
      let html = `<h2 style="margin:0 0 6px;border-bottom:2px solid #111;padding-bottom:6px;">VetAI — Висновок ветеринарно-санітарного експерта</h2>`;
      html += `<div style="margin-bottom:12px;color:#374151;"><strong>Випадок:</strong> ${escapeHtml(currentCaseId)} | <strong>Вид:</strong> ${escapeHtml(speciesLabel)} | <strong>Температура:</strong> ${escapeHtml(tempTxt)}</div>`;

      currentCaseLog.forEach(ent => {
        const imgs = (ent.mediaParts || [])
          .filter(mp => mp.mimeType.startsWith("image/"))
          .slice(0, 3)
          .map(mp => `<img src="data:${mp.mimeType};base64,${mp.data}" style="max-height:140px;border:1px solid #ccc;margin:4px 6px 4px 0;"/>`)
          .join("");
        html += `<div style="background:#eff6ff;padding:8px 10px;border-radius:6px;margin-bottom:8px;white-space:pre-wrap;"><strong>Лікар:</strong> ${escapeHtml(ent.userText || "[Медіа]")}${imgs ? `<div>${imgs}</div>` : ""}</div>`;
        html += `<div style="background:#f9fafb;border-left:3px solid #0284c7;padding:8px 10px;margin-bottom:10px;white-space:pre-wrap;"><strong>Експерт:</strong>\n${escapeHtml(ent.botReply)}`;
        if (ent.sources && ent.sources.length) {
          html += `<div style="margin-top:6px;font-size:11px;color:#0369a1;"><strong>Джерела:</strong> ${ent.sources.map(s => escapeHtml(s.title + " (" + s.uri + ")")).join("; ")}</div>`;
        }
        html += `</div>`;
      });

      wrap.innerHTML = html;
      document.body.appendChild(wrap);
      try {
        await renderElementToPdf(wrap, `VetAI_Case_${new Date().toISOString().slice(0, 10)}.pdf`);
      } finally {
        wrap.remove();
      }
    });

    document.getElementById("btnExportExpertArchive").addEventListener("click", async () => {
      if (!db) return;
      const cases = await dbGetAll("expertCases");
      if (!cases.length) {
        showToast("0");
        return;
      }
      if (!window.JSZip) return;
      const zip = new window.JSZip();
      cases.forEach(c => {
        const folder = `VetAI_Expert/${c.caseId}_${c.species}`;
        let html = `<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><title>${escapeHtml(c.caseId)}</title><style>body{font-family:Arial,sans-serif;max-width:860px;margin:20px auto;padding:16px;} .msg{padding:10px;border-radius:8px;margin-bottom:10px;white-space:pre-wrap;} .u{background:#e0f2fe;} .b{background:#f3f4f6;}</style></head><body><h2>Випадок: ${escapeHtml(c.caseId)} (${escapeHtml(c.species)})</h2>`;
        if (c.tempInfo) html += `<p><strong>Температура:</strong> ${escapeHtml(c.tempInfo.value)} °C (${escapeHtml(c.tempInfo.method)})</p>`;
        let mediaIdx = 1;
        c.entries.forEach(ent => {
          (ent.mediaParts || []).forEach(mp => {
            const ext = mp.mimeType.includes("video") ? "mp4" : "jpg";
            const sub = mp.mimeType.includes("video") ? "videos" : "photos";
            const fname = `${folder}/${sub}/media_${mediaIdx++}.${ext}`;
            zip.file(fname, mp.data, { base64: true });
          });
          html += `<div class="msg u"><strong>Лікар (${ent.time}):</strong><br/>${escapeHtml(ent.userText || "[Медіа]")}</div>`;
          html += `<div class="msg b"><strong>Експерт:</strong><br/>${escapeHtml(ent.botReply)}`;
          if (ent.sources && ent.sources.length) {
            html += `<br/><br/><strong>Джерела:</strong><ul>` + ent.sources.map(s => `<li><a href="${escapeHtml(s.uri)}">${escapeHtml(s.title)}</a></li>`).join("") + `</ul>`;
          }
          html += `</div>`;
        });
        html += `</body></html>`;
        zip.file(`${folder}/rozmova_ta_vidpovidi.html`, html);
      });
      const blob = await zip.generateAsync({ type: "blob" });
      await shareOrDownload(blob, `VetAI_Expert_Archive_${new Date().toISOString().slice(0, 10)}.zip`, "application/zip");
    });

    appendChatMsg("bot", t("expertWelcome"));
  }
})();
