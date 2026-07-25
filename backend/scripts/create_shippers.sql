/**
 * 快递公司表（B 端发货下拉 /api/shippers）
 * 执行后可由运营维护；未建表或空表时接口回退到 constants/shipperCode.js
 */
CREATE TABLE IF NOT EXISTS `shippers` (
  `code` VARCHAR(20) NOT NULL COMMENT '快递鸟 ShipperCode',
  `name` VARCHAR(64) NOT NULL,
  `require_customer_name` TINYINT NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `shippers` (`code`, `name`, `require_customer_name`, `sort_order`, `is_active`) VALUES
  ('ZTO', '中通快递', 1, 10, 1),
  ('STO', '申通快递', 0, 20, 1),
  ('YTO', '圆通速递', 0, 30, 1),
  ('YD', '韵达速递（快递）', 0, 40, 1),
  ('YZPY', '邮政快递包裹', 0, 50, 1),
  ('EMS', 'EMS', 0, 60, 1),
  ('SF', '顺丰速运', 1, 70, 1),
  ('JD', '京东快递', 0, 80, 1),
  ('JDKY', '京东快运', 0, 90, 1),
  ('UC', '优速快递', 0, 100, 1),
  ('DBL', '德邦快递', 0, 110, 1),
  ('JTSD', '极兔速递', 0, 120, 1),
  ('CNSD', '菜鸟速递', 0, 130, 1),
  ('CNCY', '菜鸟橙运', 0, 140, 1),
  ('DNWL', '丹鸟物流', 0, 150, 1),
  ('KYSY', '跨越速运', 1, 160, 1)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `require_customer_name` = VALUES(`require_customer_name`),
  `sort_order` = VALUES(`sort_order`),
  `is_active` = VALUES(`is_active`);
