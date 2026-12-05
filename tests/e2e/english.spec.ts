import { expect, test, type Page } from '@playwright/test';

/**
 * Bilíngue (pt-BR e en): o idioma automático segue o navegador, a configuração salva vence, e a
 * troca pelo menu de pausa recarrega a página sem perder o progresso. O texto de conteúdo
 * (contratos, hotspots do escritório) ainda é só pt-BR, por isso estes testes ficam na interface.
 */

const settings = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('scan-city-settings') ?? '{}') as Record<string, unknown>,
  );

async function openSettings(page: Page, pauseTitle: string, settingsName: string) {
  await expect(page.getByTestId('office-screen')).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('dialog', { name: pauseTitle })
    .getByRole('button', { name: settingsName })
    .click();
  return page.getByRole('dialog', { name: settingsName });
}

test.describe('navegador em inglês', () => {
  test.use({ locale: 'en-US' });

  test('o idioma automático abre em inglês: título, lang e menu de pausa', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/?debug=1&skipIntro=1&money=4242');
    await expect(page.getByTestId('office-screen')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('top-bar')).toContainText('Reputation');

    await page.keyboard.press('Escape');
    const menu = page.getByRole('dialog', { name: 'Game paused' });
    for (const name of ['Resume', 'Settings', 'Controls', 'Save now', 'New game']) {
      await expect(menu.getByRole('button', { name })).toBeVisible();
    }
    await expect(menu.getByRole('button', { name: 'Continuar' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('trocar para português pelas configurações recarrega e persiste', async ({ page }) => {
    await page.goto('/?debug=1&skipIntro=1');
    const panel = await openSettings(page, 'Game paused', 'Settings');
    await expect(panel.getByTestId('setting-language-auto')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await Promise.all([
      page.waitForEvent('load'),
      panel.getByTestId('setting-language-pt-BR').click(),
    ]);
    await expect(page.getByTestId('office-screen')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect.poll(() => settings(page)).toMatchObject({ language: 'pt-BR' });

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Jogo pausado' })).toBeVisible();
  });
});

test.describe('navegador em português', () => {
  test.use({ locale: 'pt-BR' });

  test('trocar para inglês mantém o dinheiro do save e volta ao automático', async ({ page }) => {
    await page.goto('/?debug=1&skipIntro=1&money=4242');
    const panel = await openSettings(page, 'Jogo pausado', 'Configurações');
    await Promise.all([
      page.waitForEvent('load'),
      panel.getByTestId('setting-language-en').click(),
    ]);
    await expect(page.getByTestId('office-screen')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('top-bar')).toContainText('4,242');

    const again = await openSettings(page, 'Game paused', 'Settings');
    await expect(again.getByTestId('setting-language-en')).toHaveAttribute('aria-pressed', 'true');
    await Promise.all([
      page.waitForEvent('load'),
      again.getByTestId('setting-language-auto').click(),
    ]);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
});
