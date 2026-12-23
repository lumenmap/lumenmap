# Keyboard navigation

Press Tab on the dashboard to reveal the fixed skip link. Enter focuses the main visualization, bypassing network, filter and search controls. The target is outside the normal tab order. The link takes no layout space.

Run `npx playwright test e2e/skip-content.spec.ts` with the fixture dashboard to verify keyboard focus and the banner, main, navigation and footer landmarks.
