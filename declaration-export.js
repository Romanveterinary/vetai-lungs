// VetAI Declaration Exporter — Generates editable Excel (.xlsx) & Word (.docx) Manufacturer Declarations with embedded QR code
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

  function colLetter(n) {
    let s = "";
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  const MARKET_ROWS = [
    { name: "Свинина туша (охолоджена)", std: "Наказ МОЗ №548 від 19.07.2012", storage: "0…+4 °C — 72 год;\n-12 °C — 1 міс", energy: "Б 14 г, Ж 33 г, В 0 г\n(357 ккал)" },
    { name: "Голова свиняча", std: "Наказ МОЗ №548 від 19.07.2012", storage: "0…+4 °C — 72 год;\n-12 °C — 1 міс", energy: "Б 14 г, Ж 33 г, В 2 г\n(357 ккал)" },
    { name: "Субпродукти свинячі 1 і 2 кат.\n(за наявності)", std: "Наказ МОЗ №548 від 19.07.2012", storage: "0…+4 °C — 48 год;\n-12 °C — 1 міс", energy: "Б 10 г, Ж 21 г, В 0 г\n(357 ккал)" },
    { name: "Корм для непродуктивних тварин\n(не для споживання людиною)", std: "Наказ МОЗ №548 від 19.07.2012", storage: "0…+4 °C — 48 год;\n-12 °C — 1 міс", energy: "Не визначається" }
  ];

  const SUPPLIER_ROWS = [
    { name: "Свинина в напівтушах", std: "ДСТУ 7158:2010", storage: "від 0 °C до +4 °C — 72 год (або -12 °C — 1 міс)" },
    { name: "Голови свинячі", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Нирки свинячі", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Діафрагма свиняча", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Жир внутрішній свинячий", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 72 год (або -18 °C — 6 міс)" },
    { name: "Серце свиняче", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Печінка свиняча", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Легені свинячі", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Язик свинячий", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Калтик свинячий", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Трахея свиняча", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" },
    { name: "Сало свиняче нарізне", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 72 год (або -18 °C — 6 міс)" },
    { name: "Селезінка свиняча", std: "Технологічна інструкція / ТУ", storage: "від 0 °C до +4 °C — 48 год (або -18 °C — 6 міс)" }
  ];

  const RETAIL_ROWS = [
    { code: "00037", name: "Биток", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00029", name: "Шия", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00038", name: "Вирізка", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00002", name: "Задок", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00001", name: "Лопатка", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00027", name: "Ребро", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00039", name: "Ребро обрізне", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00040", name: "Рулька", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00028", name: "Животина", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00041", name: "Фарш", std: "ДСТУ 4437:2005", storage: "0…+4 °C — 48 год (-18 °C — 1 міс)" },
    { code: "00042", name: "Язик", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00043", name: "Печінка", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00044", name: "Лівер", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00045", name: "Мозок", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00046", name: "Баки", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00047", name: "Обрізки", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-10 °C — 20 діб)" },
    { code: "00048", name: "Хребет", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00049", name: "Кістки", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00050", name: "Вуха", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00051", name: "Рило", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00052", name: "Ратиця", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" },
    { code: "00079", name: "Сало", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 72 год (-12 °C — 1 міс)" },
    { code: "00093", name: "Серце", std: "Технологічна інструкція / ТУ", storage: "0…+4 °C — 48 год (-12 °C — 1 міс)" }
  ];

  // Style indices for Excel:
  // 0: normal left wrapped
  // 1: bold left wrapped
  // 2: dark navy banner (#1F3A52) white bold left
  // 3: dark navy table header (#1F3A52) white bold center
  // 4: soft slate subheader (#F2F5F8) bold left
  // 5: table cell white bordered left wrapped
  // 6: table cell zebra (#F8FAFC) bordered left wrapped
  // 7: table cell white bordered center
  // 8: table cell zebra (#F8FAFC) bordered center
  // 9: table num weight (#,##0.00) bordered right white
  // 10: table num qty (#,##0) bordered center white
  // 11: total label (#F2F5F8) bold right bordered
  // 12: total weight (#F2F5F8) bold #,##0.00 bordered
  // 13: total qty (#F2F5F8) bold #,##0 bordered
  // 14: total note (#F2F5F8) italic/normal center bordered
  // 15: text code (@) white bordered center
  // 16: text code (@) zebra bordered center
  // 17: small centered label (for QR placeholder)
  const XLSX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
    <numFmt numFmtId="165" formatCode="#,##0"/>
    <numFmt numFmtId="166" formatCode="@"/>
  </numFmts>
  <fonts count="5">
    <font><sz val="9"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><name val="Arial"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
    <font><sz val="8"/><name val="Arial"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F3A52"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF2F5F8"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border/>
    <border><left style="thin" color="CBD5E1"/><right style="thin" color="CBD5E1"/><top style="thin" color="CBD5E1"/><bottom style="thin" color="CBD5E1"/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="18">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="1" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="1" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" horizontal="center" vertical="center"/></xf>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="166" fontId="0" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  function buildMetaSummary(meta) {
    const idParts = [
      meta.movementReg ? `Відомість: ${meta.movementReg}` : "",
      meta.animalId ? `Ідент. №: ${meta.animalId}` : ""
    ].filter(Boolean).join(" | ");
    return {
      declNo: meta.declarationNo || "____",
      producer: `${meta.abattoirName} (Експл. дозвіл № ${meta.permitNo})`,
      address: meta.abattoirAddress || "Хмельницька обл., с. Малиничі, вул. Львів–Кіровоград–Знам'янка, 230 км",
      healthMark: `${meta.healthMark || "UA 22-17-31"} ДЕРЖВЕТНАГЛЯД  |  Трихінелоскопія: ${meta.trichinellaOk ? "негативно" : "згідно з актом"}`,
      origin: `Україна / ${meta.farm}${idParts ? ` (${idParts})` : ""}`,
      batchDate: `${meta.batch || "____________"} / ${meta.slaughterDate || "«___» ____________ 2026 р."}  |  Дата відвантаження: ____.____.202__`,
      thermal: "Охолоджена (від 0 °C до +4 °C)",
      transport: meta.transport || "Згідно зі шляховим листом № ____________",
      lab: meta.labReport || "НВЦ СМС м. Хмельницький, вул. Свободи 7, протокол № _1419_ від 04.11.2026 р.",
      head: `/ ${meta.workshopHead || "Стельмах Д.О."} /`
    };
  }

  function cellText(col, row, val, style = 0) {
    return `<c r="${colLetter(col)}${row}" t="inlineStr" s="${style}"><is><t>${escXml(val)}</t></is></c>`;
  }

  function cellBlank(col, row, style = 0) {
    return `<c r="${colLetter(col)}${row}" s="${style}"/>`;
  }

  function cellNum(col, row, val, style = 9) {
    if (val === "" || val === null || val === undefined) return cellBlank(col, row, style);
    return `<c r="${colLetter(col)}${row}" s="${style}"><v>${val}</v></c>`;
  }

  function cellFormula(col, row, formula, style = 12) {
    return `<c r="${colLetter(col)}${row}" s="${style}"><f>${escXml(formula)}</f></c>`;
  }

  function addMarketBlock(rowsOut, mergesOut, startRow, recipient, m) {
    const r = idx => startRow + idx;
    const pushRow = (idx, ht, cells) => {
      rowsOut.push(`<row r="${r(idx)}" ht="${ht}" customHeight="1">${cells.join("")}</row>`);
    };

    // Row +0: Title A..F, QR G (merged G+0:G+4)
    pushRow(0, 22, [
      cellText(1, r(0), `ДЕКЛАРАЦІЯ ВИРОБНИКА (ПОСВІДЧЕННЯ ЯКОСТІ) № ${m.declNo}`, 2),
      cellBlank(2, r(0), 2), cellBlank(3, r(0), 2), cellBlank(4, r(0), 2), cellBlank(5, r(0), 2), cellBlank(6, r(0), 2),
      cellText(7, r(0), "QR походження партії", 17)
    ]);
    mergesOut.push(`A${r(0)}:F${r(0)}`, `G${r(0)}:G${r(4)}`);

    // Row +1: Date & type
    pushRow(1, 18, [
      cellText(1, r(1), `від «___» ____________ 2026 р.  |  Тип реалізації: свинина охолоджена в асортименті`, 4),
      cellBlank(2, r(1), 4), cellBlank(3, r(1), 4), cellBlank(4, r(1), 4), cellBlank(5, r(1), 4), cellBlank(6, r(1), 4),
      cellBlank(7, r(1), 17)
    ]);
    mergesOut.push(`A${r(1)}:F${r(1)}`);

    // Row +2..+4: Producer, Address, HealthMark
    pushRow(2, 18, [cellText(1, r(2), "Виробник:", 1), cellBlank(2, r(2), 1), cellText(3, r(2), m.producer, 1), cellBlank(4, r(2), 1), cellBlank(5, r(2), 1), cellBlank(6, r(2), 1), cellBlank(7, r(2), 17)]);
    pushRow(3, 18, [cellText(1, r(3), "Адреса потужності:", 1), cellBlank(2, r(3), 1), cellText(3, r(3), m.address, 0), cellBlank(4, r(3), 0), cellBlank(5, r(3), 0), cellBlank(6, r(3), 0), cellBlank(7, r(3), 17)]);
    pushRow(4, 18, [cellText(1, r(4), "Позначка придатності:", 1), cellBlank(2, r(4), 1), cellText(3, r(4), m.healthMark, 1), cellBlank(4, r(4), 1), cellBlank(5, r(4), 1), cellBlank(6, r(4), 1), cellBlank(7, r(4), 17)]);
    mergesOut.push(`A${r(2)}:B${r(2)}`, `C${r(2)}:F${r(2)}`, `A${r(3)}:B${r(3)}`, `C${r(3)}:F${r(3)}`, `A${r(4)}:B${r(4)}`, `C${r(4)}:F${r(4)}`);

    // Row +5..+9: Origin, Batch, Thermal, Recipient, Transport
    pushRow(5, 18, [cellText(1, r(5), "Походження / Господарство:", 1), cellBlank(2, r(5), 1), cellText(3, r(5), m.origin, 0)]);
    pushRow(6, 18, [cellText(1, r(6), "№ партії / Дата забою:", 1), cellBlank(2, r(6), 1), cellText(3, r(6), m.batchDate, 1)]);
    pushRow(7, 18, [cellText(1, r(7), "Термічний стан партії:", 1), cellBlank(2, r(7), 1), cellText(3, r(7), m.thermal, 0)]);
    pushRow(8, 18, [cellText(1, r(8), "Отримувач (назва, адреса):", 1), cellBlank(2, r(8), 1), cellText(3, r(8), recipient, 1)]);
    pushRow(9, 18, [cellText(1, r(9), "Транспортний засіб:", 1), cellBlank(2, r(9), 1), cellText(3, r(9), m.transport, 0)]);
    for (let k = 5; k <= 9; k++) mergesOut.push(`A${r(k)}:B${r(k)}`, `C${r(k)}:G${r(k)}`);

    // Row +10: Table Header
    pushRow(10, 24, [
      cellText(1, r(10), "№", 3),
      cellText(2, r(10), "Назва продукції", 3),
      cellText(3, r(10), "Нормативний документ", 3),
      cellText(4, r(10), "Маса, кг", 3),
      cellText(5, r(10), "Кількість місць", 3),
      cellText(6, r(10), "Умови та термін зберігання", 3),
      cellText(7, r(10), "Енергетична цінність (100 г)", 3)
    ]);

    // Rows +11..+14: 4 product rows
    const prodStart = r(11);
    MARKET_ROWS.forEach((p, idx) => {
      const rowIdx = 11 + idx;
      const zebra = idx % 2 === 1;
      const stTxt = zebra ? 6 : 5;
      const stCtr = zebra ? 8 : 7;
      pushRow(rowIdx, 28, [
        cellNum(1, r(rowIdx), idx + 1, stCtr),
        cellText(2, r(rowIdx), p.name, stTxt),
        cellText(3, r(rowIdx), p.std, stCtr),
        cellBlank(4, r(rowIdx), 9),
        cellBlank(5, r(rowIdx), 10),
        cellText(6, r(rowIdx), p.storage, stCtr),
        cellText(7, r(rowIdx), p.energy, stCtr)
      ]);
    });
    const prodEnd = r(14);

    // Row +15: Totals
    pushRow(15, 20, [
      cellText(1, r(15), "РАЗОМ:", 11),
      cellBlank(2, r(15), 11),
      cellBlank(3, r(15), 11),
      cellFormula(4, r(15), `SUM(D${prodStart}:D${prodEnd})`, 12),
      cellFormula(5, r(15), `SUM(E${prodStart}:E${prodEnd})`, 13),
      cellText(6, r(15), "Вагові похибки ±15 г", 14),
      cellBlank(7, r(15), 14)
    ]);
    mergesOut.push(`A${r(15)}:C${r(15)}`, `F${r(15)}:G${r(15)}`);

    // Row +16..+17: Lab & legal confirmation
    const legalText = `Лабораторні дослідження: ${m.lab}. Виробник підтверджує, що продукція відповідає чинним стандартам і вимогам законодавства України (ст. 37 ЗУ № 771/97-ВР, ЗУ № 2639-VIII). Визначення обов'язкових параметрів безпечності проведено в акредитованій лабораторії.`;
    pushRow(16, 20, [cellText(1, r(16), legalText, 0)]);
    pushRow(17, 20, [cellBlank(1, r(17), 0)]);
    mergesOut.push(`A${r(16)}:G${r(17)}`);

    // Row +18: Signature
    pushRow(18, 22, [
      cellText(1, r(18), "Начальник м'ясного цеху:", 1), cellBlank(2, r(18), 1),
      cellText(3, r(18), "______________________", 0), cellBlank(4, r(18), 0),
      cellText(5, r(18), m.head, 1), cellBlank(6, r(18), 1), cellBlank(7, r(18), 1)
    ]);
    mergesOut.push(`A${r(18)}:B${r(18)}`, `C${r(18)}:D${r(18)}`, `E${r(18)}:G${r(18)}`);
  }

  function buildMarketsSheet(meta) {
    const m = buildMetaSummary(meta);
    const rowsOut = [];
    const mergesOut = [];
    addMarketBlock(rowsOut, mergesOut, 1, "Ринок «Кооператор», вул. Соборна 11, м. Хмельницький", m);
    rowsOut.push(`<row r="20" ht="8" customHeight="1"/>`);
    rowsOut.push(`<row r="21" ht="16" customHeight="1">${cellText(1, 21, "- - - - - - - - - - - - - - - - - - - - - - - - - - -  ✂  ЛІНІЯ РОЗРІЗУ  - - - - - - - - - - - - - - - - - - - - - - - - - - -", 17)}</row>`);
    mergesOut.push("A21:G21");
    rowsOut.push(`<row r="22" ht="8" customHeight="1"/>`);
    addMarketBlock(rowsOut, mergesOut, 23, "Ринок «Ранковий», провулок Гвардійський 21, м. Хмельницький", m);

    const colsXml = `<cols>
      <col min="1" max="1" width="5" customWidth="1"/>
      <col min="2" max="2" width="28" customWidth="1"/>
      <col min="3" max="3" width="22" customWidth="1"/>
      <col min="4" max="4" width="11" customWidth="1"/>
      <col min="5" max="5" width="12" customWidth="1"/>
      <col min="6" max="6" width="20" customWidth="1"/>
      <col min="7" max="7" width="22" customWidth="1"/>
    </cols>`;
    const qrAnchors = [
      { col: 6, row: 0, colOff: 180000, rowOff: 40000, ext: 1050000 },
      { col: 6, row: 22, colOff: 180000, rowOff: 40000, ext: 1050000 }
    ];
    return { sheetName: "Два ринки (1 аркуш А4)", colsXml, rowsOut, mergesOut, qrAnchors };
  }

  function buildSuppliersSheet(meta) {
    const m = buildMetaSummary(meta);
    const rowsOut = [];
    const mergesOut = [];
    const pushRow = (r, ht, cells) => rowsOut.push(`<row r="${r}" ht="${ht}" customHeight="1">${cells.join("")}</row>`);

    pushRow(1, 24, [cellText(1, 1, `ДЕКЛАРАЦІЯ ВИРОБНИКА (ПОСВІДЧЕННЯ ЯКОСТІ) № ${m.declNo}`, 2), cellBlank(2, 1, 2), cellBlank(3, 1, 2), cellBlank(4, 1, 2), cellBlank(5, 1, 2), cellText(6, 1, "QR походження партії", 17)]);
    pushRow(2, 18, [cellText(1, 2, `від «___» ____________ 2026 р.`, 4), cellBlank(2, 2, 4), cellBlank(3, 2, 4), cellBlank(4, 2, 4), cellBlank(5, 2, 4), cellBlank(6, 2, 17)]);
    pushRow(3, 18, [cellText(1, 3, "Виробник:", 1), cellBlank(2, 3, 1), cellText(3, 3, m.producer, 1), cellBlank(4, 3, 1), cellBlank(5, 3, 1), cellBlank(6, 3, 17)]);
    pushRow(4, 18, [cellText(1, 4, "Адреса потужності:", 1), cellBlank(2, 4, 1), cellText(3, 4, m.address, 0), cellBlank(4, 4, 0), cellBlank(5, 4, 0), cellBlank(6, 4, 17)]);
    pushRow(5, 18, [cellText(1, 5, "Позначка придатності:", 1), cellBlank(2, 5, 1), cellText(3, 5, m.healthMark, 1), cellBlank(4, 5, 1), cellBlank(5, 5, 1), cellBlank(6, 5, 17)]);
    mergesOut.push("A1:E1", "F1:F5", "A2:E2", "A3:B3", "C3:E3", "A4:B4", "C4:E4", "A5:B5", "C5:E5");

    pushRow(7, 18, [cellText(1, 7, "ДАНІ ПАРТІЇ ТА ПРОСТЕЖУВАНОСТІ", 4), cellBlank(2, 7, 4), cellBlank(3, 7, 4), cellBlank(4, 7, 4), cellBlank(5, 7, 4), cellBlank(6, 7, 4)]);
    pushRow(8, 18, [cellText(1, 8, "Країна походження / Господарство:", 1), cellBlank(2, 8, 1), cellText(3, 8, m.origin, 0)]);
    pushRow(9, 18, [cellText(1, 9, "№ партії / Дата забою:", 1), cellBlank(2, 9, 1), cellText(3, 9, m.batchDate, 1)]);
    pushRow(10, 18, [cellText(1, 10, "Термічний стан партії:", 1), cellBlank(2, 10, 1), cellText(3, 10, m.thermal, 0)]);
    pushRow(11, 18, [cellText(1, 11, "Отримувач (назва, адреса):", 1), cellBlank(2, 11, 1), cellText(3, 11, meta.shopName || "", 1)]);
    pushRow(12, 18, [cellText(1, 12, "Транспортний засіб:", 1), cellBlank(2, 12, 1), cellText(3, 12, m.transport, 0)]);
    mergesOut.push("A7:F7");
    for (let k = 8; k <= 12; k++) mergesOut.push(`A${k}:B${k}`, `C${k}:F${k}`);

    pushRow(14, 26, [
      cellText(1, 14, "№", 3),
      cellText(2, 14, "Назва продукції", 3),
      cellText(3, 14, "Нормативний документ", 3),
      cellText(4, 14, "Маса, кг", 3),
      cellText(5, 14, "Кількість місць", 3),
      cellText(6, 14, "Умови та термін зберігання", 3)
    ]);

    SUPPLIER_ROWS.forEach((p, idx) => {
      const rNum = 15 + idx;
      const zebra = idx % 2 === 1;
      pushRow(rNum, 22, [
        cellNum(1, rNum, idx + 1, zebra ? 8 : 7),
        cellText(2, rNum, p.name, zebra ? 6 : 5),
        cellText(3, rNum, p.std, zebra ? 8 : 7),
        cellBlank(4, rNum, 9),
        cellBlank(5, rNum, 10),
        cellText(6, rNum, p.storage, zebra ? 8 : 7)
      ]);
    });

    pushRow(28, 22, [
      cellText(1, 28, "РАЗОМ:", 11), cellBlank(2, 28, 11), cellBlank(3, 28, 11),
      cellFormula(4, 28, "SUM(D15:D27)", 12),
      cellFormula(5, 28, "SUM(E15:E27)", 13),
      cellText(6, 28, "Похибка ваги ±15 г", 14)
    ]);
    mergesOut.push("A28:C28");

    const legal = `Виробник підтверджує, що продукція відповідає чинним стандартам і вимогам законодавства України (ст. 37 ЗУ № 771/97-ВР, ЗУ № 2639-VIII). Періодичний лабораторний контроль показників безпечності проведено в акредитованій лабораторії (${m.lab}).`;
    pushRow(30, 22, [cellText(1, 30, legal, 0)]);
    pushRow(31, 18, [cellBlank(1, 31, 0)]);
    mergesOut.push("A30:F31");

    pushRow(33, 24, [
      cellText(1, 33, "Начальник м'ясного цеху:", 1), cellBlank(2, 33, 1),
      cellText(3, 33, "______________________", 0), cellBlank(4, 33, 0),
      cellText(5, 33, m.head, 1), cellBlank(6, 33, 1)
    ]);
    mergesOut.push("A33:B33", "C33:D33", "E33:F33");

    const colsXml = `<cols>
      <col min="1" max="1" width="5" customWidth="1"/>
      <col min="2" max="2" width="32" customWidth="1"/>
      <col min="3" max="3" width="28" customWidth="1"/>
      <col min="4" max="4" width="12" customWidth="1"/>
      <col min="5" max="5" width="14" customWidth="1"/>
      <col min="6" max="6" width="38" customWidth="1"/>
    </cols>`;
    const qrAnchors = [{ col: 5, row: 0, colOff: 550000, rowOff: 40000, ext: 1100000 }];
    return { sheetName: "Декларація", colsXml, rowsOut, mergesOut, qrAnchors };
  }

  function buildRetailSheet(meta) {
    const m = buildMetaSummary(meta);
    const rowsOut = [];
    const mergesOut = [];
    const pushRow = (r, ht, cells) => rowsOut.push(`<row r="${r}" ht="${ht}" customHeight="1">${cells.join("")}</row>`);

    pushRow(1, 24, [cellText(1, 1, `ДЕКЛАРАЦІЯ ВИРОБНИКА (ПОСВІДЧЕННЯ ЯКОСТІ) № ${m.declNo}`, 2), cellBlank(2, 1, 2), cellBlank(3, 1, 2), cellBlank(4, 1, 2), cellBlank(5, 1, 2), cellBlank(6, 1, 2), cellText(7, 1, "QR походження партії", 17)]);
    pushRow(2, 18, [cellText(1, 2, `від «___» ____________ 2026 р.  |  Тип реалізації: обвалене м'ясо та напівфабрикати зі свинини`, 4), cellBlank(2, 2, 4), cellBlank(3, 2, 4), cellBlank(4, 2, 4), cellBlank(5, 2, 4), cellBlank(6, 2, 4), cellBlank(7, 2, 17)]);
    pushRow(3, 18, [cellText(1, 3, "Виробник:", 1), cellBlank(2, 3, 1), cellText(3, 3, m.producer, 1), cellBlank(4, 3, 1), cellBlank(5, 3, 1), cellBlank(6, 3, 1), cellBlank(7, 3, 17)]);
    pushRow(4, 18, [cellText(1, 4, "Адреса потужності:", 1), cellBlank(2, 4, 1), cellText(3, 4, m.address, 0), cellBlank(4, 4, 0), cellBlank(5, 4, 0), cellBlank(6, 4, 0), cellBlank(7, 4, 17)]);
    pushRow(5, 18, [cellText(1, 5, "Позначка придатності:", 1), cellBlank(2, 5, 1), cellText(3, 5, m.healthMark, 1), cellBlank(4, 5, 1), cellBlank(5, 5, 1), cellBlank(6, 5, 1), cellBlank(7, 5, 17)]);
    mergesOut.push("A1:F1", "G1:G5", "A2:F2", "A3:B3", "C3:F3", "A4:B4", "C4:F4", "A5:B5", "C5:F5");

    pushRow(7, 18, [cellText(1, 7, "ДАНІ ПАРТІЇ ТА ПРОСТЕЖУВАНОСТІ", 4), cellBlank(2, 7, 4), cellBlank(3, 7, 4), cellBlank(4, 7, 4), cellBlank(5, 7, 4), cellBlank(6, 7, 4), cellBlank(7, 7, 4)]);
    pushRow(8, 18, [cellText(1, 8, "Походження / Господарство:", 1), cellBlank(2, 8, 1), cellText(3, 8, m.origin, 0)]);
    pushRow(9, 18, [cellText(1, 9, "№ партії / Дата забою:", 1), cellBlank(2, 9, 1), cellText(3, 9, m.batchDate, 1)]);
    pushRow(10, 18, [cellText(1, 10, "Термічний стан партії:", 1), cellBlank(2, 10, 1), cellText(3, 10, m.thermal, 0)]);
    pushRow(11, 18, [cellText(1, 11, "Отримувач (назва, адреса):", 1), cellBlank(2, 11, 1), cellText(3, 11, meta.shopName || "м-н «М'яско», вул. Панаса Мирного 2, м. Хмельницький", 1)]);
    pushRow(12, 18, [cellText(1, 12, "Транспортний засіб:", 1), cellBlank(2, 12, 1), cellText(3, 12, m.transport, 0)]);
    mergesOut.push("A7:G7");
    for (let k = 8; k <= 12; k++) mergesOut.push(`A${k}:B${k}`, `C${k}:G${k}`);

    pushRow(14, 24, [
      cellText(1, 14, "№", 3),
      cellText(2, 14, "Код", 3),
      cellText(3, 14, "Назва продукції", 3),
      cellText(4, 14, "Нормативний документ", 3),
      cellText(5, 14, "Маса, кг", 3),
      cellText(6, 14, "Кількість місць", 3),
      cellText(7, 14, "Умови та термін зберігання", 3)
    ]);

    RETAIL_ROWS.forEach((p, idx) => {
      const rNum = 15 + idx;
      const zebra = idx % 2 === 1;
      pushRow(rNum, 18, [
        cellNum(1, rNum, idx + 1, zebra ? 8 : 7),
        cellText(2, rNum, p.code, zebra ? 16 : 15),
        cellText(3, rNum, p.name, zebra ? 6 : 5),
        cellText(4, rNum, p.std, zebra ? 8 : 7),
        cellBlank(5, rNum, 9),
        cellBlank(6, rNum, 10),
        cellText(7, rNum, p.storage, zebra ? 8 : 7)
      ]);
    });

    pushRow(38, 20, [
      cellText(1, 38, "РАЗОМ:", 11), cellBlank(2, 38, 11), cellBlank(3, 38, 11), cellBlank(4, 38, 11),
      cellFormula(5, 38, "SUM(E15:E37)", 12),
      cellFormula(6, 38, "SUM(F15:F37)", 13),
      cellText(7, 38, "Похибка ваги ±15 г", 14)
    ]);
    mergesOut.push("A38:D38");

    const legal = `Лабораторні дослідження: ${m.lab}. Виробник підтверджує, що продукція відповідає чинним стандартам і вимогам законодавства України (ст. 37 ЗУ № 771/97-ВР, ЗУ № 2639-VIII). Визначення обов'язкових параметрів безпечності проведено в акредитованій лабораторії.`;
    pushRow(40, 20, [cellText(1, 40, legal, 0)]);
    pushRow(41, 18, [cellBlank(1, 41, 0)]);
    mergesOut.push("A40:G41");

    pushRow(43, 22, [
      cellText(1, 43, "Начальник м'ясного цеху:", 1), cellBlank(2, 43, 1), cellBlank(3, 43, 1),
      cellText(4, 43, "______________________", 0), cellBlank(5, 43, 0),
      cellText(6, 43, m.head, 1), cellBlank(7, 43, 1)
    ]);
    mergesOut.push("A43:C43", "D43:E43", "F43:G43");

    const colsXml = `<cols>
      <col min="1" max="1" width="5" customWidth="1"/>
      <col min="2" max="2" width="10" customWidth="1"/>
      <col min="3" max="3" width="22" customWidth="1"/>
      <col min="4" max="4" width="26" customWidth="1"/>
      <col min="5" max="5" width="11" customWidth="1"/>
      <col min="6" max="6" width="13" customWidth="1"/>
      <col min="7" max="7" width="32" customWidth="1"/>
    </cols>`;
    const qrAnchors = [{ col: 6, row: 0, colOff: 380000, rowOff: 40000, ext: 1100000 }];
    return { sheetName: "Декларація", colsXml, rowsOut, mergesOut, qrAnchors };
  }

  async function buildXlsxBlob(meta, qrDataUrl) {
    if (!window.JSZip) throw new Error("JSZip not loaded");
    const zip = new window.JSZip();
    const qrB64 = dataUrlToBase64(qrDataUrl);

    let spec;
    if (meta.type === "markets") spec = buildMarketsSheet(meta);
    else if (meta.type === "retail") spec = buildRetailSheet(meta);
    else spec = buildSuppliersSheet(meta);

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
  <sheets><sheet name="${escXml(spec.sheetName)}" sheetId="1" r:id="rId1"/></sheets>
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

    zip.file("xl/styles.xml", XLSX_STYLES);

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
      const anchorsXml = spec.qrAnchors.map((a, idx) => `
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>${a.col}</xdr:col><xdr:colOff>${a.colOff}</xdr:colOff><xdr:row>${a.row}</xdr:row><xdr:rowOff>${a.rowOff}</xdr:rowOff></xdr:from>
    <xdr:ext cx="${a.ext}" cy="${a.ext}"/>
    <xdr:pic>
      <xdr:nvPicPr><xdr:cNvPr id="${idx + 2}" name="QR_Traceability"/><xdr:cNvPicPr/></xdr:nvPicPr>
      <xdr:blipFill><a:blip r:embed="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
      <xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${a.ext}" cy="${a.ext}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>`).join("");

      zip.file(
        "xl/drawings/drawing1.xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchorsXml}
</xdr:wsDr>`
      );
    }

    const mergesXml = spec.mergesOut.length
      ? `<mergeCells count="${spec.mergesOut.length}">${spec.mergesOut.map(ref => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`
      : "";

    zip.file(
      "xl/worksheets/sheet1.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${spec.colsXml}
  <sheetData>${spec.rowsOut.join("")}</sheetData>
  ${mergesXml}
  ${qrB64 ? '<drawing r:id="rId1"/>' : ""}
  <pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/>
</worksheet>`
    );

    return zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  return { buildXlsxBlob };
})();
