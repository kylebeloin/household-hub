import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";

const test = base.extend<{ listPath: string }>({
  // A fresh, empty open list; deleted after the test.
  listPath: async ({ page }, use) => {
    await signIn(page);
    const me = (await (await page.request.get("/api/auth/me")).json()) as {
      householdId: string;
    };
    const created = await page.request.post("/api/grocery-lists", {
      headers: { "x-household-id": me.householdId },
      data: { name: `Quick add ${randomUUID()}` },
    });
    expect(created.status()).toBe(201);
    const { id } = (await created.json()) as { id: string };
    await use(`/groceries/${id}`);
    const cleanup = await page.request.delete(`/api/grocery-lists/${id}`);
    expect([204, 404]).toContain(cleanup.status());
  },
});

test.use({ viewport: { width: 390, height: 740 }, hasTouch: true });

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("adds items one after another without leaving the item field", async ({
  page,
  listPath,
}) => {
  // Long enough to scroll, so the add field is docked rather than at the list's end.
  for (let index = 1; index <= 12; index++) {
    const item = await page.request.post(
      `/api${listPath.replace("/groceries", "/grocery-lists")}/items`,
      {
        data: { name: `Staple ${String(index).padStart(2, "0")}` },
      },
    );
    expect(item.status()).toBe(201);
  }
  await page.goto(listPath);
  const field = page.getByRole("textbox", { name: "Item", exact: true });
  const names = ["Apples", "Bread", "Cheese", "Dates", "Eggs"];

  await field.click();
  for (const name of names) {
    await field.fill(name);
    await field.press("Enter");
    await expect(
      page.getByRole("checkbox", { name, exact: true }),
    ).toBeVisible();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("");
  }
  await expect(page.getByText("0 of 17 checked")).toBeVisible();

  // The dock sits above the tab bar, and the newest row is highlighted.
  const dock = await field.boundingBox();
  const tabs = await page
    .getByRole("navigation", { name: "Main navigation" })
    .boundingBox();
  expect(dock!.y + dock!.height).toBeLessThanOrEqual(tabs!.y);
  expect(tabs!.y - (dock!.y + dock!.height)).toBeLessThan(32);
  const newest = page.getByRole("listitem").filter({
    has: page.getByRole("checkbox", { name: "Eggs", exact: true }),
  });
  await expect(newest).toHaveCSS("animation-name", /added/);

  // A double tap on Add saves the item once.
  await field.fill("Figs");
  await page.getByRole("button", { name: "Add item" }).dblclick();
  await expect(page.getByText("0 of 18 checked")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Figs" })).toHaveCount(1);
  await expect(field).toBeFocused();

  // Quantity and category stay tucked away until asked for, and the category is kept.
  await page.getByRole("button", { name: "Quantity and category" }).click();
  await page.getByRole("combobox", { name: "Category" }).fill("Dairy");
  await page.getByRole("textbox", { name: "Quantity" }).fill("2 L");
  await field.fill("Milk");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: "Dairy" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Category" })).toHaveValue(
    "Dairy",
  );
  await expect(page.getByRole("textbox", { name: "Quantity" })).toHaveValue("");
});

test("removing a grocery item asks first, and its name opens it", async ({
  page,
  listPath,
}) => {
  await page.goto(listPath);
  const field = page.getByRole("textbox", { name: "Item", exact: true });
  await field.fill("Oat milk");
  await field.press("Enter");
  const checkbox = page.getByRole("checkbox", { name: "Oat milk" });
  await expect(checkbox).toBeVisible();

  await page.getByRole("button", { name: "Oat milk", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit item" });
  await expect(edit).toBeVisible();
  await edit.getByRole("button", { name: "Close" }).click();
  await expect(checkbox).not.toBeChecked();

  const remove = async () => {
    await page
      .getByRole("button", { name: "More actions for Oat milk" })
      .click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    return page.getByRole("dialog", { name: "Remove this item?" });
  };
  let confirm = await remove();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(checkbox).toBeVisible();

  confirm = await remove();
  await confirm.getByRole("button", { name: "Remove item" }).click();
  await expect(checkbox).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("This list is empty.")).toBeVisible();
});
