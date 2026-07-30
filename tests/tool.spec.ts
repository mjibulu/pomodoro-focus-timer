import { expect, test } from "@playwright/test";
import { createExternalRequestGuard } from "../src/lib/network-guard";

test("Pomodoro setup and timer controls stay local", async ({
  page,
  baseURL,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL is required.");
  const networkGuard = createExternalRequestGuard(baseURL);
  page.on("request", (request) => networkGuard.inspect(request.url()));

  await page.goto("/");
  await page.getByRole("button", { name: "Quick sprint" }).click();
  await expect(page.getByRole("spinbutton", { name: "Focus minutes" })).toHaveValue(
    "15",
  );
  await page
    .getByRole("textbox", { name: "What are you focusing on?" })
    .fill("Standalone release");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: "Focus minutes" })).toBeDisabled();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.keyboard.press("s");
  await expect(page.getByRole("tab", { name: /Short break/u })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage.getItem("pomodoro-focus-timer:timer:v2"),
      ),
    )
    .not.toBeNull();
  networkGuard.assertNoExternalRequests();
});
