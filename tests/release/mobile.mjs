export const profiles = [
  ['android', 'chromium', 'Pixel 5', 'dark'],
  ['iphone', 'webkit', 'iPhone 13', 'light'],
];

export async function withDevice(engine, device, colorScheme, visit, stage) {
  stage('launch');
  const endpoint = process.env.LAB_WEBKIT_WS;
  const remote = endpoint && engine.name?.() === 'webkit';
  if (remote && !/^ws:\/\/127\.0\.0\.1:\d+\/[A-Za-z0-9_-]{16,128}$/.test(endpoint)) {
    throw Error('Expected private WebKit endpoint');
  }
  const browser = remote
    ? await engine.connect(endpoint, { timeout: 20000 })
    : await engine.launch();
  try {
    stage('context');
    const context = await browser.newContext({ ...device, colorScheme });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(7500);
      return await visit(page, browser.version());
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

// Keep console output, URLs, credential values and raw exception text out of evidence.
export function diagnostic(error, stage) {
  const hint = String(error?.message ?? '');
  const kind = [
    [/Executable doesn't exist|no such file or directory/i, 'missing-executable'],
    [/dependencies|shared libraries|shared object file/i, 'system-libraries'],
    [/browser.newContext|owned context/i, 'page-ownership'],
    [/content security policy|unsafe-eval/i, 'content-policy'],
    [/timeout|timed out/i, 'timeout'],
    [/target .*closed|browser .*closed/i, 'closed'],
    [/strict mode violation/i, 'locator-ambiguous'],
    [/exit [0-9]+/, 'command-failed'],
    [/expected|assertion/i, 'assertion'],
  ].find(([pattern]) => pattern.test(hint))?.[1] ?? 'unexpected';
  return {failure:kind,stage,line:Number(error?.stack?.match(/operations.mjs:(\d+)/)?.[1] ?? 0)};
}
