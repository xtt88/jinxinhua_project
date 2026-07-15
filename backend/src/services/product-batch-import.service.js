const { getPool } = require("../config/database");
const productModel = require("../models/product.model");
const skuModel = require("../models/sku.model");
const {
  parseExcelBuffer,
  buildColumnMap,
  extractRowData,
} = require("../utils/excel-parser");

function extractAttributeKeysFromCategory(category) {
  const schemaKeys = category?.attribute_schema?.keys;
  return Array.isArray(schemaKeys) ? schemaKeys : [];
}

function validatePrice(price) {
  const normalized = String(price).trim();
  if (!normalized) {
    return { ok: false, message: "价格不能为空" };
  }
  const yuan = Number(normalized);
  if (Number.isNaN(yuan) || yuan < 0) {
    return { ok: false, message: "价格必须为非负数（单位：元）" };
  }
  const value = Math.round(yuan * 100);
  if (!Number.isInteger(value) || value < 0) {
    return { ok: false, message: "价格格式无效（单位：元）" };
  }
  return { ok: true, value };
}

function validateStock(stock) {
  const normalized = String(stock).trim();
  if (!normalized) {
    return { ok: false, message: "库存不能为空" };
  }
  const value = Number(normalized);
  if (!Number.isInteger(value) || value < 0) {
    return { ok: false, message: "库存必须为非负整数" };
  }
  return { ok: true, value };
}

function validateBrandAndProductName(brand_name, product_name) {
  if (!brand_name) {
    return { ok: false, message: "品牌名不能为空" };
  }
  if (!product_name) {
    return { ok: false, message: "商品名不能为空" };
  }
  return { ok: true };
}

function mapDbError(err) {
  if (err.code === "ER_DUP_ENTRY") {
    if (String(err.message || "").includes("sku_code")) {
      return "SKU编码已存在";
    }
    return "SKU规格已存在";
  }
  return err.message || "数据库写入失败";
}

async function processImportRow({
  rowNumber,
  rowData,
  categoryId,
  category,
  schemaKeys,
}) {
  const nameResult = validateBrandAndProductName(
    rowData.brand_name,
    rowData.product_name
  );
  if (!nameResult.ok) {
    return { ok: false, reason: nameResult.message };
  }

  const priceResult = validatePrice(rowData.price);
  if (!priceResult.ok) {
    return { ok: false, reason: priceResult.message };
  }

  const stockResult = validateStock(rowData.stock);
  if (!stockResult.ok) {
    return { ok: false, reason: stockResult.message };
  }

  const attrsResult = skuModel.validateAttributesAgainstSchema(
    schemaKeys,
    rowData.attributes
  );
  if (!attrsResult.ok) {
    return { ok: false, reason: attrsResult.message };
  }

  const attributes = attrsResult.value;
  const attributesHash = skuModel.computeAttributesHash(attributes);
  const skuCode = rowData.sku_code ? String(rowData.sku_code) : null;

  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    let product = await productModel.findByBrandAndProductName(
      rowData.brand_name,
      rowData.product_name,
      conn
    );

    let productId;
    if (!product) {
      productId = await productModel.insertWithConn(
        {
          category_id: categoryId,
          brand_name: rowData.brand_name,
          product_name: rowData.product_name,
          description: rowData.description || null,
          main_images: [],
          attribute_keys: extractAttributeKeysFromCategory(category),
        },
        conn
      );
    } else {
      productId = product.id;
    }

    const existingSku = await skuModel.findByProductIdAndHash(
      productId,
      attributesHash,
      conn
    );
    if (existingSku) {
      await conn.rollback();
      return { ok: false, reason: "SKU规格已存在" };
    }

    const skuId = await skuModel.insertWithConn(
      {
        product_id: productId,
        attributes,
        attributes_hash: attributesHash,
        price: priceResult.value,
        stock: stockResult.value,
        sku_code: skuCode,
        images: [],
        is_default: 0,
        status: 1,
      },
      conn
    );

    await conn.commit();
    return { ok: true, row: rowNumber, product_id: productId, sku_id: skuId };
  } catch (err) {
    await conn.rollback();
    return { ok: false, reason: mapDbError(err) };
  } finally {
    conn.release();
  }
}

async function processImport({ fileBuffer, category }) {
  const schemaKeys = extractAttributeKeysFromCategory(category);
  const parsed = parseExcelBuffer(fileBuffer);
  const columnMap = buildColumnMap(parsed.headerRow, schemaKeys);

  if (parsed.dataRows.length === 0) {
    throw new Error("Excel 无有效数据行");
  }

  const success = [];
  const failed = [];

  for (const dataRow of parsed.dataRows) {
    const extracted = extractRowData(dataRow.cells, columnMap);
    if (!extracted.ok) {
      failed.push({ row: dataRow.rowNumber, reason: extracted.message });
      continue;
    }

    const result = await processImportRow({
      rowNumber: dataRow.rowNumber,
      rowData: extracted.value,
      categoryId: category.id,
      category,
      schemaKeys,
    });

    if (result.ok) {
      success.push({
        row: result.row,
        product_id: result.product_id,
        sku_id: result.sku_id,
      });
    } else {
      failed.push({ row: dataRow.rowNumber, reason: result.reason });
    }
  }

  return { success, failed };
}

module.exports = {
  processImport,
};
