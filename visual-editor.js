// Keep exported markup limited to the formatting supported by this editor.
function cleanEditorHtml(html) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const allowed = new Set(["P", "BR", "STRONG", "EM", "UL", "OL", "LI"]);
  const escape = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function serialize(node) {
    if (node.nodeType === 3) return escape(node.textContent);
    if (node.nodeType !== 1) return "";
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "SVG", "MATH", "TEMPLATE"].includes(node.tagName)) return "";
    const tag = ({ B: "STRONG", I: "EM", DIV: "P" })[node.tagName] || node.tagName;
    const content = Array.from(node.childNodes, serialize).join("");
    if (!allowed.has(tag)) return content;
    return tag === "BR" ? "<br>" : `<${tag.toLowerCase()}>${content}</${tag.toLowerCase()}>`;
  }
  return Array.from(parsed.body.childNodes, serialize).join("");
}

(() => {
  const editor = document.getElementById("visualEditorContent");
  if (!editor) return;
  const code = document.getElementById("visualEditorCode");
  const toggle = document.getElementById("visualEditorToggle");
  const status = document.getElementById("visualEditorStatus");
  const commands = document.querySelectorAll("[data-editor-command]");
  let sourceMode = false;
  function html() { return cleanEditorHtml(sourceMode ? code.value : editor.innerHTML); }
  function plainText(markup) {
    const holder = document.createElement("div");
    holder.innerHTML = markup;
    holder.querySelectorAll("br").forEach(node => node.replaceWith("\n"));
    holder.querySelectorAll("p,li").forEach(node => node.append("\n"));
    return holder.textContent.replace(/\n$/, "");
  }
  function update() {
    document.getElementById("visualEditorCount").textContent = `共输入 ${Array.from(plainText(html())).length} 字符（含空格和换行）`;
    status.textContent = "";
  }
  toggle.addEventListener("click", () => {
    const cleaned = html();
    sourceMode = !sourceMode;
    if (sourceMode) code.value = cleaned;
    else editor.innerHTML = cleaned;
    editor.hidden = sourceMode;
    code.hidden = !sourceMode;
    commands.forEach(button => { button.disabled = sourceMode; });
    toggle.textContent = sourceMode ? "返回可视化编辑" : "查看 HTML 代码";
    toggle.setAttribute("aria-pressed", String(sourceMode));
    (sourceMode ? code : editor).focus();
    update();
  });
  commands.forEach(button => {
    button.addEventListener("mousedown", event => event.preventDefault());
    button.addEventListener("click", () => {
      const selection = window.getSelection();
      if (selection && !editor.contains(selection.anchorNode)) {
        editor.focus();
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      editor.focus();
      document.execCommand(button.dataset.editorCommand, false);
      update();
    });
  });
  editor.addEventListener("paste", event => {
    event.preventDefault();
    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
    update();
  });
  // Do not allow dropped HTML or files to bypass plain-text paste handling.
  editor.addEventListener("drop", event => event.preventDefault());
  editor.addEventListener("input", update);
  code.addEventListener("input", update);
  document.getElementById("visualEditorResetFormat").addEventListener("click", () => {
    const text = plainText(html());
    const holder = document.createElement("div");
    text.split("\n").forEach(line => {
      const p = document.createElement("p");
      p.textContent = line;
      if (!line) p.append(document.createElement("br"));
      holder.append(p);
    });
    if (sourceMode) code.value = holder.innerHTML;
    else editor.innerHTML = holder.innerHTML;
    update();
    status.textContent = "已清除文字效果，保留文字和换行。";
  });
  document.getElementById("visualEditorClear").addEventListener("click", () => {
    editor.replaceChildren(); code.value = ""; update();
    (sourceMode ? code : editor).focus();
  });
  document.getElementById("visualEditorCopy").addEventListener("click", async () => {
    const value = html();
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const buffer = document.createElement("textarea");
        buffer.value = value;
        document.body.append(buffer); buffer.select();
        try { if (!document.execCommand("copy")) throw new Error("copy"); }
        finally { buffer.remove(); }
      }
      status.textContent = "已复制 HTML 代码（仅包含支持的格式）。";
    } catch { status.textContent = "复制失败，请切换到 HTML 代码后手动复制。"; }
  });
})();
