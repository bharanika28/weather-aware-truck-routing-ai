
import { routeService } from './routeService.js';
import { facilityService } from './facilityService.js';
import { demoProvider } from '../data/demoProvider.js';

const KEY = 'weatherroute.dataMode';

function readMode() {
  try {
    localStorage.setItem(KEY, 'api');
  } catch {
    // Storage unavailable
  }

  return 'api';
}

export const dataMode = readMode();
export const isDemo = false;

export function setDataMode(mode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // Storage unavailable
  }

  window.location.reload();
}

const apiProvider = {
  async planRoutes(request) {
    return routeService.analyze(request);
  },

  async getFacilities(routes) {
    return facilityService.getForRoutes(routes);
  },
};

export const provider = apiProvider;
