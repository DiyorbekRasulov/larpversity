// One visitor's story in a real browser: bluff through a meeting, start as a
// guest, finish a lesson, and come back three days later for the review.
// Needs a web build made with EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321.
const assert = require('assert');
const { chromium } = require('playwright-core');

const standup = require('../content/meetings/standup.json');
const { answerKey, SITE, start } = require('./server');

async function main() {
  const servers = await start();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(15_000);
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    const crashes = [];
    page.on('pageerror', (e) => crashes.push(e.message));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const step = (text) => console.log(`✓ ${text}`);

    await page.clock.install({ time: new Date('2027-01-04T10:00:00') });
    await page.goto(`${SITE}/`);
    await page.getByRole('link', { name: /The standup/ }).press('Enter');
    for (let i = 0; i < 3; i++) {
      await button(standup.beats[i].replies.find((r) => r.grade === 'blown').text).click();
      await button(i === 2 ? 'See how it went' : 'Keep going').click();
    }
    await page.getByText('You were asked to drop off the call').waitFor();
    step('a visitor can get thrown out of a meeting without an account');

    await button('Learn this for real').click();
    await page.getByLabel('Display name').fill('Ada');
    await button('Start learning').click();
    await button('Continue: Hello, Code · lesson 1').click();
    step('the meeting leads into a guest account');

    while (!(await button('Start the quiz').isVisible())) await button('Next card').click();
    await button('Start the quiz').click();
    const count = await answerAll(page, button);
    await page.getByText('Lesson 1 complete').waitFor();
    step(`a lesson teaches its cards and grades ${count} answers`);

    // Everything was right first time, so it all comes back in three days.
    await page.clock.setSystemTime(new Date('2027-01-07T10:00:00'));
    await page.goto(`${SITE}/`);
    await page.getByRole('link', { name: `${count} questions due for review` }).click();
    await answerAll(page, button);
    await page.getByText('Review done').waitFor();
    await page.goto(`${SITE}/practice`);
    await page.getByText('Nothing due today. Next one is in 7 days.').waitFor();
    step('three days later the app offers them for review, then shows when they are next due');

    assert.deepStrictEqual(crashes, []);
  } finally {
    await browser.close();
    servers.forEach((s) => s.close());
  }
}

// Answers the quiz on screen correctly. Returns how many questions it had.
async function answerAll(page, button) {
  const lookUp = answerKey();
  for (let n = 1; ; n++) {
    await page.getByText(new RegExp(`\\b${n} / \\d+ · `)).waitFor();
    const prompt = await page.getByTestId('prompt').innerText();
    const { answer, kind } = lookUp(prompt);
    if (kind === 'fill_blank') {
      await page.getByLabel('Your answer').fill(answer);
      await button('Check').click();
    } else {
      await button(answer).click();
    }
    await page.getByText(/^Correct!/).waitFor();
    if (await button('Finish').isVisible()) {
      await button('Finish').click();
      return n;
    }
    await button('Next').click();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
