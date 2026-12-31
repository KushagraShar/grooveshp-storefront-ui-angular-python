import { useApp } from './app-context';

/** Fetches a script file of the application, and tells when it did not come: a newer build may have replaced it. */
export async function fetchScript<T>(load: () => Promise<T>): Promise<T> {
  const app = useApp();
  try {
    return await load();
  }
  catch (error) {
    await app.callHook('app:chunkError', { error });
    throw error;
  }
}
