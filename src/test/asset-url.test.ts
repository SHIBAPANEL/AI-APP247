import { describe, expect, it } from "vitest";
import { assetUrl } from "../lib/asset-url";
import stefan from "../assets/team/stefan-kern.asset.json";

describe("portable asset addresses", () => {
  it("resolves stored portraits against their asset host, not the deployment host", () => {
    expect(assetUrl(stefan)).toBe(
      `https://id-preview--38e87392-1361-45d0-b166-6c099efe15c4.lovable.app${stefan.url}`,
    );
  });

  it("preserves already absolute media addresses", () => {
    expect(assetUrl({ url: "https://media.example.com/photo.jpg" })).toBe("https://media.example.com/photo.jpg");
  });

  it("keeps locally bundled public media on the deployment", () => {
    expect(assetUrl({ url: "/images/photo.jpg" })).toBe("/images/photo.jpg");
  });
});