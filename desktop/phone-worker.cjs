const { DeviceBridge } = require("./bridge.cjs");
const phone = new DeviceBridge();
process.parentPort.on("message", async ({ data }) => {
  try {
    const result = data.list ? await phone.list() : await phone.capture(data);
    process.parentPort.postMessage({ result });
  } catch (error) {
    process.parentPort.postMessage({ error: error.message });
  }
});
