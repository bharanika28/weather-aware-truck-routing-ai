
import api from './axiosInstance.js';
import { toAnalysis } from './adapters.js';

export const routeService = {
  async analyze(request) {
    const response = await api.post('/api/routes/analyze/', {
      origin: request.origin,
      destination: request.destination,
      departure_datetime: new Date(request.departure).toISOString(),
      load_weight_lbs: Number(request.loadLbs),
      checkpoint_interval_miles: Number(request.intervalMi),
    });

    return toAnalysis(response.data);
  },
};
