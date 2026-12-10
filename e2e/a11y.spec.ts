import { expect, test } from "@playwright/test";
import {
  A11Y_ALLOWLIST,
  evaluateA11yAudit,
  validateAllowlistEntries,
  type A11yViolation,
} from "@/lib/a11y/audit-policy";

const KEY_ROUTES = ["/", "/overview", "/treemap", "/methodology"] as const;

async function collectDomA11yViolations(
  page: import("@playwright/test").Page,
  route: string,
): Promise<A11yViolation[]> {
  return page.evaluate((currentRoute) => {
    const found: Array<{
      id: string;
      impact: "critical" | "serious";
      description: string;
      route: string;
      nodes: string[];
    }> = [];

    function hasAccessibleName(el: Element): boolean {
      const text = el.textContent?.trim();
      const aria = el.getAttribute("aria-label")?.trim();
      const labelledby = el.getAttribute("aria-labelledby")?.trim();
      const title = el.getAttribute("title")?.trim();
      const childImgAlt = el.querySelector("img[alt]")?.getAttribute("alt")?.trim();
      return Boolean(text || aria || labelledby || title || childImgAlt);
    }

    function isVisible(el: Element): boolean {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }

    const missingAlt = Array.from(document.querySelectorAll("img"))
      .filter((img) => !img.hasAttribute("alt"))
      .map((el) => el.outerHTML.slice(0, 80));
    if (missingAlt.length > 0) {
      found.push({
        id: "image-alt",
        impact: "critical",
        description: "<img> elements must have an alt attribute",
        route: currentRoute,
        nodes: missingAlt,
      });
    }

    const unnamedButtons = Array.from(
      document.querySelectorAll('button, [role="button"]'),
    )
      .filter((btn) => isVisible(btn) && !hasAccessibleName(btn))
      .map((el) => el.outerHTML.slice(0, 80));
    if (unnamedButtons.length > 0) {
      found.push({
        id: "button-name",
        impact: "critical",
        description: "Buttons and [role=button] controls must have discernible names",
        route: currentRoute,
        nodes: unnamedButtons,
      });
    }

    const unnamedLinks = Array.from(document.querySelectorAll("a[href]"))
      .filter((link) => isVisible(link) && !hasAccessibleName(link))
      .map((el) => el.outerHTML.slice(0, 80));
    if (unnamedLinks.length > 0) {
      found.push({
        id: "link-name",
        impact: "serious",
        description: "Links must have discernible text or aria-label",
        route: currentRoute,
        nodes: unnamedLinks,
      });
    }

    const unlabeledControls = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea',
      ),
    )
      .filter((control) => {
        if (!isVisible(control)) return false;
        const aria = control.getAttribute("aria-label")?.trim();
        const labelledby = control.getAttribute("aria-labelledby")?.trim();
        const title = control.getAttribute("title")?.trim();
        if (aria || labelledby || title) return false;
        if (control.closest("label")) return false;
        const id = control.getAttribute("id");
        if (id) {
          const escaped = window.CSS?.escape ? window.CSS.escape(id) : id;
          if (document.querySelector(`label[for="${escaped}"]`)) return false;
        }
        return true;
      })
      .map((el) => el.outerHTML.slice(0, 80));
    if (unlabeledControls.length > 0) {
      found.push({
        id: "label",
        impact: "critical",
        description: "Form controls must have an associated label or aria-label",
        route: currentRoute,
        nodes: unlabeledControls,
      });
    }

    const mainLandmarks = document.querySelectorAll("main, [role='main']");
    if (mainLandmarks.length === 0) {
      found.push({
        id: "landmark-one-main",
        impact: "serious",
        description: "Page must contain a <main> or [role=main] landmark",
        route: currentRoute,
        nodes: ["body"],
      });
    }

    const headings = document.querySelectorAll("h1");
    if (headings.length === 0) {
      found.push({
        id: "page-has-heading-one",
        impact: "serious",
        description: "Page must contain a level-one heading (<h1>)",
        route: currentRoute,
        nodes: ["body"],
      });
    }

    function parseRgba(colorStr: string): [number, number, number, number] | null {
      const m = colorStr.match(
        /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/,
      );
      if (!m) return null;
      return [
        Number(m[1]),
        Number(m[2]),
        Number(m[3]),
        m[4] !== undefined ? Number(m[4]) : 1,
      ];
    }

    function relativeLuminance(r: number, g: number, b: number): number {
      const channel = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }

    function effectiveBackground(el: Element): [number, number, number] {
      const layers: Array<[number, number, number, number]> = [];
      let cur: Element | null = el;
      while (cur) {
        const parsed = parseRgba(window.getComputedStyle(cur).backgroundColor);
        if (parsed && parsed[3] > 0) {
          layers.push(parsed);
          if (parsed[3] >= 0.99) break;
        }
        cur = cur.parentElement;
      }
      let r = 10;
      let g = 10;
      let b = 12;
      for (let i = layers.length - 1; i >= 0; i -= 1) {
        const [lr, lg, lb, a] = layers[i];
        r = lr * a + r * (1 - a);
        g = lg * a + g * (1 - a);
        b = lb * a + b * (1 - a);
      }
      return [r, g, b];
    }

    const lowContrastNodes: string[] = [];
    const textElements = Array.from(
      document.querySelectorAll("h1, h2, h3, p, a, button, label"),
    ).slice(0, 150);
    for (const el of textElements) {
      if (!isVisible(el) || el.classList.contains("sr-only")) continue;
      if (el.matches(":disabled") || el.getAttribute("aria-disabled") === "true") {
        continue;
      }
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim() ?? "")
        .join("");
      if (!directText) continue;

      const style = window.getComputedStyle(el);
      const fg = parseRgba(style.color);
      if (!fg || fg[3] < 0.8) continue;
      const bg = effectiveBackground(el);
      const l1 = relativeLuminance(fg[0], fg[1], fg[2]);
      const l2 = relativeLuminance(bg[0], bg[1], bg[2]);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

      const fontSize = Number.parseFloat(style.fontSize || "16");
      const fontWeight = Number.parseInt(style.fontWeight || "400", 10);
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const threshold = isLarge ? 3.0 : 4.5;
      if (ratio < threshold) {
        lowContrastNodes.push(`${el.tagName.toLowerCase()} "${directText.slice(0, 24)}" (${ratio.toFixed(2)}:1)`);
      }
    }
    if (lowContrastNodes.length > 0) {
      found.push({
        id: "color-contrast",
        impact: "serious",
        description: "Text elements must meet WCAG AA minimum contrast ratio",
        route: currentRoute,
        nodes: lowContrastNodes.slice(0, 10),
      });
    }

    return found;
  }, route);
}

test.describe("Accessibility audit across key routes (#601)", () => {
  test("allowlist entries carry valid rationales", () => {
    expect(validateAllowlistEntries(A11Y_ALLOWLIST)).toEqual([]);
  });

  for (const route of KEY_ROUTES) {
    test(`zero blocking serious/critical a11y violations on ${route}`, async ({
      page,
    }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");

      const violations = await collectDomA11yViolations(page, route);
      const evaluation = evaluateA11yAudit(violations, A11Y_ALLOWLIST);
      expect(evaluation.allowlistErrors).toEqual([]);
      expect(evaluation.blockingViolations).toEqual([]);
      expect(evaluation.passed).toBe(true);
    });
  }
});
