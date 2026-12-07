const $ = (id) => document.getElementById(id);
const topicEl = $("topic"), levelEl = $("level"), typeEl = $("outputType");
const generateBtn = $("generateBtn"), clearBtn = $("clearBtn");
const copyBtn = $("copyBtn"), downloadBtn = $("downloadBtn");
const errorEl = $("error"), loaderEl = $("loader");
const resultCard = $("resultCard"), outputEl = $("output");

let rawText = ""; // the plain text used by Copy and Download

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.hidden = false;
}

function hideError() { errorEl.hidden = true; }

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Very small Markdown renderer: headings, bullets, bold, paragraphs.
function renderMarkdown(md) {
  const inline = (t) => escapeHtml(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  let html = "", inList = false;
  for (const line of md.split("\n")) {
    const l = line.trim();
    const bullet = l.match(/^[-*•]\s+(.*)/);
    const heading = l.match(/^(#{1,3})\s+(.*)/);
    if (bullet) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += `<li>${inline(bullet[1])}</li>`;
      continue;
    }
    if (inList) { html += "</ul>"; inList = false; }
    if (heading) html += `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    else if (l === "---") html += "<hr>";
    else if (l) html += `<p>${inline(l)}</p>`;
  }
  if (inList) html += "</ul>";
  return html;
}

async function generate() {
  hideError();
  const topic = topicEl.value.trim();
  if (!topic) {
    showError("Please enter a topic first.");
    topicEl.focus();
    return;
  }

  generateBtn.disabled = true;
  resultCard.hidden = true;
  loaderEl.hidden = false;

  try {
    const res = await fetch("/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, level: levelEl.value, output_type: typeEl.value }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed. Please try again.");

    rawText = data.result;
    outputEl.innerHTML = renderMarkdown(rawText);
    resultCard.hidden = false;
    resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    showError(err.message || "Could not reach the server.");
  } finally {
    loaderEl.hidden = true;
    generateBtn.disabled = false;
  }
}

async function copyText() {
  try {
    await navigator.clipboard.writeText(rawText);
  } catch {
    const ta = document.createElement("textarea"); // fallback for older browsers
    ta.value = rawText;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  copyBtn.textContent = "Copied!";
  setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
}

function downloadText() {
  const name = topicEl.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "study-notes";
  const blob = new Blob([rawText], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function clearAll() {
  topicEl.value = "";
  levelEl.selectedIndex = 0;
  typeEl.selectedIndex = 0;
  rawText = "";
  outputEl.innerHTML = "";
  resultCard.hidden = true;
  loaderEl.hidden = true;
  hideError();
  topicEl.focus();
}

generateBtn.addEventListener("click", generate);
clearBtn.addEventListener("click", clearAll);
copyBtn.addEventListener("click", copyText);
downloadBtn.addEventListener("click", downloadText);
topicEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) generate();
});