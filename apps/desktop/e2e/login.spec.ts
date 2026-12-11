import { expect, test } from '@playwright/test';

test.describe('back-office smoke', () => {
  test('renders the staff login form', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Entre com sua conta de funcionário' })
    ).toBeVisible();
    await expect(page.getByLabel('E-mail')).toBeVisible();
    await expect(page.getByLabel('Senha')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  });

  test('validates credentials before calling the API', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('E-mail').fill('not-an-email');
    await page.getByLabel('Senha').fill('short');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText('Informe um e-mail válido.')).toBeVisible();
  });

  test('signs a staff user in and shows the dashboard', async ({ page }) => {
    const email = process.env.E2E_STAFF_EMAIL;
    const password = process.env.E2E_STAFF_PASSWORD;

    test.skip(!email || !password, 'E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD are required');

    await page.goto('/');
    await page.getByLabel('E-mail').fill(email!);
    await page.getByLabel('Senha').fill(password!);
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByRole('heading', { name: /Olá,/ })).toBeVisible();
    await expect(page.getByText('Sessão atual')).toBeVisible();
    await expect(page.getByText('Visão geral da operação')).toBeVisible();
  });
});
