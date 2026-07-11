const { logisticsConfig } = require("../config/kdniao");

let repo;

function getLogisticsTrackRepo() {
  if (repo) {
    return repo;
  }

  if (logisticsConfig.repo === "mysql") {
    repo = require("./logisticsTrack.mysql");
  } else {
    repo = require("./logisticsTrack.memory");
  }
  return repo;
}

/** 测试用：重置仓储单例（切换 memory 实现） */
function __resetRepoForTests() {
  repo = null;
}

module.exports = {
  getLogisticsTrackRepo,
  __resetRepoForTests,
};
