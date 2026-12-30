import { test, expect } from "@playwright/test";

/**
 * Toggling description swaps the media source. The swap must keep the user's
 * position and playback state, including when the page uses `autoplay`.
 *
 * deadline.html has described and non-described versions of equal length, so
 * Able Player is expected to carry the position across. It can't do that when
 * the lengths differ or the description has its own tracks, and then playback
 * starts again from the beginning.
 */

const DEMO = "/demos/deadline.html";

// Let `autoplay` start the media without a user gesture.
test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

const mediaState = (page) =>
  page.evaluate(() => {
    const v = document.querySelector("video");
    return { src: v.currentSrc, t: v.currentTime, paused: v.paused };
  });

const btn = (page, name) => page.locator(`.able-controller button.able-button-handler-${name}`);

/** Open the demo, optionally adding `autoplay` to its media element or editing its HTML. */
async function openDemo(page, autoplay, edit = (html) => html) {
  await page.route(`**${DEMO}`, async (route) => {
    const response = await route.fetch();
    let body = edit(await response.text());
    if (autoplay) {
      body = body.replace(/<(video) /, "<$1 autoplay ");
    }
    await route.fulfill({ response, body });
  });
  await page.goto(DEMO);
  await page.waitForSelector(".able-controller", { timeout: 20_000 });
  if (!autoplay) {
    await btn(page, "play").click();
  }
  await expect.poll(async () => (await mediaState(page)).t, { timeout: 15_000 }).toBeGreaterThan(3);
}

/** Where the described source was when it first started playing. */
const resumedAt = async (page) => {
  await expect.poll(() => page.evaluate(() => window.resumedAt)).not.toBeNull();
  return page.evaluate(() => window.resumedAt);
};

/** Toggle description and wait until the described source is ready. */
async function swapToDescribed(page, src = "deadline_desc.mp4") {
  // Media events don't bubble, so capture them. The player is recreated during the swap.
  await page.evaluate((src) => {
    window.resumedAt = null;
    // The video keeps playing until the click lands, so read the position then.
    document.addEventListener(
      "click",
      () => {
        window.swappedAt = document.querySelector("video").currentTime;
      },
      { capture: true, once: true },
    );
    document.addEventListener(
      "playing",
      (e) => {
        if (e.target.currentSrc.includes(src)) window.resumedAt ??= e.target.currentTime;
      },
      true,
    );
  }, src);
  await btn(page, "descriptions").click();
  await expect.poll(async () => (await mediaState(page)).src).toContain(src);
  await expect
    .poll(async () => page.evaluate(() => document.querySelector("video").readyState))
    .toBe(4);
}

for (const autoplay of [false, true]) {
  const label = autoplay ? "with autoplay" : "without autoplay";

  test(`description swap resumes from the same position ${label}`, async ({ page }) => {
    await openDemo(page, autoplay);
    await swapToDescribed(page);

    // The position is more than 3, so a restart from the beginning is far outside this range.
    const swappedAt = await page.evaluate(() => window.swappedAt);
    const resumed = await resumedAt(page);
    expect(resumed).toBeGreaterThan(swappedAt - 1);
    expect(resumed).toBeLessThan(swappedAt + 1);
    await expect.poll(async () => (await mediaState(page)).paused).toBe(false);
  });

  test(`description swap leaves paused media paused ${label}`, async ({ page }) => {
    await openDemo(page, autoplay);
    await btn(page, "play").click();
    await expect.poll(async () => (await mediaState(page)).paused).toBe(true);
    const before = (await mediaState(page)).t;
    await swapToDescribed(page);

    await expect.poll(async () => (await mediaState(page)).t).toBeCloseTo(before, 0);
    // Give the browser time to start playback by itself, then confirm it did not.
    await page.waitForTimeout(1_000);
    const after = await mediaState(page);
    expect(after.paused).toBe(true);
    expect(after.t).toBeCloseTo(before, 0);
  });

  test(`description swap keeps playing if the lengths differ ${label}`, async ({ page }) => {
    const other = "itaccess-excerpt-described.mp4";
    await openDemo(page, autoplay, (html) => html.replaceAll("deadline_desc.mp4", other));
    const duration = () => page.evaluate(() => document.querySelector("video").duration);
    const before = await duration();
    await swapToDescribed(page, other);
    expect(Math.abs((await duration()) - before)).toBeGreaterThan(1);
    expect(await resumedAt(page)).toBeLessThan(1);
    await expect.poll(async () => (await mediaState(page)).t).toBeGreaterThan(0.5);
    expect((await mediaState(page)).paused).toBe(false);
  });

  test(`description swap keeps playing with description tracks ${label}`, async ({ page }) => {
    await openDemo(page, autoplay, (html) =>
      html.replace(/<(track) (kind="captions".*) default\/>/, "$&<$1 data-desc $2/>"),
    );
    await expect(page.locator("track[data-desc]")).not.toHaveCount(0);
    await swapToDescribed(page);
    expect(await resumedAt(page)).toBeLessThan(1);
    await expect.poll(async () => (await mediaState(page)).t).toBeGreaterThan(0.5);
    expect((await mediaState(page)).paused).toBe(false);
  });
}
