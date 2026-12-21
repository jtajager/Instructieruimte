"use strict";

const mathColor = (tokenName) => getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
const sideFormats = [
    { unit: "mm", precision: 0, min: 100, max: 800, step: 1 },
    { unit: "cm", precision: 0, min: 3, max: 20, step: 1 },
    { unit: "cm", precision: 1, min: 0.5, max: 30, step: 0.1 },
    { unit: "m", precision: 2, min: 0.5, max: 30, step: 0.01 },
    { unit: "m", precision: 0, min: 50, max: 1000, step: 1 }
];

const ratioNames = {
    sin: "sinus",
    cos: "cosinus",
    tan: "tangens"
};

const sideNames = {
    opposite: "overstaande zijde",
    adjacent: "aanliggende zijde",
    hypotenuse: "schuine zijde"
};

const elements = {
    newTask: document.querySelector("#new-task"),
    clearWork: document.querySelector("#clear-work"),
    addWorkLine: document.querySelector("#add-work-line"),
    workField: document.querySelector("#work-text"),
    calculatorContainer: document.querySelector("#calculator-field-container"),
    calculatorTemplate: document.querySelector("#calculator-field-template"),
    mathFieldStatus: document.querySelector("#math-field-status"),
    insertWork: document.querySelector("#insert-work"),
    calculationStatus: document.querySelector("#calculation-status"),
    explanationMode: document.querySelector("#explanation-mode"),
    practiceMode: document.querySelector("#practice-mode"),
    explanationPanel: document.querySelector("#explanation-panel"),
    practicePanel: document.querySelector("#practice-panel"),
    guidedSteps: document.querySelector("#guided-steps"),
    stepCounter: document.querySelector("#step-counter"),
    previousStep: document.querySelector("#previous-step"),
    nextStep: document.querySelector("#next-step"),
    taskTitle: document.querySelector("#task-title"),
    taskPrompt: document.querySelector("#task-prompt"),
    status: document.querySelector("#generator-status"),
    board: document.querySelector("#triangle-board")
};

let currentTask = null;
let triangleBoard = null;
let shownSteps = 0;
let activeStep = 0;
let workWorkspace = null;

function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function randomInteger(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getSelections(name, allowedValues) {
    return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`))
        .map((input) => input.value)
        .filter((value) => allowedValues.includes(value));
}

function roundTo(value, precision) {
    const multiplier = 10 ** precision;
    return Math.round((value + Number.EPSILON) * multiplier) / multiplier;
}

function formatNumber(value, precision) {
    return new Intl.NumberFormat("nl-NL", {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision
    }).format(value);
}

function formatMathNumber(value, precision) {
    return new Intl.NumberFormat("nl-NL", {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision,
        useGrouping: false
    }).format(value);
}

function formatSide(value, format) {
    return `${formatNumber(value, format.precision)} ${format.unit}`;
}

function roundingText(precision) {
    return precision === 0 ? "hele getallen" : `${precision} ${precision === 1 ? "decimaal" : "decimalen"}`;
}

function calculateExpression(source) {
    const normalized = source
        .replace(/[−–]/g, "-")
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/,/g, ".")
        .replace(/°/g, "")
        .replace(/\s+/g, "");
    const tokenPattern = /(\d+(?:\.\d*)?|\.\d+)|([a-zA-Z]+)|([()+\-*/^])/y;
    const tokens = [];
    let position = 0;

    while (position < normalized.length) {
        tokenPattern.lastIndex = position;
        const match = tokenPattern.exec(normalized);
        if (!match) {
            throw new Error("De berekening bevat een teken dat niet wordt ondersteund.");
        }
        tokens.push(match[1] ? { type: "number", value: Number(match[1]) } : { type: match[2] || match[3] });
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
            throw new Error("De laatste berekening is nog niet compleet.");
        }
        if (token.type === "number") {
            index += 1;
            return token.value;
        }
        if (token.type !== "sin" && token.type !== "cos" && token.type !== "tan"
            && token.type !== "asin" && token.type !== "acos" && token.type !== "atan"
            && token.type !== "sqrt" && token.type !== "pi") {
            throw new Error("De laatste berekening is nog niet compleet.");
        }
        index += 1;
        if (token.type === "pi") {
            return Math.PI;
        }
        if (!take("(")) {
            throw new Error("Zet haakjes achter de functie.");
        }
        const argument = parseExpression();
        if (!take(")")) {
            throw new Error("Er ontbreekt een sluithaakje.");
        }
        if (token.type === "sin") {
            return Math.sin(argument * Math.PI / 180);
        }
        if (token.type === "cos") {
            return Math.cos(argument * Math.PI / 180);
        }
        if (token.type === "tan") {
            return Math.tan(argument * Math.PI / 180);
        }
        if (token.type === "asin") {
            return Math.asin(argument) * 180 / Math.PI;
        }
        if (token.type === "acos") {
            return Math.acos(argument) * 180 / Math.PI;
        }
        if (token.type === "atan") {
            return Math.atan(argument) * 180 / Math.PI;
        }
        return Math.sqrt(argument);
    }

    if (tokens.length === 0) {
        throw new Error("De laatste berekening is nog niet compleet.");
    }
    const result = parseExpression();
    if (index !== tokens.length || !Number.isFinite(result)) {
        throw new Error("De laatste berekening is nog niet uit te rekenen.");
    }
    return result;
}

function readLatexGroup(source, start) {
    if (source[start] !== "{") {
        return null;
    }
    let depth = 1;
    for (let index = start + 1; index < source.length; index += 1) {
        if (source[index] === "{") {
            depth += 1;
        } else if (source[index] === "}") {
            depth -= 1;
            if (depth === 0) {
                return { content: source.slice(start + 1, index), end: index + 1 };
            }
        }
    }
    return null;
}

function readLatexArgument(source, start) {
    if (source[start] === "{") {
        const group = readLatexGroup(source, start);
        return group ? { content: group.content, end: group.end } : null;
    }
    if (source[start] === "\\") {
        const command = source.slice(start + 1).match(/^[a-zA-Z]+/);
        if (!command) {
            return null;
        }
        const commandEnd = start + command[0].length + 1;
        if (source[commandEnd] === "{") {
            const group = readLatexGroup(source, commandEnd);
            return group ? { content: `\\${command[0]}{${group.content}}`, end: group.end } : null;
        }
        return { content: `\\${command[0]}`, end: commandEnd };
    }
    if (start >= source.length) {
        return null;
    }
    return { content: source[start], end: start + 1 };
}

function latexToExpression(source) {
    let expression = "";
    for (let index = 0; index < source.length;) {
        if (source[index] === "\\") {
            const command = source.slice(index + 1).match(/^[a-zA-Z]+/);
            if (!command) {
                index += 1;
                continue;
            }
            const name = command[0];
            index += name.length + 1;
            if (["left", "right", "displaystyle", "textstyle"].includes(name)) {
                continue;
            }
            if (name === "frac" || name === "dfrac" || name === "tfrac") {
                const numerator = readLatexArgument(source, index);
                const denominator = numerator && readLatexArgument(source, numerator.end);
                if (!numerator || !denominator) {
                    throw new Error("De breuk is nog niet compleet.");
                }
                expression += `((${latexToExpression(numerator.content)})/(${latexToExpression(denominator.content)}))`;
                index = denominator.end;
                continue;
            }
            if (name === "sqrt" || name === "text") {
                const group = readLatexGroup(source, index);
                if (!group) {
                    throw new Error("De expressie is nog niet compleet.");
                }
                expression += name === "sqrt" ? `sqrt(${latexToExpression(group.content)})` : group.content;
                index = group.end;
                continue;
            }
            if (name === "sin" || name === "cos" || name === "tan") {
                const inverse = source.slice(index).match(/^\s*\^\s*\{\s*-1\s*\}/);
                if (inverse) {
                    expression += `a${name}`;
                    index += inverse[0].length;
                } else {
                    expression += name;
                }
                continue;
            }
            if (name === "arcsin" || name === "arccos" || name === "arctan") {
                expression += `a${name.slice(3)}`;
                continue;
            }
            if (name === "pi") {
                expression += "pi";
                continue;
            }
            if (name === "cdot" || name === "times") {
                expression += "*";
                continue;
            }
            if (name === "div") {
                expression += "/";
                continue;
            }
            if (name === ",") {
                continue;
            }
            throw new Error("Deze notatie kan nog niet automatisch worden uitgerekend.");
        }
        if (source[index] === "{") {
            const group = readLatexGroup(source, index);
            if (!group) {
                throw new Error("De haakjes zijn nog niet compleet.");
            }
            expression += `(${latexToExpression(group.content)})`;
            index = group.end;
            continue;
        }
        if (source[index] === "&" || source[index] === "}" || source[index] === "$") {
            index += 1;
            continue;
        }
        if (source[index] === "?" || source[index] === "□") {
            expression += "?";
            index += 1;
            continue;
        }
        expression += source[index];
        index += 1;
    }
    return expression;
}

function lastLatexRow(latex) {
    const content = unwrapLatex(latex);
    return content.split(/\\\\/)
        .map((row) => row.replace(/\\placeholder(?:\[[^\]]*\])?\{\}/g, "").replace(/&/g, "").trim())
        .filter(Boolean)
        .at(-1) || "";
}

function unwrapLatex(latex) {
    let content = latex.trim();
    if (content.startsWith("\\displaylines{")) {
        content = content.slice("\\displaylines{".length);
        content = content.replace(/\}\s*$/, "");
    }
    return content
        .replace(/^\\begin\{aligned\}/, "")
        .replace(/\\end\{aligned\}(?:\\\\\s*)?$/, "");
}

function latexRows(latex) {
    return unwrapLatex(latex).split(/\\\\/).filter((row) => row.trim());
}

function evaluateCurrentExpression(latex) {
    const row = lastLatexRow(latex);
    const equals = [...row.matchAll(/=/g)].map((match) => match.index);
    const hasTrailingEquals = equals.length > 0 && !row.slice(equals[equals.length - 1] + 1).trim();
    const expressionStart = hasTrailingEquals && equals.length > 1
        ? equals[equals.length - 2] + 1
        : equals.length > 0 && !hasTrailingEquals
            ? equals[equals.length - 1] + 1
            : 0;
    const expressionEnd = hasTrailingEquals ? equals[equals.length - 1] : row.length;
    const latexExpression = row.slice(expressionStart, expressionEnd).trim();
    if (!latexExpression) {
        throw new Error("Typ eerst een berekening om uit te rekenen.");
    }
    return {
        result: calculateExpression(latexToExpression(latexExpression)),
        expression: latexExpression,
        row,
        hasTrailingEquals
    };
}

function calculateWorkExpression(latex) {
    const calculation = evaluateCurrentExpression(latex);
    const latexResult = new Intl.NumberFormat("en", {
        maximumFractionDigits: 8,
        useGrouping: false
    }).format(calculation.result);
    const rows = latexRows(latex);
    rows[rows.length - 1] += `${calculation.hasTrailingEquals ? "" : "="}${latexResult}`;
    return {
        latex: `\\displaylines{${rows.join("\\\\")}}`
    };
}

function formatWorkFormula(latex) {
    const expression = unwrapLatex(latex)
        .replace(/\\placeholder(?:\[[^\]]*\])?\{\}/g, "")
        .trim();
    if (!expression) {
        throw new Error("Typ eerst een formule om in te voegen.");
    }
    const displayExpression = expression.replace(/\\degree\b/g, "^{\\circ}");
    return `\\(\\begin{aligned}${displayExpression}\\end{aligned}\\)`;
}

function randomBase(format) {
    const minStep = Math.ceil(format.min / format.step);
    const maxStep = Math.floor(format.max / format.step);
    return roundTo(randomInteger(minStep, maxStep) * format.step, format.precision);
}

function fitsFormat(value, format) {
    return value >= format.min && value <= format.max;
}

function choosePair(ratio, angle, base) {
    const radians = angle * Math.PI / 180;

    if (ratio === "sin") {
        return { opposite: base * Math.sin(radians), hypotenuse: base };
    }
    if (ratio === "cos") {
        return { adjacent: base * Math.cos(radians), hypotenuse: base };
    }
    return { opposite: base * Math.tan(radians), adjacent: base };
}

function calculateAngle(ratio, values) {
    if (ratio === "sin") {
        return Math.asin(values.opposite / values.hypotenuse) * 180 / Math.PI;
    }
    if (ratio === "cos") {
        return Math.acos(values.adjacent / values.hypotenuse) * 180 / Math.PI;
    }
    return Math.atan(values.opposite / values.adjacent) * 180 / Math.PI;
}

function buildTask(requestedType, requestedRatio) {
    for (let attempt = 0; attempt < 1000; attempt += 1) {
        const type = randomItem(requestedType);
        const ratio = randomItem(requestedRatio);
        const format = randomItem(sideFormats);
        const angle = randomInteger(25, 65);
        const base = randomBase(format);
        const values = choosePair(ratio, angle, base);
        const roundedValues = {};

        for (const [name, value] of Object.entries(values)) {
            roundedValues[name] = roundTo(value, format.precision);
        }

        if (Object.values(roundedValues).some((value) => !fitsFormat(value, format))) {
            continue;
        }

        const task = {
            type,
            ratio,
            angle,
            format,
            values: roundedValues
        };

        if (type === "angle") {
            const calculatedAngle = calculateAngle(ratio, roundedValues);
            task.unroundedAnswer = calculatedAngle;
            task.answer = Math.round(calculatedAngle);
            if (!Number.isFinite(calculatedAngle) || task.answer <= 0 || task.answer >= 90) {
                continue;
            }
        } else {
            task.unknownSide = ratio === "cos" ? "adjacent" : "opposite";
            const angleInRadians = angle * Math.PI / 180;
            task.unroundedAnswer = ratio === "cos"
                ? roundedValues.hypotenuse * Math.cos(angleInRadians)
                : ratio === "sin"
                    ? roundedValues.hypotenuse * Math.sin(angleInRadians)
                    : roundedValues.adjacent * Math.tan(angleInRadians);
            task.answer = roundTo(task.unroundedAnswer, format.precision);
        }
        return task;
    }

    throw new Error("Er kon geen passende opdracht worden gemaakt. Probeer het opnieuw.");
}

function describeTask(task) {
    if (task.type === "angle") {
        return {
            title: "Bereken hoek A.",
            prompt: "Rond af op hele graden."
        };
    }

    return {
        title: "Bereken de ontbrekende zijde.",
        prompt: `Rond af op ${roundingText(task.format.precision)}.`
    };
}

function getGuidedSteps(task) {
    if (task.type === "angle") {
        const numeratorName = task.ratio === "cos" ? "aanliggende zijde" : "overstaande zijde";
        const denominatorName = task.ratio === "tan" ? "aanliggende zijde" : "schuine zijde";
        const topValue = task.ratio === "cos" ? task.values.adjacent : task.values.opposite;
        const bottomValue = task.ratio === "tan" ? task.values.adjacent : task.values.hypotenuse;
        const inverse = task.ratio === "sin" ? "\\sin^{-1}" : task.ratio === "cos" ? "\\cos^{-1}" : "\\tan^{-1}";
        const formula = `\\text{hoek } A = ${inverse}\\!\\left(\\frac{${formatMathNumber(topValue, task.format.precision)}}{${formatMathNumber(bottomValue, task.format.precision)}}\\right)`;
        return [
            {
                title: "Noteer de gegevens",
                calculation: `Gegeven:\n${sideNames[task.ratio === "cos" ? "adjacent" : "opposite"]} = ${formatSide(topValue, task.format)}\n${sideNames[task.ratio === "tan" ? "adjacent" : "hypotenuse"]} = ${formatSide(bottomValue, task.format)}\nGevraagd: hoek A`,
                isText: true,
                explanation: "We bekijken de driehoek vanuit hoek A. We zoeken de grootte van deze hoek."
            },
            {
                title: "Kies de verhouding",
                calculation: `\\text{${task.ratio}}=\\frac{\\text{${numeratorName}}}{\\text{${denominatorName}}}`,
                explanation: `We kennen de ${numeratorName} en de ${denominatorName}. Daarom gebruiken we ${ratioNames[task.ratio]} (${task.ratio.toUpperCase()}): dat is precies de verhouding tussen deze twee zijden.`
            },
            {
                title: "Vul de gegevens in",
                calculation: `\\text{${task.ratio}}(A)=\\frac{${formatMathNumber(topValue, task.format.precision)}}{${formatMathNumber(bottomValue, task.format.precision)}}`,
                explanation: "Vul de bekende zijden in de gekozen verhouding in."
            },
            {
                title: "Noteer de juiste berekening",
                calculation: `${formula}\\approx ${formatMathNumber(task.unroundedAnswer, 8)}^{\\circ}`,
                explanation: `Gebruik de inverse ${ratioNames[task.ratio]} om de hoek te berekenen. Dit is het antwoord vóór afronden.`
            },
            {
                title: "Rond af",
                calculation: `\\text{hoek } A=${task.answer}^{\\circ}`,
                explanation: "Rond de berekende hoek af op hele graden."
            }
        ];
    }

    const knownSide = Object.keys(task.values).find((name) => name !== task.unknownSide);
    const knownValue = task.values[knownSide];
    const ratio = task.ratio;
    const numeratorName = ratio === "cos" ? "aanliggende zijde" : "overstaande zijde";
    const denominatorName = ratio === "tan" ? "aanliggende zijde" : "schuine zijde";
    const unknownName = sideNames[task.unknownSide];
    let equation;
    if (ratio === "sin") {
        equation = `\\sin(A)=\\frac{?}{${formatMathNumber(task.values.hypotenuse, task.format.precision)}}`;
    } else if (ratio === "cos") {
        equation = `\\cos(A)=\\frac{?}{${formatMathNumber(task.values.hypotenuse, task.format.precision)}}`;
    } else {
        equation = `\\tan(A)=\\frac{?}{${formatMathNumber(task.values.adjacent, task.format.precision)}}`;
    }
    const multiplier = ratio === "cos" || ratio === "sin" ? task.values.hypotenuse : task.values.adjacent;
    const calculation = ratio === "cos"
        ? `?=\\cos(${task.angle}^{\\circ})\\times${formatMathNumber(multiplier, task.format.precision)}`
        : ratio === "sin"
            ? `?=\\sin(${task.angle}^{\\circ})\\times${formatMathNumber(multiplier, task.format.precision)}`
            : `?=\\tan(${task.angle}^{\\circ})\\times${formatMathNumber(multiplier, task.format.precision)}`;
    return [
        {
            title: "Noteer de gegevens",
            calculation: `Gegeven:\nA = ${task.angle}°\n${sideNames[knownSide]} = ${formatSide(knownValue, task.format)}\nGevraagd: de ${unknownName}`,
            isText: true,
            explanation: "We bekijken de driehoek vanuit hoek A. We zoeken de ontbrekende zijde."
        },
        {
            title: "Kies de verhouding",
            calculation: `\\text{${ratio}}=\\frac{\\text{${numeratorName}}}{\\text{${denominatorName}}}`,
            explanation: `We weten de ${sideNames[knownSide]} en zoeken de ${unknownName}. Deze twee zijden horen bij ${ratioNames[ratio]} (${ratio.toUpperCase()}), dus gebruiken we die verhouding.`
        },
        {
            title: "Vul de gegevens in",
            calculation: equation.replace("A", `${task.angle}^{\\circ}`),
            explanation: `Vul de hoek en de bekende zijde in. De ? staat op de plaats van de gezochte ${unknownName}.`
        },
        {
            title: "Noteer de juiste berekening",
            calculation: `${calculation}\\approx ${formatMathNumber(task.unroundedAnswer, 8)}\\,\\text{${task.format.unit}}`,
            explanation: "Schrijf de berekening voor de onbekende zijde op. Dit is de uitkomst vóór afronden."
        },
        {
            title: "Rond af",
            calculation: `?=${formatMathNumber(task.answer, task.format.precision)}\\,\\text{${task.format.unit}}`,
            explanation: `Rond af op ${roundingText(task.format.precision)}, zoals gevraagd.`
        }
    ];
}

function renderGuidedStep() {
    if (!currentTask) {
        return;
    }
    const steps = getGuidedSteps(currentTask);
    elements.guidedSteps.replaceChildren();
    for (const [index, step] of steps.slice(0, shownSteps).entries()) {
        const row = document.createElement("li");
        row.className = "guided-step";
        if (index === activeStep) {
            row.classList.add("is-active");
            row.setAttribute("aria-current", "step");
        }
        const title = step.title || `Stap ${index + 1}`;
        const calculation = document.createElement("div");
        calculation.className = "step-calculation";
        if (step.isText) {
            calculation.classList.add("step-plain-calculation");
            calculation.textContent = step.calculation;
        } else {
            calculation.innerHTML = `\\[${step.calculation}\\]`;
        }
        const explanation = document.createElement("div");
        explanation.className = "step-explanation";
        const heading = document.createElement("h3");
        heading.textContent = title;
        const description = document.createElement("p");
        description.textContent = step.explanation;
        explanation.append(heading, description);
        row.append(calculation, explanation);
        elements.guidedSteps.append(row);
    }
    elements.stepCounter.textContent = `Stap ${activeStep + 1} van ${steps.length} · ${shownSteps} zichtbaar`;
    elements.previousStep.disabled = activeStep === 0;
    elements.nextStep.disabled = activeStep === steps.length - 1 && shownSteps === steps.length;
    elements.nextStep.textContent = activeStep === steps.length - 1 && shownSteps === steps.length ? "Laatste stap" : "Volgende stap";
    if (window.MathJax && typeof window.MathJax.typesetPromise === "function") {
        window.MathJax.typesetPromise([elements.guidedSteps]).catch((error) => {
            console.error("De formules konden niet worden weergegeven.", error);
        });
    }
}

function setMode(mode) {
    const explanationIsActive = mode === "explanation";
    elements.explanationMode.setAttribute("aria-selected", String(explanationIsActive));
    elements.practiceMode.setAttribute("aria-selected", String(!explanationIsActive));
    elements.explanationPanel.hidden = !explanationIsActive;
    elements.practicePanel.hidden = explanationIsActive;
}

function displayTask(task) {
    const description = describeTask(task);
    elements.taskTitle.textContent = description.title;
    elements.taskPrompt.textContent = description.prompt;
    workWorkspace?.reset();
    elements.calculationStatus.textContent = "";
    shownSteps = 1;
    activeStep = 0;
    renderGuidedStep();
    elements.status.textContent = "";
    drawTriangle(task);
}

function drawTriangle(task) {
    if (!window.JXG || !window.JXG.JSXGraph) {
        elements.board.textContent = "De driehoek kan niet worden geladen. Controleer je internetverbinding en vernieuw de pagina.";
        elements.status.textContent = "De tekentool is niet beschikbaar.";
        return;
    }

    if (triangleBoard) {
        JXG.JSXGraph.freeBoard(triangleBoard);
    }

    const angle = task.type === "angle" ? calculateAngle(task.ratio, task.values) : task.angle;
    const height = Math.tan(angle * Math.PI / 180);
    const top = Math.max(1.05, height + 0.48);
    triangleBoard = JXG.JSXGraph.initBoard(elements.board.id, {
        boundingbox: [-0.48, top, 1.55, -0.46],
        axis: false,
        showNavigation: false,
        showCopyright: false,
        keepaspectratio: true,
        pan: { enabled: false },
        zoom: { enabled: false }
    });

    const pointOptions = {
        name: "",
        size: 0,
        fixed: true,
        withLabel: false,
        strokeColor: mathColor("--wiskunde-blauw"),
        fillColor: mathColor("--wiskunde-blauw")
    };
    const a = triangleBoard.create("point", [0, 0], pointOptions);
    const b = triangleBoard.create("point", [1, 0], pointOptions);
    const c = triangleBoard.create("point", [1, height], pointOptions);
    const lineOptions = { strokeColor: mathColor("--wiskunde-blauw"), strokeWidth: 3, fixed: true, highlight: false };
    triangleBoard.create("segment", [a, b], lineOptions);
    triangleBoard.create("segment", [b, c], lineOptions);
    triangleBoard.create("segment", [c, a], lineOptions);
    triangleBoard.create("angle", [c, b, a], {
        radius: 0.13,
        fillColor: mathColor("--wiskunde-opdracht"),
        strokeColor: mathColor("--wiskunde-tekst-gedempt"),
        withLabel: false,
        fixed: true,
        highlight: false
    });

    triangleBoard.create("text", [-0.1, -0.16, "A"], { fixed: true, highlight: false, fontSize: 15, color: mathColor("--wiskunde-tekst") });
    triangleBoard.create("text", [1.04, -0.16, "B"], { fixed: true, highlight: false, fontSize: 15, color: mathColor("--wiskunde-tekst") });
    triangleBoard.create("text", [1.04, height + 0.08, "C"], { fixed: true, highlight: false, fontSize: 15, color: mathColor("--wiskunde-tekst") });
    const angleLabelRadius = 0.28;
    const angleLabelPosition = [
        angleLabelRadius * Math.cos(angle * Math.PI / 360),
        angleLabelRadius * Math.sin(angle * Math.PI / 360)
    ];
    triangleBoard.create("text", [...angleLabelPosition, task.type === "angle" ? "?" : `${task.angle}°`], {
        fixed: true, highlight: false, fontSize: 15, color: mathColor("--wiskunde-tekst"), anchorX: "left"
    });

    const sideLabels = [
        { name: "adjacent", x: 0.5, y: -0.12 },
        { name: "opposite", x: 1.12, y: height / 2 },
        {
            name: "hypotenuse",
            x: 0.5 - 0.13 * Math.sin(angle * Math.PI / 180),
            y: height / 2 + 0.13 * Math.cos(angle * Math.PI / 180)
        }
    ];
    for (const side of sideLabels) {
        const isUnknown = task.type === "side" && side.name === task.unknownSide;
        const value = task.values[side.name];
        if (!isUnknown && !Number.isFinite(value)) {
            continue;
        }
        const label = isUnknown ? "?" : formatSide(value, task.format);
        triangleBoard.create("text", [side.x, side.y, label], {
            fixed: true,
            highlight: false,
            fontSize: 13,
            color: mathColor("--wiskunde-tekst"),
            anchorX: side.name === "opposite" ? "left" : "middle"
        });
    }
}

function generateTask() {
    const types = getSelections("question-type", ["angle", "side"]);
    const ratios = getSelections("ratio", ["sin", "cos", "tan"]);

    try {
        currentTask = buildTask(types.length ? types : ["angle", "side"], ratios.length ? ratios : ["sin", "cos", "tan"]);
        displayTask(currentTask);
    } catch (error) {
        elements.status.textContent = error instanceof Error ? error.message : "Er ging iets mis bij het maken van de opdracht.";
        console.error("Opdracht genereren is mislukt.", error);
    }
}

elements.newTask.addEventListener("click", generateTask);
elements.explanationMode.addEventListener("click", () => setMode("explanation"));
elements.practiceMode.addEventListener("click", () => setMode("practice"));
elements.previousStep.addEventListener("click", () => {
    activeStep = Math.max(0, activeStep - 1);
    renderGuidedStep();
});
elements.nextStep.addEventListener("click", () => {
    const totalSteps = getGuidedSteps(currentTask).length;
    if (activeStep < shownSteps - 1) {
        activeStep += 1;
    } else if (shownSteps < totalSteps) {
        shownSteps += 1;
        activeStep += 1;
    }
    renderGuidedStep();
});
workWorkspace = window.MathWorkspace?.mount({
    workField: elements.workField,
    calculatorContainer: elements.calculatorContainer,
    calculatorTemplate: elements.calculatorTemplate,
    loadStatus: elements.mathFieldStatus,
    addLineButton: elements.addWorkLine,
    clearButton: elements.clearWork,
    insertButton: elements.insertWork,
    status: elements.calculationStatus,
    onCalculate: calculateWorkExpression,
    onInsertFormula: formatWorkFormula,
    onClear: () => {
        elements.calculationStatus.textContent = "";
    }
});
if (!workWorkspace) {
    elements.addWorkLine.disabled = true;
    elements.clearWork.disabled = true;
    elements.calculationStatus.textContent = "Het rekenveld kon niet worden geladen.";
}

setMode("explanation");
generateTask();
