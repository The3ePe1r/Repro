function ticket({ provider, project, user, token, title, body }) {
  if (!title || !project || !token)
    throw Error("Missing issue title, token or project");
  const basic = (a, b) =>
    "Basic " + Buffer.from(a + ":" + b).toString("base64");
  const opts = {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20000),
  };
  let url,
    data,
    auth = "Bearer " + token;
  if (provider === "GitHub") {
    if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(project))
      throw Error("Use owner/repository");
    url = "https://api.github.com/repos/" + project + "/issues";
    data = { title, body };
  } else if (provider === "GitLab") {
    url =
      "https://gitlab.com/api/v4/projects/" +
      encodeURIComponent(project) +
      "/issues";
    data = { title, description: body };
    opts.headers["PRIVATE-TOKEN"] = token;
    auth = "";
  } else if (provider === "Linear") {
    url = "https://api.linear.app/graphql";
    auth = token;
    data = {
      query:
        "mutation Open($input:IssueCreateInput!){issueCreate(input:$input){success issue{url}}}",
      variables: { input: { teamId: project, title, description: body } },
    };
  } else if (provider === "Jira") {
    const [site, key] = project.split("/");
    if (!/^[a-z0-9-]+$/i.test(site) || !key || !user)
      throw Error("Use site/PROJECT and your account email");
    url = "https://" + site + ".atlassian.net/rest/api/3/issue";
    auth = basic(user, token);
    data = {
      fields: {
        project: { key },
        issuetype: { name: "Bug" },
        summary: title,
        description: {
          type: "doc",
          version: 1,
          content: [
            { type: "paragraph", content: [{ type: "text", text: body }] },
          ],
        },
      },
    };
  } else throw Error("Unsupported provider");
  if (auth) opts.headers.Authorization = auth;
  return [url, { ...opts, body: JSON.stringify(data) }];
}
async function submit(args, request = fetch) {
  const res = await request(...ticket(args));
  if (!res.ok) throw Error("Issue service returned " + res.status);
  const data = await res.json();
  if (data.errors || data.data?.issueCreate?.success === false)
    throw Error("Issue creation rejected");
  return (
    data.html_url ||
    data.web_url ||
    data.data?.issueCreate?.issue?.url ||
    data.key ||
    "Created"
  );
}
function remote(user, key) {
  if (!user || !key) throw Error("BrowserStack credentials required");
  const caps = {
    browser: "chrome",
    os: "Windows",
    os_version: "11",
    name: "Repro Cloud",
    "browserstack.username": user,
    "browserstack.accessKey": key,
    "client.playwrightVersion": require("playwright/package.json").version,
  };
  return (
    "wss://cdp.browserstack.com/playwright?caps=" +
    encodeURIComponent(JSON.stringify(caps))
  );
}
async function android(user, key, model, url) {
  if (!user || !key || !model || new URL(url).protocol !== "https:")
    throw Error("Select a public HTTPS project and Android model");
  const caps = {
    "browserstack.username": user,
    "browserstack.accessKey": key,
    device: model,
    os: "android",
    realMobile: "true",
    browserName: "chrome",
    name: "Repro Android",
  };
  const device = await require("playwright")._android.connect(
    "wss://cdp.browserstack.com/playwright?caps=" +
      encodeURIComponent(JSON.stringify(caps)),
    { timeout: 30000 },
  );
  try {
    const ctx = await device.launchBrowser();
    const p = await ctx.newPage();
    await p.goto(url, { timeout: 20000 });
    return {
      image: (await p.screenshot()).toString("base64"),
      issues: (await require("./inspect.cjs").audit(p)).issues,
    };
  } finally {
    await device.close();
  }
}
module.exports = { submit, remote, android };
