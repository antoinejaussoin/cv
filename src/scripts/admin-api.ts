export async function readAdminJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      response.status === 504 || response.status === 524
        ? "The request timed out. Try again."
        : `Request failed (${response.status}).`,
    );
  }
}
