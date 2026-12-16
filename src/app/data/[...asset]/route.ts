import { getProtectedDashboardData } from '@/lib/protected-dashboard-data';

export async function GET(request: Request) {
  return getProtectedDashboardData(request);
}
