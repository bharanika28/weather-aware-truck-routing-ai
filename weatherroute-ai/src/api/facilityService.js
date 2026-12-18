import api from './axiosInstance.js';

const inFlight = new Map();

export const facilityService = {
  async getForRoutes(routes) {
    if (!Array.isArray(routes) || !routes.length) {
      return [];
    }

    const key = JSON.stringify(routes.map((route) => route.path));

    if (inFlight.has(key)) {
      return inFlight.get(key);
    }

    const request = api.post('/api/facilities/', { routes })
      .then((response) => {
        const facilities = response.data?.facilities;

        if (!Array.isArray(facilities)) {
          throw new Error('The facilities API returned invalid data.');
        }

        facilities.warning = response.data?.warning || null;
        return facilities;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, request);
    return request;
  },
};
