// Every part of the page reads and works without this script; it adds the
// receipt demo, the install tabs, copying, and closing the phone menu.
(function () {
  "use strict";

  var byId = function (id) { return document.getElementById(id); };

  // --- Phone menu ---
  var menu = byId("nav-menu");
  menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary").focus();
  });
  document.addEventListener("click", function (event) {
    if (!menu.contains(event.target)) menu.open = false;
  });

  // --- Receipt demo ---
  // The outcomes follow docs/evidence/receipts: a changed input or agreement
  // makes a receipt stale; an edit outside its declared inputs does not.
  var EDITS = {
    code: { row: "code", state: "stale", status: "STALE", text: "src/profile.ts is now c20a…",
      note: "The code changed after this check ran. Land is blocked until it runs again." },
    agreement: { row: "agreement", state: "stale", status: "STALE", text: "now revision e4d7…",
      note: "The promise changed, so the old result no longer proves it. Land is blocked until it runs again." },
    readme: { row: null, state: "pass", status: "PASS",
      note: "Still current. This check does not depend on README.md, so its result is reused." }
  };
  var CURRENT = { code: "src/profile.ts at 7f31…", agreement: "revision a90c…" };
  var RERUN = { code: "src/profile.ts at c20a…", agreement: "revision e4d7…" };
  var receipt = byId("receipt");
  var proveAgain = byId("prove-again");
  var edits = document.querySelectorAll("[data-edit]");
  var stale = null;

  function show(state, status, note, changedRow) {
    receipt.dataset.state = state;
    byId("receipt-status").textContent = status;
    byId("receipt-note").textContent = note;
    receipt.querySelectorAll("[data-row]").forEach(function (row) {
      row.classList.toggle("is-changed", row.dataset.row === changedRow);
    });
  }

  edits.forEach(function (button) {
    button.addEventListener("click", function () {
      var edit = EDITS[button.dataset.edit];
      byId("receipt-code").textContent = CURRENT.code;
      byId("receipt-agreement").textContent = CURRENT.agreement;
      if (edit.row) byId("receipt-" + edit.row).textContent = edit.text;
      stale = edit.row;
      show(edit.state, edit.status, edit.note, edit.row);
      // On a phone the receipt sits below the buttons: bring the result into view.
      receipt.scrollIntoView({ block: "nearest" });
    });
  });
  proveAgain.addEventListener("click", function () {
    if (receipt.dataset.state !== "stale") {
      show("pass", "PASS", "Nothing it checks changed, so the receipt was reused. The check did not run.", null);
      return;
    }
    byId("receipt-" + stale).textContent = RERUN[stale];
    show("pass", "PASS", "The check ran again on what you have now. It counts as proof.", null);
  });
  byId("try").hidden = false;
  proveAgain.hidden = false;

  // --- Install tabs ---
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  var panelOf = function (tab) { return byId(tab.getAttribute("aria-controls")); };
  function select(tab, focus) {
    tabs.forEach(function (item) {
      var active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      panelOf(item).hidden = !active;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () { select(tab, false); });
    tab.addEventListener("keydown", function (event) {
      var step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      select(tabs[(index + step + tabs.length) % tabs.length], true);
    });
  });
  select(tabs[0], false);
  byId("install-tabs").hidden = false;

  // --- Copy ---
  var copy = byId("copy-install");
  var restore = 0;
  function report(label, message) {
    copy.textContent = label;
    byId("copy-status").textContent = message;
    window.clearTimeout(restore);
    restore = window.setTimeout(function () {
      copy.textContent = "Copy";
      byId("copy-status").textContent = "";
    }, 2400);
  }
  copy.addEventListener("click", function () {
    var code = panelOf(tabs.find(function (tab) { return tab.tabIndex === 0; })).querySelector("code");
    navigator.clipboard.writeText(code.textContent).then(function () {
      report("Copied", "Install commands copied");
    }, function () {
      window.getSelection().selectAllChildren(code);
      report("Press Ctrl or ⌘ C", "Could not copy. The commands are selected, so you can copy them.");
    });
  });
  copy.hidden = !(navigator.clipboard && navigator.clipboard.writeText);
})();
