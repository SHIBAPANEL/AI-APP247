import { createServerFn } from "@tanstack/react-start";
import { defaultCatalog, catalogSchema } from "./configuration";

export const readCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return defaultCatalog;
  const response = await fetch(`${url}/rest/v1/app_configuration?key=eq.catalog&select=value`, {
    headers: { apikey: key },
  });
  if (!response.ok) return defaultCatalog;
  const rows = (await response.json()) as { value: unknown }[];
  const parsed = catalogSchema.safeParse(rows[0]?.value);
  return parsed.success ? parsed.data : defaultCatalog;
});
