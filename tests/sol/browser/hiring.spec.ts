import { expect, test } from '@playwright/test';

test('closed intern roles stay out of reach while the page points to the team and LinkedIn', async ({ page }) => {
  await page.goto('/hiring');
  await expect(page.getByRole('heading', { name: 'Intern Applications Are Closed', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Open Intern Application/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Course Developer/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Meet Our Interns', exact: true })).toHaveAttribute('href', '/team');
  await expect(page.getByRole('link', { name: /Follow Us on LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/company/ignitefindyourfire');
});
