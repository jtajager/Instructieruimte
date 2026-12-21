"use strict";

const mathColor = (tokenName) => getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
const form = document.getElementById("sum-form");
const input = document.getElementById("sum-input");
const inputError = document.getElementById("input-error");
const libraryError = document.getElementById("library-error");
const formula = document.getElementById("formula");
const boardElement = document.getElementById("number-line");
const previous = document.getElementById("previous");
const next = document.getElementById("next");
const newExercise = document.getElementById("new-exercise");
const controls = document.querySelector(".controls");
const swapControls = document.getElementById("swap-controls");
const swapControlsGroup = document.getElementById("swap-controls-group");
const stepControls = document.querySelector(".step-controls");
const stepStatus = document.getElementById("step-status");
const boardFrame = document.querySelector(".board-frame");
let currentSum = { first: -3, operator: "-", second: 6 };
let step = -1;
let board = null;
let formulaQueue = Promise.resolve();

function parseSum(value) {
    const match = value.replace(/−/g, "-").match(/^\s*([+-]?\d+)\s*([+-])\s*(?:\(\s*([+-]?\d+)\s*\)|([+-]?\d+))\s*$/);
    if (!match) {
        return null;
    }
    const first = Number(match[1]);
    const second = Number(match[3] === undefined ? match[4] : match[3]);
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(second) || Math.abs(first) > 20 || Math.abs(second) > 20) {
        return null;
    }
    return { first, operator: match[2], second };
}

function displayNumber(number) {
    return String(number).replace("-", "−");
}

function showLibraryError(message) {
    libraryError.hidden = false;
    if (!libraryError.textContent.includes(message)) {
        libraryError.textContent = [libraryError.textContent, message].filter(Boolean).join(" ");
    }
}

function needsRewrite() {
    return currentSum.operator === "+" && currentSum.second < 0;
}

function formatNumber(number) {
    return number < 0 ? `\\text{⁻}\\,${Math.abs(number)}` : String(number);
}

function renderFormula(result) {
    const first = formatNumber(currentSum.first);
    const rewrite = needsRewrite() && step >= -1;
    const operator = rewrite ? "-" : currentSum.operator;
    const second = formatNumber(rewrite ? Math.abs(currentSum.second) : currentSum.second);
    const delta = currentSum.operator === "+" ? currentSum.second : -currentSum.second;
    const showRewrite = needsRewrite() && step >= -1;
    const rewriteLayout = needsRewrite();
    const parts = rewriteLayout ? [
        { tex: first, className: "formula-part rewrite-first-top" },
        { tex: "+", className: "formula-part rewrite-plus-top" },
        { tex: formatNumber(currentSum.second), className: "formula-part rewrite-number-top" },
        ...(showRewrite ? [
            { text: "", className: "rewrite-highlight", decoration: true },
            { text: "", className: "rewrite-arrow", decoration: true },
            { tex: first, className: `formula-part formula-first rewrite-first-bottom${step >= 0 ? " marked" : ""}` },
            { tex: "-", className: `formula-part formula-operator rewrite-sign-bottom${step >= 1 && delta !== 0 ? " marked minus" : ""}` },
            { tex: step === 2 ? `\\underline{${second}}` : second, className: "formula-part rewrite-number-bottom" }
        ] : []),
        { tex: `= ${formatNumber(result)}`, className: `formula-part rewrite-result${step === 3 ? "" : " rewrite-placeholder"}` }
    ] : [
        { tex: first, className: `formula-part formula-first${step >= 0 ? " marked" : ""}` },
        { tex: operator, className: `formula-part formula-operator${step >= 1 && delta !== 0 ? ` marked ${operator === "+" ? "plus" : "minus"}` : ""}` },
        { tex: step === 2 ? `\\underline{${second}}` : second, className: "formula-part" }
    ];
    if (step === 3 && !rewriteLayout) {
        parts.push({ tex: `= ${formatNumber(result)}`, className: "formula-part" });
    }
    const spokenSecond = rewrite ? Math.abs(currentSum.second) : currentSum.second;
    const spokenSum = `De som: ${displayNumber(currentSum.first)} ${operator === "+" ? "plus" : "min"} ${displayNumber(spokenSecond)}${step === 3 ? ` is ${displayNumber(result)}` : ""}`;
    formula.setAttribute("aria-label", showRewrite ? `De som: ${displayNumber(currentSum.first)} plus ${displayNumber(currentSum.second)} wordt ${displayNumber(currentSum.first)} min ${displayNumber(spokenSecond)}${step === 3 ? ` is ${displayNumber(result)}` : ""}.` : spokenSum);
    formulaQueue = formulaQueue.then(async () => {
        formula.classList.toggle("rewrite-view", rewriteLayout);
        if (!window.MathJax || !window.MathJax.startup) {
            formula.classList.remove("rewrite-view");
            formula.textContent = showRewrite
                ? `${displayNumber(currentSum.first)} + ${displayNumber(currentSum.second)} → ${displayNumber(currentSum.first)} − ${displayNumber(spokenSecond)}${step === 3 ? ` = ${displayNumber(result)}` : ""}`
                : `${displayNumber(currentSum.first)} ${operator} ${displayNumber(spokenSecond)}${step === 3 ? ` = ${displayNumber(result)}` : ""}`;
            showLibraryError("De formuleweergave kon niet worden geladen. Controleer je internetverbinding en laad de pagina opnieuw.");
            return;
        }
        await window.MathJax.startup.promise;
        window.MathJax.typesetClear([formula]);
        formula.replaceChildren(...parts.map((part) => {
            const element = document.createElement("span");
            element.className = part.className;
            element.textContent = part.decoration ? part.text : `\\(${part.tex}\\)`;
            if (part.decoration || part.className.includes("rewrite-placeholder")) {
                element.setAttribute("aria-hidden", "true");
            }
            return element;
        }));
        await window.MathJax.typesetPromise([formula]);
    }).catch((error) => {
        console.error("De formule kon niet worden weergegeven:", error);
        showLibraryError("De formuleweergave is mislukt. Laad de pagina opnieuw.");
    });
}

function drawNumberLine(delta, result, description) {
    if (!window.JXG) {
        showLibraryError("De getallenlijn kon niet worden geladen. Controleer je internetverbinding en laad de pagina opnieuw.");
        return;
    }
    if (board) {
        JXG.JSXGraph.freeBoard(board);
    }
    const min = Math.min(0, currentSum.first, result) - 1;
    const max = Math.max(0, currentSum.first, result) + 1;
    const span = max - min;
    const padding = Math.max(1.2, span * 0.06);
    board = JXG.JSXGraph.initBoard("number-line", {
        boundingbox: [min - padding, 4, max + padding, -2],
        axis: false,
        showNavigation: false,
        showCopyright: false,
        pan: { enabled: false },
        zoom: { enabled: false },
        keyboard: { enabled: false }
    });
    const fixed = { fixed: true, highlight: false };
    board.create("segment", [[min - 0.4, 0], [max + 0.4, 0]], { ...fixed, strokeColor: mathColor("--wiskunde-tekst-gedempt"), strokeWidth: 2, lastArrow: true });
    const pixelsPerUnit = boardElement.clientWidth / (span + 2 * padding);
    const labelSpacing = 36 / pixelsPerUnit;
    const labelInterval = [1, 2, 5, 10, 20, 50].find((interval) => interval >= labelSpacing) || 50;
    const essential = [...new Set([currentSum.first, result])].sort((a, b) => a - b);
    for (let value = min; value <= max; value += 1) {
        board.create("segment", [[value, -0.10], [value, 0.10]], { ...fixed, strokeColor: mathColor("--wiskunde-tekst-gedempt"), strokeWidth: 2 });
        const essentialIndex = essential.indexOf(value);
        const isEssential = essentialIndex !== -1;
        const closeToEssential = essential.some((point) => Math.abs(point - value) < labelSpacing);
        if (isEssential || (value % labelInterval === 0 && !closeToEssential)) {
            const lowerLabel = essentialIndex === 1 && (essential[1] - essential[0]) < labelSpacing;
            board.create("text", [value, lowerLabel ? -0.8 : -0.35, displayNumber(value)], { ...fixed, anchorX: "middle", anchorY: "top", fontSize: 14, strokeColor: mathColor("--wiskunde-tekst"), cssClass: "line-number" });
        }
    }
    if (step >= 0) {
        board.create("point", [currentSum.first, 0], { ...fixed, name: "", size: 5, strokeColor: mathColor("--wiskunde-blauw"), fillColor: mathColor("--wiskunde-blauw") });
    }
    if (step >= 1 && delta !== 0) {
        const direction = Math.sign(delta);
        const arrowColor = needsRewrite() || currentSum.operator === "-"
            ? mathColor("--wiskunde-negatief-bewerking")
            : mathColor("--wiskunde-positief-bewerking");
        const center = (min + max) / 2;
        const halfLength = (span + 2 * padding) * 0.09;
        board.create("segment", [[center - direction * halfLength, 3.05], [center + direction * halfLength, 3.05]], { ...fixed, strokeColor: arrowColor, strokeWidth: 3, lastArrow: true });
        board.create("text", [center, 3.45, direction < 0 ? "naar links" : "naar rechts"], { ...fixed, anchorX: "middle", fontSize: 15, strokeColor: arrowColor });
    }
    if (step >= 2 && delta !== 0) {
        const start = currentSum.first;
        board.create("curve", [
            (t) => start + delta * t,
            (t) => 0.08 + 2.2 * 4 * t * (1 - t),
            0, 1
        ], { ...fixed, strokeColor: mathColor("--wiskunde-blauw"), strokeWidth: 3, lastArrow: true });
        board.create("text", [(start + result) / 2, 2.55, `${Math.abs(delta)} ${Math.abs(delta) === 1 ? "stap" : "stappen"}`], { ...fixed, anchorX: "middle", fontSize: 15, strokeColor: mathColor("--wiskunde-blauw") });
    }
    if (step === 3 && delta !== 0) {
        board.create("point", [result, 0], { ...fixed, name: "", size: 5, strokeColor: mathColor("--wiskunde-tekst"), fillColor: mathColor("--wiskunde-tekst") });
    }
    boardElement.setAttribute("aria-label", `Getallenlijn van ${displayNumber(min)} tot ${displayNumber(max)}. ${description}`);
}

function render() {
    const { first, operator, second } = currentSum;
    const delta = operator === "+" ? second : -second;
    const result = first + delta;
    const direction = delta < 0 ? "links" : "rechts";
    const distance = Math.abs(delta);
    const steps = [
        {
            title: "Begin bij het eerste getal",
            description: `Zoek ${displayNumber(first)} op de getallenlijn. Daar zetten we een stip.`
        },
        {
            title: "Kijk welke kant je op gaat",
            description: delta === 0
                ? "Je telt 0 op of trekt 0 af. Je blijft op dezelfde plek."
                : second < 0
                    ? `${operator === "+" ? "Een negatief getal optellen" : "Een negatief getal aftrekken"} betekent dat je naar ${direction} gaat.`
                    : `${operator === "+" ? "Bij optellen" : "Bij aftrekken"} ga je naar ${direction}.`
        },
        {
            title: "Maak de sprong",
            description: delta === 0
                ? `Je maakt geen sprong en blijft op ${displayNumber(first)}.`
                : `Begin bij ${displayNumber(first)} en ga ${distance} ${distance === 1 ? "stap" : "stappen"} naar ${direction}.`
        },
        {
            title: "Lees het antwoord af",
            description: `Je komt uit bij ${displayNumber(result)}. Het antwoord is ${displayNumber(result)}.`
        }
    ];
    const rewrite = needsRewrite();
    const label = step === (rewrite ? -2 : -1) ? "Opdracht" : `Stap ${step + (rewrite ? 2 : 1)} van ${rewrite ? 5 : 4}`;
    const currentStep = step === -2 || (!rewrite && step === -1)
        ? { title: "De opdracht", description: `De som is ${displayNumber(first)} ${operator === "+" ? "plus" : "min"} ${displayNumber(second)}.` }
        : step === -1
            ? { title: "Schrijf de som anders", description: `Plus een negatief getal wordt min: ${displayNumber(first)} min ${Math.abs(second)}.` }
            : steps[step];
    stepStatus.textContent = `${label}. ${currentStep.title}. ${currentStep.description}`;
    previous.disabled = step === (rewrite ? -2 : -1);
    next.disabled = step === 3;
    renderFormula(result);
    drawNumberLine(delta, result, currentStep.description);
}

function startSum(sum) {
    inputError.hidden = true;
    input.removeAttribute("aria-invalid");
    currentSum = sum;
    step = needsRewrite() ? -2 : -1;
    render();
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const parsed = parseSum(input.value);
    if (!parsed) {
        inputError.textContent = "Vul een som in met twee hele getallen van −20 tot en met 20, bijvoorbeeld −3 − 6.";
        inputError.hidden = false;
        input.setAttribute("aria-invalid", "true");
        return;
    }
    startSum(parsed);
});

newExercise.addEventListener("click", () => {
    const first = Math.floor(Math.random() * 21) - 10;
    const operator = Math.random() < 0.5 ? "+" : "-";
    const minimumSecond = operator === "+" ? -10 : 0;
    let second = Math.floor(Math.random() * (21 - minimumSecond)) + minimumSecond;
    if (first === currentSum.first && operator === currentSum.operator && second === currentSum.second) {
        second = second === 20 ? minimumSecond : second + 1;
    }
    input.value = `${first} ${operator} ${second}`;
    startSum({ first, operator, second });
});

previous.addEventListener("click", () => {
    if (step > (needsRewrite() ? -2 : -1)) {
        step -= 1;
        render();
    }
});
next.addEventListener("click", () => {
    if (step < 3) {
        step += 1;
        render();

        let boardWidth = boardFrame.clientWidth;
        new ResizeObserver(() => {
            const width = boardFrame.clientWidth;
            if (width > 0 && width !== boardWidth) {
                boardWidth = width;
                render();
            }
        }).observe(boardFrame);
    }
});

swapControls.addEventListener("click", () => {
    const mirrored = controls.classList.toggle("mirrored");
    controls.insertBefore(mirrored ? stepControls : form, swapControlsGroup);
    controls.insertBefore(mirrored ? form : stepControls, stepStatus);
    swapControls.setAttribute("aria-pressed", String(mirrored));
});

render();
