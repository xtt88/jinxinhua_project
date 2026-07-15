-- 历史商品 express_way 为 NULL 时，统一默认为 0（快递发货）
-- 请在 DB 迁移时手动执行，勿作为应用业务逻辑自动运行
UPDATE products SET express_way = 0 WHERE express_way IS NULL;
