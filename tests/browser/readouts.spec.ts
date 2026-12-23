/**
 * The measured values as a screen reader finds them, slider keys, the retry
 * after a failed download, layout of the game, and changing language.
 *
 * Usage: npx playwright test tests/browser/readouts.spec.ts
 */

import { expect, type Locator, type Page, test } from "@playwright/test";

const button = (page: Page, name: string | RegExp): Locator => page.getByRole("button", { name });
const paragraph = (page: Page, text: string | RegExp): Locator => page.locator("p", { hasText: text }).first();

/** Opens one screen and starts collecting everything written to its live regions. */
async function open(page: Page, screen: number, ready: Locator): Promise<() => Promise<string>> {
  await page.goto(`/?screens=${screen}&ea`);
  await expect(ready).toBeAttached({ timeout: 30_000 });
  await page.evaluate(() => {
    const spoken: string[] = [];
    (window as unknown as { spoken: string[] }).spoken = spoken;
    for (const region of document.querySelectorAll("[aria-live]")) {
      new MutationObserver(() => {
        if (region.textContent) {
          spoken.push(region.textContent);
        }
      }).observe(region, { childList: true, characterData: true, subtree: true });
    }
  });
  return () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join("\n"));
}

async function press(target: Locator): Promise<void> {
  await target.focus();
  await target.press("Enter");
}

async function setLocale(page: Page, value: string): Promise<void> {
  await page.evaluate((locale) => {
    const { phet } = window as unknown as { phet: { joist: { localeProperty: { value: string } } } };
    phet.joist.localeProperty.value = locale;
  }, value);
}

test("Event Display: track and kaon measurements are announced and stay readable", async ({ page }) => {
  const spoken = await open(page, 1, button(page, "Select the next track"));
  await expect(paragraph(page, /Tracks: 2\. ECAL deposits: 0\. .*muon chambers: 2/)).toBeAttached();
  await press(button(page, "Select the next track"));
  const measured = /Track 1 of 2: 15 hits; Circle fit: r = [\d.]+ m → pT = [\d.]+ GeV\/c; Sagitta: .*GeV\/c\./;
  await expect(paragraph(page, measured)).toBeAttached();
  await expect.poll(spoken).toMatch(measured);

  await page.getByRole("radio", { name: /π⁺π⁻/ }).dispatchEvent("click");
  await expect(paragraph(page, /Flight distance .* cm; Kaon pT = .*Proper time t/)).toBeAttached();
  await press(button(page, "Add this decay to the lifetime estimate"));
  await expect.poll(spoken).toMatch(/1 decays: τ ≈ [\d.]+ × 10⁻¹⁰ s/);
});

test("Event Display: the game speaks the answer and the score", async ({ page }) => {
  const spoken = await open(page, 1, button(page, "Select the next track"));
  await page.getByRole("radio", { name: "What was this?" }).dispatchEvent("click");
  await press(button(page, /^Guess Z/));
  await expect.poll(spoken).toMatch(/(Right!|Not quite: it was .+\.) Score: [01] \/ 1/);
  await expect(paragraph(page, /(Right!|Not quite: it was .+\.) Score: [01] \/ 1/)).toBeAttached();
});

test("Bump Hunt: pairs and the fit are announced with their numbers", async ({ page }) => {
  const spoken = await open(page, 2, button(page, "Show the next event"));
  await expect(paragraph(page, /Muon 1, charge .*Sum: E = .*m = [\d.]+ GeV\/c²/)).toBeAttached({ timeout: 30_000 });
  await press(button(page, "Fit the Z peak"));
  await expect.poll(spoken).toContain("Too few events near 91 GeV.");
  await press(button(page, "Show the next event"));
  await expect.poll(spoken).toMatch(/New muon pair: m² = [\d.]+ GeV²\/c⁴, m = [\d.]+ GeV\/c²/);
  await press(button(page, "Add this pair to the histogram"));
  await expect.poll(spoken).toMatch(/m = [\d.]+ GeV\/c² added\. Events in the histogram: 1\./);

  await page.getByRole("radio", { name: "All 100 000 events" }).dispatchEvent("click");
  await expect(paragraph(page, "The histogram holds 100,000 events.")).toBeAttached();
  await press(button(page, "Fit the Z peak"));
  const fit = /Z peak fit: m_Z = 90\.\d+ ± 0\.\d+ GeV\/c²; Γ = 2\.\d+ ± 0\.\d+ GeV; τ = ħ\/Γ = 2\.\d × 10⁻²⁵ s\./;
  await expect.poll(spoken).toMatch(fit);
  await expect(paragraph(page, fit)).toBeAttached();
});

test("Bump Hunt: a failed download can be retried", async ({ page }) => {
  await page.route(/dimuons/, (route) => route.abort());
  const retry = button(page, "Try loading the events again");
  const spoken = await open(page, 2, retry);
  await expect(button(page, "Add this pair to the histogram")).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, "Show the next event")).toHaveAttribute("aria-disabled", "true");
  await press(retry);
  await expect.poll(spoken).toContain("Could not load the event file.");
  await page.unroute(/dimuons/);
  await press(retry);
  await expect.poll(spoken).toContain("CMS events loaded.");
  await expect(button(page, "Show the next event")).toBeFocused();
  await expect(retry).toBeHidden();
});

test("sliders speak real values, and Shift takes the smaller step", async ({ page }) => {
  await open(page, 3, page.getByRole("slider"));
  const energy = page.getByRole("slider");
  await expect(energy).toHaveAttribute("aria-valuetext", /^100 GeV/);
  await energy.focus();
  await energy.press("Shift+ArrowRight");
  await expect(energy).toHaveAttribute("aria-valuetext", /^105 GeV/);
  await energy.press("ArrowRight");
  await expect(energy).toHaveAttribute("aria-valuetext", /^126 GeV/);

  await open(page, 2, button(page, "Show the next event"));
  await page.getByRole("radio", { name: "Stream events" }).dispatchEvent("click");
  const rate = page.getByRole("slider", { name: "Stream rate" });
  await expect(rate).toHaveAttribute("aria-valuetext", /^500 events\/s/);
  await rate.focus();
  await rate.press("ArrowRight");
  await expect(rate).toHaveAttribute("aria-valuetext", /^1,000 events\/s/);
});

test("text drawn by hand follows a language change", async ({ page }) => {
  const drawn = (text: string): Locator => page.locator("svg text", { hasText: text }).first();

  const spoken = await open(page, 1, button(page, "Select the next track"));
  await page.getByRole("radio", { name: "W → e ν" }).dispatchEvent("click");
  await expect(drawn("missing pT =")).toBeAttached();
  await setLocale(page, "fr");
  await expect(drawn("pT manquant =")).toBeAttached();
  await press(button(page, "Sélectionner la trace suivante"));
  await expect.poll(spoken).toMatch(/Trace 1 sur 1 : 15 impacts; Ajustement du cercle/);

  await open(page, 2, button(page, "Show the next event"));
  await setLocale(page, "fr");
  await expect(drawn("Somme")).toBeAttached();

  await open(page, 3, page.getByRole("slider"));
  await setLocale(page, "fr");
  await expect(drawn("paire top")).toBeAttached();
  await expect(page.locator("svg text", { hasText: "top pair" })).toHaveCount(0);
});
