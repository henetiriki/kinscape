/** The `test.use` options of the phone size of the boards. */
export const PHONE_VIEW = { viewport: { height: 844, width: 392 } };

/** `PHONE_VIEW` with touch, for a test that taps. */
export const PHONE = { hasTouch: true, ...PHONE_VIEW };
