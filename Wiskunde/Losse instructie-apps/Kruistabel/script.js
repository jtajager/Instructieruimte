const inputIds = ["a1", "b1", "a2", "b2"];
const inputs = Object.fromEntries(
    inputIds.map((id) => [id, document.getElementById(`cell-${id}`)])
);
const previousButton = document.getElementById("previous-button");
const nextButton = document.getElementById("next-button");
const restartButton = document.getElementById("restart-button");
const swapControlsButton = document.getElementById("swap-controls-button");
const swapControlsGroup = document.getElementById("swap-controls-group");
const settingsControl = document.getElementById("settings-control");
const settingsButton = document.getElementById("settings-button");
const settingsMenu = document.getElementById("settings-menu");
const leftControls = document.getElementById("left-controls");
const centerControls = document.getElementById("center-controls");
const rightControls = document.getElementById("right-controls");
const blueWorkPanel = document.getElementById("blue-work-panel");
const stepControls = document.querySelector(".step-controls");
const crossTable = document.querySelector(".cross-table");
const equationPanel = document.getElementById("equation-panel");
const equation = document.getElementById("equation");
const diagonalOverlay = document.querySelector(".diagonal-overlay");
const diagonalLine = document.getElementById("diagonal-line");
const fractionNotationToggle = document.getElementById("fraction-notation");
const tableLabelsToggle = document.getElementById("table-labels");
const rowLabel1 = document.getElementById("row-label-1");
const rowLabel2 = document.getElementById("row-label-2");
const tableLabelsTip = document.getElementById("table-labels-tip");
const instructionSteps = Array.from({ length: 6 }, (_, index) =>
    document.getElementById(`instruction-step-${index + 1}`)
);
const assignmentsModeButton = document.getElementById("assignments-mode-button");
const assignmentControls = document.getElementById("assignment-controls");
const closeAssignmentButton = document.getElementById("close-assignment-button");
const subjectSelect = document.getElementById("subject-select");
const exerciseSelect = document.getElementById("exercise-select");
const catalogStatus = document.getElementById("catalog-status");
const workArea = document.getElementById("work-area");
const exercisePrompt = document.getElementById("exercise-prompt");
const exerciseCategory = document.getElementById("exercise-category");
const exerciseTitle = document.getElementById("exercise-title");
const exerciseDescription = document.getElementById("exercise-description");
const preparationStep = document.getElementById("preparation-step");
const preparationExplanation = document.getElementById("preparation-explanation");
const preparationEquation = document.getElementById("preparation-equation");
const instructionPanel = document.getElementById("instruction-panel");
const instructionsToggleButton = document.getElementById("instructions-toggle-button");

let currentStep = 1;
let controlsSwapped = false;
let instructionsVisible = true;
let preferredCrossTableWidth = null;
let preparationShown = false;
let exerciseStarted = false;
let exerciseProgress = 0;
let exerciseCalculationStarted = false;
let selectedExercise = null;
let exerciseCatalog = [];
let currentMode = "practice";

const baseCrossTableWidth = 210;
const textMeasureContext = document.createElement("canvas").getContext("2d");

function fitEquation() {
    const math = equation.querySelector("mjx-math");
    if (!math) {
        return;
    }

    equation.style.fontSize = "";
    const availableWidth = equation.clientWidth;
    const mathWidth = math.getBoundingClientRect().width;
    const baseFontSize = Number.parseFloat(getComputedStyle(equation).fontSize);
    if (mathWidth > availableWidth && availableWidth > 0) {
        const fittedSize = baseFontSize * availableWidth / mathWidth * 0.96;
        equation.style.fontSize = `${fittedSize}px`;
    }
}

function updateCrossTableSize() {
    const panelStyle = getComputedStyle(blueWorkPanel);
    const availableWidth = blueWorkPanel.clientWidth
        - Number.parseFloat(panelStyle.paddingLeft)
        - Number.parseFloat(panelStyle.paddingRight);
    if (availableWidth <= 0) {
        return;
    }

    const values = inputIds.map((id) => inputs[id].value.trim());
    const longestValue = values.reduce(
        (longest, value) => value.length > longest.length ? value : longest,
        ""
    );
    let targetWidth = preferredCrossTableWidth ?? baseCrossTableWidth;
    if (tableLabelsToggle.checked) {
        const rowLabels = [rowLabel1.value.trim(), rowLabel2.value.trim()];
        const minimumLabelWidth = 72;
        const minimumDataWidth = 160;
        let measuredLabelWidth = 0;
        if (textMeasureContext) {
            textMeasureContext.font = getComputedStyle(rowLabel1).font;
            measuredLabelWidth = rowLabels.reduce(
                (widest, label) => Math.max(widest, textMeasureContext.measureText(label).width),
                0
            );
        }
        const maximumLabelWidth = Math.max(
            minimumLabelWidth,
            availableWidth - minimumDataWidth
        );
        const labelWidth = Math.min(
            maximumLabelWidth,
            Math.max(minimumLabelWidth, Math.ceil(measuredLabelWidth + 16))
        );
        const dataWidth = Math.min(
            baseCrossTableWidth,
            Math.max(0, availableWidth - labelWidth)
        );
        targetWidth = dataWidth + labelWidth;
        crossTable.style.setProperty("--row-label-width", `${labelWidth}px`);
    } else {
        crossTable.style.removeProperty("--row-label-width");
    }
    crossTable.style.width = `${Math.min(targetWidth, availableWidth)}px`;

    inputIds.forEach((id) => {
        inputs[id].style.fontSize = "";
    });
    if (!textMeasureContext) {
        return;
    }

    const baseFontSize = Number.parseFloat(getComputedStyle(inputs.a1).fontSize);
    textMeasureContext.font = getComputedStyle(inputs.a1).font;
    const sample = longestValue.length >= 6 ? longestValue : "000000";
    const textWidth = textMeasureContext.measureText(sample).width;
    const inputStyle = getComputedStyle(inputs.a1);
    const inputContentWidth = inputs.a1.parentElement.clientWidth * 0.96
        - Number.parseFloat(inputStyle.paddingLeft)
        - Number.parseFloat(inputStyle.paddingRight);
    const fontScale = Math.min(1, inputContentWidth / textWidth);

    if (fontScale < 1) {
        inputIds.forEach((id) => {
            const value = inputs[id].value.trim();
            if (!value) {
                return;
            }
            textMeasureContext.font = inputStyle.font;
            const valueWidth = textMeasureContext.measureText(value).width;
            if (valueWidth > inputContentWidth) {
                inputs[id].style.fontSize = `${baseFontSize * inputContentWidth / valueWidth}px`;
            }
        });
    }
}

const equationResizeObserver = new ResizeObserver(fitEquation);
equationResizeObserver.observe(equation);

const crossTableResizeObserver = new ResizeObserver(updateCrossTableSize);
crossTableResizeObserver.observe(blueWorkPanel);

function readTable() {
    const values = Object.fromEntries(
        inputIds.map((id) => [id, inputs[id].value.trim()])
    );
    const questionCells = inputIds.filter((id) => values[id] === "?");
    const invalidCells = inputIds.filter((id) => {
        if (values[id] === "?") {
            return false;
        }
        return !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:\s+[a-zA-Z€$%²³]+)*$/.test(values[id]);
    });

    return {
        values,
        valid: questionCells.length === 1 && invalidCells.length === 0,
        questionCell: questionCells[0],
        invalidCells
    };
}

function mathNumber(value) {
    const match = value.match(/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))(?:\s+(.+))?$/);
    if (!match) {
        return value.replace(",", "{,}");
    }

    const number = match[1].replace(",", "{,}");
    return match[2] ? `${number}\\,\\text{${match[2]}}` : number;
}

function parseTableNumber(value) {
    const match = value.match(/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))/);
    return match ? Number(match[1].replace(",", ".")) : Number.NaN;
}

function mathResult(value) {
    const [coefficient, exponent] = value.toString().split("e");
    const localizedCoefficient = coefficient.replace(".", "{,}");
    return exponent === undefined
        ? localizedCoefficient
        : `${localizedCoefficient} \\times 10^{${Number(exponent)}}`;
}

function calculatorResult(value) {
    const absoluteValue = Math.abs(value);
    if (absoluteValue === 0) {
        return "0";
    }

    const integerDigits = absoluteValue < 1
        ? 1
        : Math.floor(Math.log10(absoluteValue)) + 1;
    if (integerDigits > 10) {
        return mathResult(value.toExponential(9));
    }

    const decimalPlaces = 10 - integerDigits;
    const rounded = Number(value.toFixed(decimalPlaces));
    if (rounded === 0 || Math.abs(rounded) >= 1e10) {
        return mathResult(value.toExponential(9));
    }

    const [integer, fraction] = rounded.toFixed(decimalPlaces).split(".");
    const trimmedFraction = fraction?.replace(/0+$/, "");
    const displayValue = trimmedFraction ? `${integer}.${trimmedFraction}` : integer;
    return mathResult(displayValue);
}

function knownDiagonal(questionCell) {
    return ["a1", "b2"].includes(questionCell) ? ["a2", "b1"] : ["a1", "b2"];
}

function unusedCell(questionCell, diagonal) {
    return inputIds.find((id) => id !== questionCell && !diagonal.includes(id));
}

function exerciseActions() {
    if (!selectedExercise) {
        return [];
    }

    return selectedExercise.invulvolgorde.flatMap((cells) => {
        const actions = [];
        if (selectedExercise.voorbereiding && cells.includes(selectedExercise.voorbereiding.cel)) {
            actions.push({ type: "preparation" });
        }
        actions.push({ type: "fill", cells });
        return actions;
    });
}

function showPreparation() {
    preparationShown = true;
    preparationExplanation.textContent = selectedExercise["voorberekening-toelichting"]
        || "Bereken deze waarde eerst en noteer deze in de tabel.";
    preparationExplanation.hidden = false;
    preparationEquation.innerHTML = `\\(${selectedExercise.voorbereiding.berekening}\\)`;
    if (window.MathJax && window.MathJax.typesetPromise) {
        if (window.MathJax.typesetClear) {
            window.MathJax.typesetClear([preparationEquation]);
        }
        window.MathJax.typesetPromise([preparationEquation]);
    }
}

function hidePreparation() {
    preparationShown = false;
    preparationExplanation.textContent = "";
    preparationExplanation.hidden = true;
    preparationEquation.innerHTML = "";
}

function renderEquation(table) {
    const diagonal = knownDiagonal(table.questionCell);
    const factors = diagonal.map((id) => mathNumber(table.values[id]));
    const product = `${factors[0]} \\times ${factors[1]}`;
    let formula = "? =";
    let answer = "";

    if (currentStep >= 2) {
        formula += ` ${product}`;
    }

    if (currentStep >= 3) {
        const unused = unusedCell(table.questionCell, diagonal);
        const divisor = mathNumber(table.values[unused]);
        formula = fractionNotationToggle.checked
            ? `? = \\frac{${product}}{${divisor}}`
            : `? = ${product} : ${divisor}`;
    }

    if (currentStep >= 4) {
        const unused = unusedCell(table.questionCell, diagonal);
        const values = diagonal.map((id) => parseTableNumber(table.values[id]));
        const divisorValue = parseTableNumber(table.values[unused]);
        const result = values[0] * values[1] / divisorValue;
        if (divisorValue === 0) {
            answer = "= \\text{delen door 0 kan niet}";
        } else if (!Number.isFinite(result)) {
            answer = "= \\text{uitkomst valt buiten het bereik}";
        } else {
            answer = `= ${calculatorResult(result)}`;
        }
    }

    equation.style.fontSize = "";
    equation.innerHTML = `\\(\\mathsf{${formula}${answer ? ` ${answer}` : ""}}\\)`;
    equationPanel.hidden = false;
    const exerciseAnswer = equationPanel.querySelector(".exercise-answer");
    exerciseAnswer.textContent = currentStep >= 5 ? selectedExercise?.antwoord ?? "" : "";
    exerciseAnswer.hidden = !exerciseAnswer.textContent;

    const unused = unusedCell(table.questionCell, diagonal);
    inputIds.forEach((id) => {
        const input = inputs[id];
        const isCircled = currentStep >= 3 && id === unused;
        input.classList.toggle("is-circled", isCircled);
        input.style.removeProperty("--circled-width");
        if (isCircled && textMeasureContext) {
            const style = getComputedStyle(input);
            const padding = Number.parseFloat(style.paddingLeft)
                + Number.parseFloat(style.paddingRight);
            textMeasureContext.font = style.font;
            const textWidth = textMeasureContext.measureText(input.value.trim()).width;
            const maxWidth = input.parentElement.clientWidth * 0.96;
            const ringWidth = Math.min(textWidth + padding + 16, maxWidth);
            input.style.setProperty("--circled-width", `${ringWidth}px`);
        }
    });

    if (window.MathJax && window.MathJax.typesetPromise) {
        if (window.MathJax.typesetClear) {
            window.MathJax.typesetClear([equation]);
        }
        window.MathJax.typesetPromise([equation]).then(fitEquation);
    }
}

function positionSettingsMenu() {
    if (settingsMenu.hidden) {
        return;
    }

    const buttonBounds = settingsButton.getBoundingClientRect();
    const controlBounds = settingsControl.getBoundingClientRect();
    const left = buttonBounds.left;
    settingsMenu.style.maxWidth = `${Math.max(0, window.innerWidth - left - 12)}px`;
    settingsMenu.style.setProperty("--settings-menu-left", `${left}px`);
    const menuBounds = settingsMenu.getBoundingClientRect();
    const horizontalPadding = 12;
    const top = Math.max(
        horizontalPadding,
        buttonBounds.top - menuBounds.height - 8
    );

    settingsMenu.style.left = `${left - controlBounds.left}px`;
    settingsMenu.style.top = `${top - controlBounds.top}px`;
}

function updateControlLayout() {
    const leftButtons = controlsSwapped
        ? [swapControlsGroup]
        : [
            previousButton,
            nextButton,
            restartButton,
            instructionsToggleButton,
            settingsControl
        ];
    const rightButtons = controlsSwapped
        ? [
            settingsControl,
            instructionsToggleButton,
            restartButton,
            previousButton,
            nextButton
        ]
        : [swapControlsGroup];
    stepControls.classList.toggle("is-swapped", controlsSwapped);
    stepControls.classList.toggle("assignment-mode", currentMode === "assignments");
    assignmentsModeButton.hidden = currentMode === "assignments";
    assignmentControls.hidden = currentMode !== "assignments";
    leftControls.replaceChildren(...leftButtons);
    rightControls.replaceChildren(...rightButtons);
    instructionPanel.hidden = !instructionsVisible;
    workArea.classList.toggle("instructions-hidden", !instructionsVisible);
    instructionsToggleButton.classList.toggle("is-active", instructionsVisible);
    instructionsToggleButton.setAttribute("aria-pressed", String(instructionsVisible));
    instructionsToggleButton.setAttribute(
        "aria-label",
        instructionsVisible ? "Uitleg verbergen" : "Uitleg tonen"
    );
    instructionsToggleButton.title = instructionsVisible ? "Uitleg verbergen" : "Uitleg tonen";
    positionSettingsMenu();
}

function updateModeButtons() {
    assignmentsModeButton.setAttribute("aria-pressed", String(currentMode === "assignments"));
}

function setSettingsMenuOpen(isOpen) {
    settingsMenu.hidden = !isOpen;
    settingsButton.setAttribute("aria-expanded", String(isOpen));
    positionSettingsMenu();
}

function updateNextButtonLabel() {
    const start = currentMode === "assignments"
        && currentStep === 1
        && !exerciseStarted;
    nextButton.querySelector(".button-label-wide").textContent = start ? "Start (→)" : "Volgende (→)";
    nextButton.querySelector(".button-label-short").textContent = start ? "Start (→)" : "Volgende (→)";
    nextButton.dataset.shortcut = "ArrowRight";
}

function populateAssignmentOptions() {
    const selectedSubject = subjectSelect.value;
    const matchingExercises = exerciseCatalog.filter(
        (exercise) => exercise.vak === selectedSubject
    );
    exerciseSelect.replaceChildren(new Option("Kies een opdracht", ""));
    matchingExercises.forEach((exercise) => {
        const label = [exercise.onderwerp, exercise.titel]
            .filter(Boolean)
            .join(" · ");
        exerciseSelect.add(new Option(label, exercise.id));
    });
    exerciseSelect.disabled = matchingExercises.length === 0;
}

function populateSubjectOptions() {
    const subjects = [...new Set(exerciseCatalog.map((exercise) => exercise.vak))]
        .sort((left, right) => left.localeCompare(right, "nl"));
    subjectSelect.replaceChildren(new Option("Kies een vak", ""));
    subjects.forEach((subject) => subjectSelect.add(new Option(subject, subject)));
    subjectSelect.disabled = subjects.length === 0;
    populateAssignmentOptions();
}

function isValidExercise(exercise) {
    if (!exercise || typeof exercise !== "object" || Array.isArray(exercise)) {
        return false;
    }

    const requiredStringFields = [
        "id",
        "vak",
        "titel",
        "opgave",
        "antwoord"
    ];
    if (requiredStringFields.some((field) => typeof exercise[field] !== "string")) {
        return false;
    }
    if (exercise.onderwerp !== undefined && typeof exercise.onderwerp !== "string") {
        return false;
    }
    if (["rij1-label", "rij2-label"].some((field) => (
        exercise[field] !== undefined && typeof exercise[field] !== "string"
    ))) {
        return false;
    }
    if (exercise.categorie !== undefined && typeof exercise.categorie !== "string") {
        return false;
    }
    if (
        exercise["voorberekening-toelichting"] !== undefined
        && typeof exercise["voorberekening-toelichting"] !== "string"
    ) {
        return false;
    }

    const values = exercise.waarden;
    if (!values || typeof values !== "object" || Array.isArray(values)) {
        return false;
    }
    const cellValues = inputIds.map((id) => values[id]);
    const numericValuePattern = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:\s+[a-zA-Z€$%²³]+)*$/;
    if (
        cellValues.some((value) => typeof value !== "string")
        || cellValues.filter((value) => value === "?").length !== 1
        || cellValues.some((value) => value !== "?" && !numericValuePattern.test(value))
    ) {
        return false;
    }

    const fillOrder = exercise.invulvolgorde;
    if (!Array.isArray(fillOrder) || fillOrder.length === 0
        || fillOrder.some((cells) => !Array.isArray(cells) || cells.length === 0)) {
        return false;
    }
    const orderedCells = fillOrder.flat();
    if (
        orderedCells.some((id) => !inputIds.includes(id))
        || new Set(orderedCells).size !== inputIds.length
        || inputIds.some((id) => !orderedCells.includes(id))
    ) {
        return false;
    }

    if (exercise.voorbereiding !== undefined) {
        const preparation = exercise.voorbereiding;
        if (
            !preparation
            || typeof preparation !== "object"
            || !inputIds.includes(preparation.cel)
            || typeof preparation.berekening !== "string"
            || !orderedCells.includes(preparation.cel)
        ) {
            return false;
        }
    }

    return true;
}

function loadExerciseCatalog() {
    try {
        const data = window.opgaven;
        if (
            !Array.isArray(data)
            || data.some((exercise) => !isValidExercise(exercise))
            || new Set(data.map((exercise) => exercise.id)).size !== data.length
        ) {
            throw new Error("Opgavenbestand bevat ongeldige of dubbele opdrachtgegevens.");
        }

        exerciseCatalog = data;
        populateSubjectOptions();
        catalogStatus.textContent = "";
    } catch (error) {
        console.error("Opdrachten konden niet worden geladen.", error);
        subjectSelect.replaceChildren(new Option("Opdrachten niet beschikbaar", ""));
        subjectSelect.disabled = true;
        exerciseSelect.replaceChildren(new Option("Kies eerst een vak", ""));
        exerciseSelect.disabled = true;
        catalogStatus.textContent = "Opdrachten konden niet worden geladen. Controleer opgaven.js en laad de pagina opnieuw.";
    }
}

function renderDiagonal(table) {
    if (currentStep < 2 || !table.valid) {
        diagonalOverlay.classList.remove("is-visible");
        return;
    }

    const diagonal = knownDiagonal(table.questionCell);
    const tableBounds = crossTable.getBoundingClientRect();
    if (!tableBounds.width || !tableBounds.height) {
        return;
    }

    const centers = diagonal.map((id) => {
        const bounds = inputs[id].parentElement.getBoundingClientRect();
        return {
            x: bounds.left + bounds.width / 2 - tableBounds.left,
            y: bounds.top + bounds.height / 2 - tableBounds.top
        };
    });
    const centerX = (centers[0].x + centers[1].x) / 2;
    const centerY = (centers[0].y + centers[1].y) / 2;
    const offsetX = (centers[1].x - centers[0].x) * 0.14;
    const offsetY = (centers[1].y - centers[0].y) * 0.14;
    diagonalLine.setAttribute("x1", `${(centerX - offsetX) / tableBounds.width * 100}%`);
    diagonalLine.setAttribute("y1", `${(centerY - offsetY) / tableBounds.height * 100}%`);
    diagonalLine.setAttribute("x2", `${(centerX + offsetX) / tableBounds.width * 100}%`);
    diagonalLine.setAttribute("y2", `${(centerY + offsetY) / tableBounds.height * 100}%`);
    diagonalOverlay.classList.add("is-visible");
}

function update() {
    const table = readTable();
    crossTable.classList.toggle("has-row-labels", tableLabelsToggle.checked);
    updateCrossTableSize();
    instructionSteps[0].hidden = currentMode === "assignments"
        && (!selectedExercise || !exerciseStarted);
    instructionSteps[1].hidden = !table.valid;
    instructionSteps[2].hidden = currentStep < 2;
    instructionSteps[3].hidden = currentStep < 3;
    instructionSteps[4].hidden = currentStep < 4;
    instructionSteps[5].hidden = currentStep < 5;
    preparationStep.hidden = !selectedExercise || !preparationShown;

    nextButton.disabled = (currentStep === 1 && (
        currentMode === "assignments"
            ? !selectedExercise
            : !table.valid
    )) || currentStep === 5;
    previousButton.disabled = currentStep === 1
        && (!selectedExercise || (!exerciseStarted && exerciseProgress === 0));
    inputIds.forEach((id) => {
        inputs[id].disabled = Boolean(selectedExercise)
            || currentMode === "assignments"
            || currentStep > 1;
    });

    updateNextButtonLabel();
    renderDiagonal(table);
    if (table.valid && (
        !selectedExercise || currentStep > 1 || exerciseCalculationStarted
    )) {
        renderEquation(table);
    } else {
        equationPanel.hidden = true;
        equation.innerHTML = "";
        const exerciseAnswer = equationPanel.querySelector(".exercise-answer");
        exerciseAnswer.textContent = "";
        exerciseAnswer.hidden = true;
        blueWorkPanel.classList.remove("has-equation");
        inputIds.forEach((id) => inputs[id].classList.remove("is-circled"));
    }
}

function startSelectedExercise() {
    selectedExercise = currentMode === "assignments"
        ? exerciseCatalog.find((exercise) => exercise.id === exerciseSelect.value) ?? null
        : null;
    catalogStatus.textContent = "";
    currentStep = 1;
    preparationShown = false;
    exerciseStarted = false;
    exerciseProgress = 0;
    exerciseCalculationStarted = false;
    preparationExplanation.textContent = "";
    preparationExplanation.hidden = true;
    preparationEquation.innerHTML = "";
    equation.innerHTML = "";
    const exerciseAnswer = equationPanel.querySelector(".exercise-answer");
    exerciseAnswer.textContent = "";
    exerciseAnswer.hidden = true;
    inputIds.forEach((id) => {
        inputs[id].value = "";
    });
    rowLabel1.value = selectedExercise?.["rij1-label"] ?? "";
    rowLabel2.value = selectedExercise?.["rij2-label"] ?? "";
    rowLabel1.readOnly = Boolean(selectedExercise);
    rowLabel2.readOnly = Boolean(selectedExercise);
    tableLabelsTip.textContent = selectedExercise
        ? "Toont de eenheden uit de opdracht bij de bovenste en onderste rij. Ontbrekende labels blijven leeg."
        : "Zet Tabellabels aan om de eenheden voor de bovenste en onderste rij zelf in te vullen.";
    exerciseCategory.textContent = selectedExercise
        ? [selectedExercise.vak, selectedExercise.onderwerp]
            .filter(Boolean)
            .join(" · ")
        : "";
    exerciseTitle.textContent = selectedExercise?.titel ?? "";
    exerciseDescription.textContent = selectedExercise?.opgave ?? "";
    exercisePrompt.hidden = !selectedExercise;
    workArea.classList.toggle("has-exercise", Boolean(selectedExercise));
    update();
}

inputIds.forEach((id) => {
    inputs[id].addEventListener("input", update);
});

rowLabel1.addEventListener("input", update);
rowLabel2.addEventListener("input", update);
fractionNotationToggle.addEventListener("change", update);
tableLabelsToggle.addEventListener("change", update);
assignmentsModeButton.addEventListener("click", () => {
    currentMode = "assignments";
    updateModeButtons();
    updateControlLayout();
    startSelectedExercise();
});
closeAssignmentButton.addEventListener("click", () => {
    currentMode = "practice";
    subjectSelect.value = "";
    populateAssignmentOptions();
    updateModeButtons();
    updateControlLayout();
    startSelectedExercise();
});
subjectSelect.addEventListener("change", () => {
    populateAssignmentOptions();
    startSelectedExercise();
});
exerciseSelect.addEventListener("change", startSelectedExercise);

previousButton.addEventListener("click", () => {
    if (currentStep > 1) {
        currentStep -= 1;
        if (selectedExercise && currentStep === 1) {
            exerciseCalculationStarted = false;
        }
    } else if (selectedExercise && exerciseProgress > 0) {
        const action = exerciseActions()[--exerciseProgress];
        exerciseCalculationStarted = false;
        if (action.type === "preparation") {
            hidePreparation();
        } else {
            action.cells.forEach((id) => {
                inputs[id].value = "";
            });
        }
    } else if (selectedExercise && exerciseStarted) {
        exerciseStarted = false;
    }
    update();
});

nextButton.addEventListener("click", () => {
    if (selectedExercise && currentStep === 1 && !exerciseStarted) {
        exerciseStarted = true;
    } else if (selectedExercise && currentStep === 1 && exerciseProgress < exerciseActions().length) {
        const action = exerciseActions()[exerciseProgress++];
        if (action.type === "preparation") {
            showPreparation();
        } else {
            action.cells.forEach((id) => {
                inputs[id].value = selectedExercise.waarden[id];
            });
            if (exerciseProgress === exerciseActions().length) {
                exerciseCalculationStarted = true;
            }
        }
    } else if (currentStep < 5 && (currentStep > 1 || readTable().valid)) {
        currentStep += 1;
        if (selectedExercise) {
            exerciseCalculationStarted = true;
        }
    }
    update();
});

restartButton.addEventListener("click", () => {
    if (selectedExercise) {
        startSelectedExercise();
        return;
    }
    currentStep = 1;
    preparationShown = false;
    preparationExplanation.textContent = "";
    preparationExplanation.hidden = true;
    Object.values(inputs).forEach((input) => {
        input.value = "";
    });
    rowLabel1.value = "";
    rowLabel2.value = "";
    update();
    inputs.a1.focus();
});

swapControlsButton.addEventListener("click", () => {
    controlsSwapped = !controlsSwapped;
    updateControlLayout();
});

settingsButton.addEventListener("click", () => {
    setSettingsMenuOpen(settingsMenu.hidden);
});
window.addEventListener("resize", positionSettingsMenu);

document.addEventListener("click", (event) => {
    if (!settingsControl.contains(event.target)) {
        setSettingsMenuOpen(false);
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !settingsMenu.hidden) {
        setSettingsMenuOpen(false);
        settingsButton.focus();
    }
});

instructionsToggleButton.addEventListener("click", () => {
    instructionsVisible = !instructionsVisible;
    if (!instructionsVisible) {
        preferredCrossTableWidth = crossTable.getBoundingClientRect().width;
    }
    updateControlLayout();
    updateCrossTableSize();
});

updateControlLayout();
updateModeButtons();
loadExerciseCatalog();
update();