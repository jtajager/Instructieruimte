"use strict";

(() => {
    const help = document.querySelector(".shortcut-help");
    const helpButton = help.querySelector(".shortcut-help-button");

    function setHelpOpen(open) {
        help.classList.toggle("is-open", open);
        helpButton.setAttribute("aria-expanded", String(open));
    }

    helpButton.addEventListener("click", () => {
        setHelpOpen(!help.classList.contains("is-open"));
    });
    helpButton.addEventListener("pointerleave", (event) => {
        if (event.pointerType !== "touch") setHelpOpen(false);
    });
    helpButton.addEventListener("blur", () => setHelpOpen(false));
    document.addEventListener("pointerdown", (event) => {
        if (!help.contains(event.target)) setHelpOpen(false);
    });

    document.addEventListener("keydown", (event) => {
        if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
        const target = event.target;
        if (target instanceof Element && target.closest("input, textarea, select, math-field, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox'], [role='slider']")) return;
        if (event.shiftKey && event.key.startsWith("Arrow")) return;

        const key = event.key.toLowerCase();
        const control = [...document.querySelectorAll("[data-shortcut]")].find((element) =>
            element.dataset.shortcut.toLowerCase().split(" ").includes(key)
            && !element.disabled
            && !element.closest("[hidden]")
            && element.getClientRects().length > 0
        );
        if (control) {
            event.preventDefault();
            control.click();
        }
    });
})();
