import { describe, expect, it } from "vitest";
import { documentUploadError } from "@/lib/storage-errors";

describe("private document upload failures", () => {
 it("identifies missing storage rather than asking for another upload", () => { expect(documentUploadError({ message: "Bucket not found", statusCode: "404" })).toContain("has not been set up"); });
 it("identifies denied private upload permissions", () => { expect(documentUploadError({ message: "new row violates row-level security policy", statusCode: "403" })).toContain("upload permission was denied"); });
 it("identifies expired sign-in", () => { expect(documentUploadError({ message: "Invalid JWT", statusCode: "401" })).toContain("sign-in has expired"); });
 it("identifies storage size and MIME rejections", () => { expect(documentUploadError({ statusCode: "413" })).toContain("smaller file"); expect(documentUploadError({ message: "mime type not supported" })).toContain("JPG, PNG or PDF"); });
 it("does not disclose raw URLs, paths or provider details", () => { expect(documentUploadError({ message: "unknown failure at https://private.example/secret-document" })).not.toContain("private.example"); });
});
import { receiptUploadError } from "@/lib/storage-errors";
describe("deposit receipt upload failures", () => {
 it("identifies missing receipt storage", () => { expect(receiptUploadError({ message: "Bucket not found", statusCode: "404" })).toContain("deposit-proofs"); });
 it("identifies denied receipt permissions", () => { expect(receiptUploadError({ message: "new row violates row-level security policy", statusCode: "403" })).toContain("permission was denied"); });
 it("does not disclose raw provider details", () => { expect(receiptUploadError({ message: "failure at https://private.example/x" })).not.toContain("private.example"); });
});
