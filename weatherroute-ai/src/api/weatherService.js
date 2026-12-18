import api from './axiosInstance.js';

export const weatherService = {
  forecast: (routeId, hours = 48) =>
    api.get('/api/weather/forecast/', { params: { route_id: routeId, hours } }).then((r) => r.data),
};
