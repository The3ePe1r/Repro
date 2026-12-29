// Keep ADB in a disposable process. A disconnected ADB socket can throw
// outside the Playwright promise, even during enumeration.
const path = require("node:path");
const { utilityProcess } = require("electron");
class Phone {
  close() {
    const child = this.child;
    this.child = null;
    child?.kill();
  }
  async call(data) {
    if (this.busy) throw Error("Wait for the phone request");
    if (data.list) {
      this.close();
      this.child = utilityProcess.fork(
        path.join(__dirname, "phone-worker.cjs"),
        [],
        { stdio: "pipe", serviceName: "Repro Android" },
      );
      this.child.stdout.resume();
      this.child.stderr.resume();
    }
    const child = this.child;
    if (!child) throw Error("Find phones again");
    this.busy = true;
    try {
      return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => fail(), data.list ? 12000 : 75000);
        function done() {
          clearTimeout(timer);
          child.off("exit", fail);
          child.off("error", fail);
          child.off("message", read);
        }
        function fail() {
          done();
          reject(
            Error(
              "Check the local ADB server and USB debugging authorization.",
            ),
          );
        }
        function read({ error, result }) {
          done();
          if (error) reject(Error(error));
          else resolve(result);
        }
        child.once("exit", fail);
        child.once("error", fail);
        child.once("message", read);
        child.postMessage(data);
      });
    } catch (e) {
      this.close();
      throw e;
    } finally {
      this.busy = false;
      if (!data.list) this.close();
    }
  }
  list() {
    return this.call({ list: true });
  }
  capture({ id, raw, approved }) {
    return this.call({ id, raw, approved });
  }
}
module.exports = { Phone };
