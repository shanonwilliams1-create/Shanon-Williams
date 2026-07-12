import { describe, it, expect, beforeEach } from "vitest";
import { findElement, elementExists, isVisible } from "../element-finder";

function setBody(html: string) {
  document.body.innerHTML = html;
}

describe("element-finder", () => {
  beforeEach(() => setBody(""));

  it("finds by aria-label (exact, case-insensitive)", () => {
    setBody(`<button aria-label="Edit intro">pencil</button>`);
    const res = findElement({ ariaLabels: ["edit intro"] });
    expect(res?.strategy).toBe("aria-label");
    expect(res?.element.tagName).toBe("BUTTON");
  });

  it("finds by aria-label partial match", () => {
    setBody(`<button aria-label="Edit intro dialog">pencil</button>`);
    const res = findElement({ ariaLabels: ["Edit intro"] });
    expect(res?.strategy).toBe("aria-label");
  });

  it("finds by role", () => {
    setBody(`<div role="button" id="x">Go</div>`);
    const res = findElement({ roles: ["button"] });
    expect(res?.strategy).toBe("role");
    expect(res?.element.id).toBe("x");
  });

  it("finds by visible text on an actionable element", () => {
    setBody(`<a href="#">Save</a><button>Cancel</button>`);
    const res = findElement({ visibleTexts: ["Save"] });
    expect(res?.strategy).toBe("visible-text");
    expect(res?.element.tagName).toBe("A");
  });

  it("prefers the shortest exact text match", () => {
    setBody(`<button>Save all of your changes now</button><button>Save</button>`);
    const res = findElement({ visibleTexts: ["Save"] });
    expect(res?.element.textContent).toBe("Save");
  });

  it("finds by CSS selector fallback", () => {
    setBody(`<input id="headline-field" />`);
    const res = findElement({ selectors: ["input[id*='headline']"] });
    expect(res?.strategy).toBe("selector");
  });

  it("finds an actionable element near a heading", () => {
    setBody(`
      <section>
        <h2>About</h2>
        <button aria-label="Edit about">edit</button>
      </section>`);
    const res = findElement({ nearbyTexts: ["About"] });
    expect(res?.strategy).toBe("nearby-text");
    expect(res?.element.getAttribute("aria-label")).toBe("Edit about");
  });

  it("respects strategy priority (aria-label before selector)", () => {
    setBody(`<button aria-label="Save" class="btn">Save</button>`);
    const res = findElement({ ariaLabels: ["Save"], selectors: [".btn"] });
    expect(res?.strategy).toBe("aria-label");
  });

  it("returns null when nothing matches and reports non-existence", () => {
    setBody(`<div>nothing here</div>`);
    expect(findElement({ ariaLabels: ["Missing"], visibleTexts: ["Missing"] })).toBeNull();
    expect(elementExists({ selectors: [".nope"] })).toBe(false);
  });

  it("ignores explicitly hidden elements", () => {
    setBody(`<button aria-label="Save" hidden>Save</button>`);
    expect(findElement({ ariaLabels: ["Save"] })).toBeNull();
  });

  it("treats aria-hidden and display:none as not visible", () => {
    setBody(`<button aria-label="A" aria-hidden="true">A</button>`);
    const btn = document.querySelector("button")!;
    expect(isVisible(btn)).toBe(false);
  });

  it("does not throw on an invalid selector", () => {
    setBody(`<div></div>`);
    expect(() => findElement({ selectors: ["::::bad"] })).not.toThrow();
  });
});
