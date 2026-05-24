const categoryModel = require("../models/category.model");

function sendOk(res, data) {
  res.json({ code: 0, data, message: "ok" });
}

function sendError(res, { code, message, httpStatus = 400 }) {
  res.status(httpStatus).json({ code, data: null, message });
}

function buildTree(rows) {
  const level1 = rows.filter((r) => r.level === 1);
  const level2 = rows.filter((r) => r.level === 2);

  return level1.map((parent) => ({
    id: parent.id,
    parent_id: parent.parent_id,
    name: parent.name,
    level: parent.level,
    children: level2
      .filter((child) => child.parent_id === parent.id)
      .map((child) => ({
        id: child.id,
        parent_id: child.parent_id,
        name: child.name,
        level: child.level,
      })),
  }));
}

async function getTree(req, res, next) {
  try {
    const rows = await categoryModel.findAll();
    sendOk(res, buildTree(rows));
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { name, parent_id, level } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return sendError(res, { code: 40001, message: "分类名称不能为空" });
    }
    if (name.trim().length > 50) {
      return sendError(res, { code: 40002, message: "分类名称不能超过 50 个字符" });
    }

    const levelNum = Number(level);
    if (levelNum !== 1 && levelNum !== 2) {
      return sendError(res, { code: 40003, message: "level 必须为 1 或 2" });
    }

    const parentId = Number(parent_id);
    if (levelNum === 1) {
      if (parentId !== 0) {
        return sendError(res, {
          code: 40004,
          message: "一级分类的 parent_id 必须为 0",
        });
      }
    } else {
      if (!parentId) {
        return sendError(res, {
          code: 40005,
          message: "二级分类必须指定有效的一级分类 parent_id",
        });
      }
      const parent = await categoryModel.findById(parentId);
      if (!parent || parent.level !== 1) {
        return sendError(res, {
          code: 40006,
          message: "parent_id 对应的一级分类不存在",
        });
      }
    }

    const created = await categoryModel.create({
      name: name.trim(),
      parent_id: levelNum === 1 ? 0 : parentId,
      level: levelNum,
    });
    sendOk(res, created);
  } catch (err) {
    next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 40007, message: "无效的分类 id" });
    }

    const { name } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return sendError(res, { code: 40001, message: "分类名称不能为空" });
    }
    if (name.trim().length > 50) {
      return sendError(res, { code: 40002, message: "分类名称不能超过 50 个字符" });
    }

    const existing = await categoryModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40401,
        message: "分类不存在",
        httpStatus: 404,
      });
    }

    const updated = await categoryModel.updateName(id, name.trim());
    sendOk(res, updated);
  } catch (err) {
    next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 40007, message: "无效的分类 id" });
    }

    const existing = await categoryModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40401,
        message: "分类不存在",
        httpStatus: 404,
      });
    }

    const productCount = await categoryModel.countProductsByCategoryId(id);
    if (productCount > 0) {
      return sendError(res, {
        code: 40008,
        message: "该分类下存在商品，无法删除",
      });
    }

    if (existing.level === 1) {
      const childCount = await categoryModel.countChildren(id);
      if (childCount > 0) {
        return sendError(res, {
          code: 40009,
          message: "请先删除该分类下的子分类",
        });
      }
    }

    await categoryModel.deleteById(id);
    sendOk(res, null);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getTree,
  createCategory,
  updateCategory,
  deleteCategory,
};
