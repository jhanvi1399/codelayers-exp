import { createContext, useContext, type ReactNode } from 'react';
import useSWR from 'swr';
import { cloudSpendData, cloudSpendPath, type CloudResource } from 'src/api/cloud-spend/cloud-spend-data';
import { getFetcher } from 'src/api/global-fetcher';

const CloudSpendContext = createContext(cloudSpendData);

export function CloudSpendProvider({ children }: { children: ReactNode }) {
  const { data } = useSWR<CloudResource[]>(cloudSpendPath, getFetcher, {
    fallbackData: cloudSpendData,
    revalidateOnFocus: false,
  });

  return <CloudSpendContext.Provider value={data ?? cloudSpendData}>{children}</CloudSpendContext.Provider>;
}

export function useCloudSpend() {
  return useContext(CloudSpendContext);
}
