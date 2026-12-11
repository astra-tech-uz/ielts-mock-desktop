import { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "./errors";

/**
 * Any mutation WITHOUT its own `onError` falls back to this. If a mutation
 * defines its own `onError`, this default is NOT called — the local one
 * fully replaces it.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
    mutations: {
      // Keyed by message: a retried action that fails the same way replaces
      // its toast instead of stacking an identical one on top.
      onError: (error) => {
        const message = getErrorMessage(error);
        toast.error(message, { id: `error:${message}` });
      },
    },
  },
});
