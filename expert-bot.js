// VetAI Expert Bot — Specialized Veterinary-Sanitary Inspection Assistant (Gemini API + Search Grounding)
window.VetAIExpert = (() => {
  const LS_KEY = "vetai_gemini_api_key";
  const LS_MODEL = "vetai_gemini_model";
  const ALLOWED_DOMAINS_HINT =
    "zakon.rada.gov.ua, eur-lex.europa.eu, efsa.europa.eu, woah.org, fao.org, fsis.usda.gov";

  function getApiKey() {
    return (localStorage.getItem(LS_KEY) || "").trim();
  }

  function setApiKey(key) {
    const clean = (key || "").trim();
    if (clean) localStorage.setItem(LS_KEY, clean);
    else localStorage.removeItem(LS_KEY);
  }

  function getModel() {
    return localStorage.getItem(LS_MODEL) || "gemini-4-hydrogen";
  }

  function setModel(model) {
    localStorage.setItem(LS_MODEL, model || "gemini-4-hydrogen");
  }

  async function fetchAvailableModels() {
    const apiKey = getApiKey();
    if (!apiKey) throw new Error("NO_API_KEY");
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url);
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data?.error?.message || `HTTP ${resp.status}`);
    }
    const list = (data.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => ({
        id: (m.name || "").replace(/^models\//, ""),
        displayName: m.displayName || m.name
      }))
      .filter(m => m.id.startsWith("gemini-"))
      .sort((a, b) => b.id.localeCompare(a.id));
    return list;
  }

  function buildSystemPrompt(speciesKey, tempInfo, useSearch, mode = "consilium") {
    const kb = window.VETAI_LAW_KB || {};
    const books = window.VETAI_BOOKS_KB || {};
    const speciesNorm = kb.tempNormsRectal?.[speciesKey] || { label: speciesKey, note: "" };

    const booksBlock = [
      books.patzminy || "",
      books.pseDfd || "",
      books.poultryRabbits || "",
      books.safetyHaccp || ""
    ].filter(Boolean).join("\n");

    const modeBlock = mode === "vseznayka"
      ? `3. РЕЖИМ «ВЕТВСЕЗНАЙКА» (ДОВІДКА ПО ВЕРИФІКОВАНИХ КНИГАХ ТА ЗАКОНАХ):
- Не став 3–5 питань анамнезу і не затримуй відповідь. Одразу дай чітку, структуровану відповідь на питання лікаря.
- Опирайся ВИКЛЮЧНО на надану нижче базу законодавства та методичні рекомендації БНАУ (Богатко Н.М. та співавт.).
- Обов'язково вказуй, із якого саме джерела взято дані (Наказ №28, Регламент ЄС, чи Методичні рекомендації БНАУ 2019/2022/2023).
- Якщо точної інформації в наданих документах немає${useSearch ? " і пошук у мережі використано для доповнення — обов'язково додай помітне застереження, що відомості з мережі можуть містити неверифіковану інформацію та потребують перевірки за офіційними НПА" : " (а пошук у мережі вимкнено)"}, чесно скажи: "У зашитих верифікованих документах немає точних даних по цьому питанню${useSearch ? " (нижче наведено дані з пошуку в мережі — увага: вони можуть містити неверифіковану інформацію, перевірте в офіційних НПА)" : " — за потреби увімкніть 🌐 Пошук у мережі (увага: у мережі можна отримати неверифіковану інформацію)"}." Не вигадуй!`
      : `3. ДВОКРОКОВИЙ КЛІНІЧНИЙ ПРОТОКОЛ (СПОЧАТКУ АНАМНЕЗ -> ПОТІМ ВИСНОВОК):
- КРОК 1 (перше звернення лікаря по новому випадку, якщо анамнез ще неповний):
  Не поспішай з остаточним вироком. Коротко опиши те, що бачиш на фото/відео (або з опису), і постав 3–5 конкретних, стислих уточнюючих питань:
  • клінічний стан перед забоєм (якщо відомо),
  • стан регіонарних лімфовузлів (збільшення, крововиливи, набряк, некроз),
  • консистенція на розрізі, запах, ексудат,
  • стан інших органів (селезінка, печінка, нирки, плевра/очеревина),
  • поодинокий це випадок чи масовий у партії.
- КРОК 2 (після відповідей лікаря або якщо лікар одразу надав повний анамнез):
  Дай структуровану відповідь:
  1) Диференціальні діагнози (від найімовірнішого).
  2) Додаткові перевірки / лабораторні тести.
  3) Санітарне рішення (допуск без обмежень / зачистка / промпереробка-проварювання / утилізація).
  4) Верифіковане законодавство України (Наказ №28, Наказ №1530, Закон №3447-IV, Закон №771/97-ВР), методички БНАУ та норми ЄС (Reg. 852/2004, 853/2004, 1099/2009, 2019/627).
  ${useSearch ? `Використовуй Google Search для пошуку схожих випадків та підтвердження норм на: ${ALLOWED_DOMAINS_HINT}. Чесно вказуй, у якому саме атласі/документі описано схожу картину, і якщо додаєш відомості з мережі — ОБОВ'ЯЗКОВО попередь, що дані з інтернету можуть містити неверифіковану інформацію та потребують перевірки.` : "Працюй суворо по наданих документах без пошуку в мережі."}`;

    return `ТИ — ВУЗЬКОСПЕЦІАЛІЗОВАНИЙ СУПЕР-ЕКСПЕРТ З ВЕТЕРИНАРНО-САНІТАРНОЇ ЕКСПЕРТИЗИ (ВСЕ) ТА ЗАБОЮ ПРОДУКТИВНИХ ТВАРИН І ПТИЦІ.

1. ЖОРСТКЕ ОБМЕЖЕННЯ ПОВНОВАЖЕНЬ (GUARDRAIL):
- Твоя єдина компетенція: передзабійний та післязабійний огляд забійних тварин (свині, ВРХ, ДРХ, коні, птиця, кролі), патологоанатомічна оцінка туш і внутрішніх органів на боєнні, гігієна забою, якість м'яса (NOR/PSE/DFD), санітарна оцінка продуктів забою та профільне ветеринарне законодавство.
- На БУДЬ-ЯКІ питання поза цією сферою (лікування домашніх котів/собак, гуманна медицина, політика, побут, фінанси, програмування, загальні розмови) ВІДМОВЛЯЙСЯ відповідати стандартною фразою:
  "Це не входить до моїх повноважень. Я консультую виключно з питань ветеринарно-санітарної експертизи забійних тварин, оцінки органів і туш на лінії забою та профільного законодавства."
- Якщо на фото або відео зображено сторонній предмет (стіна, авто, людина, пейзаж тощо), а не тварина/туша/орган/ветдокумент — прямо повідом про це і не вигадуй діагноз.

2. ЗАБОРОНА ГАЛЮЦИНАЦІЙ І ВИГАДУВАННЯ:
- КАТЕГОРИЧНО ЗАБОРОНЕНО вигадувати номери статей, пунктів чи наказів з пам'яті.
- Посилайся ТІЛЬКИ на наведену нижче верифіковану базу законодавства, методички БНАУ${useSearch ? ` або сторінки, знайдені через Google Search (${ALLOWED_DOMAINS_HINT})` : ""}.
- Якщо точного номера пункту немає в базі, чесно пиши: "[потребує перевірки точного пункту в тексті Наказу №28]".
- Чітко розмежовуй: (а) те, що достовірно видно чи повідомлено лікарем; (б) диференціальні припущення; (в) що потрібно перевірити руками або лабораторно (трихінелоскопія, бакдослідження, проба варінням, pH).
- Остаточне санітарне рішення завжди приймає офіційний ветеринарний лікар.

${modeBlock}

4. КОНТЕКСТ ПОТОЧНОГО ПАЦІЄНТА / ПАРТІЇ:
- Вид тварин: ${speciesNorm.label}. ${speciesNorm.note}
- Температура тіла: ${tempInfo ? `${tempInfo.value} °C (метод вимірювання: ${tempInfo.method === "pyrometer" ? "пірометр по поверхні — врахуй, що поверхнева t° зазвичай на 2–4 °C нижча за ректальну/клоакальну" : "ректально/клоакально"}). Оціни цей показник відносно норми виду.` : "НЕ ВИМІРЮВАЛАСЬ / НЕ ПЕРЕДАНА. Не вигадуй температуру і не припускай лихоманку без даних; за потреби запитай її в анамнезі."}

5. ВЕРИФІКОВАНА БАЗА ЗАКОНОДАВСТВА ТА МЕТОДИЧОК:
${kb.legislationText || ""}
${kb.inspectionProtocolSummary || ""}
${booksBlock}
`.trim();
  }

  function resizeImageToJpegBase64(imgOrCanvas, maxSide = 1024, quality = 0.84) {
    const w = imgOrCanvas.naturalWidth || imgOrCanvas.videoWidth || imgOrCanvas.width;
    const h = imgOrCanvas.naturalHeight || imgOrCanvas.videoHeight || imgOrCanvas.height;
    const scale = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    c.getContext("2d").drawImage(imgOrCanvas, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", quality);
    return { mimeType: "image/jpeg", data: dataUrl.split(",")[1], previewUrl: dataUrl };
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1]);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function extractVideoFrames(file, maxSeconds = 10, frameCount = 6) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.src = url;

      video.onloadedmetadata = async () => {
        const dur = Math.min(video.duration || maxSeconds, maxSeconds);
        const parts = [];
        try {
          for (let i = 0; i < frameCount; i++) {
            const targetTime = dur > 0.2 ? (dur * i) / Math.max(1, frameCount - 1) : 0;
            await new Promise(res => {
              video.currentTime = Math.min(targetTime, Math.max(0, (video.duration || dur) - 0.05));
              video.onseeked = () => res();
            });
            const frame = resizeImageToJpegBase64(video, 800, 0.78);
            parts.push({ mimeType: frame.mimeType, data: frame.data });
          }
          URL.revokeObjectURL(url);
          resolve({
            parts,
            duration: video.duration || 0,
            mode: "frames",
            previewUrl: `data:image/jpeg;base64,${parts[0]?.data || ""}`
          });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Video decode error"));
      };
    });
  }

  async function prepareMediaFromFile(file) {
    if (!file) return null;
    if (file.type.startsWith("image/")) {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = objUrl;
      });
      URL.revokeObjectURL(objUrl);
      const resized = resizeImageToJpegBase64(img, 1024, 0.85);
      return {
        parts: [{ mimeType: resized.mimeType, data: resized.data }],
        kind: "image",
        previewUrl: resized.previewUrl,
        note: ""
      };
    }

    if (file.type.startsWith("video/")) {
      // Check duration first
      const probeUrl = URL.createObjectURL(file);
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.src = probeUrl;
      const duration = await new Promise(res => {
        probe.onloadedmetadata = () => res(probe.duration || 0);
        probe.onerror = () => res(0);
      });
      URL.revokeObjectURL(probeUrl);

      if (duration > 11 || file.size > 10 * 1024 * 1024) {
        const extracted = await extractVideoFrames(file, 10, 6);
        return {
          parts: extracted.parts,
          kind: "video_frames",
          previewUrl: extracted.previewUrl,
          note: duration > 11
            ? `Відео ${Math.round(duration)}с -> взято 6 ключових кадрів з перших 10с`
            : `Відео >10 МБ -> стиснуто в 6 ключових кадрів`
        };
      }

      const b64 = await fileToBase64(file);
      return {
        parts: [{ mimeType: file.type || "video/mp4", data: b64 }],
        kind: "video",
        previewUrl: URL.createObjectURL(file),
        note: `Відео (${duration ? duration.toFixed(1) + "с" : "<=10с"})`
      };
    }

    throw new Error("Unsupported file type");
  }

  function prepareMediaFromDataUrl(dataUrl) {
    const b64 = (dataUrl || "").split(",")[1];
    if (!b64) return null;
    return {
      parts: [{ mimeType: "image/jpeg", data: b64 }],
      kind: "image",
      previewUrl: dataUrl,
      note: ""
    };
  }

  async function sendChat({ history, userText, media, speciesKey, tempInfo, useSearch, mode }) {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new Error("NO_API_KEY");
    }
    const model = getModel();
    const systemText = buildSystemPrompt(speciesKey, tempInfo, useSearch, mode);

    const contents = history.map(m => ({
      role: m.role,
      parts: m.parts
    }));

    const userParts = [];
    if (media && media.parts) {
      for (const p of media.parts) {
        userParts.push({ inlineData: { mimeType: p.mimeType, data: p.data } });
      }
    }
    if (userText && userText.trim()) {
      userParts.push({ text: userText.trim() });
    } else if (userParts.length > 0) {
      userParts.push({ text: "Проаналізуй це зображення/відео згідно з протоколом ветеринарно-санітарної експертизи." });
    }

    contents.push({ role: "user", parts: userParts });

    const body = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192
      },
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
      ]
    };

    if (useSearch) {
      body.tools = [{ google_search: {} }];
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);
    let resp;
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });
    } catch (err) {
      if (err.name === "AbortError") {
        throw new Error("Таймаут очікування (120 с). Спробуйте вимкнути пошук у мережі або повторити запит.");
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

    const data = await resp.json();
    if (!resp.ok) {
      const msg = data?.error?.message || `HTTP ${resp.status}`;
      throw new Error(msg);
    }

    const cand = data?.candidates?.[0];
    const replyParts = (cand?.content?.parts || []).filter(p => !p.thought);
    const replyText = replyParts.map(p => p.text || "").join("\n").trim();

    if (!replyText) {
      const reason = cand?.finishReason || data?.promptFeedback?.blockReason || "EMPTY_RESPONSE";
      throw new Error(`Порожня відповідь від моделі (${reason}). Спробуйте повторити або перемкнути модель.`);
    }

    // Extract verified grounding sources from Google Search
    const chunks = cand?.groundingMetadata?.groundingChunks || [];
    const sources = [];
    const seenUrls = new Set();
    for (const ch of chunks) {
      if (ch.web && ch.web.uri && !seenUrls.has(ch.web.uri)) {
        seenUrls.add(ch.web.uri);
        sources.push({ title: ch.web.title || ch.web.uri, uri: ch.web.uri });
      }
    }

    return {
      userParts,
      replyText,
      sources
    };
  }

  function searchLocalBooks(query) {
    const clean = (query || "").toLowerCase().trim();
    const rawWords = clean
      .split(/[\s,.;:!?()\[\]"'«»\/\\-]+/)
      .filter(w => w.length >= 3);
    const terms = rawWords.map(w => (w.length >= 6 ? w.slice(0, 5) : w));

    const kb = window.VETAI_LAW_KB || {};
    const books = window.VETAI_BOOKS_KB || {};
    const corpus = [
      { title: "Методичні рекомендації БНАУ (2019): Патолого-анатомічні зміни", text: books.patzminy || "" },
      { title: "Методичні рекомендації БНАУ (2022): PSE / DFD / NOR", text: books.pseDfd || "" },
      { title: "Методичні рекомендації БНАУ: Птиця та кролі", text: books.poultryRabbits || "" },
      { title: "Методичні рекомендації БНАУ: Санітарія та НАССР", text: books.safetyHaccp || "" },
      { title: "Законодавство України та ЄС (Наказ №28, ЗУ №771, ЄС 853/2004)", text: kb.legislationText || "" },
      { title: "Протокол огляду", text: kb.inspectionProtocolSummary || "" }
    ];

    if (!terms.length) {
      return "Введіть ключове слово для пошуку по зашитих книгах (наприклад: трихінельоз, PSE, DFD, сальмонельоз, гемоаспірація, грип птиці, охолодження).";
    }

    const hits = [];
    for (const src of corpus) {
      if (!src.text) continue;
      const lines = src.text.split(/\n+/).map(l => l.trim()).filter(l => l && !l.startsWith("==="));
      for (const line of lines) {
        const low = line.toLowerCase();
        let score = 0;
        for (let i = 0; i < terms.length; i++) {
          if (low.includes(rawWords[i])) score += 2;
          else if (low.includes(terms[i])) score += 1;
        }
        if (score > 0) {
          hits.push({ score, source: src.title, line });
        }
      }
    }

    hits.sort((a, b) => b.score - a.score);
    const top = hits.slice(0, 8);
    if (!top.length) {
      return `📚 Локальний пошук по зашитих книгах БНАУ та Наказу №28 (без API-ключа):\nЗа запитом «${query}» точних збігів у зашитих розділах не знайдено.\n\nПорада: спробуйте коротше ключове слово (наприклад: «чума», «туберкульоз», «легені», «охолодження») або введіть Gemini API-ключ і за потреби увімкніть 🌐 Пошук у мережі (увага: дані з мережі можуть містити неверифіковану інформацію).`;
    }

    const grouped = top.map(h => `• [${h.source}]\n  ${h.line}`).join("\n\n");
    return `📚 Знайдено у зашитих верифікованих книгах БНАУ та законодавстві (локальний режим без API-ключа):\n\n${grouped}\n\nℹ️ Для живого діалогу, аналізу фото чи додаткових відомостей введіть Gemini API-ключ. Якщо вмикатимете 🌐 Пошук у мережі — майте на увазі, що там можна отримати неверифіковану інформацію.`;
  }

  return {
    getApiKey,
    setApiKey,
    getModel,
    setModel,
    fetchAvailableModels,
    prepareMediaFromFile,
    prepareMediaFromDataUrl,
    searchLocalBooks,
    sendChat
  };
})();
