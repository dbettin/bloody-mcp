// Colors Blood code blocks the way blood-lang.org does: red keywords, tan literals,
// grey punctuation and comments, muted type names.
const keywords = /^(fn|let|pub|priv|layer|service|struct|enum|namespace|match|if|else|for|in|loop|while|return|fail|fails|needs|provide|try|catch|move|mut|view|test|assert|is|break|continue|true|false|impl|const|defer)$/;
const token = /(\/\/[^\n]*)|(r#".*?"#|"(?:[^"\\]|\\.)*")|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|([{}()[\];,.:<>=?+\-*/&|!@#]+)|(\s+|.)/gs;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
for (const block of document.querySelectorAll('code.lang-blood')) {
  block.innerHTML = block.textContent.replace(token, (m, c, s, n, w, p) => {
    if (c) return `<span class="tk-c">${esc(c)}</span>`;
    if (s) return `<span class="tk-s">${esc(s)}</span>`;
    if (n) return `<span class="tk-n">${n}</span>`;
    if (w) return keywords.test(w) ? `<span class="tk-k">${w}</span>` : /^[A-Z]/.test(w) ? `<span class="tk-t">${w}</span>` : w;
    if (p) return `<span class="tk-p">${esc(p)}</span>`;
    return esc(m);
  });
}
