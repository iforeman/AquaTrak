import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { TankHeaderView } from "./TankHeader";

const render = (name: string, meta: string, editTo: string | null) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={["/tank/t1"]}>
      <TankHeaderView name={name} meta={meta} editTo={editTo} />
    </MemoryRouter>,
  );

describe("TankHeader (look)", () => {
  it("shows the heading and chip, with Edit aquarium and Back to Aquariums buttons", () => {
    const html = render("River", "Display · 60 L", "/tank/t1/edit");

    expect(html).toContain("Aquarium — River");

    expect(html).toContain('class="neu-chip');
    expect(html).toContain("Display · 60 L");

    expect(html).toContain(">Edit</a>");
    expect(html).toContain('href="/tank/t1/edit"');
    expect(html).toContain(">All aquariums</a>");
    expect(html).toContain('href="/tanks"');

    expect(html).toContain(">Report</a>");
    expect(html).toContain('href="/tank/t1/report"');

    expect(html).not.toContain("Edit tank");
  });

  it("omits the buttons when editTo is null", () => {
    const html = render("River", "Display · 60 L", null);

    expect(html).toContain("Aquarium — River");
    expect(html).toContain('class="neu-chip');
    expect(html).toContain("Display · 60 L");

    expect(html).not.toContain("<a ");
    expect(html).not.toContain("Edit tank");
  });
});
