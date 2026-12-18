import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
export function useData<T>(key: string, path: string, enabled = true) {
  return useQuery<T>({
    queryKey: [key],
    queryFn: () => api.get(path).then((r) => r.data),
    enabled,
  });
}
export type Act = (fn: () => Promise<unknown>) => Promise<void>;
