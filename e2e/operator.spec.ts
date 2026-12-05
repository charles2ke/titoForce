import { expect, test } from '@playwright/test';
import { OPERATOR } from './fakes.ts';
import { snap } from './helpers.ts';

test('an operator creates, suspends, resumes and deletes an organization in the operator console', async ({ page, context, request }) => {
  test.setTimeout(90_000);
  const stamp = Date.now() % 1_000_000;
  const name = `Northwind ${stamp}`;
  const slug = `northwind-${stamp}`;
  const adminEmail = `nadia-${stamp}@northwind.example`;
  const orgLogin = (password: string) => request.post('/api/auth/login', { data: { email: adminEmail, password, organization: slug } });
  const signInButton = page.getByRole('button', { name: 'Sign in', exact: true });

  try {
    await page.goto('/operator');
    await expect(page.getByRole('heading', { name: 'Operator console' })).toBeVisible();
    await expect(page.getByText('npm run orgs -- operators add')).toBeVisible();
    await page.getByLabel('Email').fill(OPERATOR.email);
    await page.getByLabel('Password').fill(OPERATOR.password);
    await snap(page, '65-operator-sign-in');
    await signInButton.click();

    await expect(page.getByText(`Signed in as ${OPERATOR.name}`)).toBeVisible();
    // The default organization can't be suspended or deleted, so it has no menu.
    const defaultRow = page.getByRole('row').filter({ has: page.getByText('Default', { exact: true }) });
    await expect(defaultRow).toHaveCount(1);
    await expect(defaultRow.getByRole('button', { name: /^More actions/ })).toHaveCount(0);
    await expect(defaultRow.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/?org=default');

    await page.getByRole('button', { name: 'New organization' }).click();
    const dialog = page.getByRole('dialog', { name: 'New organization' });
    await dialog.getByLabel('Organization name').fill(name);
    await expect(dialog.getByLabel('Organization ID')).toHaveValue(slug);
    await dialog.getByLabel('Name', { exact: true }).fill('Nadia Petrova');
    await dialog.getByLabel('Email').fill(adminEmail);
    await snap(page, '66-operator-new-organization');
    await dialog.getByRole('button', { name: 'Create organization' }).click();

    // The password was generated and is shown once, so Escape doesn't close the dialog.
    const ready = page.getByRole('dialog', { name: `${name} is ready` });
    await expect(ready).toBeVisible({ timeout: 30_000 });
    await expect(ready.getByRole('textbox', { name: 'Sign-in address' })).toHaveValue(`${new URL(page.url()).origin}/org/${slug}`);
    const password = await ready.getByRole('textbox', { name: 'Password' }).inputValue();
    expect(password).toMatch(/^[\w-]{16}$/);
    await expect(ready.getByText('Copy the password now. It is not shown again.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ready).toBeVisible();
    await snap(page, '67-operator-organization-ready');
    await ready.getByRole('button', { name: 'Done' }).click();
    await expect(ready).toBeHidden();
    const signedIn = await orgLogin(password);
    expect(signedIn.status()).toBe(200);
    expect(await signedIn.json()).toMatchObject({ organization: { slug, name }, user: { name: 'Nadia Petrova' } });

    const row = page.getByRole('row').filter({ hasText: slug });
    await expect(row.getByText('Active')).toBeVisible();
    await expect(row.getByRole('link', { name: 'Open' })).toHaveAttribute('href', `/?org=${slug}`);
    await page.mouse.move(0, 0);
    await snap(page, '68-operator-console');

    const menu = row.getByRole('button', { name: `More actions for ${name}` });
    await menu.click();
    await page.getByRole('button', { name: 'Suspend', exact: true }).click();
    await page.getByRole('dialog', { name: `Suspend ${name}?` }).getByRole('button', { name: 'Suspend' }).click();
    await expect(page.getByText(`${name} is suspended`)).toBeVisible();
    await expect(row.getByText('Suspended')).toBeVisible();
    await expect(row.getByRole('button', { name: 'Open' })).toBeDisabled();
    expect((await orgLogin(password)).status()).toBe(403);

    await menu.click();
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(page.getByText(`${name} is active again`)).toBeVisible();
    await expect(row.getByText('Active')).toBeVisible();
    expect((await orgLogin(password)).status()).toBe(200);

    // When the operator's session ends, the console asks them to sign in again and deletes nothing.
    await context.clearCookies();
    await menu.click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    let confirmDelete = page.getByRole('dialog', { name: `Delete ${name}?` });
    await confirmDelete.getByLabel(`Type ${slug} to confirm`).fill(slug);
    await confirmDelete.getByRole('button', { name: 'Delete organization' }).click();
    await expect(signInButton).toBeVisible();
    await page.getByLabel('Email').fill(OPERATOR.email);
    await page.getByLabel('Password').fill('not-the-password');
    await signInButton.click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await page.getByLabel('Password').fill(OPERATOR.password);
    await signInButton.click();

    await expect(row.getByText('Active')).toBeVisible();
    await menu.click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    confirmDelete = page.getByRole('dialog', { name: `Delete ${name}?` });
    const deleteButton = confirmDelete.getByRole('button', { name: 'Delete organization' });
    await expect(deleteButton).toBeDisabled();
    await confirmDelete.getByLabel(`Type ${slug} to confirm`).fill(slug);
    await deleteButton.click();
    await expect(page.getByText(`${name} was deleted`)).toBeVisible();
    await expect(row).toHaveCount(0);
    expect((await orgLogin(password)).status()).toBe(404);

    const signOut = page.getByRole('button', { name: 'Sign out' });
    await page.route('**/api/operator/logout', (route) => route.fulfill({ status: 500, body: 'Server error' }));
    await signOut.click();
    await expect(signOut).toBeEnabled();
    await expect(page.getByText(`Signed in as ${OPERATOR.name}`)).toBeVisible();
    expect((await page.request.get('/api/operator/session')).status()).toBe(200);
    await page.unroute('**/api/operator/logout');
    await page.route('**/api/operator/logout', (route) => route.abort());
    await signOut.click();
    await expect(signOut).toBeEnabled();
    await expect(page.getByText(`Signed in as ${OPERATOR.name}`)).toBeVisible();
    await page.unroute('**/api/operator/logout');
    await signOut.click();
    await expect(signInButton).toBeVisible();
    expect((await page.request.get('/api/operator/session')).status()).toBe(401);
  } finally {
    // Leaves no organization behind for the specs that follow, whatever failed.
    const signIn = await request.post('/api/operator/login', { data: { email: OPERATOR.email, password: OPERATOR.password } });
    if (signIn.ok()) {
      const { organizations } = (await (await request.get('/api/operator/organizations')).json()) as { organizations: { id: string; slug: string }[] };
      const org = organizations.find((o) => o.slug === slug);
      if (org) await request.delete(`/api/operator/organizations/${org.id}`);
      await request.post('/api/operator/logout', { data: {} });
    }
  }
});

test('opens the default organization on the base domain despite a remembered organization', async ({ page }) => {
  await page.route('**/api/operator/organizations', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, baseDomain: '127.0.0.1' } });
  });
  await page.goto('/operator');
  await page.getByLabel('Email').fill(OPERATOR.email);
  await page.getByLabel('Password').fill(OPERATOR.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const defaultRow = page.getByRole('row').filter({ has: page.getByText('Default', { exact: true }) });
  const link = defaultRow.getByRole('link', { name: 'Open' });
  await expect(link).toHaveAttribute('href', `${new URL(page.url()).origin}/?org=default`);
  await page.evaluate(() => {
    localStorage.setItem('tf.org', 'another-org');
    sessionStorage.setItem('tf.org', 'another-org');
  });
  const popupPromise = page.waitForEvent('popup');
  await link.click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  await expect.poll(() => popup.evaluate(() => sessionStorage.getItem('tf.org'))).toBe('default');
  await popup.close();
  await page.getByRole('button', { name: 'Sign out' }).click();
});
