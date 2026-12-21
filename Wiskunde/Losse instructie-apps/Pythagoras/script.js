"use strict";

const mathColor = (tokenName) => getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
const elements = {
    setupMode: document.querySelectorAll('input[name="setup-mode"]'),
    workMethod: document.querySelectorAll('input[name="work-method"]'),
    unknownSide: document.querySelector("#unknown-side"),
    generatedPrecision: document.querySelector("#generated-precision"),
    exactValues: document.querySelector("#exact-values"),
    manualSettings: document.querySelector("#manual-settings"),
    generatorSettings: document.querySelector("#generator-settings"),
    firstSideLabel: document.querySelector("#first-side-label"),
    secondSideLabel: document.querySelector("#second-side-label"),
    manualHint: document.querySelector("#manual-hint"),
    generatorDescription: document.querySelector("#generator-description"),
    knownFirst: document.querySelector("#known-first"),
    knownSecond: document.querySelector("#known-second"),
    makeManualTask: document.querySelector("#make-manual-task"),
    newTask: document.querySelector("#new-task"),
    status: document.querySelector("#status-message"),
    taskPrompt: document.querySelector("#task-prompt"),
    workRows: document.querySelector("#work-rows"),
    answerLabel: document.querySelector("#answer-label"),
    answerInput: document.querySelector("#answer-input"),
    finalAnswerLine: document.querySelector("#final-answer-line"),
    finalAnswerInput: document.querySelector("#final-answer-input"),
    guidedInstruction: document.querySelector("#guided-instruction"),
    advanceStep: document.querySelector("#advance-step"),
    checkWork: document.querySelector("#check-work"),
    showSolution: document.querySelector("#show-solution"),
    workFeedback: document.querySelector("#work-feedback"),
    calculator: document.querySelector("#calculator-field"),
    calculatorButton: document.querySelector("#calculate-expression"),
    insertButton: document.querySelector("#insert-expression"),
    calculatorStatus: document.querySelector("#calculator-status"),
    board: document.querySelector("#triangle-board")
};

const numberFormat = new Intl.NumberFormat("nl-NL", {
    maximumFractionDigits: 2,
    useGrouping: false
});

const squareFormat = new Intl.NumberFormat("nl-NL", {
    maximumFractionDigits: 4,
    useGrouping: false
});

let currentTask = null;
let triangleBoard = null;
let expectedEntries = [];
let expectedSideLabels = [];
let expectedOperator = "";
let operatorField = null;
let solutionStep = 0;
let activeMathField = null;
let guidedStep = 0;

function getMode() {
    return document.querySelector('input[name="setup-mode"]:checked').value;
}

function formatNumber(value) {
    return numberFormat.format(value);
}

function formatSquare(value) {
    return squareFormat.format(value);
}

function formatMathNumber(value) {
    return formatSquare(value).replace(",", ".");
}

function roundTo(value, decimals) {
    const factor = 10 ** decimals;
    return Math.round((value + Number.EPSILON) * factor) / factor;
}

function formatFixedNumber(value, decimals) {
    return new Intl.NumberFormat("nl-NL", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        useGrouping: false
    }).format(value);
}

function taskNumber(value, task, isSquare = false) {
    if (task.source !== "generator") {
        return formatSquare(value);
    }
    if (task.exact && isSquare) {
        return formatSquare(value);
    }
    const decimals = task.exact ? task.precision * (isSquare ? 2 : 1) : task.precision;
    return formatFixedNumber(value, decimals);
}

function taskMathNumber(value, task, isSquare = false) {
    return taskNumber(value, task, isSquare).replace(",", ".");
}

function getWorkMethod() {
    return document.querySelector('input[name="work-method"]:checked').value;
}

function evaluateExpression(source) {
    const normalized = source
        .replace(/[−–]/g, "-")
        .replace(/[×·]/g, "*")
        .replace(/÷/g, "/")
        .replace(/,/g, ".")
        .replace(/√\s*/g, "sqrt")
        .replace(/\s+/g, "")
        .toLowerCase();
    const tokenPattern = /(\d+(?:\.\d*)?|\.\d+)|(sqrt)|([()+\-*/^])/y;
    const tokens = [];
    let position = 0;

    while (position < normalized.length) {
        tokenPattern.lastIndex = position;
        const match = tokenPattern.exec(normalized);
        if (!match) {
            throw new Error("Gebruik getallen, +, −, ×, ÷, machten en een wortelteken.");
        }
        tokens.push(match[1]
            ? { type: "number", value: Number(match[1]) }
            : { type: match[2] || match[3] });
        position = tokenPattern.lastIndex;
    }

    let index = 0;
    const current = () => tokens[index];
    const take = (type) => {
        if (current()?.type === type) {
            index += 1;
            return true;
        }
        return false;
    };

    function parseExpression() {
        let value = parseProduct();
        while (current()?.type === "+" || current()?.type === "-") {
            const operator = tokens[index].type;
            index += 1;
            const next = parseProduct();
            value = operator === "+" ? value + next : value - next;
        }
        return value;
    }

    function parseProduct() {
        let value = parseUnary();
        while (current()?.type === "*" || current()?.type === "/") {
            const operator = tokens[index].type;
            index += 1;
            const next = parseUnary();
            if (operator === "/" && next === 0) {
                throw new Error("Delen door nul kan niet.");
            }
            value = operator === "*" ? value * next : value / next;
        }
        return value;
    }

    function parseUnary() {
        if (take("+")) {
            return parseUnary();
        }
        if (take("-")) {
            return -parseUnary();
        }
        return parsePower();
    }

    function parsePower() {
        const value = parsePrimary();
        if (take("^")) {
            return value ** parseUnary();
        }
        return value;
    }

    function parsePrimary() {
        if (take("(")) {
            const value = parseExpression();
            if (!take(")")) {
                throw new Error("Er ontbreekt een sluithaakje.");
            }
            return value;
        }

        const token = current();
        if (!token) {
            throw new Error("Typ eerst een berekening.");
        }
        if (token.type === "number") {
            index += 1;
            return token.value;
        }
        if (token.type === "sqrt") {
            index += 1;
            if (!take("(")) {
                throw new Error("Zet haakjes achter het wortelteken.");
            }
            const value = parseExpression();
            if (!take(")")) {
                throw new Error("Er ontbreekt een sluithaakje.");
            }
            if (value < 0) {
                throw new Error("Je kunt geen wortel trekken uit een negatief getal.");
            }
            return Math.sqrt(value);
        }
        throw new Error("Deze berekening is nog niet compleet.");
    }

    if (tokens.length === 0) {
        throw new Error("Typ eerst een berekening.");
    }
    const result = parseExpression();
    if (index !== tokens.length || !Number.isFinite(result)) {
        throw new Error("Deze berekening kan niet worden uitgerekend.");
    }
    return result;
}

function setSettingsLabels() {
    const isHypotenuse = elements.unknownSide.value === "hypotenuse";
    elements.firstSideLabel.textContent = isHypotenuse
        ? "Eerste rechthoekszijde"
        : "Bekende rechthoekszijde";
    elements.secondSideLabel.textContent = isHypotenuse
        ? "Tweede rechthoekszijde"
        : "Schuine zijde";
    elements.manualHint.textContent = isHypotenuse
        ? "Vul de twee rechthoekszijden in. De app berekent de schuine zijde."
        : "Vul een rechthoekszijde en de schuine zijde in. De app berekent de andere rechthoekszijde.";
    const taskDescription = isHypotenuse
        ? "De app kiest twee rechthoekszijden en berekent de schuine zijde."
        : "De app kiest een schuine zijde en een rechthoekszijde en berekent de andere rechthoekszijde.";
    const precision = Number(elements.generatedPrecision.value);
    const valueDescription = elements.exactValues.checked
        ? `De waarden komen precies uit; ze worden met ${precision} ${precision === 1 ? "decimaal" : "decimalen"} getoond.`
        : `De uitkomsten worden afgerond op ${precision} ${precision === 1 ? "decimaal" : "decimalen"}.`;
    elements.generatorDescription.textContent = `${taskDescription} ${valueDescription}`;
    elements.knownFirst.placeholder = isHypotenuse ? "Bijvoorbeeld 3" : "Bijvoorbeeld 3";
    elements.knownSecond.placeholder = isHypotenuse ? "Bijvoorbeeld 4" : "Bijvoorbeeld 5";
}

function setMode() {
    const isManual = getMode() === "manual";
    elements.manualSettings.hidden = !isManual;
    elements.generatorSettings.hidden = isManual;
    elements.status.textContent = "";
}

function setWorkMethod() {
    if (currentTask) {
        displayTask(currentTask);
    }
}

function getIntegerTriples() {
    const triples = [];
    for (let firstLeg = 3; firstLeg <= 25; firstLeg += 1) {
        for (let secondLeg = firstLeg; secondLeg <= 25; secondLeg += 1) {
            const hypotenuse = Math.sqrt(firstLeg ** 2 + secondLeg ** 2);
            if (Number.isInteger(hypotenuse) && hypotenuse <= 40) {
                triples.push({ firstLeg, secondLeg, hypotenuse });
            }
        }
    }
    return triples;
}

function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function makeTask(values, unknownSide, source, precision = 2, exact = true) {
    const rawAnswer = source === "generator" && !exact
        ? roundTo(Math.sqrt(unknownSide === "hypotenuse"
            ? roundTo(values.leg1 ** 2, precision) + roundTo(values.leg2 ** 2, precision)
            : roundTo(values.hypotenuse ** 2, precision) - roundTo(values.leg2 ** 2, precision)), precision)
        : unknownSide === "hypotenuse"
            ? Math.sqrt(values.leg1 ** 2 + values.leg2 ** 2)
            : Math.sqrt(values.hypotenuse ** 2 - values.leg2 ** 2);

    if (!Number.isFinite(rawAnswer) || rawAnswer <= 0) {
        throw new Error("Deze waarden vormen geen geldige rechthoekige driehoek.");
    }

    const answer = source === "generator" && !exact
        ? roundTo(rawAnswer, precision)
        : rawAnswer;
    return {
        leg1: unknownSide === "leg" ? answer : values.leg1,
        leg2: values.leg2,
        hypotenuse: unknownSide === "hypotenuse" ? answer : values.hypotenuse,
        unknownSide,
        answer,
        source,
        precision,
        exact
    };
}

function generateTask() {
    const triples = getIntegerTriples();
    const triple = randomItem(triples);
    const precision = Number(elements.generatedPrecision.value);
    const exact = elements.exactValues.checked;
    const scale = precision === 1
        ? (Math.random() < 0.5 ? 10 : 1)
        : (Math.random() < 0.5 ? 10 : 100);
    let values;

    if (exact) {
        const firstLeg = triple.firstLeg / scale;
        const secondLeg = triple.secondLeg / scale;
        const hypotenuse = triple.hypotenuse / scale;
        if (elements.unknownSide.value === "hypotenuse") {
            values = { leg1: firstLeg, leg2: secondLeg, hypotenuse };
        } else {
            const unknownIsFirstLeg = Math.random() < 0.5;
            values = {
                leg1: unknownIsFirstLeg ? firstLeg : secondLeg,
                leg2: unknownIsFirstLeg ? secondLeg : firstLeg,
                hypotenuse
            };
        }
    } else {
        const makeDecimalSide = () => Math.round((3 + Math.random() * 17) * scale) / scale;
        if (elements.unknownSide.value === "hypotenuse") {
            values = { leg1: makeDecimalSide(), leg2: makeDecimalSide() };
        } else {
            const leg = makeDecimalSide();
            const hypotenuse = Math.round((leg + 2 + Math.random() * 10) * scale) / scale;
            values = { leg1: 0, leg2: leg, hypotenuse };
        }
    }

    let task;
    if (elements.unknownSide.value === "hypotenuse") {
        task = makeTask(values, "hypotenuse", "generator", precision, exact);
    } else {
        task = makeTask(values, "leg", "generator", precision, exact);
    }

    displayTask(task);
    elements.status.textContent = "";
}

function readManualValue(input, label) {
    const value = Number(input.value.replace(",", "."));
    if (!input.value.trim() || !Number.isFinite(value) || value <= 0 || value > 10000) {
        throw new Error(`Vul bij ${label} een getal groter dan 0 in (maximaal 10.000).`);
    }
    return value;
}

function createManualTask() {
    const first = readManualValue(elements.knownFirst, elements.firstSideLabel.textContent);
    const second = readManualValue(elements.knownSecond, elements.secondSideLabel.textContent);
    let task;

    if (elements.unknownSide.value === "hypotenuse") {
        task = makeTask({ leg1: first, leg2: second }, "hypotenuse", "manual");
    } else {
        if (second <= first) {
            throw new Error("De schuine zijde moet langer zijn dan de bekende rechthoekszijde.");
        }
        task = makeTask({ leg1: 0, leg2: first, hypotenuse: second }, "leg", "manual");
    }

    displayTask(task);
    elements.status.textContent = "";
}

function mathFieldValue(field) {
    return field.getValue("ascii-math");
}

function setMathFieldValue(field, value) {
    field.setValue(value, { silenceNotifications: true });
    field.classList.remove("is-correct", "is-incorrect");
}

function rememberMathField(field) {
    if (field !== elements.calculator) {
        activeMathField = field;
        elements.insertButton.disabled = field.dataset.calculatorInsertable === "false"
            || field.disabled
            || field.readOnly;
    }
}

function createMathField(label, className, calculatorInsertable = true) {
    const field = document.createElement("math-field");
    field.className = `math-input ${className}`;
    field.setAttribute("aria-label", label);
    field.setAttribute("virtual-keyboard-mode", calculatorInsertable ? "manual" : "off");
    field.setAttribute("smart-mode", "false");
    field.dataset.calculatorInsertable = String(calculatorInsertable);
    field.addEventListener("focusin", () => rememberMathField(field));
    field.addEventListener("focus", () => rememberMathField(field));
    field.addEventListener("pointerdown", () => rememberMathField(field));
    field.addEventListener("click", () => rememberMathField(field));
    field.addEventListener("input", () => {
        field.classList.remove("is-correct", "is-incorrect");
        elements.workFeedback.textContent = "";
        elements.workFeedback.className = "work-feedback";
    });
    return field;
}

function createSideLabelInput(label) {
    const input = document.createElement("input");
    input.type = "text";
    input.className = "math-input side-label-input";
    input.setAttribute("aria-label", label);
    input.autocomplete = "off";
    input.spellcheck = false;
    input.addEventListener("focus", () => {
        activeMathField = null;
        elements.insertButton.disabled = true;
    });
    input.addEventListener("input", () => {
        input.classList.remove("is-correct", "is-incorrect");
        elements.workFeedback.textContent = "";
        elements.workFeedback.className = "work-feedback";
    });
    return input;
}

function createTableRow(sideLabel, rowIndex) {
    const row = document.createElement("tr");
    const sideCell = document.createElement("th");
    sideCell.scope = "row";
    sideCell.className = "side-cell";
    const sideLabelInput = createSideLabelInput(`${sideLabel} in het kwadraat`);
    sideCell.append(sideLabelInput);
    const sideFormula = createMathField(
        `Berekening voor ${sideLabel} in het kwadraat`,
        "expression-input",
        false
    );
    const resultFormula = createMathField(
        `Uitkomst voor ${sideLabel} in het kwadraat`,
        `result-input${rowIndex === 1 ? " line-under" : ""}`
    );

    const equalsCell = document.createElement("td");
    equalsCell.className = "side-equals";
    equalsCell.textContent = "=";

    const calculationCell = document.createElement("td");
    calculationCell.className = "calculation-cell";
    const equals = document.createElement("span");
    equals.className = "equals";
    equals.textContent = "=";
    const resultGroup = document.createElement("span");
    resultGroup.className = "result-group";
    resultGroup.append(resultFormula);
    if (rowIndex === 1) {
        operatorField = document.createElement("input");
        operatorField.type = "text";
        operatorField.className = "math-input operator-input";
        operatorField.setAttribute("aria-label", "Plus- of minteken");
        operatorField.autocomplete = "off";
        operatorField.spellcheck = false;
        operatorField.maxLength = 1;
        operatorField.addEventListener("focus", () => {
            activeMathField = null;
            elements.insertButton.disabled = true;
        });
        operatorField.addEventListener("input", () => {
            operatorField.classList.remove("is-correct", "is-incorrect");
            elements.workFeedback.textContent = "";
            elements.workFeedback.className = "work-feedback";
        });
        resultGroup.append(operatorField);
    }
    calculationCell.append(sideFormula, equals, resultGroup);
    row.append(sideCell, equalsCell, calculationCell);
    return { row, sideLabelField: sideLabelInput, expressionField: sideFormula, resultField: resultFormula };
}

function populateWorkTable(task) {
    elements.workRows.replaceChildren();
    expectedEntries = [];
    expectedSideLabels = [];
    operatorField = null;
    activeMathField = null;
    const firstIsHypotenuse = task.unknownSide === "leg";
    const firstSide = firstIsHypotenuse ? task.hypotenuse : task.leg1;
    const secondSide = task.leg2;
    const firstLabel = firstIsHypotenuse ? "sz" : "rhz";
    const secondLabel = "rhz";
    const resultLabel = task.unknownSide === "hypotenuse" ? "sz" : "rhz";
    const resultSquare = task.unknownSide === "hypotenuse"
        ? taskSquare(task.leg1, task) + taskSquare(task.leg2, task)
        : taskSquare(task.hypotenuse, task) - taskSquare(task.leg2, task);
    const roundedResultSquare = task.source === "generator" && !task.exact
        ? roundTo(resultSquare, task.precision)
        : resultSquare;
    const first = createTableRow(firstLabel, 0);
    const second = createTableRow(secondLabel, 1);
    const unknown = createTableRow(resultLabel, 2);
    elements.workRows.append(first.row, second.row, unknown.row);
    expectedOperator = task.unknownSide === "hypotenuse" ? "+" : "-";

    const firstExpectedExpression = `${taskMathNumber(firstSide, task)}^2`;
    const secondExpectedExpression = `${taskMathNumber(secondSide, task)}^2`;
    const firstSquare = taskSquare(firstSide, task);
    const secondSquare = taskSquare(secondSide, task);
    expectedEntries.push(
        { expressionField: first.expressionField, resultField: first.resultField, expression: firstExpectedExpression, result: firstSquare },
        { expressionField: second.expressionField, resultField: second.resultField, expression: secondExpectedExpression, result: secondSquare },
        { expressionField: unknown.expressionField, resultField: unknown.resultField, expression: task.unknownSide === "hypotenuse"
            ? `${taskMathNumber(firstSquare, task, true)}+${taskMathNumber(secondSquare, task, true)}`
            : `${taskMathNumber(firstSquare, task, true)}-${taskMathNumber(secondSquare, task, true)}`, result: roundedResultSquare }
    );
    expectedSideLabels = [
        { field: first.sideLabelField, value: `${firstLabel}^2` },
        { field: second.sideLabelField, value: `${secondLabel}^2` },
        { field: unknown.sideLabelField, value: `${resultLabel}^2` }
    ];
    currentTask.workFields = {
        unknown,
        resultSquare: roundedResultSquare,
        unknownExpression: task.unknownSide === "hypotenuse"
            ? `${taskMathNumber(firstSquare, task, true)}+${taskMathNumber(secondSquare, task, true)}`
            : `${taskMathNumber(firstSquare, task, true)}-${taskMathNumber(secondSquare, task, true)}`
    };
    currentTask.workFields.sideLabels = [firstLabel, secondLabel, resultLabel];
    task.answerName = task.unknownSide === "hypotenuse" ? "AC" : "BC";
    elements.answerLabel.textContent = `${resultLabel} =`;
    elements.answerInput.disabled = false;
    setMathFieldValue(elements.answerInput, "");
    elements.answerInput.dataset.expected = String(task.answer);
    elements.answerInput.classList.remove("is-correct", "is-incorrect");
    elements.calculatorStatus.textContent = "";
    elements.calculator.value = "";
    elements.insertButton.disabled = true;
    elements.finalAnswerInput.value = "";
    elements.finalAnswerInput.classList.remove("is-correct", "is-incorrect");
    elements.finalAnswerLine.hidden = getWorkMethod() !== "guided";
    elements.guidedInstruction.hidden = getWorkMethod() !== "guided";
    elements.advanceStep.hidden = getWorkMethod() !== "guided";
    elements.advanceStep.disabled = getWorkMethod() !== "guided";
    elements.showSolution.hidden = getWorkMethod() === "guided";
    guidedStep = 0;
    solutionStep = 0;
    configureGuidedWork(task, { first, second, unknown });
    elements.showSolution.disabled = false;
    elements.showSolution.textContent = "Toon uitwerking";
    elements.checkWork.disabled = getWorkMethod() === "guided";
}

function taskSquare(value, task) {
    const square = value ** 2;
    return task.source === "generator" && !task.exact
        ? roundTo(square, task.precision)
        : square;
}

function configureGuidedWork(task, rows) {
    if (getWorkMethod() !== "guided") {
        return;
    }
    const rowFields = [rows.first, rows.second, rows.unknown];
    for (let index = 0; index < rowFields.length; index += 1) {
        const row = rowFields[index];
        row.sideLabelField.value = `${currentTask.workFields.sideLabels[index]}^2`;
        row.sideLabelField.readOnly = true;
        row.expressionField.disabled = true;
        row.resultField.disabled = true;
    }
    operatorField.value = expectedOperator;
    operatorField.readOnly = true;
    rows.unknown.expressionField.hidden = true;
    rows.unknown.row.querySelector(".equals").hidden = true;
    elements.answerInput.disabled = true;
    elements.finalAnswerLine.hidden = true;
    elements.guidedInstruction.hidden = false;
    elements.guidedInstruction.textContent = "Stap 1: het schema staat klaar. Kies ‘Volgende stap’ om te beginnen.";
    elements.advanceStep.disabled = false;
    elements.advanceStep.textContent = "Volgende stap";
}

function evaluateIntoField(sourceField, resultField) {
    try {
        const result = evaluateExpression(mathFieldValue(sourceField));
        setMathFieldValue(resultField, formatSquare(result).replace(",", "."));
        elements.workFeedback.textContent = "";
        elements.workFeedback.className = "work-feedback";
    } catch (error) {
        elements.workFeedback.textContent = error instanceof Error
            ? error.message
            : "Deze berekening kan niet worden uitgerekend.";
        elements.workFeedback.className = "work-feedback is-error";
    }
}

function evaluateField(field) {
    evaluateIntoField(field, field);
}

function clearFeedback() {
    elements.answerInput.classList.remove("is-correct", "is-incorrect");
    elements.workFeedback.textContent = "";
    elements.workFeedback.className = "work-feedback";
}

function displayTask(task) {
    currentTask = task;
    const taskInstruction = task.unknownSide === "hypotenuse"
        ? "Bereken de schuine zijde. De twee rechthoekszijden zijn bekend."
        : "Bereken de onbekende rechthoekszijde. De andere rechthoekszijde en de schuine zijde zijn bekend.";
    const roundingInstruction = task.source === "generator" && !task.exact
        ? ` Rond af op ${task.precision} ${task.precision === 1 ? "decimaal" : "decimalen"}.`
        : "";
    elements.taskPrompt.textContent = `${taskInstruction}${roundingInstruction}`;
    populateWorkTable(task);
    clearFeedback();
    drawTriangle(task);
}

function taskTolerance(task) {
    return task.source === "generator" && !task.exact
        ? 10 ** -task.precision / 2 + 1e-9
        : Math.max(0.01, Math.abs(task.answer) * 0.001);
}

function isClose(actual, expected, tolerance = 0.01) {
    return Math.abs(actual - expected) <= tolerance;
}

function checkWork() {
    let allCorrect = true;
    for (const entry of expectedSideLabels) {
        const value = entry.field.value
            .toLowerCase()
            .replace(/²/g, "^2")
            .replace(/\s+/g, "");
        const correct = value === entry.value;
        entry.field.classList.toggle("is-correct", correct);
        entry.field.classList.toggle("is-incorrect", !correct);
        allCorrect = allCorrect && correct;
    }

    for (const entry of expectedEntries) {
        let expressionValue = null;
        let resultValue = null;
        try {
            expressionValue = evaluateExpression(mathFieldValue(entry.expressionField));
        } catch {
            expressionValue = null;
        }
        try {
            resultValue = evaluateExpression(mathFieldValue(entry.resultField));
        } catch {
            resultValue = null;
        }
        const expressionRequired = getWorkMethod() !== "guided" || entry !== expectedEntries[2];
        const expressionCorrect = expressionRequired
            ? expressionValue !== null && isClose(expressionValue, entry.result, taskTolerance(currentTask))
            : true;
        const resultCorrect = resultValue !== null && isClose(resultValue, entry.result, taskTolerance(currentTask));
        entry.expressionField.classList.toggle("is-correct", expressionCorrect);
        entry.expressionField.classList.toggle("is-incorrect", expressionRequired && !expressionCorrect);
        entry.resultField.classList.toggle("is-correct", resultCorrect);
        entry.resultField.classList.toggle("is-incorrect", !resultCorrect);
        allCorrect = allCorrect && expressionCorrect && resultCorrect;
    }

    const enteredOperator = operatorField.value.trim().replace(/[−–]/g, "-");
    const operatorCorrect = enteredOperator === expectedOperator;
    operatorField.classList.toggle("is-correct", operatorCorrect);
    operatorField.classList.toggle("is-incorrect", !operatorCorrect);
    allCorrect = allCorrect && operatorCorrect;

    let answerValue = null;
    try {
        answerValue = evaluateExpression(mathFieldValue(elements.answerInput));
    } catch {
        answerValue = null;
    }
    const expectedAnswer = Number(elements.answerInput.dataset.expected);
    const answerCorrect = answerValue !== null
        && isClose(answerValue, expectedAnswer, taskTolerance(currentTask));
    elements.answerInput.classList.toggle("is-correct", answerCorrect);
    elements.answerInput.classList.toggle("is-incorrect", !answerCorrect);
    allCorrect = allCorrect && answerCorrect;

    if (getWorkMethod() === "guided") {
        const finalAnswer = elements.finalAnswerInput.value.trim().replace(/\s+/g, " ");
        const match = finalAnswer.match(/^([A-C]{2})\s*=\s*(-?\d+(?:[.,]\d+)?)\s*cm$/i);
        const finalCorrect = Boolean(match)
            && match[1].toUpperCase() === currentTask.answerName
            && isClose(Number(match[2].replace(",", ".")), currentTask.answer, taskTolerance(currentTask));
        elements.finalAnswerInput.classList.toggle("is-correct", finalCorrect);
        elements.finalAnswerInput.classList.toggle("is-incorrect", !finalCorrect);
        allCorrect = allCorrect && finalCorrect;
    }

    if (allCorrect) {
        elements.workFeedback.textContent = "Helemaal goed! Je hebt de stelling van Pythagoras goed toegepast.";
        elements.workFeedback.classList.add("is-success");
    } else {
        elements.workFeedback.textContent = "Nog niet helemaal. Kijk goed naar de plus- of minsom en controleer je kwadraten.";
        elements.workFeedback.classList.add("is-error");
    }
}

function guidedStepField(step) {
    if (step === 1) return expectedEntries[0].expressionField;
    if (step === 2) return expectedEntries[0].resultField;
    if (step === 3) return expectedEntries[1].expressionField;
    if (step === 4) return expectedEntries[1].resultField;
    if (step === 5) return expectedEntries[2].resultField;
    if (step === 6) return elements.answerInput;
    if (step === 7) return elements.finalAnswerInput;
    return null;
}

function setGuidedStep(step) {
    guidedStep = step;
    const instructions = {
        1: "Stap 2a: vul het kwadraat van de bovenste bekende zijde in.",
        2: "Stap 2b: reken het bovenste kwadraat uit.",
        3: "Stap 3a: vul het kwadraat van de tweede bekende zijde in.",
        4: "Stap 3b: reken het tweede kwadraat uit.",
        5: "Stap 4: reken de optelling of aftrekking uit en vul alleen het resultaat in de onderste rij in.",
        6: "Stap 5: bereken de wortel van de onderste waarde.",
        7: `Stap 6: noteer het antwoord als ${currentTask.answerName} = ... cm.`,
        8: "Alle stappen zijn ingevuld. Controleer je uitwerking."
    };
    elements.guidedInstruction.textContent = instructions[step];
    const activeField = guidedStepField(step);
    for (const entry of expectedEntries) {
        for (const field of [entry.expressionField, entry.resultField]) {
            field.disabled = field !== activeField;
        }
    }
    elements.answerInput.disabled = activeField !== elements.answerInput;
    elements.finalAnswerInput.disabled = activeField !== elements.finalAnswerInput;
    if (activeField) {
        activeField.focus();
    }
    elements.advanceStep.disabled = step === 8;
    elements.advanceStep.textContent = step === 8 ? "Klaar" : "Volgende stap";
}

function validateGuidedStep(step) {
    if (step === 0) return true;
    if (step === 1 || step === 3) {
        const entry = expectedEntries[step === 1 ? 0 : 1];
        try {
            return isClose(evaluateExpression(mathFieldValue(entry.expressionField)), entry.result, taskTolerance(currentTask));
        } catch {
            return false;
        }
    }
    if (step === 2 || step === 4 || step === 5) {
        const entry = expectedEntries[step === 2 ? 0 : step === 4 ? 1 : 2];
        try {
            return isClose(evaluateExpression(mathFieldValue(entry.resultField)), entry.result, taskTolerance(currentTask));
        } catch {
            return false;
        }
    }
    if (step === 6) {
        try {
            return isClose(
                evaluateExpression(mathFieldValue(elements.answerInput)),
                currentTask.answer,
                taskTolerance(currentTask)
            );
        } catch {
            return false;
        }
    }
    if (step === 7) {
        const match = elements.finalAnswerInput.value.trim().match(/^([A-C]{2})\s*=\s*(-?\d+(?:[.,]\d+)?)\s*cm$/i);
        return Boolean(match)
            && match[1].toUpperCase() === currentTask.answerName
            && isClose(Number(match[2].replace(",", ".")), currentTask.answer, taskTolerance(currentTask));
    }
    return false;
}

function advanceGuidedStep() {
    if (!validateGuidedStep(guidedStep)) {
        elements.workFeedback.textContent = "Deze stap klopt nog niet. Controleer je invoer en probeer het opnieuw.";
        elements.workFeedback.className = "work-feedback is-error";
        return;
    }
    if (guidedStep === 0) {
        setGuidedStep(1);
        return;
    }
    if (guidedStep === 7) {
        elements.finalAnswerLine.hidden = false;
        setGuidedStep(8);
        elements.checkWork.disabled = false;
        return;
    }
    const nextStep = guidedStep + 1;
    if (nextStep === 6) {
        const formatResult = currentTask.source === "generator"
            ? taskNumber(currentTask.workFields.resultSquare, currentTask, true)
            : formatSquare(currentTask.workFields.resultSquare);
        elements.answerLabel.textContent = `${currentTask.unknownSide === "hypotenuse" ? "sz" : "rhz"} = √(${formatResult}) =`;
    }
    if (nextStep === 7) {
        elements.finalAnswerLine.hidden = false;
    }
    setGuidedStep(nextStep);
    elements.workFeedback.textContent = "";
    elements.workFeedback.className = "work-feedback";
}

function showSolution() {
    const fields = currentTask.workFields;
    if (solutionStep === 0) {
        fields.unknown.sideLabelField.value = `${fields.sideLabels[2]}^2`;
        solutionStep = 1;
        elements.showSolution.textContent = "Volgende stap";
        elements.workFeedback.textContent = "Stap 1: noteer de onbekende zijde in het kwadraat.";
    } else if (solutionStep === 1 || solutionStep === 2) {
        const index = solutionStep - 1;
        const entry = expectedEntries[index];
        const knownLabels = fields.sideLabels;
        expectedSideLabels[index].field.value = `${knownLabels[index]}^2`;
        setMathFieldValue(entry.expressionField, entry.expression);
        setMathFieldValue(entry.resultField, taskMathNumber(entry.result, currentTask, true));
        solutionStep += 1;
        elements.workFeedback.textContent = `Stap ${solutionStep}: kwadrateer de ${index === 0 ? "eerste" : "tweede"} bekende zijde.`;
    } else if (solutionStep === 3) {
        setMathFieldValue(fields.unknown.expressionField, fields.unknownExpression);
        operatorField.value = expectedOperator;
        setMathFieldValue(fields.unknown.resultField, taskMathNumber(fields.resultSquare, currentTask, true));
        solutionStep = 4;
        elements.workFeedback.textContent = "Stap 4: combineer de kwadraten en noteer de uitkomst.";
    } else if (solutionStep === 4) {
        setMathFieldValue(elements.answerInput, formatMathNumber(currentTask.answer));
        elements.answerInput.classList.add("is-correct");
        solutionStep = 5;
        elements.workFeedback.textContent = "Laatste stap: bereken de wortel. Het antwoord staat alleen in het antwoordveld.";
        elements.showSolution.textContent = "Uitwerking getoond";
        elements.showSolution.disabled = true;
    }
    elements.workFeedback.className = "work-feedback is-success";
}

function evaluateCalculator() {
    try {
        const expression = mathFieldValue(elements.calculator);
        const result = evaluateExpression(expression);
        const latexResult = formatSquare(result).replace(",", ".");
        elements.calculator.dataset.expression = elements.calculator.getValue("latex");
        setMathFieldValue(elements.calculator, `${elements.calculator.dataset.expression}=${latexResult}`);
        elements.calculatorStatus.textContent = "";
    } catch (error) {
        elements.calculatorStatus.textContent = error instanceof Error
            ? error.message
            : "Deze berekening kan niet worden uitgerekend.";
    }
}

function insertCalculatorExpression() {
    if (!activeMathField || activeMathField === elements.calculator) {
        elements.calculatorStatus.textContent = "Klik eerst in een berekeningsvak of het antwoordveld.";
        return;
    }
    if (activeMathField.dataset.calculatorInsertable === "false") {
        elements.calculatorStatus.textContent = "Vul dit vak zelf in. Kies een uitkomst- of antwoordvak om iets in te voegen.";
        return;
    }
    if (activeMathField.disabled || activeMathField.readOnly) {
        elements.calculatorStatus.textContent = "Dit vak is alleen ter aanduiding. Kies een ander berekeningsvak.";
        return;
    }
    const latex = elements.calculator.dataset.expression || elements.calculator.getValue("latex");
    activeMathField.focus();
    activeMathField.executeCommand("insert", latex);
    activeMathField.dispatchEvent(new Event("input", { bubbles: true }));
    elements.calculatorStatus.textContent = "";
}

function updateInsertAvailability() {
    delete elements.calculator.dataset.expression;
}

function drawTriangle(task) {
    if (!window.JXG || !window.JXG.JSXGraph) {
        elements.status.textContent = "De driehoek kan niet worden getekend. Controleer je internetverbinding en vernieuw de pagina.";
        console.error("JSXGraph is niet beschikbaar; de driehoek is niet getekend.");
        return;
    }

    if (triangleBoard) {
        window.JXG.JSXGraph.freeBoard(triangleBoard);
    }

    const scale = 4 / Math.max(task.leg1, task.leg2);
    const width = task.leg2 * scale;
    const height = task.leg1 * scale;
    triangleBoard = window.JXG.JSXGraph.initBoard(elements.board.id, {
        boundingbox: [-0.9, -0.75, width + 0.85, height + 0.8],
        axis: false,
        showNavigation: false,
        showCopyright: false,
        keepAspectRatio: true,
        pan: { enabled: false },
        zoom: { enabled: false }
    });

    const pointOptions = {
        size: 0,
        fixed: true,
        withLabel: true,
        strokeColor: mathColor("--wiskunde-blauw"),
        fillColor: mathColor("--wiskunde-blauw"),
        label: { offset: [-10, -12], fontSize: 16, color: mathColor("--wiskunde-tekst") }
    };
    const a = triangleBoard.create("point", [0, 0], { ...pointOptions, name: "A", label: { offset: [-13, -12], fontSize: 16, color: mathColor("--wiskunde-tekst") } });
    const b = triangleBoard.create("point", [width, 0], { ...pointOptions, name: "B", label: { offset: [0, -13], fontSize: 16, color: mathColor("--wiskunde-tekst") } });
    const c = triangleBoard.create("point", [width, height], { ...pointOptions, name: "C", label: { offset: [8, 0], fontSize: 16, color: mathColor("--wiskunde-tekst") } });
    const lineOptions = { strokeColor: mathColor("--wiskunde-blauw"), strokeWidth: 3, fixed: true, highlight: false };
    triangleBoard.create("segment", [a, b], lineOptions);
    triangleBoard.create("segment", [b, c], lineOptions);
    triangleBoard.create("segment", [c, a], lineOptions);

    const cornerSize = Math.min(width, height, 0.26);
    triangleBoard.create("segment", [[width - cornerSize, 0], [width - cornerSize, cornerSize]], {
        strokeColor: mathColor("--wiskunde-tekst-gedempt"), strokeWidth: 1.5, fixed: true, highlight: false
    });
    triangleBoard.create("segment", [[width - cornerSize, cornerSize], [width, cornerSize]], {
        strokeColor: mathColor("--wiskunde-tekst-gedempt"), strokeWidth: 1.5, fixed: true, highlight: false
    });

    const unknownText = "?";
    const formatSide = (value) => task.source === "generator"
        ? taskNumber(value, task)
        : formatNumber(value);
    const leg1Label = task.unknownSide === "leg" ? unknownText : formatSide(task.leg1);
    const leg2Label = formatSide(task.leg2);
    const hypotenuseLabel = task.unknownSide === "hypotenuse" ? unknownText : formatSide(task.hypotenuse);
    const textOptions = { fixed: true, highlight: false, fontSize: 15, color: mathColor("--wiskunde-tekst"), anchorX: "middle" };
    triangleBoard.create("text", [width / 2, -0.3, leg2Label], textOptions);
    triangleBoard.create("text", [width + 0.14, height / 2, leg1Label], {
        ...textOptions, anchorX: "left"
    });
    triangleBoard.create("text", [width / 2 - 0.16, height / 2 + 0.22, hypotenuseLabel], textOptions);
    triangleBoard.update();
}

function handleAction(action) {
    try {
        action();
    } catch (error) {
        elements.status.textContent = error instanceof Error
            ? error.message
            : "De driehoek kon niet worden gemaakt. Controleer de ingevulde waarden.";
        console.error("De driehoek instellen is mislukt.", error);
    }
}

for (const radio of elements.setupMode) {
    radio.addEventListener("change", setMode);
}
for (const radio of elements.workMethod) {
    radio.addEventListener("change", setWorkMethod);
}
elements.unknownSide.addEventListener("change", setSettingsLabels);
elements.generatedPrecision.addEventListener("change", setSettingsLabels);
elements.exactValues.addEventListener("change", setSettingsLabels);
elements.newTask.addEventListener("click", () => handleAction(generateTask));
elements.makeManualTask.addEventListener("click", () => handleAction(createManualTask));
elements.checkWork.addEventListener("click", checkWork);
elements.showSolution.addEventListener("click", showSolution);
elements.advanceStep.addEventListener("click", advanceGuidedStep);
elements.finalAnswerInput.addEventListener("input", () => {
    elements.finalAnswerInput.classList.remove("is-correct", "is-incorrect");
    elements.workFeedback.textContent = "";
    elements.workFeedback.className = "work-feedback";
});
elements.calculator.addEventListener("input", updateInsertAvailability);
elements.answerInput.addEventListener("focusin", () => rememberMathField(elements.answerInput));
elements.answerInput.addEventListener("focus", () => rememberMathField(elements.answerInput));
elements.answerInput.addEventListener("pointerdown", () => rememberMathField(elements.answerInput));
elements.answerInput.addEventListener("click", () => rememberMathField(elements.answerInput));
elements.answerInput.addEventListener("input", () => {
    elements.answerInput.classList.remove("is-correct", "is-incorrect");
    elements.workFeedback.textContent = "";
    elements.workFeedback.className = "work-feedback";
});
elements.answerInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        evaluateField(elements.answerInput);
    }
});
elements.calculator.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        evaluateCalculator();
    }
});
elements.calculatorButton.addEventListener("click", evaluateCalculator);
elements.insertButton.addEventListener("mousedown", (event) => event.preventDefault());
elements.insertButton.addEventListener("click", insertCalculatorExpression);
for (const field of [elements.calculator, elements.answerInput]) {
    field.addEventListener("focus", () => {
        if (
            activeMathField
            && activeMathField.dataset.calculatorInsertable !== "false"
            && !activeMathField.disabled
            && !activeMathField.readOnly
        ) {
            elements.insertButton.disabled = false;
        }
    });
}

setSettingsLabels();
setMode();
if (window.MathfieldElement) {
    window.MathfieldElement.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive@0.104.2/dist/fonts";
} else {
    elements.calculatorStatus.textContent = "Het rekenveld kon niet worden geladen. Controleer je internetverbinding.";
}
handleAction(generateTask);
