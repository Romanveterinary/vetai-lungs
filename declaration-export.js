// VetAI Declaration Exporter — Generates editable Word (.docx) and Excel (.xlsx) Manufacturer Declarations with embedded QR code
window.VetAIDeclaration = (() => {
  function escXml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function dataUrlToBase64(dataUrl) {
    return String(dataUrl || "").split(",")[1] || "";
  }

  function getRowsForType(type) {
    if (type === "suppliers") {
      return [
        { name: "Свинина в напівтушах", std: "ДСТУ 7158:2010", weight: "", storage: "від 0 °C до +4 °C — 72 год (або -12 °C — 1 міс)", energy: "Згідно з ДСТУ 7158:2010" },
        { name: "Голови свинячі", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Нирки свинячі", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Діафрагма свиняча", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Жир внутрішній свинячий", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 72 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Серце свиняче", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Печінка свиняча", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Легені свинячі", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Язик свинячий", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Калтик свинячий", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Трахея свиняча", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Сало свиняче нарізне", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 72 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" },
        { name: "Селезінка свиняча", std: "Технологічна інструкція / ТУ", weight: "", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)", energy: "Згідно з ТУ" }
      ];
    }

    if (type === "half_carcasses") {
      return [
        {
          name: "Свинина в напівтушах (охолоджена)",
          std: "ДСТУ 7158:2010",
          weight: "",
          storage: "від 0 °C до +4 °C — 72 год; -12 °C — 1 міс",
          energy: "Білки 14 г, Жири 33 г, Вуглев. 0 г (357 ккал)"
        },
        {
          name: "Субпродукти свинячі 1 і 2 кат. (за наявності)",
          std: "ДСТУ 7158:2010",
          weight: "",
          storage: "від 0 °C до +4 °C — 48 год; -12 °C — 1 міс",
          energy: "Згідно з ДСТУ 7158:2010"
        }
      ];
    }

    return [
      {
        name: "Напівфабрикати натуральні із свинини (стейк із грудинки, лопатки, шийної частини, биток, вирізка, шніцель, ескалоп, свинина духова, грудинка порційна, м'ясо для шашлику, піджарка, гуляш)",
        std: "ДСТУ 7158:2010 / ТУ",
        weight: "",
        storage: "від 0 °C до +4 °C — 48 год; -10 °C — 20 діб",
        energy: "Білки 14 г, Жири 33 г, Вуглев. 0 г (357 ккал)"
      },
      {
        name: "М'ясокосткові напівфабрикати (ребра свинячі, рагу, гомілка, рулька, ніжки свинячі)",
        std: "ДСТУ 7158:2010 / ТУ",
        weight: "",
        storage: "від 0 °C до +4 °C — 48 год; -10 °C — 20 діб",
        energy: "Білки 14 г, Жири 33 г, Вуглев. 0 г (357 ккал)"
      },
      {
        name: "Сало свиняче (нарізне / зі спеціями)",
        std: "ДСТУ 7158:2010 / ТУ",
        weight: "",
        storage: "від 0 °C до +4 °C — 72 год; -12 °C — 1 міс",
        energy: "Згідно з ДСТУ 7158:2010"
      },
      {
        name: "Субпродукти свинячі 1 і 2 кат., кістки свинячі",
        std: "ДСТУ 7158:2010",
        weight: "",
        storage: "від 0 °C до +4 °C — 48 год; -12 °C — 1 міс",
        energy: "Згідно з ДСТУ 7158:2010"
      },
      {
        name: "Фарш «комбінований»",
        std: "ДСТУ 4437:2005",
        weight: "",
        storage: "від 0 °C до +4 °C — 48 год; -18 °C — 1 міс",
        energy: "Білки 12 г, Жири 32 г (311 ккал)"
      }
    ];
  }

  function buildMetaLines(meta) {
    if (meta.type === "suppliers") {
      const traceExtra = [
        meta.movementReg ? `Відомість переміщення: ${meta.movementReg}` : "",
        meta.animalId ? `Ідент. №: ${meta.animalId}` : ""
      ].filter(Boolean).join(" | ");
      return {
        title: `ДЕКЛАРАЦІЯ ВИРОБНИКА (ПОСВІДЧЕННЯ ЯКОСТІ) № ${meta.declarationNo || "____"}`,
        subtitle: `від «___» ____________ 2026 р. | Постачальники (контрагенти)`,
        producer: `Виробник: ${meta.abattoirName} (Експл. дозвіл № ${meta.permitNo})`,
        address: `Адреса потужності: ${meta.abattoirAddress}`,
        origin: `Країна походження / Господарство: Україна / ${meta.farm}${traceExtra ? ` (${traceExtra})` : ""}`,
        batchInfo: `№ партії / Дата забою: ${meta.batch || "____________"} / ${meta.slaughterDate}`,
        vetControl: `Позначка придатності: ${meta.healthMark} ДЕРЖВЕТНАГЛЯД | Термічний стан: Охолоджена (від 0 °C до +4 °C)`,
        shop: `Отримувач (назва, адреса): ${meta.shopName || "________________________________"}`,
        transport: `Транспортний засіб: ${meta.transport || "Згідно зі шляховим листом № ____________"}`,
        lab: `Періодичний лабораторний контроль: ${meta.labReport}`,
        confirm1: "Виробник підтверджує, що продукція відповідає чинним стандартам і вимогам законодавства України (ст. 37 ЗУ № 771/97-ВР, ЗУ № 2639-VIII).",
        confirm2: `Трихінелоскопія: ${meta.trichinellaOk ? "негативно (личинок не виявлено)" : "згідно з актом"} | Похибка ваги ±15 г.`,
        sign: `Начальник м'ясного цеху: ______________________ / ${meta.workshopHead} /`
      };
    }

    const typeLabel = meta.type === "half_carcasses"
      ? "Напівтуші свинячі"
      : "Обвалене м'ясо та напівфабрикати натуральні зі свинини";
    const extraId = [
      meta.movementReg ? `Відомість: ${meta.movementReg}` : "",
      meta.animalId ? `Ідент. №: ${meta.animalId}` : ""
    ].filter(Boolean).join(" | ");
    return {
      title: `ДЕКЛАРАЦІЯ ВИРОБНИКА / ПОСВІДЧЕННЯ ЯКОСТІ № ${meta.declarationNo || "___"}`,
      subtitle: `Тип реалізації: ${typeLabel}`,
      producer: `${meta.abattoirName} (Експлуатаційний дозвіл № ${meta.permitNo})`,
      address: meta.abattoirAddress,
      origin: `Країна походження: Україна | Господарство вирощування: ${meta.farm}${extraId ? ` (${extraId})` : ""}`,
      batchInfo: `№ партії / Дата забою: ${meta.batch || "—"} / ${meta.slaughterDate} | Дата відвантаження в магазин: ____.____.202__`,
      vetControl: `Позначка придатності: ${meta.healthMark} ДЕРЖВЕТНАГЛЯД | Трихінелоскопія: ${meta.trichinellaOk ? "негативно (личинок не виявлено)" : "відмітка згідно з актом"}`,
      shop: `Продукція направляється: ${meta.shopName}`,
      transport: `Вид і номер транспортного засобу: ${meta.transport || "Згідно зі шляховим листом"}`,
      lab: `Лабораторні дослідження: ${meta.labReport}`,
      confirm1: "Виробник підтверджує, що продукція відповідає вказаним ДСТУ та технічним умовам України (ст. 37 ЗУ № 771/97-ВР, ЗУ № 2639-VIII).",
      confirm2: "Визначення обов'язкових параметрів безпечності проведено в акредитованій лабораторії. Вагові похибки ±15 г.",
      sign: `Начальник м'ясного цеху: ______________________ ${meta.workshopHead}`
    };
  }

  async function buildDocxBlob(meta, qrDataUrl) {
    if (!window.JSZip) throw new Error("JSZip not loaded");
    const zip = new window.JSZip();
    const info = buildMetaLines(meta);
    const rows = getRowsForType(meta.type);
    const qrB64 = dataUrlToBase64(qrDataUrl);

    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
    );

    zip.file(
      "_rels/.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    );

    zip.file(
      "word/_rels/document.xml.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${qrB64 ? '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/qr.png"/>' : ""}
</Relationships>`
    );

    if (qrB64) {
      zip.file("word/media/qr.png", qrB64, { base64: true });
    }

    const p = (txt, bold = false, size = 20) => `
      <w:p>
        <w:pPr><w:spacing w:after="60"/></w:pPr>
        <w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="${size}"/>${bold ? "<w:b/>" : ""}</w:rPr><w:t xml:space="preserve">${escXml(txt)}</w:t></w:r>
      </w:p>`;

    const qrDrawing = qrB64 ? `
      <w:p>
        <w:pPr><w:jc w:val="center"/><w:spacing w:after="40"/></w:pPr>
        <w:r>
          <w:drawing>
            <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
              <wp:extent cx="1143000" cy="1143000"/>
              <wp:docPr id="1" name="QR_Traceability"/>
              <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
                <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                    <pic:nvPicPr><pic:cNvPr id="1" name="qr.png"/><pic:cNvPicPr/></pic:nvPicPr>
                    <pic:blipFill><a:blip r:embed="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
                    <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1143000" cy="1143000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
                  </pic:pic>
                </a:graphicData>
              </a:graphic>
            </wp:inline>
          </w:drawing>
        </w:r>
      </w:p>
      <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="14"/></w:rPr><w:t>QR походження партії</w:t></w:r></w:p>` : "";

    const cell = (txt, width, bold = false, fill = "") => `
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${width}" w:type="dxa"/>
          ${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}
        </w:tcPr>
        ${p(txt, bold, 18)}
      </w:tc>`;

    const tblBorders = `
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
        <w:left w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
        <w:bottom w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
        <w:right w:val="single" w:sz="6" w:space="0" w:color="64748B"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      </w:tblBorders>`;

    const headerGrid = `
      <w:tbl>
        <w:tblPr><w:tblW w:w="9600" w:type="dxa"/></w:tblPr>
        <w:tr>
          <w:tc>
            <w:tcPr><w:tcW w:w="7300" w:type="dxa"/></w:tcPr>
            ${p(info.title, true, 24)}
            ${p(info.subtitle, true, 20)}
            ${p(info.producer, true, 18)}
            ${p(info.address, false, 18)}
            ${p(info.origin, false, 18)}
            ${p(info.batchInfo, true, 18)}
            ${p(info.vetControl, false, 18)}
            ${p(info.shop, false, 18)}
            ${p(info.transport, false, 18)}
          </w:tc>
          <w:tc>
            <w:tcPr><w:tcW w:w="2300" w:type="dxa"/></w:tcPr>
            ${qrDrawing}
          </w:tc>
        </w:tr>
      </w:tbl>`;

    const prodRowsXml = rows.map((r, i) => `
      <w:tr>
        ${cell(String(i + 1), 500)}
        ${cell(r.name, 3300)}
        ${cell(r.std, 1400)}
        ${cell(r.weight || "______ кг", 1100, true)}
        ${cell(r.storage, 1800)}
        ${cell(r.energy, 1500)}
      </w:tr>`).join("");

    const prodTable = `
      <w:tbl>
        <w:tblPr><w:tblW w:w="9600" w:type="dxa"/>${tblBorders}</w:tblPr>
        <w:tr>
          ${cell("№", 500, true, "E2E8F0")}
          ${cell("Назва продукції", 3300, true, "E2E8F0")}
          ${cell("ДСТУ / ТУ / Тех. інстр.", 1400, true, "E2E8F0")}
          ${cell("Маса (кг)", 1100, true, "E2E8F0")}
          ${cell("Умови та термін зберігання", 1800, true, "E2E8F0")}
          ${cell("Енергетична цінність (100 г)", 1500, true, "E2E8F0")}
        </w:tr>
        ${prodRowsXml}
        <w:tr>
          ${cell("", 500)}
          ${cell("ВСЬОГО МАСА (кг):", 3300, true)}
          ${cell("", 1400)}
          ${cell("______ кг", 1100, true)}
          ${cell("", 1800)}
          ${cell("", 1500)}
        </w:tr>
      </w:tbl>`;

    zip.file(
      "word/document.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${headerGrid}
    ${p("", false, 12)}
    ${prodTable}
    ${p("", false, 12)}
    ${p(info.lab, true, 18)}
    ${p(info.confirm1, false, 17)}
    ${p(info.confirm2, false, 17)}
    ${p("", false, 12)}
    ${p(info.sign, true, 20)}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/>
    </w:sectPr>
  </w:body>
</w:document>`
    );

    return zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
  }

  function colLetter(n) {
    let s = "";
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  async function buildXlsxBlob(meta, qrDataUrl) {
    if (!window.JSZip) throw new Error("JSZip not loaded");
    const zip = new window.JSZip();
    const info = buildMetaLines(meta);
    const rows = getRowsForType(meta.type);
    const qrB64 = dataUrlToBase64(qrDataUrl);

    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${qrB64 ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}
</Types>`
    );

    zip.file(
      "_rels/.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
    );

    zip.file(
      "xl/workbook.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Декларація" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
    );

    zip.file(
      "xl/_rels/workbook.xml.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
    );

    // Styles: 0=normal wrapped, 1=bold wrapped, 2=header shaded bordered bold, 3=table cell bordered wrapped, 4=numeric weight bordered
    zip.file(
      "xl/styles.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="10"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><name val="Arial"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border/>
    <border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`
    );

    const sheetRows = [];
    const addTextRow = (rIdx, colVals, ht = 20) => {
      const cells = colVals
        .map(([colIdx, val, style = 0]) => `<c r="${colLetter(colIdx)}${rIdx}" t="inlineStr" s="${style}"><is><t>${escXml(val)}</t></is></c>`)
        .join("");
      sheetRows.push(`<row r="${rIdx}" ht="${ht}" customHeight="1">${cells}</row>`);
    };

    addTextRow(1, [[1, info.title, 1]], 24);
    addTextRow(2, [[1, info.subtitle, 1]], 20);
    addTextRow(3, [[1, info.producer, 1]], 20);
    addTextRow(4, [[1, info.address, 0]], 18);
    addTextRow(5, [[1, info.origin, 0]], 18);
    addTextRow(6, [[1, info.batchInfo, 1]], 20);
    addTextRow(7, [[1, info.vetControl, 0]], 20);
    addTextRow(8, [[1, info.shop, 0]], 18);
    addTextRow(9, [[1, info.transport, 0]], 18);

    const hdrRow = 11;
    addTextRow(
      hdrRow,
      [
        [1, "№", 2],
        [2, "Назва продукції", 2],
        [3, "ДСТУ / ТУ / Тех. інстр.", 2],
        [4, "Маса (кг)", 2],
        [5, "Умови та термін зберігання", 2],
        [6, "Енергетична цінність (100 г)", 2]
      ],
      28
    );

    const startProd = hdrRow + 1;
    rows.forEach((r, idx) => {
      const rNum = startProd + idx;
      const ht = r.name.length > 90 ? 54 : 30;
      const cells = [
        `<c r="A${rNum}" s="3"><v>${idx + 1}</v></c>`,
        `<c r="B${rNum}" t="inlineStr" s="3"><is><t>${escXml(r.name)}</t></is></c>`,
        `<c r="C${rNum}" t="inlineStr" s="3"><is><t>${escXml(r.std)}</t></is></c>`,
        `<c r="D${rNum}" s="4"><v>0</v></c>`,
        `<c r="E${rNum}" t="inlineStr" s="3"><is><t>${escXml(r.storage)}</t></is></c>`,
        `<c r="F${rNum}" t="inlineStr" s="3"><is><t>${escXml(r.energy)}</t></is></c>`
      ].join("");
      sheetRows.push(`<row r="${rNum}" ht="${ht}" customHeight="1">${cells}</row>`);
    });

    const endProd = startProd + rows.length - 1;
    const sumRow = endProd + 1;
    sheetRows.push(
      `<row r="${sumRow}" ht="22" customHeight="1">` +
        `<c r="A${sumRow}" s="2"><v></v></c>` +
        `<c r="B${sumRow}" t="inlineStr" s="2"><is><t>ВСЬОГО МАСА (кг):</t></is></c>` +
        `<c r="C${sumRow}" s="2"/>` +
        `<c r="D${sumRow}" s="4"><f>SUM(D${startProd}:D${endProd})</f></c>` +
        `<c r="E${sumRow}" s="2"/>` +
        `<c r="F${sumRow}" s="2"/>` +
      `</row>`
    );

    addTextRow(sumRow + 2, [[1, info.lab, 1]], 22);
    addTextRow(sumRow + 3, [[1, info.confirm1, 0]], 20);
    addTextRow(sumRow + 4, [[1, info.confirm2, 0]], 20);
    addTextRow(sumRow + 6, [[1, info.sign, 1]], 24);

    if (qrB64) {
      zip.file("xl/media/qr.png", qrB64, { base64: true });
      zip.file(
        "xl/worksheets/_rels/sheet1.xml.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`
      );
      zip.file(
        "xl/drawings/_rels/drawing1.xml.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/qr.png"/>
</Relationships>`
      );
      zip.file(
        "xl/drawings/drawing1.xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>5</xdr:col><xdr:colOff>100000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>50000</xdr:rowOff></xdr:from>
    <xdr:ext cx="1200000" cy="1200000"/>
    <xdr:pic>
      <xdr:nvPicPr><xdr:cNvPr id="2" name="QR_Trace"/><xdr:cNvPicPr/></xdr:nvPicPr>
      <xdr:blipFill><a:blip r:embed="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
      <xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1200000" cy="1200000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>
</xdr:wsDr>`
      );
    }

    zip.file(
      "xl/worksheets/sheet1.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <cols>
    <col min="1" max="1" width="6" customWidth="1"/>
    <col min="2" max="2" width="44" customWidth="1"/>
    <col min="3" max="3" width="20" customWidth="1"/>
    <col min="4" max="4" width="13" customWidth="1"/>
    <col min="5" max="5" width="26" customWidth="1"/>
    <col min="6" max="6" width="26" customWidth="1"/>
  </cols>
  <sheetData>${sheetRows.join("")}</sheetData>
  ${qrB64 ? '<drawing r:id="rId1"/>' : ""}
</worksheet>`
    );

    return zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  return { buildDocxBlob, buildXlsxBlob };
})();
