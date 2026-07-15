const ExcelJS = require("exceljs");
const { TEMPLATE_EXAMPLE_ROW_INDEX } = require("../utils/excel-parser");

/** 固定基础字段：顺序不可变，与批量导入解析器约定一致 */
const FIXED_COLUMNS = [
  { key: "brand_name", header: "品牌名称" },
  { key: "product_name", header: "商品名称" },
  { key: "description", header: "商品描述" },
  { key: "price", header: "销售价格(元)" },
  { key: "stock", header: "库存数量" },
];

/** 固定字段区的示例值（与表头列一一对应） */
const FIXED_EXAMPLE_VALUES = [
  "耐克",
  "Air Force 1",
  "经典百搭休闲鞋",
  "899.00",
  "100",
];

/** 自定义规格引导区：预留 5 组「规格名 + 规格值」列 */
const CUSTOM_SPEC_GROUP_COUNT = 5;

/** 自定义规格区的示例（2 组，其余留空） */
const CUSTOM_SPEC_EXAMPLES = [
  ["包装方式", "礼盒装"],
  ["赠品", "袜子"],
];

const EXAMPLE_ROW_COMMENT = "*此行仅为填写示例，导入时请删除或覆盖*";

const EXAMPLE_ROW_STYLE = {
  font: { italic: true, color: { argb: "FF999999" } },
};

/** 固有规格列：按规格名匹配示例值，未命中时按序回退 */
const DYNAMIC_SPEC_SAMPLES_BY_KEY = {
  颜色: "红色",
  尺码: "42码",
  尺寸: "42码",
  规格: "标准版",
  克重: "500g",
  重量: "500g",
};

const DYNAMIC_SPEC_FALLBACK_SAMPLES = ["红色", "42码", "标准版", "大号"];

/**
 * 从分类对象中提取固有规格维度名称列表。
 * attribute_schema 格式为 { keys: ["颜色", "尺码"] }，仅二级分类可能有值。
 */
function extractAttributeKeysFromCategory(category) {
  const schemaKeys = category?.attribute_schema?.keys;
  return Array.isArray(schemaKeys) ? schemaKeys : [];
}

/**
 * 按业务规则拼接 Excel 表头（第一行）。
 *
 * 列顺序：
 * 1. 固定基础字段（5 列）
 * 2. 分类固有规格（attribute_schema.keys，每项一列）
 * 3. 自定义规格引导区（5 组 × 2 列，不含任何图片字段）
 */
function buildTemplateHeaders(category) {
  const fixedHeaders = FIXED_COLUMNS.map((col) => col.header);

  const schemaKeys = extractAttributeKeysFromCategory(category);
  const dynamicHeaders = schemaKeys.map((key) => String(key));

  const customHeaders = [];
  for (let i = 1; i <= CUSTOM_SPEC_GROUP_COUNT; i += 1) {
    customHeaders.push(`自定义规格${i}`);
    customHeaders.push(`自定义规格值${i}`);
  }

  return [...fixedHeaders, ...dynamicHeaders, ...customHeaders];
}

/**
 * 根据 attribute_schema.keys 生成与动态列数量一致的示例值。
 * 分类无规格时返回空数组，示例行对应区域也为空。
 */
function buildDynamicExampleValues(schemaKeys) {
  return schemaKeys.map((key, index) => {
    const normalizedKey = String(key).trim();
    if (DYNAMIC_SPEC_SAMPLES_BY_KEY[normalizedKey]) {
      return DYNAMIC_SPEC_SAMPLES_BY_KEY[normalizedKey];
    }
    return DYNAMIC_SPEC_FALLBACK_SAMPLES[
      index % DYNAMIC_SPEC_FALLBACK_SAMPLES.length
    ];
  });
}

/**
 * 拼接第二行示例数据，列数与 buildTemplateHeaders 保持严格一致。
 */
function buildTemplateExampleRow(category) {
  const schemaKeys = extractAttributeKeysFromCategory(category);
  const dynamicExamples = buildDynamicExampleValues(schemaKeys);

  const customExamples = [];
  for (let i = 0; i < CUSTOM_SPEC_GROUP_COUNT; i += 1) {
    const pair = CUSTOM_SPEC_EXAMPLES[i];
    if (pair) {
      customExamples.push(pair[0], pair[1]);
    } else {
      customExamples.push("", "");
    }
  }

  return [...FIXED_EXAMPLE_VALUES, ...dynamicExamples, ...customExamples];
}

function sanitizeFilenamePart(value) {
  return String(value ?? "category")
    .trim()
    .replace(/[\\/:*?"<>|]/g, "_")
    .slice(0, 50);
}

function buildContentDisposition(filename) {
  const asciiFallback = "product-import-template.xlsx";
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

function applyExampleRowStyle(row) {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = EXAMPLE_ROW_STYLE.font;
    cell.note = EXAMPLE_ROW_COMMENT;
  });
}

/**
 * 根据分类配置生成 .xlsx 模板 Buffer 及建议文件名。
 * 第 1 行：表头；第 2 行（TEMPLATE_EXAMPLE_ROW_INDEX + 1）：示例数据。
 */
async function generateTemplate(category) {
  const headers = buildTemplateHeaders(category);
  const exampleValues = buildTemplateExampleRow(category);

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("商品导入");

  worksheet.addRow(headers);
  const exampleRow = worksheet.addRow(exampleValues);
  applyExampleRowStyle(exampleRow);

  const buffer = await workbook.xlsx.writeBuffer();

  const safeName = sanitizeFilenamePart(category.name);
  const filename = `商品批量导入模板_${safeName}.xlsx`;

  return { buffer, filename };
}

module.exports = {
  FIXED_COLUMNS,
  CUSTOM_SPEC_GROUP_COUNT,
  TEMPLATE_EXAMPLE_ROW_INDEX,
  buildTemplateHeaders,
  buildTemplateExampleRow,
  buildContentDisposition,
  generateTemplate,
};
