import { test, expect, type Page } from "@playwright/test";
const saveShot = async (page: Page, name: string) => {
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/coal-" + name + ".png",
    });
};
const stage = (page: Page) =>
  expect(page.locator("canvas")).toHaveAttribute("data-ready", "still");
function top(page: Page, dx: number, dz: number) {
  const { width: w, height: h } = page.viewportSize()!,
    short = h <= 510;
  const d = Math.max(
    short ? 2.54 : w < 740 ? 2.86 : 3.18,
    ((short ? 5.45 : 4.08) * h) / w,
  );
  const k =
    h /
    (2 *
      Math.tan((33 * Math.PI) / 360) *
      (d - dx * Math.cos(0.99) - 0.195 * Math.sin(0.99)));
  return {
    x: w * (short ? 0.337 : 0.5) - dz * k,
    y:
      h * (short ? 0.501 : w < 740 ? 0.404 : 0.435) +
      (dx * Math.sin(0.99) - 0.195 * Math.cos(0.99)) * k,
  };
}
for (const [width, height] of [
  [1440, 900],
  [360, 800],
  [844, 390],
  [430, 932],
]) {
  test(
    "contact " + width + " and complete transfer",
    async ({ browser, baseURL }) => {
      const mobile = width !== 1440;
      const p = await browser.newPage({
        baseURL,
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
      });
      const c = await p.context().newCDPSession(p),
        errors: string[] = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      const go = (id: string) => {
        const b = p.locator('[data-act="' + id + '"]').first();
        return mobile ? b.tap() : b.click();
      };
      const shot = (s: string) => saveShot(p, width + "-" + s);
      const wait = (ms: number) => p.waitForTimeout(ms);
      const down = async (x: number, y: number) => {
        if (mobile)
          await c.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x, y }],
          });
        else {
          await p.mouse.move(x, y);
          await p.mouse.down();
        }
      };
      const up = async () => {
        if (mobile)
          await c.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
          });
        else await p.mouse.up();
      };
      const press = async (x: number, z: number, ms = 370) => {
        const q = top(p, x, z);
        await down(q.x, q.y);
        await wait(ms);
        await up();
      };
      try {
        await p.goto("./");
        await expect(
          p.locator('meta[name="application-version"]'),
        ).toHaveAttribute("content", "1.1.0");
        if (width === 430) {
          await go("settings");
          await go("motion");
          await go("quality1");
          await go("close");
        }
        await go("orders");
        await go("order1");
        await go("begin");
        await go("camera");
        await go("top");
        await stage(p);
        const radius =
          height /
          (2 *
            Math.tan((Math.PI * 33) / 360) *
            (height < 511
              ? 6.24 * 1.11
              : Math.max(6.24, (5.48 * height) / width)));
        const x = width * (height < 511 ? 0.414 : 0.5) + radius * 0.63,
          y = height * (height < 511 ? 0.55 : width < 740 ? 0.445 : 0.475);
        if (mobile) await p.touchscreen.tap(x, y);
        else await p.mouse.click(x, y);
        await go("cover");
        await go("install");
        await go("test");
        await stage(p);
        await expect(p.locator("#condition")).toHaveText("Холодный");
        await go("pick1");
        await shot("cold");
        await down(width * 0.02, height * 0.55);
        await wait(180);
        await up();
        await expect(p.locator("#pct0")).toHaveText("0%");
        await expect(p.locator("#pct1")).toHaveText("0%");
        await press(0, 0, 580);
        const a = p.locator("#pct0"),
          b = p.locator("#pct1");
        await expect(a).not.toHaveText("0%");
        await expect(a).not.toHaveText("100%");
        await expect(b).toHaveText("0%");
        await go("undo");
        await expect(a).toHaveText("0%");
        const q = top(p, -0.096, 0.096);
        await down(q.x, q.y);
        await wait(250);
        await shot("contact");
        await up();
        const initial = await a.innerText();
        await wait(350);
        await expect(a).toHaveText(initial);
        for (const x of [-0.096, 0.096])
          for (const z of [-0.096, 0.096]) await press(x, z);
        await expect(a).toHaveText("100%");
        await expect(b).toHaveText("0%");
        await shot("partial");
        await go("grip");
        await go("flip");
        if (width !== 430) {
          await wait(430);
          await shot("flip");
        }
        await expect(p.locator(".faceRow.upper")).toContainText("B");
        await shot("turned");
        if (width === 844) {
          await p.setViewportSize({ width: 390, height: 844 });
          await wait(350);
          await expect(a).toHaveText("100%");
          await p.setViewportSize({ width, height });
          await wait(350);
        }
        await go("burner");
        for (const x of [-0.096, 0.096])
          for (const z of [-0.096, 0.096]) await press(x, z);
        await expect(p.locator("#condition")).toHaveText("Готов");
        await shot("ready");
        await go("grip");
        await go("transfer");
        await go("zone0");
        await stage(p);
        await shot("lid");
        await go("undo");
        await expect(p.locator("[data-act=blocks]")).toContainText("0/3");
        await go("blocks");
        await go("block1");
        await go("zone0");
        await go("test");
        await expect(p.locator("#score")).toBeVisible();
        await stage(p);
        const score = await p.locator("#score").innerText();
        console.log(width, score);
        await shot("report");
        await go("layout");
        await go("blocks");
        await go("block1");
        await go("park");
        await go("entryTorch");
        await go("pick1");
        await expect(p.locator("#condition")).toHaveText("Готов");
        await p.reload();
        await go("resume");
        await expect(p.locator(".faceRow.upper")).toContainText("B");
        await expect(p.locator("#condition")).toHaveText("Готов");
        expect(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(errors).toEqual([]);
      } finally {
        await p.close();
      }
    },
  );
}
test("keyboard preparation through report", async ({ page: p }) => {
  const key = (k: string) => p.keyboard.press(k);
  const tab = async (id: string) => {
    for (let i = 0; i < 42; i++) {
      if (
        (await p.evaluate(
          () => (document.activeElement as HTMLElement)?.dataset.act,
        )) === id
      ) {
        await key("Enter");
        return;
      }
      await key("Tab");
    }
    throw Error("Cannot reach " + id);
  };
  await p.goto("./");
  await tab("orders");
  await tab("begin");
  await tab("skip");
  await key("ArrowRight");
  await key("Space");
  await key("Escape");
  await tab("cover");
  await tab("install");
  await tab("entryTorch");
  await stage(p);
  await key("2");
  // Hold a key entirely between two frames. Leave input and real time running.
  await p.evaluate(async () => {
    const raf = window.requestAnimationFrame.bind(window);
    const pending: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (cb) => pending.push(cb);
    await new Promise<void>((done) => raf(() => done()));
    window.addEventListener(
      "resumeFrames",
      () => {
        window.requestAnimationFrame = raf;
        pending.forEach((cb) => raf(cb));
      },
      { once: true },
    );
  });
  await p.keyboard.down("Space");
  await p.waitForTimeout(330);
  await p.keyboard.up("Space");
  await p.evaluate(() => window.dispatchEvent(new Event("resumeFrames")));
  await expect(p.locator("#pct0")).not.toHaveText("0%");
  await key("Control+z");
  await expect(p.locator("#pct0")).toHaveText("0%");
  for (const side of ["A", "B"]) {
    await p.keyboard.down("Space");
    for (const k of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) {
      await p.waitForTimeout(380);
      await key(k);
    }
    await p.keyboard.up("Space");
    if (side === "A") {
      await key("f");
      await expect(p.locator(".faceRow.upper")).toContainText("B");
      await key("t");
    }
  }
  await expect(p.locator("#condition")).toHaveText("Готов");
  await key("t");
  await tab("transfer");
  await tab("zone0");
  await tab("test");
  await expect(p.locator("#score")).toBeVisible();
});
