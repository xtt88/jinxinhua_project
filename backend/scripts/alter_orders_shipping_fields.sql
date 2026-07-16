-- B 端发货履约字段：快递公司编码、寄件人手机尾号
-- 写入 orders 表后由 C 端接口裁剪不返回；仅后台发货与物流服务读取
-- 若列已存在会报 Duplicate column，可忽略对应语句

ALTER TABLE `orders`
  ADD COLUMN `shipper_code` VARCHAR(20) DEFAULT NULL COMMENT '快递鸟 ShipperCode，B端发货后写入' AFTER `tracking_no`;

ALTER TABLE `orders`
  ADD COLUMN `customer_name` VARCHAR(32) DEFAULT NULL COMMENT '寄件人手机尾号，B端履约字段' AFTER `shipper_code`;
