// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { DenseTable, FilterMenu, FilterToolbar, FluidContainer, FormGrid, PageHeader } from "./page";

afterEach(cleanup);
const groups = [{ label: "Fish", options: [{ value: "a", label: "Birth", count: 3 }, { value: "b", label: "Death" }] }];

describe("page layout parts", () => {
  it("FluidContainer has no max-width, centring or outer padding", () => {
    const { container } = render(<FluidContainer />);
    expect(container.firstElementChild!.className).not.toMatch(/max-w|mx-auto|\bp[xy]?-\d/);
  });

  it("PageHeader puts the title, help, badge and action in one header, as an h1 or h2", () => {
    const { container, rerender } = render(<PageHeader title="Logbook" info="Help text" badges={<i>3 items</i>} actions={<button>Add</button>} />);
    const head = container.querySelector("[data-page-header]")!;
    expect(head.contains(screen.getByRole("heading", { level: 1, name: "Logbook" }))).toBe(true);
    expect(head.contains(screen.getByRole("button", { name: /Help text/ }))).toBe(true);
    expect(head.contains(screen.getByRole("button", { name: "Add" }))).toBe(true);
    rerender(<PageHeader title="Logbook" level={2} />);
    screen.getByRole("heading", { level: 2, name: "Logbook" });
  });

  it("PageHeader heading takes its face and size from the style hooks", () => {
    render(<PageHeader title="Logbook" />);
    const cls = screen.getByRole("heading").className;
    expect(cls).toContain("neu-heading");
    expect(cls).toContain("text-[length:var(--neu-h1-size)]");
    expect(cls).toContain("leading-7");
    expect(cls).not.toContain("text-xl");
  });

  it("FilterToolbar reports typing in its labelled search", () => {
    const onChange = vi.fn();
    render(<FilterToolbar search={{ value: "", onChange, label: "Search entries" }} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search entries" }), { target: { value: "ph" } });
    expect(onChange).toHaveBeenCalledWith("ph");
  });

  it("FilterMenu says what is shown: all, none or how many", () => {
    const menu = (s: string[], emptyMeansAll = false) => (
      <FilterMenu label="Type" groups={groups} selected={new Set(s)} onChange={() => {}} emptyMeansAll={emptyMeansAll} />
    );
    const { rerender } = render(menu(["a", "b"]));
    const text = () => screen.getByRole("button").textContent;
    expect(text()).toBe("Type: All");
    rerender(menu(["a"]));
    expect(text()).toBe("Type: 1 of 2");
    rerender(menu([]));
    expect(text()).toBe("Type: None");
    rerender(menu([], true));
    expect(text()).toBe("Type: All");
    rerender(menu(["gone"], true)); // a value no longer offered doesn't count
    expect(text()).toBe("Type: All");
  });

  it("FilterMenu toggles one value and leaves the caller's set alone", async () => {
    const selected = new Set(["a"]);
    const onChange = vi.fn();
    render(<FilterMenu label="Type" groups={groups} selected={selected} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /^Type/ }));
    fireEvent.click(await screen.findByRole("checkbox", { name: /Death/ }));
    expect([...onChange.mock.calls[0]![0]]).toEqual(["a", "b"]);
    fireEvent.click(screen.getByRole("checkbox", { name: /Birth/ }));
    expect([...onChange.mock.calls[1]![0]]).toEqual([]);
    expect([...selected]).toEqual(["a"]);
  });

  it("DenseTable fixes its column widths; FormGrid gets more columns as the window widens", () => {
    const { container } = render(<><DenseTable label="T" cols={["20%", "auto"]}><tbody /></DenseTable><FormGrid cols={4} /></>);
    expect(screen.getByRole("table", { name: "T" }).className).toContain("table-fixed");
    expect([...container.querySelectorAll("col")].map((c) => c.style.width)).toEqual(["20%", "auto"]);
    expect(container.lastElementChild!.className).toMatch(/md:grid-cols-2.*xl:grid-cols-4/);
  });
});
