import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContextStore {
  correlationId: string;
  requestId: string;
  userId?: string;
}

const storage = new AsyncLocalStorage<RequestContextStore>();

export const requestContext = {
  run<T>(store: RequestContextStore, fn: () => T): T {
    return storage.run(store, fn);
  },

  get(): RequestContextStore | undefined {
    return storage.getStore();
  },

  getCorrelationId(): string | undefined {
    return storage.getStore()?.correlationId;
  },

  getRequestId(): string | undefined {
    return storage.getStore()?.requestId;
  },

  setUserId(userId: string): void {
    const store = storage.getStore();
    if (store) {
      store.userId = userId;
    }
  },
};
