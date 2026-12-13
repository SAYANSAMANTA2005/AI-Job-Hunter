import { get, put } from "@vercel/blob";

export async function readPrivateJson<T>(pathname: string, fallback: T): Promise<T> {
  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200) return fallback;
  const body = await new Response(result.stream).text();
  try {
    return JSON.parse(body) as T;
  } catch {
    return fallback;
  }
}

export async function writePrivateJson(pathname: string, value: unknown): Promise<void> {
  await put(pathname, JSON.stringify(value), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8"
  });
}
