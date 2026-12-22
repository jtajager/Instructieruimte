"use strict";

(() => {
    const tab = document.querySelector("#help-tab");
    const panel = document.querySelector("#app-help-panel");
    const closeButton = document.querySelector("#app-help-close");
    const backdrop = document.querySelector("#app-help-backdrop");

    function openPanel() {
        panel.inert = false;
        panel.classList.add("is-open");
        panel.setAttribute("aria-hidden", "false");
        tab.setAttribute("aria-expanded", "true");
        backdrop.hidden = false;
        closeButton.focus();
    }

    function closePanel() {
        tab.focus();
        panel.classList.remove("is-open");
        panel.setAttribute("aria-hidden", "true");
        panel.inert = true;
        tab.setAttribute("aria-expanded", "false");
        backdrop.hidden = true;
    }

    tab.addEventListener("click", openPanel);
    closeButton.addEventListener("click", closePanel);
    backdrop.addEventListener("click", closePanel);
    panel.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") {
            event.stopPropagation();
        }
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && panel.classList.contains("is-open")) {
            closePanel();
            event.stopImmediatePropagation();
        }
    });
})();
