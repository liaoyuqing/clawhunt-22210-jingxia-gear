import { test, expect } from '@playwright/test';

test.describe('镜匣器材库 UI 冒烟：/gear、/shoots、详情、/orders', () => {
  test('/gear 旧页可用（18 件、类别筛选）', async ({ page }) => {
    await page.goto('/gear');
    await expect(page.getByRole('heading', { name: '器材总览' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(18);
    await page.getByRole('link', { name: '机身' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(6);
  });

  test('/orders 旧页可用（7 直属单、2 维修）', async ({ page }) => {
    await page.goto('/orders');
    await expect(page.getByRole('heading', { name: '直属单' })).toBeVisible();
    await expect(page.locator('table').first().locator('tbody tr')).toHaveCount(7);
  });

  test('/shoots 列表与筛选', async ({ page }) => {
    await page.goto('/shoots');
    await expect(page.getByRole('heading', { name: '拍摄通告' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(11);
    await page.goto('/shoots?category=三脚架');
    await expect(page.locator('tbody tr')).toHaveCount(4);
    await page.goto('/shoots?date=2027-01-08');
    await expect(page.locator('tbody tr')).toHaveCount(1);
  });

  test('详情页显示占用区间、齐套与缺件数，并有一键建草稿按钮', async ({ page }) => {
    await page.goto('/shoots/PK-001');
    await expect(page.getByRole('heading', { name: /PK-001/ })).toBeVisible();
    await expect(page.getByText('2027-01-07 → 2027-01-10')).toBeVisible();
    await expect(page.getByText('齐套', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '一键建预占草稿' })).toBeVisible();
  });

  test('缺件详情页显示缺件数', async ({ page }) => {
    await page.goto('/shoots/PK-005');
    await expect(page.getByText('缺件数 1')).toBeVisible();
  });
});
