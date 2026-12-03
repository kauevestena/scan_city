import { expect, test, type Page } from '@playwright/test';

const PHRASE = 'i want to debug';
const title = 'Modo de depuração';

async function openDebug(page: Page) {
  await expect(page.getByTestId('screen-transition')).toBeVisible();
  await page.keyboard.type(PHRASE);
  const panel = page.getByRole('dialog', { name: title });
  await expect(panel).toBeVisible();
  return panel;
}

test('só a frase literal digitada abre o painel, inclusive por cima da introdução', async ({
  page,
}) => {
  await page.goto('/');
  const intro = page.getByRole('dialog', { name: 'Uma carta na mesa' });
  await expect(intro).toBeVisible();
  const hidden = page.getByTestId('game-debug-panel');
  await expect(hidden).toHaveCount(0);

  await page.keyboard.press('F9');
  await page.keyboard.insertText(PHRASE);
  await expect(hidden).toHaveCount(0);

  await page.keyboard.type('i want to debu');
  await expect(hidden).toHaveCount(0);
  await page.keyboard.press('g');
  await expect(hidden.getByRole('heading', { name: 'Como usar' })).toBeVisible();
  await expect(hidden.getByRole('textbox', { name: 'Novo saldo (R$)' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(hidden).toHaveCount(0);
  await expect(intro).toBeVisible();

  await page.keyboard.type('I want to debug');
  await page.keyboard.type('iwanttodebug');
  await page.keyboard.type('i  want to debug');
  await expect(hidden).toHaveCount(0);
  await openDebug(page);
});

test('o painel salva o saldo exato e mantém a pausa anterior ao fechar', async ({ page }) => {
  await page.goto('/');
  const panel = await openDebug(page);
  await panel.getByRole('combobox', { name: 'Marco da campanha' }).selectOption('OFFICE');
  await panel.getByRole('button', { name: 'Ir para o marco' }).click();
  await page.keyboard.press('Escape');
  const pause = page.getByRole('dialog', { name: 'Jogo pausado' });
  await expect(pause).toBeVisible();

  await openDebug(page);
  const cash = panel.getByRole('textbox', { name: 'Novo saldo (R$)' });
  await cash.fill('-1');
  await cash.press('Enter');
  await expect(cash).toHaveAttribute('aria-invalid', 'true');
  await cash.fill('4321,09');
  await cash.press('Enter');
  await expect(panel.getByRole('status')).toHaveText('Saldo atualizado.');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(pause).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('top-bar')).toContainText('4.321,09');
});

test('salta entre etapas, pula a esteira e abre o final sem jogar a campanha', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  let panel = await openDebug(page);
  await panel.getByRole('combobox', { name: 'Contrato', exact: true }).selectOption('R11');
  await panel.getByRole('combobox', { name: 'Etapa' }).selectOption('FIELD_SETUP');
  await panel.getByRole('button', { name: 'Ir para a etapa' }).click();
  await expect(page.getByTestId('field-setup-screen')).toBeVisible();
  await expect(page.getByTestId('field-contract')).not.toHaveText('Sítio do Avô');

  panel = await openDebug(page);
  await expect(panel.getByRole('combobox', { name: 'Contrato', exact: true })).toHaveValue('R11');
  await panel.getByRole('combobox', { name: 'Etapa' }).selectOption('SURVEY_FLIGHT');
  await panel.getByRole('button', { name: 'Ir para a etapa' }).click();
  await expect(page.getByTestId('flight-canvas')).toBeVisible();

  panel = await openDebug(page);
  await panel.getByRole('combobox', { name: 'Contrato', exact: true }).selectOption('C00');
  await panel.getByRole('combobox', { name: 'Etapa' }).selectOption('PROCESSING_RESULTS');
  await panel.getByRole('button', { name: 'Ir para a etapa' }).click();
  await expect(page.getByTestId('pipeline')).toBeVisible();
  panel = await openDebug(page);
  await panel.getByRole('combobox', { name: 'Etapa' }).selectOption('REPORT');
  await panel.getByRole('button', { name: 'Ir para a etapa' }).click();
  await expect(page.getByTestId('report-status')).toHaveText('APROVADO', { timeout: 4000 });
  await expect(page.getByTestId('pipeline')).toHaveCount(0);

  panel = await openDebug(page);
  await panel.getByRole('combobox', { name: 'Marco da campanha' }).selectOption('FINALE');
  await panel.getByRole('button', { name: 'Ir para o marco' }).click();
  await expect(page.getByRole('dialog', { name: 'Museu da Terra' })).toBeVisible();

  panel = await openDebug(page);
  await panel.getByRole('combobox', { name: 'Marco da campanha' }).selectOption('ALL_CONTRACTS');
  await panel.getByRole('button', { name: 'Ir para o marco' }).click();
  await expect(page.getByRole('dialog', { name: 'Museu da Terra' })).toHaveCount(0);
  const save = await page.evaluate(() => localStorage.getItem('scan-city-save'));
  expect(save).toContain('"contractsCompleted":18');
  expect(save).toContain('"finaleSeen":true');
  expect(errors).toEqual([]);
});
