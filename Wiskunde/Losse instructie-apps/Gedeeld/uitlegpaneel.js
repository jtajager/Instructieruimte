"use strict";

(() => {
    const trigger = document.querySelector("#help-tab");
    const panel = document.querySelector("#app-help-panel");
    const closeButton = document.querySelector("#app-help-close");
    const backdrop = document.querySelector("#app-help-backdrop");

    if (!trigger || !panel || !closeButton || !backdrop) {
        throw new Error("Het gedeelde app-uitlegpaneel mist vereiste elementen.");
    }

    const inertStates = new Map();
    let isOpen = false;

    function openPanel() {
        if (isOpen) return;

        for (const child of document.body.children) {
            if (child === panel || child === backdrop) continue;
            inertStates.set(child, child.inert);
            child.inert = true;
        }

        isOpen = true;
        panel.inert = false;
        panel.classList.add("is-open");
        panel.setAttribute("aria-hidden", "false");
        trigger.setAttribute("aria-expanded", "true");
        backdrop.hidden = false;
        closeButton.focus();
    }

    function closePanel() {
        if (!isOpen) return;

        isOpen = false;
        panel.classList.remove("is-open");
        panel.setAttribute("aria-hidden", "true");
        panel.inert = true;
        trigger.setAttribute("aria-expanded", "false");
        backdrop.hidden = true;

        for (const [element, wasInert] of inertStates) {
            element.inert = wasInert;
        }
        inertStates.clear();

        trigger.focus();
    }

    trigger.addEventListener("click", openPanel);
    closeButton.addEventListener("click", closePanel);
    backdrop.addEventListener("click", closePanel);
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isOpen) {
            closePanel();
            event.stopImmediatePropagation();
        }
    }, true);
})();
