"use strict";

(() => {
    const bar = document.querySelector(".natuurkunde-knoppenbalk");
    const updateHeight = () => {
        document.documentElement.style.setProperty(
            "--natuurkunde-knoppenbalk-hoogte",
            `${Math.ceil(bar.getBoundingClientRect().height)}px`
        );
    };

    updateHeight();
    window.addEventListener("resize", updateHeight);
    if ("ResizeObserver" in window) {
        new ResizeObserver(updateHeight).observe(bar);
    }
})();
