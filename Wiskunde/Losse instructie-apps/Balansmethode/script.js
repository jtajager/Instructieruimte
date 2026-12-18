let currentEquation = "2x + 20 = 3x + 14";
const explanationState = { step: 0 };
const equationForm = document.querySelector("#equation-form");
const equationInput = document.querySelector("#equation-input");
const equationMessage = document.querySelector("#equation-message");
const explanationTitle = document.querySelector("#explanation-title");
const explanationHistory = document.querySelector("#explanation-history");
const explanationCaption = document.querySelector("#explanation-caption");
const stepInstruction = document.querySelector("#step-instruction");
const explanationBack = document.querySelector("#explanation-back");
const explanationNext = document.querySelector("#explanation-next");
const explanationReset = document.querySelector("#explanation-reset");
const assignmentCard = document.querySelector(".assignment-card");
const theoryCard = document.querySelector(".theory-card");
const explanationCard = document.querySelector(".explanation-card");
const pageShell = document.querySelector(".page-shell");
const stepControls = document.querySelector(".step-controls");
const newAssignmentButton = document.querySelector("#new-assignment");
const theoryPoints = document.querySelectorAll(".theory-point");
let explanationSolution;
let hasEquationError = false;

function setActiveTheory(activeTheory) {
    theoryPoints.forEach((point) => {
        const isActive = Boolean(activeTheory) && point.dataset.theory === activeTheory;
        point.classList.toggle("is-active", isActive);
        if (isActive) {
            point.setAttribute("aria-current", "step");
        } else {
            point.removeAttribute("aria-current");
        }
    });
}

function updateExplanation() {
    const snapshot = explanationSolution.snapshots[explanationState.step];
    const isComplete = explanationState.step === explanationSolution.snapshots.length - 1;
    explanationHistory.hidden = false;
    stepInstruction.hidden = false;
    explanationTitle.textContent = `Los op: ${currentEquation}`;
    renderWrittenWork(snapshot.rows);
    stepInstruction.textContent = snapshot.caption;
    explanationCaption.textContent = explanationState.step === 0
        ? "We willen x alleen krijgen. Bekijk de uitwerking en volg de stappen."
        : "Volg de bewerking onder de vergelijking en let op welke theorie oplicht.";
    explanationBack.disabled = explanationState.step === 0;
    explanationNext.disabled = isComplete;
    explanationNext.hidden = isComplete;
    explanationReset.disabled = explanationState.step === 0;
    explanationNext.textContent = explanationNext.disabled ? "Klaar!" : "Volgende stap (→)";
    newAssignmentButton.hidden = !isComplete;
    setActiveTheory(snapshot.theory);
}

function renderWrittenWork(rows) {
    const toLatex = (value) => value.replace(/−/g, "-").replace(/÷/g, "\\div ");
    const expressionCells = (expression) => {
        const { coefficient, constant } = parseLinearExpression(expression);
        const xTerm = coefficient === 0
            ? ""
            : `${coefficient < 0 ? "-" : ""}${Math.abs(coefficient) === 1 ? "" : formatNumber(Math.abs(coefficient))}x`;
        let constantTerm = "";
        if (constant !== 0) {
            const sign = coefficient === 0
                ? constant < 0 ? "-" : ""
                : constant < 0 ? "-" : "+";
            constantTerm = `${sign}${formatNumber(Math.abs(constant))}`;
        }
        return [xTerm, constantTerm];
    };
    const operationCells = (operation, target) => {
        if (!operation) {
            return ["", ""];
        }
        return target === "x"
            ? [toLatex(operation), ""]
            : ["", toLatex(operation)];
    };
    const latexRows = rows.map((row) => {
        const left = row.type === "equation"
            ? expressionCells(row.left)
            : operationCells(row.left, row.leftTarget);
        const right = row.type === "equation"
            ? expressionCells(row.right)
            : operationCells(row.right, row.rightTarget);
        const equals = row.type === "equation" ? "=" : "";
        const color = row.type === "equation" ? "black" : "#3f78ae";
        const cells = [...left, equals, ...right]
            .map((cell) => cell ? `\\color{${color}}{${cell}}` : "");
        return cells.join(" & ");
    }).join(" \\\\ ");

    if (window.MathJax && window.MathJax.typesetClear) {
        window.MathJax.typesetClear([explanationHistory]);
    }
    explanationHistory.innerHTML = `\\[\\begin{array}{r@{\\;}r c r@{\\;}r}${latexRows}\\end{array}\\]`;

    if (window.MathJax && window.MathJax.typesetPromise) {
        window.MathJax.typesetPromise([explanationHistory]).catch((error) => {
            console.error("De uitwerking kon niet opnieuw met MathJax worden weergegeven.", error);
        });
    }
}

function showEquationError(message) {
    hasEquationError = true;
    equationInput.setAttribute("aria-invalid", "true");
    equationMessage.classList.add("is-error");
    equationMessage.textContent = message;
    explanationTitle.textContent = "Geen uitwerking beschikbaar";
    if (window.MathJax && window.MathJax.typesetClear) {
        window.MathJax.typesetClear([explanationHistory]);
    }
    explanationHistory.replaceChildren();
    explanationHistory.hidden = true;
    explanationCaption.textContent = "Pas de vergelijking aan en probeer opnieuw.";
    stepInstruction.textContent = "";
    stepInstruction.hidden = true;
    explanationBack.disabled = true;
    explanationNext.disabled = true;
    explanationReset.disabled = false;
    setActiveTheory("");
}

equationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const submittedEquation = equationInput.value.trim();

    try {
        const solution = buildLinearSolution(submittedEquation);
        currentEquation = submittedEquation;
        explanationSolution = solution;
        explanationState.step = 0;
        hasEquationError = false;
        equationInput.removeAttribute("aria-invalid");
        equationMessage.classList.remove("is-error");
        equationMessage.textContent = "";
        assignmentCard.hidden = true;
        theoryCard.hidden = false;
        explanationCard.hidden = false;
        pageShell.classList.add("is-solving");
        stepControls.hidden = false;
        updateExplanation();
        explanationTitle.focus();
    } catch (error) {
        showEquationError(error.message);
    }
});

explanationNext.addEventListener("click", () => {
    if (explanationState.step < explanationSolution.snapshots.length - 1) {
        explanationState.step += 1;
        updateExplanation();
    }
});

explanationBack.addEventListener("click", () => {
    if (explanationState.step > 0) {
        explanationState.step -= 1;
        updateExplanation();
    }
});

explanationReset.addEventListener("click", () => {
    if (hasEquationError) {
        equationInput.value = currentEquation;
        equationInput.removeAttribute("aria-invalid");
        equationMessage.classList.remove("is-error");
        equationMessage.textContent = "";
        hasEquationError = false;
    }
    explanationState.step = 0;
    updateExplanation();
});

newAssignmentButton.addEventListener("click", () => {
    explanationState.step = 0;
    hasEquationError = false;
    equationInput.value = "";
    equationInput.removeAttribute("aria-invalid");
    equationMessage.classList.remove("is-error");
    equationMessage.textContent = "";
    assignmentCard.hidden = false;
    theoryCard.hidden = true;
    explanationCard.hidden = true;
    pageShell.classList.remove("is-solving");
    stepControls.hidden = true;
    setActiveTheory("");
    equationInput.focus();
});

function refreshStrategyText() {
    const isSmallest = document.querySelector('input[name="x-term-strategy"]:checked').value === "smallest";
    const description = isSmallest
        ? "Vergelijk de coëfficiënten vóór x mét hun teken. Trek de kleinste coëfficiënt van beide kanten af, zodat de overblijvende x-coëfficiënt positief is."
        : "Trek de x-term rechts van beide kanten af.";
    document.querySelectorAll(".strategy-description").forEach((element) => {
        element.textContent = description;
    });
}

document.querySelectorAll('input[name="x-term-strategy"]').forEach((radio) => {
    radio.addEventListener("change", () => {
        refreshStrategyText();
        if (hasEquationError) {
            return;
        }
        explanationSolution = buildLinearSolution(currentEquation);
        explanationState.step = Math.min(explanationState.step, explanationSolution.snapshots.length - 1);
        updateExplanation();
    });
});

explanationSolution = buildLinearSolution(currentEquation);
refreshStrategyText();

function parseLinearExpression(expression) {
    const normalized = expression
        .toLowerCase()
        .replace(/\s+/g, "")
        .replace(/−/g, "-")
        .replace(/,/g, ".");
    const termPattern = /([+-]?)(?:(\d+(?:\.\d+)?)?x|(\d+(?:\.\d+)?))/gy;
    let index = 0;
    let coefficient = 0;
    let constant = 0;

    if (!normalized) {
        throw new Error("Vul aan beide kanten van het =-teken een rekensom in.");
    }

    while (index < normalized.length) {
        termPattern.lastIndex = index;
        const match = termPattern.exec(normalized);
        if (!match) {
            throw new Error("Gebruik alleen getallen, x, +, − en =. Gebruik geen haakjes of vermenigvuldigingstekens.");
        }
        if (index > 0 && match[1] === "") {
            throw new Error("Zet een + of − tussen de termen.");
        }

        const sign = match[1] === "-" ? -1 : 1;
        if (match[2] !== undefined || match[0].endsWith("x")) {
            coefficient += sign * (match[2] === undefined ? 1 : Number(match[2]));
        } else {
            constant += sign * Number(match[3]);
        }

        if (!Number.isFinite(coefficient) || !Number.isFinite(constant) || Math.abs(coefficient) > 1000000 || Math.abs(constant) > 1000000) {
            throw new Error("Gebruik getallen met een absolute waarde van maximaal 1.000.000.");
        }

        index = termPattern.lastIndex;
    }

    return { coefficient, constant };
}

function cleanNumber(value) {
    const rounded = Math.round(value * 1000000000) / 1000000000;
    return Object.is(rounded, -0) ? 0 : rounded;
}

function formatNumber(value) {
    return String(cleanNumber(value));
}

function formatLinearExpression(coefficient, constant) {
    const cleanCoefficient = cleanNumber(coefficient);
    const cleanConstant = cleanNumber(constant);
    let expression = "";

    if (cleanCoefficient !== 0) {
        const xTerm = `${Math.abs(cleanCoefficient) === 1 ? "" : formatNumber(Math.abs(cleanCoefficient))}x`;
        expression = cleanCoefficient < 0 ? `− ${xTerm}` : xTerm;
    }

    if (cleanConstant !== 0) {
        if (!expression) {
            expression = formatNumber(cleanConstant);
        } else {
            expression += cleanConstant < 0
                ? ` − ${formatNumber(Math.abs(cleanConstant))}`
                : ` + ${formatNumber(cleanConstant)}`;
        }
    }

    return expression || "0";
}

function formatSignedXOperation(coefficient) {
    const cleanCoefficient = cleanNumber(coefficient);
    const xTerm = `${Math.abs(cleanCoefficient) === 1 ? "" : formatNumber(Math.abs(cleanCoefficient))}x`;
    return cleanCoefficient < 0 ? `− ${xTerm}` : `+ ${xTerm}`;
}

function formatSignedNumberOperation(value) {
    const cleanValue = cleanNumber(value);
    return cleanValue < 0
        ? `− ${formatNumber(Math.abs(cleanValue))}`
        : `+ ${formatNumber(cleanValue)}`;
}

function buildLinearSolution(equation) {
    const parts = equation.split("=");
    if (parts.length !== 2) {
        throw new Error("Typ één vergelijking met precies één =-teken.");
    }

    const left = parseLinearExpression(parts[0]);
    const right = parseLinearExpression(parts[1]);
    const rows = [{
        type: "equation",
        left: formatLinearExpression(left.coefficient, left.constant),
        right: formatLinearExpression(right.coefficient, right.constant)
    }];
    const snapshots = [{ rows: rows.map((row) => ({ ...row })), theory: "", caption: "Begin met de vergelijking." }];
    let leftCoefficient = left.coefficient;
    let leftConstant = left.constant;
    let rightCoefficient = right.coefficient;
    let rightConstant = right.constant;
    let lastRowIsOperation = false;
    let solution;
    let solutionWritten = false;

    const addOperationSide = (operation, side, theory, caption, target) => {
        if (!lastRowIsOperation) {
            rows.push({ type: "operation", left: "", right: "" });
            lastRowIsOperation = true;
        }
        rows[rows.length - 1][side] = operation;
        rows[rows.length - 1][`${side}Target`] = target
            || (/x/i.test(operation) || operation.startsWith("÷") ? "x" : "constant");
        snapshots.push({
            rows: rows.map((row) => ({ ...row })),
            theory,
            caption
        });
    };

    const addEquation = (leftExpression, rightExpression, caption) => {
        rows.push({ type: "equation", left: leftExpression, right: rightExpression });
        lastRowIsOperation = false;
        snapshots.push({
            rows: rows.map((row) => ({ ...row })),
            theory: "calculate",
            caption
        });
    };

    const addBalancedOperation = (operation, firstSide, theory, caption, firstTarget, otherTarget) => {
        const otherSide = firstSide === "left" ? "right" : "left";
        addOperationSide(operation, firstSide, theory, caption, firstTarget);
        addOperationSide(operation, otherSide, "balance", "Noteer dezelfde bewerking aan de andere kant.", otherTarget);
    };

    if (left.coefficient !== 0 && right.coefficient !== 0) {
        const strategy = document.querySelector('input[name="x-term-strategy"]:checked').value;
        const removeLeft = strategy === "smallest" && leftCoefficient < rightCoefficient;
        const side = removeLeft ? "left" : "right";
        const removedCoefficient = side === "left" ? leftCoefficient : rightCoefficient;
        const sideName = side === "left" ? "linkerkant" : "rechterkant";
        addBalancedOperation(
            formatSignedXOperation(-removedCoefficient),
            side,
            "operation-a",
            `Haal de x-term aan de ${sideName} weg. Noteer de bewerking eerst daar.`
        );
        if (side === "left") {
            rightCoefficient = cleanNumber(rightCoefficient - leftCoefficient);
            leftCoefficient = 0;
        } else {
            leftCoefficient = cleanNumber(leftCoefficient - rightCoefficient);
            rightCoefficient = 0;
        }
        addEquation(
            formatLinearExpression(leftCoefficient, leftConstant),
            formatLinearExpression(rightCoefficient, rightConstant),
            "Reken beide kanten uit en schrijf de nieuwe vergelijking op."
        );
    }

    if (leftCoefficient === 0 && rightCoefficient === 0) {
        if (cleanNumber(leftConstant) === cleanNumber(rightConstant)) {
            throw new Error("Deze vergelijking klopt voor elke waarde van x en heeft dus geen unieke oplossing.");
        }
        throw new Error("Deze vergelijking heeft geen oplossing: de x-termen vallen weg, maar de getallen zijn niet gelijk.");
    }

    const xSide = leftCoefficient !== 0 ? "left" : "right";
    const looseValue = xSide === "left" ? leftConstant : rightConstant;
    if (looseValue !== 0) {
        addBalancedOperation(
            formatSignedNumberOperation(-looseValue),
            xSide,
            "operation-b",
            "Haal de losse waarde weg aan de kant met x."
        );
        if (xSide === "left") {
            leftConstant = 0;
            rightConstant = cleanNumber(rightConstant - looseValue);
        } else {
            rightConstant = 0;
            leftConstant = cleanNumber(leftConstant - looseValue);
        }
        const coefficientAfterB = xSide === "left" ? leftCoefficient : rightCoefficient;
        if (coefficientAfterB === 1) {
            solution = cleanNumber((xSide === "left" ? rightConstant : leftConstant) / coefficientAfterB);
            addEquation("x", formatNumber(solution), "Reken beide kanten uit en schrijf de oplossing als x = ...");
            solutionWritten = true;
        } else {
            addEquation(
                formatLinearExpression(leftCoefficient, leftConstant),
                formatLinearExpression(rightCoefficient, rightConstant),
                "Reken beide kanten uit en schrijf de nieuwe vergelijking op."
            );
        }
    }

    const coefficient = xSide === "left" ? leftCoefficient : rightCoefficient;
    const remainingValue = xSide === "left" ? rightConstant : leftConstant;
    if (coefficient !== 1) {
        addBalancedOperation(
            `÷ ${formatNumber(coefficient)}`,
            xSide,
            "operation-c",
            "Deel door het getal voor x. Noteer de deling eerst aan de kant met x.",
            "x",
            "constant"
        );
    }

    solution = cleanNumber(remainingValue / coefficient);
    if (!solutionWritten) {
        addEquation("x", formatNumber(solution), "Reken beide kanten uit. Schrijf de oplossing als x = ...");
    }

    return { snapshots, solution };
}
