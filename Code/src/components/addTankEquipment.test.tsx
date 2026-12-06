import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AddTankEquipmentStep } from "./AddTankDialog";
import src from "./AddTankDialog.tsx?raw";

const noop = () => {};
const tagOf = (html: string, text: string) => {
  const end = html.indexOf(`>${text}</button>`);
  return html.slice(html.lastIndexOf("<button", end), end + 1);
};
const isDisabled = (tag: string) => / disabled=""| aria-disabled="true"/.test(tag);

describe("Add aquarium: equipment step", () => {
  it("shows every equipment type as a checkbox with Skip and Add equipment", () => {
    const html = renderToStaticMarkup(<AddTankEquipmentStep selected={["filter"]} onChange={noop} onSkip={noop} onSave={noop} />);
    expect(html).toContain("Which equipment does it have?");
    expect(html.match(/type="checkbox"/g)).toHaveLength(11);
    expect(html).toMatch(/checked="" value="filter"/);
    expect(html).toContain(">Skip</button>");
    expect(isDisabled(tagOf(html, "Add equipment"))).toBe(false);
  });

  it("can't add equipment with nothing ticked", () => {
    const html = renderToStaticMarkup(<AddTankEquipmentStep selected={[]} onChange={noop} onSkip={noop} onSave={noop} />);
    expect(isDisabled(tagOf(html, "Add equipment"))).toBe(true);
  });

  it("runs after the aquarium is created, makes the items and opens its Equipment screen", () => {
    expect(src).toContain("<AddTankEquipmentStep");
    expect(src).toContain("equipmentRepo.addStarter(");
    expect(src).toMatch(/navigate\(`\/tank\/\$\{[a-zA-Z.]+\}\/equipment`\)/);
    expect(src).toContain("setNewTankId(tank.id)");
  });
});
