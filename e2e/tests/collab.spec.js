import { expect, test } from "@playwright/test";

async function registerAndOnboard(page, { name, email, workspaceName }) {
  await page.goto("/register");
  await page.locator("#register-name").fill(name);
  await page.locator("#register-email").fill(email);
  await page.locator("#register-password").fill("Password1234!");
  await page.locator("#register-confirm-password").fill("Password1234!");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(
    page.getByRole("heading", { name: "Name your workspace" })
  ).toBeVisible();
  await page.locator("#onboarding-workspace-name").fill(workspaceName);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByRole("heading", { name: "Boards" })).toBeVisible();
}

test.describe("Real-Time Multi-User Collaboration", () => {
  test("syncs card creation, column moves, comments, and mention alerts live across two browsers", async ({
    browser,
  }) => {
    const stamp = Date.now();
    const aliceEmail = `alice.e2e.${stamp}@example.com`;
    const bobEmail = `bob.e2e.${stamp}@example.com`;

    const aliceCtx = await browser.newContext();
    const bobCtx = await browser.newContext();
    const alicePage = await aliceCtx.newPage();
    const bobPage = await bobCtx.newPage();

    try {
      // 1. Register both users
      await registerAndOnboard(bobPage, {
        name: "Bob",
        email: bobEmail,
        workspaceName: "Bob Personal",
      });

      await registerAndOnboard(alicePage, {
        name: "Alice",
        email: aliceEmail,
        workspaceName: "E2E Sync Team",
      });

      // 2. Alice creates a Sprint board
      await alicePage.getByRole("button", { name: "Create board" }).click();
      const newBoardDialog = alicePage.getByRole("dialog", { name: "New board" });
      await newBoardDialog.locator("#new-board-name").fill("E2E Release");
      await newBoardDialog.getByRole("button", { name: /Create board/i }).click();
      await expect(
        alicePage.getByRole("heading", { name: "E2E Release" })
      ).toBeVisible();

      // 3. Alice invites Bob as Editor -> Bob receives real-time Inbox notification
      await alicePage.getByRole("button", { name: "Invite" }).click();
      await alicePage.locator("#invite-email").fill(bobEmail);
      await alicePage.getByRole("button", { name: "Send invitation" }).click();

      const bobInboxBell = bobPage.getByRole("button", {
        name: /Inbox \(1 unread\)/i,
      });
      await expect(bobInboxBell).toBeVisible();
      await bobInboxBell.click();
      await bobPage.getByText("E2E Sync Team").first().click();

      // Bob switches into E2E Sync Team and opens E2E Release board
      await bobPage.getByRole("link", { name: /E2E Release/i }).first().click();
      await expect(
        bobPage.getByRole("heading", { name: "E2E Release" })
      ).toBeVisible();

      // 4. Alice creates a card in Backlog -> Bob sees it appear live
      const aliceBacklog = alicePage.locator('section[aria-label="Backlog"]');
      await aliceBacklog.getByRole("button", { name: "Add a card" }).click();
      await aliceBacklog.getByPlaceholder("Card title").fill("Sync E2E Card");
      await aliceBacklog.getByRole("button", { name: "Add card" }).click();

      const bobBacklog = bobPage.locator('section[aria-label="Backlog"]');
      await expect(bobBacklog.getByText("Sync E2E Card")).toBeVisible();

      // 5. Alice opens card modal and moves it to In progress -> Bob sees it move live
      await aliceBacklog.getByText("Sync E2E Card").click();
      const aliceModal = alicePage.getByRole("dialog", { name: "Sync E2E Card" });
      await aliceModal.getByRole("button", { name: "Backlog" }).click();
      await aliceModal.getByRole("button", { name: "In progress" }).click();
      await aliceModal.getByLabel("Close card modal").click();

      const bobInProgress = bobPage.locator('section[aria-label="In progress"]');
      await expect(bobInProgress.getByText("Sync E2E Card")).toBeVisible();

      // 6. Bob comments and @mentions Alice -> Alice gets unread Inbox alert
      await bobInProgress.getByText("Sync E2E Card").click();
      const bobModal = bobPage.getByRole("dialog", { name: "Sync E2E Card" });
      await bobModal.getByLabel("Comment input").fill("Ready to ship @Alice");
      await bobModal.getByRole("button", { name: "Send" }).click();
      await expect(bobModal.getByText("Ready to ship")).toBeVisible();
      await bobModal.getByLabel("Close card modal").click();

      await expect(
        alicePage.getByRole("button", { name: /Inbox \(1 unread\)/i })
      ).toBeVisible();
    } finally {
      await aliceCtx.close();
      await bobCtx.close();
    }
  });
});
