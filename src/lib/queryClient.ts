import { QueryClient } from '@tanstack/react-query';
import { OfflineError } from './api';

/**
 * Failures with an answer (ApiError, SignInError) are final. A missing connection gets
 * two quiet retries for queries; mutations never retry on their own (a double save is
 * guarded by the activity's clientId, but the child decides when to try again).
 * networkMode 'always' stops TanStack Query from pausing requests while the browser
 * says it is offline: they must fail with OfflineError so the screen can say so.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always',
        // StateRefresher refetches when the app becomes visible; the built-in focus refetch would double it.
        refetchOnWindowFocus: false,
        // networkMode 'always' turns this off by default; coming back online must refetch (also from the first-load "No internet").
        refetchOnReconnect: true,
        retry: (failureCount, error) => error instanceof OfflineError && failureCount < 2,
        retryDelay: (attempt) => 500 * 2 ** attempt,
      },
      mutations: { networkMode: 'always', retry: false },
    },
  });
}
