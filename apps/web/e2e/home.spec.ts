import { expect, test } from '@playwright/test';

test.describe('storefront smoke', () => {
  test('renders the home page with catalog filters', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Produtos para o dia a dia' })).toBeVisible();
    await expect(page.getByLabel('Busca')).toBeVisible();
    await expect(page.getByLabel('Categoria')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Varejão', exact: true })).toBeVisible();
  });

  test('renders the empty cart page', async ({ page }) => {
    await page.goto('/cart');

    await expect(page.getByRole('heading', { name: 'Carrinho' })).toBeVisible();
    await expect(page.getByText('Seu carrinho está vazio')).toBeVisible();
  });
});
