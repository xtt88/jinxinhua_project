const XLSX = require("xlsx");

const BASE_COLUMN_DEFS = [
  { key: "brand_name", aliases: ["品牌名称", "品牌名", "brand_name", "品牌"], required: true },
  { key: "product_name", aliases: ["商品名称", "商品名", "product_name"], required: true },
  { key: "description", aliases: ["商品描述", "description"], required: false },
  { key: "price", aliases: ["销售价格(元)", "销售价格", "价格", "价格(分)", "price"], required: true },
  { key: "stock", aliases: ["库存数量", "库存", "stock"], required: true },
  { key: "sku_code", aliases: ["SKU编码", "sku_code", "编码"], required: false },
];

const MAX_CUSTOM_COLUMNS = 10;

/** 模板示例行在数据数组中的 0-based 索引（Excel 第 2 行），导入时始终跳过 */
const TEMPLATE_EXAMPLE_ROW_INDEX = 1;

function normalizeHeader(value) {
  return String(value ?? "").trim();
}

function normalizeCell(value) {
  if (value === undefined || value === null) {
    return "";
  }
  return String(value).trim();
}

function isRowEmpty(row) {
  if (!Array.isArray(row)) {
    return true;
  }
  return row.every((cell) => normalizeCell(cell) === "");
}

function parseExcelBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("Excel 文件无工作表");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Excel 文件内容为空");
  }

  const headerRow = rows[0].map(normalizeHeader);
  if (headerRow.every((cell) => cell === "")) {
    throw new Error("Excel 表头为空");
  }

  const dataRows = [];

  for (let i = 1; i < rows.length; i += 1) {
    // 跳过模板内置的示例行（第 2 行），避免示例数据被当作真实业务入库
    if (i === TEMPLATE_EXAMPLE_ROW_INDEX) {
      continue;
    }

    const row = rows[i];
    if (isRowEmpty(row)) {
      continue;
    }
    dataRows.push({
      rowNumber: i + 1,
      cells: Array.isArray(row) ? row : [],
    });
  }

  return { headerRow, dataRows };
}

function buildColumnMap(headers, schemaKeys = []) {
  const map = {
    base: {},
    inherent: [],
    customStart: -1,
  };
  const usedIndices = new Set();

  for (const def of BASE_COLUMN_DEFS) {
    const idx = headers.findIndex(
      (header, index) =>
        !usedIndices.has(index) &&
        def.aliases.some((alias) => normalizeHeader(header) === alias)
    );

    if (idx >= 0) {
      map.base[def.key] = idx;
      usedIndices.add(idx);
    } else if (def.required) {
      throw new Error(`缺少必要列: ${def.aliases[0]}`);
    }
  }

  const baseIndices = Object.values(map.base);
  if (baseIndices.length === 0) {
    throw new Error("未识别到有效的基础列");
  }

  const lastBaseIdx = Math.max(...baseIndices);
  const inherentStart = lastBaseIdx + 1;
  const keys = Array.isArray(schemaKeys) ? schemaKeys : [];

  for (let i = 0; i < keys.length; i += 1) {
    const colIdx = inherentStart + i;
    if (colIdx >= headers.length) {
      throw new Error(`缺少固有规格列: ${keys[i]}`);
    }
    map.inherent.push({
      key: keys[i],
      index: colIdx,
    });
    usedIndices.add(colIdx);
  }

  map.customStart = inherentStart + keys.length;
  if (map.customStart < headers.length) {
    const customCount = Math.min(
      MAX_CUSTOM_COLUMNS,
      headers.length - map.customStart
    );
    map.customCount = customCount;
  } else {
    map.customCount = 0;
  }

  return map;
}

function extractRowData(cells, columnMap) {
  const getCell = (index) => {
    if (index < 0 || index >= cells.length) {
      return "";
    }
    return normalizeCell(cells[index]);
  };

  const row = {
    brand_name: getCell(columnMap.base.brand_name),
    product_name: getCell(columnMap.base.product_name),
    description:
      columnMap.base.description === undefined
        ? ""
        : getCell(columnMap.base.description),
    price: getCell(columnMap.base.price),
    stock: getCell(columnMap.base.stock),
    sku_code:
      columnMap.base.sku_code === undefined
        ? ""
        : getCell(columnMap.base.sku_code),
    attributes: {},
  };

  for (const inherent of columnMap.inherent) {
    row.attributes[inherent.key] = getCell(inherent.index);
  }

  const customStart = columnMap.customStart;
  const customCount = columnMap.customCount || 0;
  for (let i = 0; i + 1 < customCount; i += 2) {
    const key = getCell(customStart + i);
    const value = getCell(customStart + i + 1);
    if (!key && !value) {
      continue;
    }
    if (!key) {
      return { ok: false, message: "自定义规格缺少 Key" };
    }
    if (!value) {
      return { ok: false, message: `自定义规格值不能为空: ${key}` };
    }
    if (Object.prototype.hasOwnProperty.call(row.attributes, key)) {
      return { ok: false, message: `重复的规格名: ${key}` };
    }
    row.attributes[key] = value;
  }

  return { ok: true, value: row };
}

module.exports = {
  BASE_COLUMN_DEFS,
  MAX_CUSTOM_COLUMNS,
  TEMPLATE_EXAMPLE_ROW_INDEX,
  parseExcelBuffer,
  buildColumnMap,
  extractRowData,
  normalizeCell,
  isRowEmpty,
};
