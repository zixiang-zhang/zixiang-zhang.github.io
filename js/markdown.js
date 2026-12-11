/* ==========================================================================
   LIGHTWEIGHT ZERO-DEPENDENCY MARKDOWN ENGINE
   Supports headings + TOC extraction, syntax-highlighted code blocks with
   copy buttons, callouts (> [!TIP] / [!NOTE] / [!WARNING]), tables, lists.
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightCode(rawCode, lang) {
    var code = escapeHtml(rawCode);
    var placeholders = [];

    function stash(html) {
      var key = "@@TOK" + placeholders.length + "@@";
      placeholders.push(html);
      return key;
    }

    // 1. Protect strings
    code = code.replace(/(&quot;[^&]*?&quot;|'[^'\n]*?')/g, function (m) {
      return stash('<span class="tok-str">' + m + "</span>");
    });

    // 2. Protect comments (# or //)
    code = code.replace(/(#.*$|\/\/.*$)/gm, function (m) {
      return stash('<span class="tok-com">' + m + "</span>");
    });

    // 3. Keywords
    var kwPattern = /\b(import|from|class|def|return|for|in|if|else|elif|raise|async|await|const|let|var|function|new|try|catch|true|false|True|False|None|super|self|git)\b/g;
    code = code.replace(kwPattern, '<span class="tok-kw">$1</span>');

    // 4. Function names
    code = code.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*\()/g, '<span class="tok-fn">$1</span>');

    // 5. Numbers
    code = code.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');

    // Restore stashed tokens
    code = code.replace(/@@TOK(\d+)@@/g, function (_, idx) {
      return placeholders[Number(idx)] || "";
    });

    return code;
  }

  function formatInline(text) {
    var s = escapeHtml(text);

    // Inline code first (stash to avoid bold/italic clashes inside code)
    var codeStash = [];
    s = s.replace(/`([^`]+)`/g, function (_, c) {
      var k = "@@IC" + codeStash.length + "@@";
      codeStash.push("<code>" + c + "</code>");
      return k;
    });

    // Links [text](url)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    // Bold
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    s = s.replace(/@@IC(\d+)@@/g, function (_, i) {
      return codeStash[Number(i)] || "";
    });
    return s;
  }

  function parseMarkdown(md) {
    var lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    var html = [];
    var toc = [];
    var i = 0;
    var headingCounter = 0;

    while (i < lines.length) {
      var line = lines[i];
      var trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced Code Block
      if (trimmed.startsWith("```")) {
        var lang = trimmed.slice(3).trim() || "text";
        var codeLines = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i++;
        }
        i++; // skip closing fence
        var raw = codeLines.join("\n");
        var encodedRaw = encodeURIComponent(raw);
        html.push(
          '<div class="code-block-wrap">' +
            '<div class="code-block-head">' +
              "<span>" + escapeHtml(lang.toUpperCase()) + "</span>" +
              '<button type="button" class="code-copy-btn" data-copy="' + encodedRaw + '">复制代码</button>' +
            "</div>" +
            "<pre><code>" + highlightCode(raw, lang) + "</code></pre>" +
          "</div>"
        );
        continue;
      }

      // Headings ## or ###
      var headingMatch = trimmed.match(/^(#{2,3})\s+(.+)$/);
      if (headingMatch) {
        var level = headingMatch[1].length;
        var rawHeading = headingMatch[2].trim();
        headingCounter++;
        var id = "sec-" + headingCounter;
        toc.push({ id: id, text: rawHeading.replace(/[*`]/g, ""), level: level });
        html.push("<h" + level + ' id="' + id + '">' + formatInline(rawHeading) + "</h" + level + ">");
        i++;
        continue;
      }

      // Callout or Blockquote
      if (trimmed.startsWith(">")) {
        var bqLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          bqLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        var first = bqLines[0] || "";
        var calloutMatch = first.match(/^\[!(TIP|NOTE|WARNING)\]\s*(.*)$/i);
        if (calloutMatch) {
          var kind = calloutMatch[1].toLowerCase();
          var cls = kind === "warning" ? "warn" : kind;
          var labelMap = { tip: "✦ TIP · 技巧", note: "◈ NOTE · 笔记", warning: "⚡ OPEN QUESTION · 思考" };
          var bodyLines = bqLines.slice(1);
          if (calloutMatch[2]) bodyLines.unshift(calloutMatch[2]);
          html.push(
            '<div class="md-callout ' + cls + '">' +
              '<div class="md-callout-title">' + (labelMap[kind] || kind.toUpperCase()) + "</div>" +
              "<p>" + formatInline(bodyLines.join(" ")) + "</p>" +
            "</div>"
          );
        } else {
          html.push("<blockquote><p>" + formatInline(bqLines.join(" ")) + "</p></blockquote>");
        }
        continue;
      }

      // Markdown Table
      if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|/.test(lines[i + 1])) {
        var headerCells = trimmed.replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
        i += 2; // skip header & separator
        var rowsHtml = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          var cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
          rowsHtml.push("<tr>" + cells.map(function (c) { return "<td>" + formatInline(c) + "</td>"; }).join("") + "</tr>");
          i++;
        }
        html.push(
          '<div style="overflow-x:auto"><table><thead><tr>' +
            headerCells.map(function (c) { return "<th>" + formatInline(c) + "</th>"; }).join("") +
          "</tr></thead><tbody>" + rowsHtml.join("") + "</tbody></table></div>"
        );
        continue;
      }

      // Unordered List (including task checkboxes)
      if (/^[-*]\s+/.test(trimmed)) {
        var ulItems = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          var item = lines[i].trim().replace(/^[-*]\s+/, "");
          if (/^\[x\]\s+/i.test(item)) {
            item = "✅ " + item.replace(/^\[x\]\s+/i, "");
          } else if (/^\[\s\]\s+/.test(item)) {
            item = "⬜ " + item.replace(/^\[\s\]\s+/, "");
          }
          ulItems.push("<li>" + formatInline(item) + "</li>");
          i++;
        }
        html.push("<ul>" + ulItems.join("") + "</ul>");
        continue;
      }

      // Ordered List
      if (/^\d+\.\s+/.test(trimmed)) {
        var olItems = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          var oItem = lines[i].trim().replace(/^\d+\.\s+/, "");
          olItems.push("<li>" + formatInline(oItem) + "</li>");
          i++;
        }
        html.push("<ol>" + olItems.join("") + "</ol>");
        continue;
      }

      // Horizontal Rule
      if (/^---+$/.test(trimmed)) {
        html.push("<hr>");
        i++;
        continue;
      }

      // Paragraph
      var paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !lines[i].trim().startsWith("#") &&
        !lines[i].trim().startsWith("```") &&
        !lines[i].trim().startsWith(">") &&
        !/^[-*]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }
      html.push("<p>" + formatInline(paraLines.join(" ")) + "</p>");
    }

    return {
      html: html.join("\n"),
      toc: toc
    };
  }

  window.ZBlog.markdown = {
    parse: parseMarkdown
  };
})();
