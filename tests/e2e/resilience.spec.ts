import { test, expect } from "@playwright/test";
test("interruption, reload, two fingers and ten order restarts", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const c = await p.context().newCDPSession(p);
  const go = async (id: string) =>
    p
      .locator('[data-act="' + id + '"]')
      .first()
      .tap();
  const wait = (ms: number) => p.waitForTimeout(ms);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const progress = () => p.locator("#pct0").innerText();
  const input = (type: string, n: number) =>
    c.send("Input.dispatchTouchEvent", {
      type: type as "touchStart" | "touchEnd" | "touchCancel",
      touchPoints: [
        { x: 195, y: 318, id: 0 },
        { x: 295, y: 315, id: 1 },
      ].slice(0, n),
    });
  try {
    await p.goto("./");
    await go("orders");
    await go("begin");
    await go("entryTorch");
    await go("pick1");
    await expect(p.locator("canvas")).toHaveAttribute("data-ready", "still");
    await input("touchStart", 1);
    await wait(140);
    await input("touchStart", 2);
    await wait(95);
    const before = await progress();
    expect(before).not.toBe("0%");
    await wait(460);
    expect(await progress()).toBe(before);
    await input("touchEnd", 0);
    await go("undo");
    expect(await progress()).toBe("0%");
    for (const mode of ["cancel", "blur", "hidden"]) {
      await input("touchStart", 1);
      await wait(120);
      if (mode === "cancel") await input("touchCancel", 0);
      else {
        await p.evaluate((m) => {
          if (m === "blur") window.dispatchEvent(new Event("blur"));
          else {
            Object.defineProperty(document, "hidden", {
              value: true,
              configurable: true,
            });
            document.dispatchEvent(new Event("visibilitychange"));
          }
        }, mode);
        await input("touchCancel", 0);
        if (mode === "hidden") {
          await wait(350);
          await p.evaluate(() => {
            Reflect.deleteProperty(document, "hidden");
            document.dispatchEvent(new Event("visibilitychange"));
          });
          await go("close");
        }
      }
      await wait(160);
      const paused = await progress();
      await wait(350);
      expect(await progress()).toBe(paused);
      await expect(p.locator("body")).not.toHaveClass(/firing/);
      await go("undo");
    }
    await go("grip");
    await go("flip");
    await go("flip");
    await expect(p.locator(".faceRow.upper")).toContainText("B");
    await go("flip");
    await wait(100);
    await p.reload();
    await go("resume");
    await expect(p.locator(".faceRow.upper")).toContainText("B");
    await go("pause");
    await go("settings");
    await go("motion");
    await go("close");
    const stats: string[] = [];
    const listeners: string[] = [];
    for (let i = 0; i < 10; i++) {
      await go("pause");
      await go("new");
      await go("orders");
      await go("begin");
      await go("entryTorch");
      await expect(p.locator("#condition")).toHaveText("Холодный");
      await wait(120);
      const counts: number[] = [];
      for (const expression of [
        "window",
        "document",
        "document.querySelector('canvas')",
      ]) {
        const { result } = await c.send("Runtime.evaluate", { expression });
        const list = await c.send("DOMDebugger.getEventListeners", {
          objectId: result.objectId!,
          depth: 0,
        });
        counts.push(list.listeners.length);
        await c.send("Runtime.releaseObject", { objectId: result.objectId! });
      }
      listeners.push(counts.join("/"));
      stats.push(
        (await p.locator("canvas").getAttribute("data-stats"))!
          .split(",")
          .slice(2)
          .join("/"),
      );
    }
    console.log("geometries / textures", stats);
    console.log("window / document / canvas", listeners);
    expect(new Set(listeners).size).toBe(1);
    expect(new Set(stats.slice(2)).size).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    await p.close();
  }
});
