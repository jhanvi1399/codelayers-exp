import { http, HttpResponse } from 'msw';

export const cloudSpendPath = '/api/cloud-spend';
export const providers = ['AWS', 'Azure', 'Google Cloud'] as const;
export const environments = ['Production', 'Staging', 'Development'] as const;
export const statuses = ['Over budget', 'Near budget', 'On track'] as const;

export type CloudResource = {
  id: string;
  name: string;
  provider: (typeof providers)[number];
  service: string;
  account: string;
  region: string;
  environment: (typeof environments)[number];
  monthlySpend: number;
  budget: number;
  variance: number;
  owner: string;
  costCenter: string;
  status: (typeof statuses)[number];
  lastUpdated: number;
};

const workloads = {
  AWS: {
    services: [['Amazon EC2', 'compute', 29000], ['Amazon RDS', 'db', 13200], ['Amazon S3', 'archive', 4100], ['Amazon EKS', 'cluster', 22400], ['Amazon Redshift', 'warehouse', 34800]],
    regions: ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-southeast-2'],
  },
  Azure: {
    services: [['Azure VMs', 'vmss', 24700], ['Azure SQL', 'sql', 14800], ['Blob Storage', 'storage', 3600], ['Azure Kubernetes', 'aks', 19800], ['Azure Synapse', 'synapse', 31200]],
    regions: ['eastus2', 'westus3', 'westeurope', 'australiaeast'],
  },
  'Google Cloud': {
    services: [['Compute Engine', 'compute', 26400], ['Cloud SQL', 'db', 9800], ['Cloud Storage', 'bucket', 3200], ['Google Kubernetes', 'gke', 21900], ['BigQuery', 'warehouse', 37500]],
    regions: ['us-central1', 'us-west1', 'europe-west2', 'australia-southeast1'],
  },
} as const;

const teams = [
  ['payments', 'Payments Platform', 'CC-4102'],
  ['identity', 'Identity & Access', 'CC-4120'],
  ['fulfillment', 'Order Operations', 'CC-5230'],
  ['lakehouse', 'Data Engineering', 'CC-6104'],
  ['search', 'Search & Discovery', 'CC-6220'],
  ['customer', 'Customer Experience', 'CC-4310'],
  ['telemetry', 'Site Reliability', 'CC-7106'],
  ['fraud', 'Risk Engineering', 'CC-4602'],
] as const;

// Keep the inventory stable while making its timestamps relative to today.
let seed = 27183;
function nextInt(max: number) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * max);
}

const snapshotTime = Date.now();
export const cloudSpendData = Array.from({ length: 192 }, (_, index): CloudResource => {
  const provider = providers[(index + nextInt(providers.length)) % providers.length];
  const { services, regions } = workloads[provider];
  const [service, suffix, baseline] = services[nextInt(services.length)];
  const [prefix, owner, costCenter] = teams[nextInt(teams.length)];
  const rollout = nextInt(100);
  const environmentIndex = rollout < 66 ? 0 : rollout < 87 ? 1 : 2;
  const environment = environments[environmentIndex];
  const stage = ['prod', 'stg', 'dev'][environmentIndex];
  const budget = Math.round((baseline * [1, 0.29, 0.13][environmentIndex] * (55 + nextInt(111))) / 10000) * 100;
  const monthlySpend = Math.round(budget * (6200 + nextInt(7601)) / 100) / 100;
  const variance = Math.round((monthlySpend - budget) * 100) / 100;
  const serial = String(index + 1).padStart(3, '0');

  return {
    id: `CLD-${serial}`,
    name: `${prefix}-${stage}-${suffix}-${serial}`,
    provider,
    service,
    account: `atlas-${prefix}-${stage}`,
    region: regions[nextInt(regions.length)],
    environment,
    monthlySpend,
    budget,
    variance,
    owner,
    costCenter,
    status: variance > 0 ? 'Over budget' : monthlySpend >= budget * 0.9 ? 'Near budget' : 'On track',
    lastUpdated: snapshotTime - (12 + nextInt(7170)) * 60_000,
  };
});

export const cloudSpendHandlers = [
  http.get(cloudSpendPath, () => HttpResponse.json(cloudSpendData)),
];
