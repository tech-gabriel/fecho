import { expect, test } from '@playwright/test';

test('mostra o caixa do mês, cadastra renda e reage a uma compra nova', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 9, 20, 10));
  await page.goto('/');
  const caixa = page.getByRole('region', { name: 'A pagar no mês' });
  await expect(caixa).toContainText('em 3 faturas e R$ 570,00 em 2 contas.');

  const renda = page.getByRole('main').getByRole('button', { name: /Renda/ });
  await expect(renda).toContainText('R$ 7.200,00');
  await renda.click();
  const dialog = page.getByRole('dialog', { name: 'Renda de Outubro' });
  await dialog.getByLabel('De onde vem').fill('Bônus');
  await dialog.getByLabel('Valor', { exact: true }).fill('800,00');
  await dialog.getByRole('radio', { name: 'Só neste mês' }).click();
  await dialog.getByRole('button', { name: 'Adicionar' }).click();
  await expect(dialog).toContainText('R$ 8.000,00');
  await page.keyboard.press('Escape');
  await expect(renda).toContainText('R$ 8.000,00');

  await page.keyboard.press('Control+n');
  const nova = page.getByRole('dialog', { name: 'Nova compra' });
  await nova.getByLabel('Valor').fill('100,00');
  await nova.getByLabel('Descrição').fill('Livro');
  await nova.getByLabel('Descrição').press('Enter');
  await expect(nova).toBeHidden();
  await expect(page.getByRole('main').getByRole('link', { name: /Meus gastos/ })).toContainText(
    'da renda',
  );
});

test('reflete um depósito confirmado em A receber sem alterar o total dos boletos e faturas', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 9, 20, 10));
  await page.goto('/');
  const caixa = page.getByRole('region', { name: 'A pagar no mês' });
  const falta = caixa
    .getByText('Quanto falta separar', { exact: true })
    .locator('..')
    .locator('dd');
  const reembolso = caixa
    .getByText('Reembolsos que cobrem este saldo', { exact: true })
    .locator('..')
    .locator('dd');
  const total = caixa.locator('p').filter({ hasText: /em 3 faturas/ });
  await expect(falta).toBeVisible();
  const antes = await total.innerText();
  await expect(reembolso).toHaveText(/R\$\s108,25/);

  await page.getByRole('link', { name: /A receber acumulado/ }).click();
  await page.getByRole('option', { name: /Ana/ }).click();
  await page.getByRole('button', { name: 'Registrar em Cartão Roxo · 05/11/2026' }).click();
  const deposito = page.getByRole('dialog', { name: 'Registrar depósito' });
  await deposito.getByLabel('Quanto Ana depositou?').fill('30,00');
  await deposito.getByRole('button', { name: 'Confirmar depósito' }).click();
  await expect(page.getByText('Depositou R$ 30,00')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(total).toHaveText(antes);
  await expect(reembolso).toHaveText(/R\$\s138,25/);
});
