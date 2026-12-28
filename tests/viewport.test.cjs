const test = require("node:test");
const assert = require("node:assert/strict");
const { Lab } = require("../desktop/lab.cjs");
const scan = { from: 320, to: 320, step: 1 };
test("a scan waits for outstanding screenshots and a settled viewport", async () => {
  const lab = new Lab();
  const capture = Promise.withResolvers();
  const sizes = [];
  let reported = 390;
  lab.slots.push({
    page: {
      screenshot: () => capture.promise,
      viewportSize: () => ({ width: 390, height: 844 }),
      setViewportSize: async ({ width }) => {
        sizes.push(width);
      },
      evaluate: async () => ({ width: reported, issues: [] }),
      waitForFunction: async (_, w) => {
        reported = w;
      },
    },
  });
  const preview = lab.frame(0);
  const scanning = lab.scan(0, scan);
  await assert.rejects(lab.frame(0), /paused/);
  assert.deepEqual(sizes, []);
  capture.resolve(Buffer.alloc(1));
  await preview;
  assert.equal((await scanning).count, 1);
  assert.deepEqual(sizes, [320, 390]);
  assert.equal(lab.busy, false);
  reported = 390;
  lab.slots[0].page.waitForFunction = async () => {
    throw Object.assign(new Error(), { name: "TimeoutError" });
  };
  await assert.rejects(lab.scan(0, scan), /390px instead of 320px/);
  assert.equal(lab.busy, false);
});
