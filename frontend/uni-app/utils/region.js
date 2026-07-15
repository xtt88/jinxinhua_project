import pcaData from "@/utils/data/pca.json";

const provinces = Object.keys(pcaData);

/**
 * 获取省份列表
 */
export function getProvinces() {
  return provinces.slice();
}

/**
 * 获取某省下的城市列表
 * @param {string} province
 */
export function getCities(province) {
  const cityMap = pcaData[province];
  if (!cityMap || typeof cityMap !== "object") return [];
  return Object.keys(cityMap);
}

/**
 * 获取某省市下的区县列表
 * @param {string} province
 * @param {string} city
 */
export function getDistricts(province, city) {
  const cityMap = pcaData[province];
  if (!cityMap || typeof cityMap !== "object") return [];
  const list = cityMap[city];
  return Array.isArray(list) ? list.slice() : [];
}

/**
 * 将省市区名称解析为 picker 索引；找不到时回退到 0
 * @param {{ province?: string, city?: string, district?: string }} region
 */
export function resolveRegionIndexes(region = {}) {
  const provinceList = getProvinces();
  let pIndex = provinceList.indexOf(region.province);
  if (pIndex < 0) pIndex = 0;

  const province = provinceList[pIndex] || "";
  const cityList = getCities(province);
  let cIndex = cityList.indexOf(region.city);
  if (cIndex < 0) cIndex = 0;

  const city = cityList[cIndex] || "";
  const districtList = getDistricts(province, city);
  let dIndex = districtList.indexOf(region.district);
  if (dIndex < 0) dIndex = 0;

  return {
    indexes: [pIndex, cIndex, dIndex],
    province,
    city,
    district: districtList[dIndex] || "",
  };
}

/**
 * 根据索引取省市区名称
 * @param {number[]} indexes
 */
export function resolveRegionByIndexes(indexes = [0, 0, 0]) {
  const pIndex = Math.max(0, Number(indexes[0]) || 0);
  const provinceList = getProvinces();
  const province = provinceList[Math.min(pIndex, provinceList.length - 1)] || "";

  const cityList = getCities(province);
  const cIndex = Math.min(
    Math.max(0, Number(indexes[1]) || 0),
    Math.max(0, cityList.length - 1)
  );
  const city = cityList[cIndex] || "";

  const districtList = getDistricts(province, city);
  const dIndex = Math.min(
    Math.max(0, Number(indexes[2]) || 0),
    Math.max(0, districtList.length - 1)
  );
  const district = districtList[dIndex] || "";

  return {
    indexes: [pIndex, cIndex, dIndex],
    province,
    city,
    district,
    provinceList,
    cityList,
    districtList,
  };
}
