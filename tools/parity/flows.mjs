/**
 * What a visitor does, step by step, on one server: after every step it writes down the address, the text in sight,
 * the open dialogs, what has the focus, what was asked of the API and what failed. Two runs, one per storefront, are then compared.
 *
 *   node tools/parity/flows.mjs run <port> <out dir> [store] [flow...]
 *   node tools/parity/flows.mjs compare <out dir A> <out dir B> [flow...]
 *
 * Both storefronts must use the mock (`tools/mock-django`), which is put back to its seed data before every flow, so
 * run one storefront at a time. Playwright's `playwright-core` is looked up from the working directory.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { CONSENT_STORE, STORES } from './pages.mjs';

const MOCK = 'http://127.0.0.1:8900';
const PASSWORD = 'demo12345';
const PRODUCT = '/products/1/volta-pad-15w';
/** How long a page has to stand still to count as settled, and how long it is given for that, in ms. */
const QUIET = 700;
const PATIENCE = 8000;

/* ---------- The flows ---------- */

const addToCart = (page) => page.getByRole('button', { name: /προσθήκη.*καλάθι|στο καλάθι/i }).first().click();
const next = (page) => page.getByRole('button', { name: /Συνέχεια/ }).last().click();
const typeCode = async (page) => {
  await page.locator('input[autocomplete="one-time-code"], input[inputmode=numeric]').first().click();
  await page.keyboard.type('123456', { delay: 40 });
};

const guestOrder = (payment) => async ({ page, step, go }) => {
  await go(PRODUCT);
  await step('add to cart', () => addToCart(page));
  await go('/checkout');
  await step('contact details', async () => {
    await page.locator('input[type=email]').first().fill('guest@example.com');
    await page.locator('input[type=tel]').first().fill('6912345678');
    await page.getByLabel(/^Όνομα/).first().fill('Μαρία');
    await page.getByLabel(/^Επίθετο/).first().fill('Δοκιμή');
    await next(page);
  });
  await step('address', async () => {
    for (const [label, value] of [[/^Οδός/, 'Τσιμισκή 100'], [/Τ\.?Κ|Ταχ/, '54622'], [/^Πόλη/, 'Θεσσαλονίκη']]) {
      const field = page.getByLabel(label).first();
      if (await field.count()) await field.fill(value);
    }
    await page.waitForTimeout(800);
    await next(page);
  });
  await step('payment method', () => page.getByText(payment).first().click());
  await step('place the order', async () => {
    for (const box of await page.locator('main [role=checkbox], main input[type=checkbox]').all()) {
      if ((await box.isVisible()) && (await box.getAttribute('aria-required')) === 'true') await box.click();
    }
    await page.getByRole('button', { name: /Αγορά τώρα|Πληρωμή \d/ }).last().click();
    await page.waitForURL(/success|checking|8900/, { timeout: 12_000 });
  });
};

const FLOWS = {
  'order-cash': guestOrder(/Αντικαταβολή/),
  'order-card': guestOrder(/Viva Wallet/),

  async cart({ page, step, go }) {
    await go(PRODUCT);
    await step('more of it', () => page.getByRole('button', { name: /αύξηση/i }).first().click());
    await step('add to cart', () => addToCart(page));
    await go('/products/8/aurora-one');
    await step('add another', () => addToCart(page));
    await go('/cart');
    await step('one more in the cart', () => page.getByRole('button', { name: /αύξηση/i }).first().click());
    await step('a wrong coupon', async () => {
      await page.getByRole('textbox', { name: /κουπον/i }).first().fill('NOPE');
      await page.keyboard.press('Enter');
    });
    await step('the coupons there are', () => page.getByRole('button', { name: /κουπόνια/i }).first().click());
    await step('take the first', () => page.getByRole('dialog').getByRole('button', { name: /εφαρμογή/i }).first().click());
    await step('close them', () => page.keyboard.press('Escape'));
    await step('take one out', () => page.getByRole('button', { name: /αφαίρεση|διαγραφή/i }).first().click());
    await step('confirm', () => page.getByRole('dialog').getByRole('button', { name: /αφαίρεση|διαγραφή|ναι/i }).last().click(), { optional: true });
  },

  async search({ page, step, go }) {
    await go('/');
    await step('open the search', () => page.keyboard.press('Control+k'));
    await step('type', () => page.keyboard.type('aurora', { delay: 60 }));
    await step('arrow down', () => page.keyboard.press('ArrowDown'));
    await step('close', () => page.keyboard.press('Escape'));
    await go('/search?query=volta');
    await step('next tab', () => page.getByRole('tab').nth(1).click(), { optional: true });
  },

  async listing({ page, step, go }) {
    await go('/products');
    await step('open the sort menu', () => page.getByRole('combobox').first().click());
    await step('pick an order', () => page.getByRole('option').nth(1).click());
    await step('a filter', () => page.locator('main, aside').getByRole('checkbox').first().click(), { optional: true });
    await step('clear the filters', () => page.getByRole('button', { name: /καθαρισμός/i }).first().click(), { optional: true });
    await go('/products');
    await step('page two', () => page.getByRole('link', { name: /^(σελίδα )?2$/i }).or(page.getByRole('button', { name: /^(σελίδα )?2$/i })).first().click(), { optional: true });
    await step('back', () => page.goBack());
  },

  async product({ page, step, go }) {
    await go('/products/8/aurora-one');
    await step('the second picture', () => page.locator('main').getByRole('tab').nth(1).or(page.locator('main button:has(img)').nth(1)).first().click(), { optional: true });
    await step('a favourite, signed out', () => page.locator('main').getByRole('button', { name: /αγαπημ/i }).first().click());
    await step('close', () => page.keyboard.press('Escape'));
    await step('open a question', () => page.locator('main button[aria-expanded=false]').first().click(), { optional: true });
  },

  /** Parts further down only answer once they are seen. */
  async scrolling({ page, step, go }) {
    const toTheEnd = async () => {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let at = 0; at < height; at += 600) {
        await page.mouse.wheel(0, 600);
        await page.waitForTimeout(150);
      }
    };
    await go(PRODUCT);
    await step('down the product', toTheEnd);
    await go('/blog/post/1/how-many-watts');
    await step('down the article', toTheEnd);
    await go('/');
    await step('down the home page', toTheEnd);
    await go('/cart');
    await step('down the empty cart', toTheEnd);
  },

  async 'language-and-colours'({ page, step, go }) {
    await go('/vision');
    await step('dark mode', () => page.getByRole('button', { name: /σκοτειν|φωτειν|εμφάνισ|θέμα/i }).first().click(), { optional: true });
    await step('open the languages', () => page.locator('header').getByRole('button', { name: /γλώσσα/i }).or(page.locator('header').getByRole('combobox')).first().click(), { optional: true });
    await step('English', () => page.getByRole('menuitem', { name: /english/i }).or(page.getByRole('option', { name: /english|^en$/i })).or(page.getByRole('link', { name: /english/i })).first().click(), { optional: true });
    await step('a link', () => page.locator('header').getByRole('link', { name: /blog/i }).first().click(), { optional: true });
  },

  async forms({ page, step, go }) {
    await go('/contact');
    await step('send it empty', () => page.locator('main form button[type=submit]').first().click());
    await step('send it', async () => {
      await page.getByLabel(/όνομα/i).first().fill('Μαρία Δοκιμή');
      await page.locator('main input[type=email]').first().fill('guest@example.com');
      await page.locator('main textarea').first().fill('Καλησπέρα, μια ερώτηση για την παραγγελία μου.');
      await page.locator('main form button[type=submit]').first().click();
    });
    await go('/blog');
    await step('newsletter, no address', () => page.getByRole('button', { name: /εγγραφή/i }).last().click(), { optional: true });
    await step('newsletter', async () => {
      await page.locator('footer input[type=email], form input[type=email]').last().fill('guest@example.com');
      await page.getByRole('checkbox').last().click();
      await page.getByRole('button', { name: /εγγραφή/i }).last().click();
    }, { optional: true });
  },

  async 'sign-in'({ page, step, go, login }) {
    await go('/account/login');
    await step('a wrong password', async () => {
      await page.locator('input[type=email]').first().fill('demo@example.com');
      await page.locator('input[type=password]').first().fill('not-this-one');
      await page.locator('input[type=password]').first().press('Enter');
    });
    await login('demo@example.com');
    await step('the account menu', () => page.locator('header button[aria-haspopup=menu]').last().click(), { optional: true });
    await step('close it', () => page.keyboard.press('Escape'));
    await go('/account/addresses');
    await go('/products/8/aurora-one');
    await step('a favourite', () => page.locator('main').getByRole('button', { name: /αγαπημ/i }).first().click());
    await go('/account/favourites/products');
    await go('/account/settings');
    await step('save the settings', () => page.locator('main form button[type=submit]').first().click(), { optional: true });
  },

  async comment({ page, step, go, login }) {
    await login('demo@example.com');
    await go('/blog/post/1/how-many-watts');
    await step('like it', () => page.locator('main').getByRole('button', { name: /αρέσει/i }).first().click(), { optional: true });
    await step('answer a comment', () => page.getByRole('button', { name: 'Απάντηση', exact: true }).first().click());
    await step('write', async () => {
      await page.locator('main textarea').first().fill('Πολύ χρήσιμο, ευχαριστώ.');
      await page.locator('main form button[type=submit]').first().click();
    }, { optional: true });
  },

  async mfa({ page, step, login }) {
    await login('mfa@example.com');
    await step('the code of the app', () => page.getByText('εφαρμογή επαλήθευσης').first().click());
    await step('type it', () => typeCode(page));
  },

  async signup({ page, step, go }) {
    await go('/account/signup');
    await step('fill it in', async () => {
      await page.locator('input[type=email]').first().fill('fresh@example.com');
      for (const field of await page.locator('input[type=password]').all()) await field.fill('Demo-pass-12345');
      for (const box of await page.locator('main [role=checkbox]').all()) if (await box.isVisible()) await box.click();
      await page.locator('form button[type=submit]').first().click();
      await page.waitForURL(/verify/, { timeout: 12_000 });
    });
    await step('the code from the email', () => typeCode(page));
  },

  async b2b({ step, go, login }) {
    await login('b2b@example.com');
    await go('/account/business');
    await go(PRODUCT);
    await go('/account/orders/1006');
    await step('settled', () => {});
  },

  async 'phone-menu'({ page, step, go }) {
    await page.setViewportSize({ width: 390, height: 844 });
    await go('/');
    await step('open the menu', () => page.locator('header').getByRole('button', { name: /μενού/i }).first().click());
    await step('open a group', () => page.getByRole('dialog').locator('button[aria-expanded=false]').first().click(), { optional: true });
    await step('close it', () => page.keyboard.press('Escape'));
    await go('/products');
    await step('the filters', () => page.locator('main').getByRole('button', { name: /φίλτρα/i }).first().click());
    await step('close them', () => page.keyboard.press('Escape'));
  },

  async accessibility({ page, step, go }) {
    await go('/vision');
    await step('open the tools', () => page.getByRole('button', { name: /προσβασιμότητα/i }).first().click(), { optional: true });
    await step('high contrast', () => page.getByRole('dialog').getByRole('switch').or(page.getByRole('dialog').getByRole('button', { name: /αντίθεση/i })).first().click(), { optional: true });
    await step('close', () => page.keyboard.press('Escape'));
  },

  /** On the store that has trackers (`consent`): nothing of theirs may be asked for before the visitor agrees. */
  async cookies({ page, step, go }) {
    const answer = (name) => () => page.getByRole('button', { name }).first().click();
    await go('/');
    await step('who is behind it', answer(/^πάροχοι/i));
    await step('the settings', answer(/ρυθμίσεις/i));
    await step('statistics alone', () => page.getByRole('dialog').getByRole('switch', { name: /στατιστικά/i }).click());
    await step('save', () => page.getByRole('dialog').getByRole('button', { name: /αποθήκευση/i }).click());
    await go('/products');
    await step('the settings again', () => page.locator('footer').getByRole('button', { name: /cookie/i }).first().click());
    await step('accept all', () => page.getByRole('dialog').getByRole('button', { name: /αποδοχή/i }).click());
    await go(PRODUCT);
    await step('add to cart', () => addToCart(page));
  },

  async builder({ page, step, go }) {
    await go('/_builder?ticket=demo-staff');
    await step('the editor is up', () => page.waitForTimeout(5000));
    await step('pick a section', () => page.getByRole('tree').getByRole('treeitem').nth(1).click(), { optional: true });
    await step('add a section', () => page.getByRole('button', { name: /προσθήκη|add/i }).first().click(), { optional: true });
    await step('close', () => page.keyboard.press('Escape'));
  },

  /** A page changed in the editor and published, then looked at as a visitor. */
  async editing({ page, step, go }) {
    const canvas = page.frameLocator('iframe').first();
    const inTree = (name) => page.getByRole('treeitem', { name }).first();
    const button = (name) => page.getByRole('button', { name, exact: true }).first();
    const drag = async (from, to) => {
      const [start, end] = [await from.boundingBox(), await to.boundingBox()];
      await page.mouse.move(start.x + 10, start.y + start.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(150);
      await page.mouse.move(start.x + 10, start.y + start.height / 2 + 8, { steps: 4 });
      await page.mouse.move(end.x + 10, end.y + end.height - 4, { steps: 15 });
      await page.waitForTimeout(300);
      await page.mouse.up();
    };
    await go('/_builder?ticket=demo-staff');
    await step('the editor is up', () => canvas.locator('main section').first().waitFor({ timeout: 20_000 }));
    await step('pick a section', () => inTree(/^Τα αγαπημένα σας/).click());
    await step('another heading', () => page.locator('input[name=heading]').fill('Ό,τι αγαπάτε'));
    await step('up', () => button('Μετακίνηση πάνω').click());
    await step('twice', () => button('Αντιγραφή').click());
    await step('away with one', () => button('Αφαίρεση').click());
    await step('agree', () => page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button').last().click(), { optional: true });
    await step('undo', () => button('Αναίρεση').click());
    await step('redo', () => button('Επανάληψη').click());
    await step('drag the numbers', () => drag(inTree(/^Αριθμοί/), inTree(/^Συχνές ερωτήσεις/)));
    await step('press on the canvas', () => canvas.getByText('Τι λένε οι πελάτες μας').first().click());
    await step('write on the canvas', async () => {
      await canvas.getByText('Τι λένε οι πελάτες μας').first().dblclick();
      await page.waitForTimeout(300);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('Είπαν για εμάς', { delay: 30 });
      await page.keyboard.press('Tab');
    }, { optional: true });
    await step('hide it', () => button('Απόκρυψη από τους πελάτες').click(), { optional: true });
    await step('what can be added', () => button('Προσθήκη ενότητας: Αυτή η σελίδα').click());
    await step('search it', () => page.keyboard.type('παρ', { delay: 60 }));
    await step('add the first', () => page.getByRole('dialog').getByRole('option').first().click());
    await step('as on a phone', () => button('Κινητό').click());
    await step('publish', () => button('Δημοσίευση').click());
    await step('yes', () => page.getByRole('dialog').getByRole('button', { name: /δημοσίευση/i }).last().click(), { optional: true });
    await step('the versions', () => button('Ιστορικό εκδόσεων').click());
    await go('/');
  },

  /** What opens on the page with one of every element. */
  async elements({ page, step, go }) {
    await go('/all-elements');
    const openers = page.locator('main [aria-haspopup], main [aria-expanded]');
    const count = Math.min(await openers.count(), 24);
    for (let at = 0; at < count; at++) {
      await step(`open ${at + 1}`, () => openers.nth(at).click(), { optional: true });
      await step(`close ${at + 1}`, () => page.keyboard.press('Escape'));
    }
  },
};

/* ---------- Running them ---------- */

/** What there is to see and to use now, as plain text. */
function readPage() {
  const visible = (element) => element.checkVisibility({ opacityProperty: false, visibilityProperty: true });
  const words = (text) => text.replace(/[\s\u00a0]+/g, ' ').trim();
  const nameOf = (element) =>
    words(element.getAttribute('aria-label') || element.textContent || '') || element.getAttribute('name') || '';
  const active = document.activeElement;
  const texts = (selector) => [...document.querySelectorAll(selector)].filter(visible).map((element) => words(element.innerText));
  return {
    title: document.title,
    language: document.documentElement.lang,
    dark: document.documentElement.classList.contains('dark'),
    focus: !active || active === document.body ? '' : `${active.getAttribute('role') ?? active.tagName.toLowerCase()} "${nameOf(active).slice(0, 60)}"`,
    dialogs: texts('[role=dialog], [role=alertdialog], [role=menu], [role=listbox]'),
    toasts: texts('[role=region] li, [data-slot=viewport] li'),
    invalid: [...document.querySelectorAll('[aria-invalid=true]')].filter(visible).map((field) => field.getAttribute('name') ?? 'unnamed'),
    header: texts('header'),
    main: texts('main'),
    // The page in the editor, and the editor's own panels.
    canvas: words(document.querySelector('iframe')?.contentDocument?.querySelector('main')?.innerText ?? ''),
    tree: texts('[role=tree]'),
    settings: texts('[role=tabpanel]'),
  };
}

async function runFlow(browser, base, flow, folder) {
  await fetch(`${MOCK}/__reset`, { method: 'POST' });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'el-GR', timezoneId: 'Europe/Athens',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  let failed = [];
  let asked = [];
  let underWay = 0;
  page.on('request', () => underWay++);
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, () => underWay--);
  // No outside service is reached, but who was asked for is noted.
  await context.route(({ hostname }) => !/(^|\.)localhost$|^127\./.test(hostname), (route) => route.abort());
  page.on('request', (request) => {
    const { hostname, pathname } = new URL(request.url());
    if (!/(^|\.)localhost$|^127\.|^$/.test(hostname)) asked.push(`outside: ${hostname}${pathname}`);
    if (pathname.startsWith('/api/') && !/evlog|_vitals|icons/.test(pathname)) asked.push(`${request.method()} ${pathname}`);
  });
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (response.status() >= 400 && !pathname.includes('evlog')) failed.push(`${response.status()} ${response.request().method()} ${pathname}`);
  });
  page.on('pageerror', (error) => failed.push(`error: ${String(error.stack ?? error).slice(0, 300)}`));

  /** Waits until nothing is being fetched and what is in sight stays the same for a while. Answers how long that took. */
  const settle = async () => {
    const start = Date.now();
    let since = start;
    let last;
    while (Date.now() - since < QUIET && Date.now() - start < PATIENCE) {
      const now = await page.evaluate(() => location.href + document.body.innerText).catch(() => undefined);
      if (underWay > 0 || now === undefined || now !== last) since = Date.now();
      last = now;
      await page.waitForTimeout(50);
    }
    return since - start;
  };

  const steps = [];
  const record = async (name, problem) => {
    const took = await settle();
    const url = new URL(page.url());
    const seen = await page.evaluate(readPage).catch((error) => ({ unreadable: String(error) }));
    await page.screenshot({ path: join(folder, `${flow}-${String(steps.length + 1).padStart(2, '0')}.png`) }).catch(() => {});
    steps.push({ name, took, problem, address: url.pathname + url.search, asked: [...new Set(asked)].sort(), cookies: (await context.cookies()).map(({ name }) => name).sort(), failed: [...new Set(failed)].sort(), ...seen });
    failed = [];
    asked = [];
  };
  const step = async (name, action, { optional = false } = {}) => {
    const problem = await Promise.resolve().then(action).then(() => undefined, (error) => String(error).split('\n')[0].slice(0, 160));
    await record(name, problem && (optional ? `skipped: ${problem}` : problem));
  };
  const go = (path) => step(`go to ${path}`, () => page.goto(base + path, { waitUntil: 'load', timeout: 30_000 }));
  const login = async (email) => {
    await go('/account/login');
    await step(`sign in as ${email}`, async () => {
      await page.locator('input[type=email]').first().fill(email);
      await page.locator('input[type=password]').first().fill(PASSWORD);
      await page.locator('input[type=password]').first().press('Enter');
      await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 12_000 });
    });
  };
  await FLOWS[flow]({ page, step, go, login });
  await context.close();
  writeFileSync(join(folder, `${flow}.json`), `${JSON.stringify(steps, null, 2)}\n`);
  const problems = steps.filter(({ problem }) => problem);
  console.log(`${flow}: ${steps.length} steps${problems.map(({ name, problem }) => `\n  ${name}: ${problem}`).join('')}`);
}

async function run([port, folder, store = 'volt', ...flows]) {
  const { chromium } = createRequire(join(process.cwd(), 'package.json'))('playwright-core');
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch();
  for (const flow of flows.length ? flows : Object.keys(FLOWS)) {
    const host = flow === 'cookies' ? CONSENT_STORE : STORES[store];
    await runFlow(browser, `http://${host}:${port}`, flow, folder);
  }
  await browser.close();
}

/* ---------- Comparing two runs ---------- */

/** A text without what differs by design: ids, `/` written as `%2F`, and where the words of one line are parted. */
const readable = (text) =>
  text.replace(/"(v-[\d-]+|\w*-?\w-\d+)(:\d+)?"/g, '"$2"').replaceAll('%2F', '/').replace(/\s+/g, ' ');

/** The words only one of two texts has, in order. */
function difference(a, b) {
  const [first, second] = [a, b].map((text) => text.split(' '));
  const rest = [...second];
  const only = first.filter((word) => {
    const at = rest.indexOf(word);
    if (at >= 0) rest.splice(at, 1);
    return at < 0;
  });
  return `- ${only.join(' ').slice(0, 220)}  + ${rest.join(' ').slice(0, 220)}`;
}

function compare([one, other, ...flows]) {
  let differences = 0;
  const names = flows.length ? flows : readdirSync(one).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5));
  for (const flow of names) {
    const [a, b] = [one, other].map((folder) => JSON.parse(readFileSync(join(folder, `${flow}.json`), 'utf8')));
    a.forEach((step, index) => {
      for (const key of new Set([...Object.keys(step), ...Object.keys(b[index] ?? {})])) {
        if (key === 'took') continue;
        const [left, right] = [step[key], b[index]?.[key]].map((value) => readable(Array.isArray(value) ? value.join(' | ') : String(value ?? '')));
        if (left === right) continue;
        differences++;
        console.log(`${flow} ${index + 1} "${step.name}" ${key}: ${difference(left, right)}`);
      }
    });
  }
  console.log(`${names.length} flows, ${differences} differences`);
}

const [command, ...args] = process.argv.slice(2);
if (command === 'run') await run(args);
else if (command === 'compare') compare(args);
else console.error('Usage: flows.mjs run <port> <out dir> [store] [flow...] | compare <dir A> <dir B> [flow...]');
