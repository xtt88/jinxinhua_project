-- 订单物流轨迹记录表（快递鸟在途监控）
-- 执行前请确认已备份；本脚本仅创建表，不修改 orders 表

CREATE TABLE IF NOT EXISTS `order_logistics_tracks` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键ID',

  -- 关联信息（logistic_code / shipper_code 为 orders 表对应字段的镜像，非权威来源）
  `order_no` VARCHAR(32) NOT NULL COMMENT '系统内部订单号(关联orders.order_no)',
  `logistic_code` VARCHAR(50) NOT NULL COMMENT '快递单号(发货时镜像自orders.tracking_no，不单独修改)',
  `shipper_code` VARCHAR(20) DEFAULT NULL COMMENT '快递公司编码(发货时镜像自orders.shipper_code，不单独修改)',

  -- 核心状态
  `state` TINYINT NOT NULL DEFAULT 0 COMMENT '简化物流状态: 0-无轨迹, 1-已揽收, 2-运输中, 3-已签收, 4-问题件/疑难',
  `raw_state` INT DEFAULT NULL COMMENT '快递鸟原始State值，用于以后细化展示，不做业务判断依据',
  `last_update_time` DATETIME DEFAULT NULL COMMENT '最后一次成功获取数据的时间',

  -- 轨迹详情 (核心数据)
  `tracks_json` JSON DEFAULT NULL COMMENT '完整轨迹数组 [{"AcceptTime":"","AcceptStation":""}]',

  -- API 监控与订阅
  `api_request_count` INT NOT NULL DEFAULT 0 COMMENT 'API调用累计次数(用于计费监控)',
  `is_subscribed` TINYINT NOT NULL DEFAULT 0 COMMENT '是否开启在途监控订阅: 0-否, 1-是',
  `subscribe_time` DATETIME DEFAULT NULL COMMENT '订阅成功时间',
  `error_message` TEXT COMMENT '最近一次API调用的报错信息（仅供后端排查，禁止透传前端）',

  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_order_no` (`order_no`) COMMENT '一单一条记录，暂不支持多包裹拆单',
  KEY `idx_logistic_code` (`logistic_code`),
  KEY `idx_last_update` (`last_update_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单物流轨迹记录表';
