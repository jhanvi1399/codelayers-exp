import type { CloudResource } from './cloud-spend-data';

export const reportingPeriods = {
  '2026-09': { short: 'Sep 2026', label: 'September 2026', month: 'September', factor: 1 },
  '2026-08': { short: 'Aug 2026', label: 'August 2026', month: 'August', factor: 0.94 },
  '2026-07': { short: 'Jul 2026', label: 'July 2026', month: 'July', factor: 0.88 },
} as const;
export type ReportingPeriod = keyof typeof reportingPeriods;

type Fixture = [CloudResource['environment'], CloudResource['provider'], number, number];
const departments: { name: string; resources: Fixture[] }[] = [
  { name: 'Platform Engineering', resources: [
    ['Production', 'AWS', 36500, 35000], ['Production', 'Azure', 28120, 30000],
    ['Production', 'Google Cloud', 23600, 24000], ['Staging', 'AWS', 12300, 13000],
    ['Staging', 'Azure', 10140, 11000], ['Development', 'Google Cloud', 8300, 9500],
    ['Development', 'AWS', 5800, 6000],
  ] },
  { name: 'Data & Analytics', resources: [
    ['Production', 'Google Cloud', 28900, 28500], ['Staging', 'AWS', 13400, 14000],
    ['Development', 'Azure', 4700, 5500],
  ] },
  { name: 'Customer Experience', resources: [
    ['Production', 'Azure', 19200, 20000], ['Staging', 'Google Cloud', 7400, 8300],
    ['Development', 'AWS', 3800, 4900],
  ] },
  { name: 'Corporate IT', resources: [
    ['Production', 'AWS', 9200, 11000], ['Staging', 'Azure', 5500, 5500],
    ['Development', 'Google Cloud', 2500, 3000],
  ] },
];

export function budgetStatus(spend: number, budget: number): CloudResource['status'] {
  return spend > budget ? 'Over budget' : spend >= budget * 0.9 ? 'Near budget' : 'On track';
}

export function getNorthstarReport(inventory: CloudResource[], period: ReportingPeriod) {
  const usedIds = new Set<string>();
  const [year, month] = period.split('-').map(Number);
  return departments.map(({ name, resources }) => ({
    name,
    resources: resources.flatMap(([environment, provider, septemberSpend, budget], index) => {
      const resource = inventory.find((row) => row.environment === environment && row.provider === provider && !usedIds.has(row.id));
      if (!resource) return [];
      usedIds.add(resource.id);
      const monthlySpend = Math.round(septemberSpend * reportingPeriods[period].factor);
      return [{
        ...resource,
        monthlySpend,
        budget,
        variance: monthlySpend - budget,
        status: budgetStatus(monthlySpend, budget),
        lastUpdated: Date.UTC(year, month, 0, 22, index * 7),
      }];
    }),
  }));
}
