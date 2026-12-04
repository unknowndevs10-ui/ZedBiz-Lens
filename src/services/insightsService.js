import api from './api';
import { config } from '../config';
import { buildDashboard, buildTaxPosition } from '../utils/finance';

// Pass-throughs for now. If the backend's dashboard or tax schema differs from the
// mock, map it to the mock's shape here so no component has to change.
export const insightsService = {
  getDashboard: ({ businessId, period, confirmed = [] }) => config.useMockData
    ? api.getDashboard({ businessId, period })
    : Promise.resolve(buildDashboard(confirmed, period)),
  getTaxPosition: ({ businessId, confirmed = [], profile = null }) => config.useMockData
    ? api.getTaxPosition({ businessId, profile })
    : Promise.resolve(buildTaxPosition(confirmed, profile)),
};
