const R_MI = 3958.8;
const rad = (d) => (d * Math.PI) / 180;

export function haversineMi([lat1, lon1], [lat2, lon2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * R_MI * Math.asin(Math.sqrt(a));
}

export function pathLengthMi(path) {
  return path.slice(1).reduce((s, p, i) => s + haversineMi(path[i], p), 0);
}

export function pointAtMi(path, miles) {
  let travelled = 0;
  for (let i = 1; i < path.length; i++) {
    const seg = haversineMi(path[i - 1], path[i]);
    if (travelled + seg >= miles && seg > 0) {
      const t = (miles - travelled) / seg;
      return [path[i - 1][0] + t * (path[i][0] - path[i - 1][0]), path[i - 1][1] + t * (path[i][1] - path[i - 1][1])];
    }
    travelled += seg;
  }
  return path[path.length - 1];
}
