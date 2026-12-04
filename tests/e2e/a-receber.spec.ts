import { expect, test } from '@playwright/test';

test('cobra a Ana, registra um depósito parcial e desfaz', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.setFixedTime(new Date(2026, 9, 20, 10));
  await page.goto('/#/faturas');

  await page
    .getByRole('status')
    .filter({ hasText: 'de Ana' })
    .getByRole('link', { name: 'Ver em A receber' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'A receber' })).toBeVisible();
  const ana = page.getByRole('listbox', { name: 'Pessoas' }).getByRole('option', { name: /Ana/ });
  await expect(ana).toHaveAttribute('aria-selected', 'true');
  await expect(ana).toContainText(/R\$\s320,00/);

  await page.getByRole('button', { name: 'Copiar cobrança' }).click();
  await expect(page.getByRole('button', { name: 'Copiado' })).toBeVisible();
  expect(await page.evaluate('navigator.clipboard.readText()')).toContain('Oi, Ana!');
  await expect(page.getByText(/^Cobrança copiada ·/)).toBeVisible();

  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
  await page.getByLabel('Quanto Ana depositou?').fill('50,00');
  await expect(page.getByText('Continua em aberto')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar depósito' }).click();
  await expect(ana).toContainText(/R\$\s270,00/);

  await page
    .getByRole('listitem')
    .filter({ hasText: 'Depósito de R$' })
    .getByRole('button', { name: 'Desfazer' })
    .click();
  await expect(ana).toContainText(/R\$\s320,00/);
});

test('separa faturas por vencimento e desfaz um depósito dividido sem apagar o anterior', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 10, 3, 10));
  await page.goto('/#/receber');
  const ana = page.getByRole('option', { name: /Ana/ });
  await ana.click();
  await expect(ana).toHaveText(/R\$\s442,95/);

  const fatura = (cartao: string, vencimento: string) =>
    page.locator('summary').filter({ hasText: cartao }).filter({ hasText: vencimento });
  const novembro = fatura('Cartão Roxo', '05/11/2026');
  const dezembro = fatura('Cartão Roxo', '05/12/2026');
  const azul = fatura('Cartão Azul', '10/11/2026');

  await page.getByRole('button', { name: 'Registrar em Cartão Roxo · 05/11/2026' }).click();
  let formulario = page.getByRole('dialog');
  await formulario.getByLabel('Quanto Ana depositou?').fill('30,00');
  await formulario.getByRole('button', { name: 'Confirmar depósito' }).click();
  await expect(novembro).toContainText(/FaltaR\$\s290,00/);
  await expect(dezembro).toContainText(/FaltaR\$\s108,25/);
  await expect(azul).toContainText(/FaltaR\$\s14,70/);

  await page.getByRole('button', { name: 'Registrar depósito', exact: true }).click();
  formulario = page.getByRole('dialog');
  await formulario.getByLabel('Quanto Ana depositou?').fill('150,00');
  await formulario.getByLabel('Abater em Cartão Azul · 10/11/2026').fill('14,70');
  await formulario.getByRole('button', { name: 'Confirmar depósito' }).click();
  await expect(ana).toHaveText(/R\$\s262,95/);
  await expect(novembro).toContainText(/FaltaR\$\s154,70/);
  await expect(dezembro).toContainText(/FaltaR\$\s108,25/);
  await expect(azul).toContainText('Quitado');

  const historico = page.getByRole('region', { name: 'Histórico' });
  const dividido = historico
    .getByRole('listitem')
    .filter({ hasText: 'Depositou R$ 150,00' })
    .first();
  await expect(dividido).toContainText('Cartão Roxo · vence em 05/11/2026 · R$ 135,30');
  await expect(dividido).toContainText('Cartão Azul · vence em 10/11/2026 · R$ 14,70');
  await page
    .getByRole('listitem')
    .filter({ hasText: 'Depósito de R$ 150,00 registrado' })
    .getByRole('button', { name: 'Desfazer' })
    .click();

  await expect(novembro).toContainText(/FaltaR\$\s290,00/);
  await expect(azul).toContainText(/FaltaR\$\s14,70/);
  await expect(ana).toHaveText(/R\$\s412,95/);
  await expect(historico.getByText('Depositou R$ 30,00')).toBeVisible();
});
