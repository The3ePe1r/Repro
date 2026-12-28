chrome.tabs.query({ currentWindow: true, active: true }, ([tab]) => {
  if (!tab?.url) return;
  const url = new URL(tab.url);
  if (!["http:", "https:"].includes(url.protocol)) return;
  const clean = url.origin + url.pathname;
  document.querySelector("#address").textContent = clean;
  const link = document.querySelector("#open");
  link.href = "repro://open?url=" + encodeURIComponent(clean);
  link.hidden = false;
  link.style.display = "block";
});
