import { expect, test } from '@playwright/test'
import { HIJAIYYAH_GLYPHS } from '../src/content/glyphs/hijaiyyah'
import { LATIN_UPPER_GLYPHS } from '../src/content/glyphs/latin-upper'
import { prepareGlyph } from '../src/games/engines/tracing/tracing'

for (const game of ['menulis-huruf', 'tebalkan-hijaiyyah']) {
  test(`${game}: shows a stroke example without completing the round`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/game/${game}/play?level=mudah&players=1&lang=id&seed=7`)
    const board = page.locator('[data-glyph-id]')
    const canvas = board.locator('canvas')
    const demo = page.getByRole('button', { name: 'Contoh goresan' })
    const reset = page.getByRole('button', { name: 'Ulangi', exact: true })
    await expect(canvas).toBeVisible()
    await expect(demo).toBeVisible()
    await expect(page.locator('[role="img"][aria-label*="Ronde"] svg').first()).toBeAttached()
    // Example stroke shows automatically at the start.
    await expect(demo).toHaveAttribute('aria-pressed', 'true')
    await reset.click()
    await expect(demo).toHaveAttribute('aria-pressed', 'false')

    const bitmap = () =>
      canvas.evaluate(async (el: HTMLCanvasElement) => {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve())
        )
        return el.toDataURL()
      })
    const initial = await bitmap()
    if (test.info().project.use.hasTouch) {
      await demo.tap()
    } else {
      await demo.focus()
      await page.keyboard.press('Enter')
    }
    await expect(demo).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(bitmap).not.toBe(initial)
    await expect(board).toHaveAttribute('data-done', 'false')
    await reset.click()
    await expect(demo).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(bitmap).toBe(initial)

    const boardBox = (await canvas.boundingBox())!
    for (const button of [demo, reset]) {
      const rect = (await button.boundingBox())!
      expect(rect.y).toBeGreaterThan(boardBox.y + boardBox.height)
      expect(rect.width).toBeGreaterThanOrEqual(44)
    }
  })

  test(`${game}: traces the letter in order after a demo`, async ({
    page,
    browserName,
  }) => {
    const touch = test.info().project.use.hasTouch
    test.skip(
      touch && browserName !== 'chromium',
      'Native touch path uses Chromium CDP'
    )
    await page.goto(`/game/${game}/play?level=sedang&players=1&lang=id&seed=7`)
    const board = page.locator('[data-glyph-id]')
    const canvas = board.locator('canvas')
    const demo = page.getByRole('button', { name: 'Contoh goresan' })
    // The example stroke starts by itself and ends by itself.
    await expect(demo).toHaveAttribute('aria-pressed', 'true')
    await expect(demo).toHaveAttribute('aria-pressed', 'false', {
      timeout: 8000,
    })
    await expect(board).toHaveAttribute('data-done', 'false')
    await canvas.scrollIntoViewIfNeeded()

    const id = (await board.getAttribute('data-glyph-id'))!
    const glyph =
      game === 'menulis-huruf'
        ? LATIN_UPPER_GLYPHS[id]
        : HIJAIYYAH_GLYPHS[id as keyof typeof HIJAIYYAH_GLYPHS]
    const box = (await canvas.boundingBox())!
    const cdp = touch ? await page.context().newCDPSession(page) : null
    for (const { samples } of prepareGlyph(glyph).strokes) {
      for (
        let i = 0;
        i < samples.length;
        i = Math.min(i + 6, samples.length - 1)
      ) {
        const x = box.x + (box.width * samples[i].x) / 100
        const y = box.y + (box.height * samples[i].y) / 100
        if (cdp) {
          await cdp.send('Input.dispatchTouchEvent', {
            type: i === 0 ? 'touchStart' : 'touchMove',
            touchPoints: [{ x, y }],
          })
        } else {
          await page.mouse.move(x, y)
          if (i === 0) await page.mouse.down()
        }
        if (i === samples.length - 1) break
      }
      if (cdp)
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      else await page.mouse.up()
    }
    await expect(board).toHaveAttribute('data-done', 'true', { timeout: 500 })
  })
}
