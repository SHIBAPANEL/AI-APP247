import { describe, expect, it } from "vitest";
import { localizeUi } from "../../deployment/localize-ui.mjs";

describe("presentation translation boundaries", () => {
  it("translates static-list headings and filters without translating member names", async () => {
    const plugin = localizeUi();
    const transform = typeof plugin.transform === "function" ? plugin.transform : plugin.transform?.handler;
    if (!transform) throw new Error("Missing transform");
    const result = await transform.call({} as never, 'export function Table(){return <>{["Member","Status"].map(h=><th>{h}</th>)}{members.map(m=><td>{m.name}</td>)}</>}', "/dev-server/src/components/Table.tsx", { moduleType: "js" });
    const code = typeof result === "object" ? result?.code : result;
    expect(code).toContain("{h}</BitkernLocalizedText>");
    expect(code).toContain("{m.name}</td>");
  });
  it("translates field hints while leaving field values unchanged", async () => {
    const plugin = localizeUi();
    const transform = typeof plugin.transform === "function" ? plugin.transform : plugin.transform?.handler;
    if (!transform) throw new Error("Missing transform");
    const result = await transform.call({} as never, 'export function Form(){return <input placeholder="Leader username" value={username} />}', "/dev-server/src/components/Form.tsx", { moduleType: "js" });
    const code = typeof result === "object" ? result?.code : result;
    expect(code).toContain('bitkernTranslateAttribute("Leader username")');
    expect(code).toContain("value={username}");
  });
  it("never transforms transaction server functions", async () => {
    const plugin = localizeUi();
    const transform = typeof plugin.transform === "function" ? plugin.transform : plugin.transform?.handler;
    if (!transform) throw new Error("Missing transform");
    expect(await transform.call({} as never, 'const status = "approved";', "/dev-server/src/lib/deposits.functions.ts", { moduleType: "js" })).toBeUndefined();
  });
  it("does not transform entered amounts or form field values", async () => {
    const plugin = localizeUi();
    const transform = typeof plugin.transform === "function" ? plugin.transform : plugin.transform?.handler;
    if (!transform) throw new Error("Missing transform");
    expect(await transform.call({} as never, 'export function Form(){return <input value={amount} name="amount" min={30} />}', "/dev-server/src/components/Form.tsx", { moduleType: "js" })).toBeUndefined();
  });
});