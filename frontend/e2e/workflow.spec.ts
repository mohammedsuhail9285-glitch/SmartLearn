import { test, expect, Page } from "@playwright/test";
async function demo(page: Page, role: string) {
  await page.goto("/");
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Good to see you/ }),
  ).toBeVisible();
}
async function go(page: Page, path: string) {
  await page.goto("/" + path);
  await expect(page.locator("main")).toBeVisible();
}
test("complete browser journey with registration, verification, trainer review and PostgreSQL persistence", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByText("Create a learner account", { exact: true }).click();
  const registration = page.locator("details").filter({
    has: page.getByText("Create a learner account", { exact: true }),
  });
  const run = Date.now();
  const practicalTitle = `Browser workflow practical ${run}`;
  const email = `learner-${run}@example.test`;
  await registration
    .getByPlaceholder("Display name")
    .fill("Browser Journey Learner");
  await registration.getByPlaceholder("Email", { exact: true }).fill(email);
  await registration
    .getByPlaceholder("Password (10+ characters)")
    .fill("Browser-test-password-2026");
  await registration
    .getByRole("button", { name: "Register", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good to see you/ }),
  ).toBeVisible();
  await page
    .getByLabel("Target role")
    .selectOption({ label: "Statistical Officer" });
  await expect(
    page.getByRole("heading", { name: "Statistical Officer", exact: true }),
  ).toBeVisible();
  await go(page, "assessments");
  await page
    .getByRole("button", { name: "Start assessment", exact: true })
    .first()
    .click();
  const questions = page.locator("fieldset");
  await expect(questions).toHaveCount(3);
  await questions
    .nth(0)
    .getByText("An unchecked assumption", { exact: true })
    .click();
  await questions.nth(1).getByText("Validate inputs", { exact: true }).click();
  await questions
    .nth(1)
    .getByText("Document limitations", { exact: true })
    .click();
  await questions.nth(2).getByText("False", { exact: true }).click();
  await page
    .getByRole("button", { name: "Submit assessment", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Verified score: 66.67/ }),
  ).toBeVisible();
  await go(page, "twin");
  await expect(
    page.getByText("Python · 66.67%", { exact: true }),
  ).toBeVisible();
  await go(page, "courses");
  await page
    .getByRole("button", {
      name: "Open Python for Statistical Practice",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Enroll in course", exact: true })
    .click();
  await expect(page.getByText(/Enrolled · 0\/2/)).toBeVisible();
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .first()
    .click();
  await expect(page.getByText(/Enrolled · 1\/2/)).toBeVisible();
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await expect(page.getByText(/Enrolled · 2\/2/)).toBeVisible();
  const offlinePromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download offline study pack" })
    .click();
  expect((await offlinePromise).suggestedFilename()).toBe("study-pack.zip");
  await go(page, "practical");
  await page
    .getByLabel("Enrolled course")
    .selectOption({ label: "Python for Statistical Practice" });
  await page.getByLabel("Project title").fill(practicalTitle);
  await page
    .getByLabel("Practical report", { exact: true })
    .fill("Reproducible analysis with documented validation and limitations.");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText(practicalTitle, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await demo(page, "Trainer");
  await go(page, "trainer");
  const evaluation = page.locator("form").filter({
    has: page.getByRole("heading", { name: practicalTitle, exact: true }),
  });
  await expect(evaluation).toBeVisible();
  for (const input of await evaluation.locator("input[type=number]").all())
    await input.fill("25");
  await evaluation
    .getByLabel("Feedback", { exact: true })
    .fill("Meets the rubric criteria with reproducible outputs.");
  await evaluation
    .getByRole("button", { name: "Complete evaluation & verify evidence" })
    .click();
  await expect(evaluation).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Browser-test-password-2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Good to see you/ }),
  ).toBeVisible();
  await go(page, "twin");
  await expect(page.getByText("Python · 100%", { exact: true })).toBeVisible();
  const pdfPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Skill Passport", exact: true })
    .click();
  expect((await pdfPromise).suggestedFilename()).toBe("skill-passport.pdf");
  await go(page, "achievements");
  await page.getByRole("button", { name: "Check eligibility & issue" }).click();
  await expect(
    page.getByRole("button", { name: "Verify certificate" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Verify certificate" }).click();
  await expect(page.getByText(/Valid · Python/)).toBeVisible();
  await go(page, "simulator");
  await page.getByText("SQL for Statistical Practice", { exact: true }).click();
  await page.getByRole("button", { name: "Explore this path" }).click();
  await expect(page.getByText(/Illustrative \+10/)).toBeVisible();
  await go(page, "portfolio");
  await page.getByRole("button", { name: "Consent & publish" }).click();
  const link = page.getByRole("link", { name: "Open public portfolio" });
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  await page.getByRole("button", { name: "Revoke public access" }).click();
  await page.goto(href!);
  await expect(
    page.getByText("Portfolio is unavailable or sharing was revoked."),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("trainer PDF/text retrieval, citations, approval and enrollment restrictions", async ({
  page,
}) => {
  const tag = `citationrun${Date.now()}`;
  const filename = `browser-material-${tag}.txt`;
  await demo(page, "Trainer");
  await go(page, "trainer");
  await page.getByLabel("PDF or UTF-8 text · up to 5 MB").setInputFiles({
    name: filename,
    mimeType: "text/plain",
    buffer: Buffer.from(
      `Stratification partitions populations into meaningful distinct statistical groups. Sampling uncertainty requires transparent documentation and careful validation. ${tag}`,
    ),
  });
  await page
    .getByRole("button", { name: "Upload material", exact: true })
    .click();
  await expect(page.getByText(filename, { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Generate practice draft" })
    .last()
    .click();
  await expect(
    page.getByText("Source-grounded practice draft · draft"),
  ).toBeVisible();
  await page.getByText("Source-grounded practice draft · draft").click();
  await page.getByRole("button", { name: "Approve practice draft" }).click();
  await expect(
    page.getByText("Source-grounded practice draft · approved").last(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await demo(page, "Student");
  await go(page, "courses");
  await page
    .getByRole("button", {
      name: "Open Python for Statistical Practice",
      exact: true,
    })
    .click();
  const enroll = page.getByRole("button", {
    name: "Enroll in course",
    exact: true,
  });
  if (await enroll.isVisible()) await enroll.click();
  await go(page, "assistant");
  await page.getByLabel("Your question").fill("Explain stratification " + tag);
  await page.getByRole("button", { name: "Search my course sources" }).click();
  await expect(
    page.getByText(/Stratification partitions populations/).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: filename + " · page 1" }),
  ).toBeVisible();
});

test("demo navigation, adaptive assessment, translation and mobile layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page, "Student");
  await page.getByLabel("Language").selectOption("ta");
  await expect(page.locator("header")).toContainText("கண்ணோட்டம்");
  await page.getByLabel("Language").selectOption("en");
  await go(page, "assessments");
  await page
    .getByText("Adaptive practice & assessment", { exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Start adaptive session" })
    .first()
    .click();
  const adaptive = page.locator("details").filter({
    has: page.getByRole("button", { name: "Check answer & continue" }),
  });
  for (let i = 0; i < 3; i++) {
    await adaptive.locator("input").first().check();
    await adaptive
      .getByRole("button", { name: "Check answer & continue" })
      .click();
    if (i < 2)
      await expect(adaptive.locator("input").first()).not.toBeChecked();
  }
  await expect(
    page.getByRole("heading", { name: /Verified adaptive score/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("administrator and super administrator dashboard authorization", async ({
  page,
}) => {
  await demo(page, "Admin");
  await go(page, "admin");
  await expect(
    page.getByRole("heading", { name: "A clearer view of collective growth." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "User access management" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Audit trail" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await demo(page, "Super admin");
  await go(page, "admin");
  await expect(
    page.getByRole("heading", { name: "User access management" }),
  ).toBeVisible();
});

test("offline lesson storage, actual offline reading, and deletion", async ({
  page,
  context,
}) => {
  await demo(page, "Student");
  await go(page, "courses");
  await page
    .getByRole("button", {
      name: "Open Python for Statistical Practice",
      exact: true,
    })
    .click();
  const enroll = page.getByRole("button", {
    name: "Enroll in course",
    exact: true,
  });
  if (await enroll.isVisible()) await enroll.click();
  page.on("dialog", (d) => d.accept());
  const savedDialog = page.waitForEvent("dialog", {predicate: d => d.type() === "alert"});
  await page
    .getByRole("button", { name: "Save lessons on this device" })
    .click();
  await savedDialog;
  await page.goto("/offline");
  await expect(
    page.getByText("Python for Statistical Practice", { exact: true }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.goto("/offline");
  await expect(page.getByText("Offline · Local study only")).toBeVisible();
  await page.getByRole("button", { name: "Read", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Foundations", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete from device" }).click();
  await expect(
    page.getByText(/Save lessons from an enrolled course while online/),
  ).toBeVisible();
  await context.setOffline(false);
});

test("public pages, contact persistence and administrator role authoring", async ({
  page,
}) => {
  const contactMessage = `Please review local enquiry ${Date.now()}.`;
  await page.goto("/welcome");
  await expect(
    page.getByRole("heading", { name: "Your potential deserves proof." }),
  ).toBeVisible();
  await page.goto("/contact");
  await page.getByLabel("Name", { exact: true }).fill("Browser Contact");
  await page.getByLabel("Email", { exact: true }).fill("contact@example.test");
  await page
    .getByLabel("Message", { exact: true })
    .fill(contactMessage);
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Saved for local administrator review",
  );
  await demo(page, "Admin");
  await go(page, "admin");
  await expect(
    page.getByText(contactMessage,{exact:true}),
  ).toBeVisible();
  const form = page.locator("form").filter({
    has: page.getByRole("button", {
      name: "Create target role",
      exact: true,
    }),
  });
  await form.getByLabel("Role title").fill("Browser configured analyst");
  await form.getByLabel("Competency", { exact: true }).fill("Python");
  await form.getByLabel("Target / 100").fill("85");
  await form.getByLabel("Weight", { exact: true }).fill("2");
  await form.getByRole("button", { name: "Create target role" }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("educational sampling lab returns reproducible calculations without skill evidence", async ({
  page,
}) => {
  await demo(page, "Student");
  await go(page, "lab");
  await page.getByLabel("Sample size", { exact: true }).fill("30");
  await page.getByLabel("Simulation trials", { exact: true }).fill("200");
  await page.getByRole("button", { name: "Run sampling experiment" }).click();
  await expect(page.getByText(/Population mean:/)).toBeVisible();
  await expect(page.getByText(/Observed standard error:/)).toBeVisible();
  await expect(page.getByText(/Educational Monte Carlo lab/)).toBeVisible();
});
