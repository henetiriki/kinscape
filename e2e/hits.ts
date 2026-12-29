import type { Locator } from '@playwright/test';

// The point 21px from a control's centre is still on the control: a 44px hit area.
// A control at the edge of the viewport has its point outside it, so the page scrolls the point into view.
export const hitsControl = async (control: Locator, dx: number, dy: number) => {
  await control.scrollIntoViewIfNeeded();

  const box = (await control.boundingBox())!;

  return control.evaluate(
    (node, point) => {
      const beforeX = window.scrollX;
      const beforeY = window.scrollY;

      window.scrollBy(
        point.x < 0 ? point.x : Math.max(point.x - window.innerWidth + 1, 0),
        point.y < 0 ? point.y : Math.max(point.y - window.innerHeight + 1, 0)
      );

      const hit = document.elementFromPoint(
        point.x - (window.scrollX - beforeX),
        point.y - (window.scrollY - beforeY)
      );

      return hit !== null && (node === hit || node.contains(hit));
    },
    { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy }
  );
};

/** What `hitsControl` gives 21px right of, below, left of and above the centre of a control. */
export const hitsEachSide = async (control: Locator) => [
  await hitsControl(control, 21, 0),
  await hitsControl(control, 0, 21),
  await hitsControl(control, -21, 0),
  await hitsControl(control, 0, -21),
];
