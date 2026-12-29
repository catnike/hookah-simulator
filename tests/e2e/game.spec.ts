import { test, expect, type Page } from "@playwright/test";
const run = (page: Page, id: string, touch = false) => {
  const b = page.locator('[data-act="' + id + '"]');
  return touch ? b.tap() : b.click();
};
const shot = async (page: Page, id: string) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/" + id + ".png" });
};
async function settle(page: Page) {
  await expect(page.locator("canvas")).toHaveAttribute("data-ready", "still");
}
async function begin(page: Page, touch: boolean, order = 0, quick = false) {
  const go = (id: string) => run(page, id, touch);
  await page.goto("./");
  await expect(page.locator("[data-act=orders]")).toBeVisible();
  if (quick) {
    await go("settings");
    await go("motion");
    await go("quality1");
    await go("close");
  }
  await go("orders");
  if (order) await go("order" + order);
  await go("begin");
  if (!order) await go("skip");
  await go("camera");
  await go("top");
  await settle(page);
}
async function place(page: Page, touch: boolean, zones: number[]) {
  const go = (id: string) => run(page, id, touch);
  await go("cover");
  await go("install");
  if (!(await page.locator(".target").innerText()).includes("Свободный стол")) {
    await go("entryTorch");
    for (let id = 0; id < zones.length; id++) {
      await go("pick" + id);
      for (let side = 0; side < 2; side++) {
        await go("burner");
        for (let i = 0; i < 4; i++) {
          await go("area" + i);
          if (touch) {
            const pad = page.locator("[data-act=hold]");
            const box = (await pad.boundingBox())!;
            const c = await page.context().newCDPSession(page);
            await c.send("Input.dispatchTouchEvent", {
              type: "touchStart",
              touchPoints: [
                { x: box.x + box.width / 2, y: box.y + box.height / 2 },
              ],
            });
            await page.waitForTimeout(330);
            await c.send("Input.dispatchTouchEvent", {
              type: "touchEnd",
              touchPoints: [],
            });
            await c.detach();
          } else {
            await page.keyboard.down("Space");
            await page.waitForTimeout(340);
            await page.keyboard.up("Space");
          }
        }
        await expect(page.locator("#pct" + side)).toHaveText("100%");
        if (!side) {
          await go("grip");
          await go("flip");
          await expect(page.locator(".faceRow.upper")).toContainText("B");
        }
      }
      await expect(page.locator("#condition")).toHaveText("Готов");
    }
    await go("leave");
  }
  for (const [i, z] of zones.entries()) {
    await go("blocks");
    await go("block" + i);
    await go("zone" + z);
  }
}
function coord(page: Page, r: number, a: number) {
  const { width, height } = page.viewportSize()!;
  const ratio = width / height,
    portrait = ratio < 0.83,
    short = height <= 510 && !portrait;
  const radius =
    height /
    (2 *
      Math.tan((Math.PI * 33) / 360) *
      (short ? 6.24 * 1.11 : portrait ? Math.max(6.24, 5.48 / ratio) : 6.24));
  return [
    width * (short ? 0.414 : 0.5) + radius * r * Math.cos(a),
    height * (short ? 0.55 : portrait ? 0.445 : 0.475) +
      radius * r * Math.sin(a),
  ] as const;
}
for (const [width, height, touch, good] of [
  [1366, 768, false, true],
  [360, 640, true, false],
  [844, 390, true, true],
  [667, 375, true, false],
  [390, 844, true, true],
] as const) {
  test("workshop " + width + "x" + height, async ({ browser, baseURL }) => {
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height },
      deviceScaleFactor: process.env.SMOKE ? 0.65 : 1,
      hasTouch: touch,
      isMobile: touch,
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const go = (id: string) => run(page, id, touch);
    try {
      await begin(
        page,
        touch,
        0,
        !!process.env.SMOKE || width === 667 || width === 390,
      );
      const tap = async (r: number, a: number) => {
        const [x, y] = coord(page, r, a);
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      if (!good) {
        await go("cover");
        await expect(page.locator("#notice")).toContainText("пуста");
        await tap(0.62, 0);
      } else {
        for (const [r, n] of [
          [0.24, 4],
          [0.56, 8],
          [0.805, 12],
        ])
          for (let i = 0; i < n; i++) await tap(r, (Math.PI * 2 * i) / n);
      }
      await expect(page.locator("#stock")).not.toContainText(" 0%");
      console.log(width, await page.locator("#stock").innerText());
      await shot(page, "pack-" + width);
      if (width === 360) {
        await page.reload();
        await go("resume");
        await expect(page.locator("#stock")).not.toContainText(" 0%");
      }
      await place(page, touch, good ? [0, 2, 4] : [1]);
      await settle(page);
      await shot(page, "layout-" + width);
      await go("test");
      if (width === 1366 && !process.env.SMOKE) {
        await page.waitForTimeout(2400);
        await shot(page, "test-" + width);
      }
      await expect(page.locator("#score")).toBeVisible();
      const score = Number(await page.locator("#score").innerText());
      console.log("score", width, score);
      if (good) expect(score).toBeGreaterThanOrEqual(85);
      else expect(score).toBeLessThanOrEqual(59);
      await settle(page);
      await shot(page, "report-" + width);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (width === 390) {
        await go("layout");
        await go("blocks");
        await go("block1");
        await go("zone3");
        await go("test");
        await expect(page.locator(".result")).toContainText("Было");
        await go("edit");
        await go("undo");
        await go("pause");
        await go("new");
        await go("orders");
        await go("begin");
        await expect(page.locator("#stock")).toContainText(" 0%");
      }
      await page.reload();
      await go("resume");
      await expect(
        page.locator(width === 390 ? "#stock" : "#score"),
      ).toBeVisible();
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });
}
test("sandbox, keyboard and no score", async ({ page }) => {
  await begin(page, false, 3, true);
  const go = (id: string) => run(page, id);
  await go("aim");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await go("items");
  await go("mix1");
  await go("aim");
  await go("aim");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await place(page, false, [0, 2]);
  await go("test");
  await expect(page.locator(".result")).toContainText("Испытание");
  await expect(page.locator("#score")).toHaveCount(0);
  await go("layout");
  await go("test");
  await expect(page.locator(".result")).toContainText("Было");
});
