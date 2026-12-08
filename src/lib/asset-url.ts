// Asset pointers use a Lovable-owned path that independent hosts do not serve.
const assetOrigin = "https://id-preview--38e87392-1361-45d0-b166-6c099efe15c4.lovable.app";

export function assetUrl(asset: { url: string }): string {
  return asset.url.startsWith("/__l5e/assets-v1/")
    ? new URL(asset.url, assetOrigin).href
    : asset.url;
}