const balanceSnapshots = [
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" }
        ],
        explanation: "We willen x alleen krijgen. We halen eerst de losse 6 weg aan de kant waar x staat. Bij de balansmethode maak je de bewerkingen in omgekeerde volgorde ongedaan en doe je dezelfde bewerking aan beide kanten."
    },
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" },
            { type: "operation", left: "− 6", right: "" }
        ],
        explanation: "1. Bedenk de bewerking: trek 6 af aan de kant waar x staat."
    },
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" },
            { type: "operation", left: "− 6", right: "− 6" }
        ],
        explanation: "2. Houd de balans: doe dezelfde bewerking aan de andere kant."
    },
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" },
            { type: "operation", left: "− 6", right: "− 6" },
            { type: "equation", left: "3x", right: "21" }
        ],
        explanation: "3. Reken uit en schrijf de nieuwe vergelijking op."
    },
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" },
            { type: "operation", left: "− 6", right: "− 6" },
            { type: "equation", left: "3x", right: "21" },
            { type: "operation", left: "÷ 3", right: "" }
        ],
        explanation: "1. Bedenk de bewerking: deel door het getal voor x."
    },
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" },
            { type: "operation", left: "− 6", right: "− 6" },
            { type: "equation", left: "3x", right: "21" },
            { type: "operation", left: "÷ 3", right: "÷ 3" }
        ],
        explanation: "2. Houd de balans: deel ook de andere kant door 3."
    },
    {
        rows: [
            { type: "equation", left: "3x + 6", right: "27" },
            { type: "operation", left: "− 6", right: "− 6" },
            { type: "equation", left: "3x", right: "21" },
            { type: "operation", left: "÷ 3", right: "÷ 3" },
            { type: "equation", left: "x", right: "7" }
        ],
        explanation: "3. Reken uit. De oplossing is x = 7."
    }
];

function appendJourney(id, targetSelector, nodes, forwardOperations, reverseOperations, compact = false, reverseNodes = nodes) {
    const journey = document.createElement("div");
    journey.className = "diagram-explanation flow-journey";
    journey.id = id;
    const createRow = (direction, operations, arrow) => {
        const row = document.createElement("div");
        row.className = `flow-diagram flow-journey-row${compact ? " flow-diagram-compact" : ""}`;
        row.setAttribute("role", "img");
        row.setAttribute("aria-label", direction === "forward" ? "Heenweg" : "Terugweg");
        const rowNodes = direction === "forward" ? nodes : reverseNodes;
        rowNodes.forEach((node, index) => {
            const box = document.createElement("span");
            const isPending = direction === "forward" ? index > 0 : true;
            box.className = `flow-box${isPending ? " is-pending" : ""}`;
            box.dataset.nodeIndex = String(index);
            box.innerHTML = `<span>${node}</span>`;
            row.append(box);
            if (index < operations.length) {
                const flowArrow = document.createElement("span");
                flowArrow.className = "flow-arrow";
                const label = document.createElement("span");
                label.className = "flow-label flow-operation is-pending";
                label.dataset.operation = String(index);
                label.textContent = operations[index];
                const symbol = document.createElement("span");
                symbol.className = "flow-symbol is-pending";
                symbol.setAttribute("aria-hidden", "true");
                symbol.textContent = arrow;
                flowArrow.append(label, symbol);
                row.append(flowArrow);
            }
        });
        return row;
    };

    const forwardHeading = document.createElement("p");
    forwardHeading.className = "journey-heading";
    forwardHeading.textContent = "Heenweg";
    const reverseHeading = document.createElement("p");
    reverseHeading.className = "journey-heading";
    reverseHeading.textContent = "Terugweg";
    const explanation = document.createElement("p");
    explanation.className = "step-explanation journey-caption";
    const forwardRow = createRow("forward", forwardOperations, "→");
    const reverseRow = createRow("reverse", reverseOperations, "←");
    journey.append(forwardHeading, forwardRow, reverseHeading, reverseRow, explanation);
    document.querySelector(targetSelector).append(journey);
    return journey;
}

function revealJourneyOperationLabel(journeyId, direction, operationIndex, explanation) {
    const journey = document.querySelector(`#${journeyId}`);
    const row = journey.querySelector(`.flow-journey-row[aria-label="${direction === "forward" ? "Heenweg" : "Terugweg"}"]`);
    const label = row.querySelector(`.flow-label[data-operation="${operationIndex}"]`);
    label.classList.remove("is-pending");
    label.nextElementSibling.classList.remove("is-pending");
    journey.querySelector(".journey-caption").textContent = explanation;
    return journey;
}

function revealJourneyNode(journeyId, direction, operationIndex, explanation) {
    const journey = document.querySelector(`#${journeyId}`);
    const row = journey.querySelector(`.flow-journey-row[aria-label="${direction === "forward" ? "Heenweg" : "Terugweg"}"]`);
    const revealedNodeIndex = direction === "forward" ? operationIndex + 1 : operationIndex;
    row.querySelector(`.flow-box[data-node-index="${revealedNodeIndex}"]`).classList.remove("is-pending");
    journey.querySelector(".journey-caption").textContent = explanation;
    return journey;
}

function revealJourneyStartNode(journeyId, explanation) {
    const journey = document.querySelector(`#${journeyId}`);
    const row = journey.querySelector('.flow-journey-row[aria-label="Terugweg"]');
    const startNodeIndex = row.querySelectorAll(".flow-box").length - 1;
    row.querySelector(`.flow-box[data-node-index="${startNodeIndex}"]`).classList.remove("is-pending");
    journey.querySelector(".journey-caption").textContent = explanation;
    return journey;
}

function hideJourneyStartNode(journeyId, explanation) {
    const journey = document.querySelector(`#${journeyId}`);
    const row = journey.querySelector('.flow-journey-row[aria-label="Terugweg"]');
    const startNodeIndex = row.querySelectorAll(".flow-box").length - 1;
    row.querySelector(`.flow-box[data-node-index="${startNodeIndex}"]`).classList.add("is-pending");
    journey.querySelector(".journey-caption").textContent = explanation;
}

function revealJourneyOperation(journeyId, direction, operationIndex, explanation) {
    revealJourneyOperationLabel(journeyId, direction, operationIndex, explanation);
    return revealJourneyNode(journeyId, direction, operationIndex, explanation);
}

function hideJourneyOperationLabel(journeyId, direction, operationIndex, explanation) {
    const journey = document.querySelector(`#${journeyId}`);
    const row = journey.querySelector(`.flow-journey-row[aria-label="${direction === "forward" ? "Heenweg" : "Terugweg"}"]`);
    const label = row.querySelector(`.flow-label[data-operation="${operationIndex}"]`);
    label.classList.add("is-pending");
    label.nextElementSibling.classList.add("is-pending");
    journey.querySelector(".journey-caption").textContent = explanation;
}

function hideJourneyNode(journeyId, direction, operationIndex, explanation) {
    const journey = document.querySelector(`#${journeyId}`);
    const row = journey.querySelector(`.flow-journey-row[aria-label="${direction === "forward" ? "Heenweg" : "Terugweg"}"]`);
    const hiddenNodeIndex = direction === "forward" ? operationIndex + 1 : operationIndex;
    row.querySelector(`.flow-box[data-node-index="${hiddenNodeIndex}"]`).classList.add("is-pending");
    journey.querySelector(".journey-caption").textContent = explanation;
}

function hideJourneyOperation(journeyId, direction, operationIndex, explanation) {
    hideJourneyOperationLabel(journeyId, direction, operationIndex, explanation);
    hideJourneyNode(journeyId, direction, operationIndex, explanation);
}

function appendControlCheck(targetSelector, className, prefix, value, suffix) {
    const check = document.createElement("div");
    check.className = `equation-control-check ${className}`;
    check.innerHTML = `
        <p class="control-check-label">Controlestap</p>
        <div class="control-check-equation">
            ${prefix ? `<span class="math-formula" data-fallback="${prefix}">\\(${prefix.replace("×", "\\times ")}\\)</span>` : ""}
            <span class="math-formula control-value" data-fallback="${value}">\\(${value}\\)</span>
            ${suffix ? `<span class="math-formula" data-fallback="${suffix}">\\(${suffix.replace("×", "\\times ")}\\)</span>` : ""}
            <span class="control-check-equals">=</span>
        </div>`;
    document.querySelector(targetSelector).append(check);
    typesetStep(check);
    return check;
}

function revealControlAnswer(className, answer) {
    const check = document.querySelector(`.${className}`);
    const result = document.createElement("span");
    result.className = "math-formula control-answer";
    result.dataset.fallback = answer;
    result.textContent = `\\(${answer}\\)`;
    check.querySelector(".control-check-equation").append(result);
    typesetStep(result);
    return result;
}

const practiceProblems = [
    "2x + 3 = 11",
    "3x + 4 = 19",
    "4x + 2 = 26",
    "5x + 7 = 32",
    "6x + 5 = 41",
    "2x − 3 = 9",
    "3x − 5 = 10",
    "4x − 6 = 14",
    "5x − 8 = 17",
    "6x − 7 = 23"
];

const practiceLessonSteps = [{
    announcement: "Oefeningen: werk de tien vergelijkingen in je schrift uit met de pijlenketting en controleer je oplossingen.",
    action() {
        const step = document.createElement("li");
        step.className = "lesson-step full-width-step practice-set-step";
        const equations = practiceProblems.map((equation, index) => `
            <li>
                <span class="practice-number">${index + 1}.</span>
                <span class="math-formula" data-fallback="${equation}">\\(${equation.replace("−", "-")}\\)</span>
            </li>`).join("");
        step.innerHTML = `
            <ol class="practice-equations" aria-label="Tien vergelijkingen om zelf op te lossen">${equations}</ol>
            <p class="practice-instruction"><strong>Leerlingenopdracht:</strong> werk de vergelijkingen in je schrift uit. Teken per vergelijking eerst de heenweg-pijlenketting en reken daarna stap voor stap terug. Schrijf je oplossing op en controleer deze door hem in te vullen.</p>`;
        stepsList.append(step);
        typesetStep(step);
        return step;
    },
    undo() {
        removeMathElement(document.querySelector(".practice-set-step"));
    }
}];

const lessonSteps = [
    {
        announcement: "3 plus 5 is een rekensom. Reken de som uit.",
        action() {
            const result = document.createElement("span");
            result.className = "math-formula first-result";
            result.dataset.fallback = "8";
            result.textContent = "\\(8\\)";
            document.querySelector("#first-equation").append(" ", result);
            document.querySelector("#first-equation").setAttribute("aria-label", "Drie plus vijf is acht");
            document.querySelector("#first-explanation").textContent = "3 + 5 is een rekensom. Je kunt deze uitrekenen. Er komt 8 uit.";
            typesetStep(result);
            return document.querySelector(".lesson-step-start");
        },
        undo() {
            removeMathElement(document.querySelector(".first-result"));
            document.querySelector("#first-equation").setAttribute("aria-label", "Drie plus vijf is");
            document.querySelector("#first-explanation").textContent = "3 + 5 is een rekensom. Je kunt deze uitrekenen.";
        }
    },
    {
        announcement: "Dit is een gatenopdracht. Welk getal moet er op het wolkje staan, zodat de berekening klopt?",
        action() {
            return appendEquationStep(`
                <div class="math-line" id="cloud-equation" aria-label="Onbekend getal plus vijf is acht">
                    <span class="cloud-slot" id="unknown-cloud" aria-label="Onbekend getal">?</span>
                    <span class="math-formula" data-fallback="+ 5 = 8">\\(+ 5 = 8\\)</span>
                </div>`,
            "<p class=\"equation-copy\">Dit is een gatenopdracht. Wat moet er op het wolkje staan, zodat de berekening klopt?</p>",
            "cloud-step");
        },
        undo() {
            removeMathElement(document.querySelector(".cloud-step"));
        }
    },
    {
        announcement: "We rekenen terug: 8 min 5 is 3.",
        action() {
            return appendEquationMessage(
                '<span class="math-formula" data-fallback="We rekenen terug: 8 − 5 = 3">\\(\\text{We rekenen terug: } 8 - 5 = 3\\)</span>',
                "back-calculation",
                ".cloud-step .equation-explanation"
            );
        },
        undo() {
            removeMathElement(document.querySelector(".back-calculation"));
        }
    },
    {
        announcement: "8 min 5 is 3. Op het wolkje komt dus een 3 te staan.",
        action() {
            const cloud = document.querySelector("#unknown-cloud");
            cloud.textContent = "3";
            cloud.setAttribute("aria-label", "Het getal 3");
            return appendEquationMessage(
                "Op het wolkje komt dus een 3 te staan.",
                "cloud-answer-explanation",
                ".cloud-step .equation-explanation"
            );
        },
        undo() {
            removeMathElement(document.querySelector(".cloud-answer-explanation"));
            const cloud = document.querySelector("#unknown-cloud");
            cloud.textContent = "?";
            cloud.setAttribute("aria-label", "Onbekend getal");
        }
    },
    {
        announcement: "De x komt in plaats van het wolkje. X is de onbekende waarde.",
        action() {
            return appendEquationStep(
                '<div class="math-line x-equation" aria-label="x plus 38 is 65"><span class="math-formula" data-fallback="x + 38 = 65">\\(x + 38 = 65\\)</span></div>',
                "De x komt in plaats van het wolkje. De x is de onbekende waarde die ervoor moet zorgen dat de berekening klopt.",
                "x-step"
            );
        },
        undo() {
            removeMathElement(document.querySelector(".x-step"));
        }
    },
    {
        announcement: "Het stroomdiagram laat de berekening vooruit zien: begin bij x, tel 38 op en kom uit op 65.",
        action() {
            appendJourney("x-journey", ".x-step .equation-explanation", ["<em>x</em>", "65"], ["+ 38"], ["− 38"], false, ["27", "65"]);
            return document.querySelector("#x-journey");
        },
        undo() {
            removeMathElement(document.querySelector("#x-journey"));
        }
    },
    {
        announcement: "De heenweg: bij x tellen we 38 op.",
        action() {
            return revealJourneyOperationLabel("x-journey", "forward", 0, "Heen: bij x tellen we 38 op.");
        },
        undo() {
            hideJourneyOperationLabel("x-journey", "forward", 0, "Heenweg: begin bij x.");
        }
    },
    {
        announcement: "Na plus 38 komen we uit op 65.",
        action() {
            return revealJourneyNode("x-journey", "forward", 0, "x + 38 = 65. De heenweg is compleet.");
        },
        undo() {
            hideJourneyNode("x-journey", "forward", 0, "Heen: bij x tellen we 38 op.");
        }
    },
    {
        announcement: "De terugweg begint bij 65.",
        action() {
            return revealJourneyStartNode("x-journey", "Terugweg: we beginnen bij 65.");
        },
        undo() {
            hideJourneyStartNode("x-journey", "Heen: bij x tel je 38 op. Zo kom je uit op 65.");
        }
    },
    {
        announcement: "De omgekeerde bewerking van plus 38 is min 38.",
        action() {
            return revealJourneyOperationLabel("x-journey", "reverse", 0, "De omgekeerde bewerking van + 38 is − 38.");
        },
        undo() {
            hideJourneyOperationLabel("x-journey", "reverse", 0, "Terugweg: we beginnen bij 65.");
        }
    },
    {
        announcement: "Reken 65 min 38 uit. Je komt uit op 27.",
        action() {
            const journey = revealJourneyNode("x-journey", "reverse", 0, "65 − 38 = 27. Je komt uit op 27.");
            appendEquationMessage(`
                <div class="solution-line">
                    <span class="math-formula" data-fallback="65 − 38 = 27">\\(65 - 38 = 27\\)</span>
                    <strong>Dus <span class="math-formula" data-fallback="x = 27">\\(x = 27\\)</span></strong>
                </div>`,
                "x-solution-content",
                ".x-step .equation-explanation"
            );
            return journey;
        },
        undo() {
            removeMathElement(document.querySelector(".x-solution-content"));
            hideJourneyNode("x-journey", "reverse", 0, "Terug: begin bij 65. De omgekeerde bewerking van + 38 is − 38.");
        }
    },
    {
        announcement: "Controlestap: vul x in met 27. Controleer of 27 plus 38 inderdaad 65 is.",
        action() {
            return appendControlCheck(".x-step .equation-display", "x-control-check", "", "27", "+ 38");
        },
        undo() {
            removeMathElement(document.querySelector(".x-control-check"));
        }
    },
    {
        announcement: "De ingevulde berekening 27 plus 38 is gelijk aan 65.",
        action() {
            return revealControlAnswer("x-control-check", "65");
        },
        undo() {
            removeMathElement(document.querySelector(".x-control-check .control-answer"));
        }
    },
    {
        announcement: "Bij 4x is x met 4 vermenigvuldigd en de uitkomst is 20.",
        action() {
            return appendEquationStep(
                '<div class="math-line"><span class="math-formula" data-fallback="4x = 20">\\(4x = 20\\)</span></div>',
                "De onbekende waarde x wordt met 4 vermenigvuldigd. De uitkomst is 20.",
                "four-x-step"
            );
        },
        undo() {
            removeMathElement(document.querySelector(".four-x-step"));
        }
    },
    {
        announcement: "Het stroomdiagram laat zien: begin bij x, vermenigvuldig met 4 en kom uit op 20.",
        action() {
            appendJourney("four-x-journey", ".four-x-step .equation-explanation", ["<em>x</em>", "20"], ["× 4"], ["÷ 4"], false, ["5", "20"]);
            return document.querySelector("#four-x-journey");
        },
        undo() {
            removeMathElement(document.querySelector("#four-x-journey"));
        }
    },
    {
        announcement: "De heenweg: vermenigvuldig x met 4.",
        action() {
            return revealJourneyOperationLabel("four-x-journey", "forward", 0, "Heen: x wordt vermenigvuldigd met 4.");
        },
        undo() {
            hideJourneyOperationLabel("four-x-journey", "forward", 0, "Heenweg: begin bij x.");
        }
    },
    {
        announcement: "Na vermenigvuldigen met 4 komen we uit op 20.",
        action() {
            return revealJourneyNode("four-x-journey", "forward", 0, "x × 4 = 20. De heenweg is compleet.");
        },
        undo() {
            hideJourneyNode("four-x-journey", "forward", 0, "Heen: x wordt vermenigvuldigd met 4.");
        }
    },
    {
        announcement: "De terugweg begint bij 20.",
        action() {
            return revealJourneyStartNode("four-x-journey", "Terugweg: we beginnen bij 20.");
        },
        undo() {
            hideJourneyStartNode("four-x-journey", "Heen: x wordt vermenigvuldigd met 4. De bewerking is × 4.");
        }
    },
    {
        announcement: "De omgekeerde bewerking van keer 4 is delen door 4.",
        action() {
            return revealJourneyOperationLabel("four-x-journey", "reverse", 0, "De omgekeerde bewerking van × 4 is ÷ 4.");
        },
        undo() {
            hideJourneyOperationLabel("four-x-journey", "reverse", 0, "Terugweg: we beginnen bij 20.");
        }
    },
    {
        announcement: "Reken 20 gedeeld door 4 uit. Je komt uit op 5.",
        action() {
            const journey = revealJourneyNode("four-x-journey", "reverse", 0, "20 ÷ 4 = 5. Je komt uit op 5.");
            appendEquationMessage(`
                <div class="solution-line">
                    <span class="math-formula" data-fallback="20 ÷ 4 = 5">\\(20 \\div 4 = 5\\)</span>
                    <strong>Dus <span class="math-formula" data-fallback="x = 5">\\(x = 5\\)</span></strong>
                </div>`,
                "four-x-solution-content",
                ".four-x-step .equation-explanation"
            );
            return journey;
        },
        undo() {
            removeMathElement(document.querySelector(".four-x-solution-content"));
            hideJourneyNode("four-x-journey", "reverse", 0, "Terug: begin bij 20. De omgekeerde bewerking van × 4 is ÷ 4.");
        }
    },
    {
        announcement: "Controlestap: vul x in met 5. Controleer of 4 keer 5 inderdaad 20 is.",
        action() {
            return appendControlCheck(".four-x-step .equation-display", "four-x-control-check", "4 ×", "5", "");
        },
        undo() {
            removeMathElement(document.querySelector(".four-x-control-check"));
        }
    },
    {
        announcement: "De ingevulde berekening 4 keer 5 is gelijk aan 20.",
        action() {
            return revealControlAnswer("four-x-control-check", "20");
        },
        undo() {
            removeMathElement(document.querySelector(".four-x-control-check .control-answer"));
        }
    },
    {
        announcement: "Bij 5x plus 6 is x met 5 vermenigvuldigd en daarna komt er 6 bij. De uitkomst is 21.",
        action() {
            return appendEquationStep(
                '<div class="math-line"><span class="math-formula" data-fallback="5x + 6 = 21">\\(5x + 6 = 21\\)</span></div>',
                "De onbekende waarde x wordt eerst met 5 vermenigvuldigd. Daarna komt er 6 bij en de uitkomst is 21.",
                "five-x-step"
            );
        },
        undo() {
            removeMathElement(document.querySelector(".five-x-step"));
        }
    },
    {
        announcement: "Het stroomdiagram laat zien: vermenigvuldig x met 5 en tel er daarna 6 bij op. Dan kom je uit op 21.",
        action() {
            appendJourney("five-x-journey", ".five-x-step .equation-explanation", ["<em>x</em>", "5<em>x</em>", "21"], ["× 5", "+ 6"], ["÷ 5", "− 6"], true, ["3", "15", "21"]);
            return document.querySelector("#five-x-journey");
        },
        undo() {
            removeMathElement(document.querySelector("#five-x-journey"));
        }
    },
    {
        announcement: "De heenweg begint bij x.",
        action() {
            return revealJourneyOperationLabel("five-x-journey", "forward", 0, "Heen: begin bij x en vermenigvuldig met 5.");
        },
        undo() {
            hideJourneyOperationLabel("five-x-journey", "forward", 0, "Heenweg: begin bij x.");
        }
    },
    {
        announcement: "Na vermenigvuldigen met 5 komen we uit op 5x.",
        action() {
            return revealJourneyNode("five-x-journey", "forward", 0, "x × 5 = 5x.");
        },
        undo() {
            hideJourneyNode("five-x-journey", "forward", 0, "Heen: begin bij x en vermenigvuldig met 5.");
        }
    },
    {
        announcement: "Bij 5x tellen we 6 op.",
        action() {
            return revealJourneyOperationLabel("five-x-journey", "forward", 1, "Bij 5x tellen we 6 op.");
        },
        undo() {
            hideJourneyOperationLabel("five-x-journey", "forward", 1, "Heen: x × 5 = 5x.");
        }
    },
    {
        announcement: "Na plus 6 komen we uit op 21. De heenweg is compleet.",
        action() {
            return revealJourneyNode("five-x-journey", "forward", 1, "5x + 6 = 21. De heenweg is compleet.");
        },
        undo() {
            hideJourneyNode("five-x-journey", "forward", 1, "Bij 5x tellen we 6 op.");
        }
    },
    {
        announcement: "De terugweg begint bij 21.",
        action() {
            return revealJourneyStartNode("five-x-journey", "De heenketting is af. De terugweg begint bij 21.");
        },
        undo() {
            hideJourneyStartNode("five-x-journey", "Heen: eerst vermenigvuldig je x met 5, daarna tel je 6 op. Je komt uit op 21.");
        }
    },
    {
        announcement: "Terug, stap 1: begin bij 21 en maak plus 6 ongedaan met min 6.",
        action() {
            return revealJourneyOperationLabel("five-x-journey", "reverse", 1, "Terug, stap 1: begin bij 21. De omgekeerde bewerking van + 6 is − 6.");
        },
        undo() {
            hideJourneyOperationLabel("five-x-journey", "reverse", 1, "Heen, stap 2: na × 5 komt + 6. De volgorde van de bewerkingen is × 5 en daarna + 6.");
        }
    },
    {
        announcement: "Reken 21 min 6 uit. Je komt uit op 15.",
        action() {
            return revealJourneyNode("five-x-journey", "reverse", 1, "21 − 6 = 15. Je komt uit op 15.");
        },
        undo() {
            hideJourneyNode("five-x-journey", "reverse", 1, "Terug, stap 1: begin bij 21. De omgekeerde bewerking van + 6 is − 6.");
        }
    },
    {
        announcement: "Maak keer 5 ongedaan met delen door 5.",
        action() {
            return revealJourneyOperationLabel("five-x-journey", "reverse", 0, "Terug, stap 2: maak × 5 ongedaan met ÷ 5.");
        },
        undo() {
            hideJourneyOperationLabel("five-x-journey", "reverse", 0, "Terug, stap 1: 21 − 6 = 15.");
        }
    },
    {
        announcement: "Reken 15 gedeeld door 5 uit. Dus x is 3.",
        action() {
            const journey = revealJourneyNode("five-x-journey", "reverse", 0, "15 ÷ 5 = 3. Dus x = 3.");
            appendEquationMessage(`
                <div class="solution-line">
                    <span class="math-formula" data-fallback="21 − 6 = 15">\\(21 - 6 = 15\\)</span>
                    <span class="math-formula" data-fallback="15 ÷ 5 = 3">\\(15 \\div 5 = 3\\)</span>
                    <strong>Dus <span class="math-formula" data-fallback="x = 3">\\(x = 3\\)</span></strong>
                </div>`,
                "five-x-solution-content",
                ".five-x-step .equation-explanation"
            );
            return journey;
        },
        undo() {
            removeMathElement(document.querySelector(".five-x-solution-content"));
            hideJourneyNode("five-x-journey", "reverse", 0, "Terug, stap 2: maak × 5 ongedaan met ÷ 5.");
        }
    },
    {
        announcement: "Controlestap: vul x in met 3. Controleer of 5 keer 3 plus 6 inderdaad 21 is.",
        action() {
            return appendControlCheck(".five-x-step .equation-display", "five-x-control-check", "5 ×", "3", "+ 6");
        },
        undo() {
            removeMathElement(document.querySelector(".five-x-control-check"));
        }
    },
    {
        announcement: "De ingevulde berekening 5 keer 3 plus 6 is gelijk aan 21.",
        action() {
            return revealControlAnswer("five-x-control-check", "21");
        },
        undo() {
            removeMathElement(document.querySelector(".five-x-control-check .control-answer"));
        }
    },
    ...practiceLessonSteps,
    {
        announcement: "Wat we met pijlen hebben bedacht, willen we in de wiskunde netjes opschrijven. Hoe gaan we dat doen?",
        action() {
            const step = document.createElement("li");
            step.className = "lesson-step full-width-step neat-writing-prompt";
            step.innerHTML = "<p>Wat we met pijlen hebben bedacht, willen we in de wiskunde <strong>netjes opschrijven</strong>. Hoe gaan we dat doen?</p>";
            stepsList.append(step);
            return step;
        },
        undo() {
            removeMathElement(document.querySelector(".neat-writing-prompt"));
        }
    },
    {
        announcement: "We lossen 3x plus 6 is 27 op met de balansmethode. We willen x alleen krijgen.",
        action() {
            const step = document.createElement("li");
            step.className = "lesson-step balance-method-step";
            step.innerHTML = `
                <section class="balance-card" aria-label="Uitwerking van 3x plus 6 is 27 met de balansmethode">
                    <h3>De balansmethode: 3x + 6 = 27</h3>
                    <div class="balance-content">
                        <div class="balance-work" aria-label="Wiskundige uitwerking"></div>
                        <div class="balance-explanations" aria-label="Toelichting bij de uitwerking"></div>
                    </div>
                </section>`;
            stepsList.append(step);
            setBalanceSnapshot(0);
            return step;
        },
        undo() {
            removeMathElement(document.querySelector(".balance-method-step"));
        }
    },
    {
        announcement: "Trek 6 af aan de linkerkant om de losse 6 weg te halen.",
        action() {
            setBalanceSnapshot(1);
            return document.querySelector(".balance-method-step");
        },
        undo() {
            setBalanceSnapshot(0, false);
        }
    },
    {
        announcement: "Trek ook 6 af aan de rechterkant, zodat de balans gelijk blijft.",
        action() {
            setBalanceSnapshot(2);
            return document.querySelector(".balance-method-step");
        },
        undo() {
            setBalanceSnapshot(1, false);
        }
    },
    {
        announcement: "Reken beide kanten uit: 3x is 21.",
        action() {
            setBalanceSnapshot(3);
            return document.querySelector(".balance-method-step");
        },
        undo() {
            setBalanceSnapshot(2, false);
        }
    },
    {
        announcement: "Deel de linkerkant door 3 om x alleen te krijgen.",
        action() {
            setBalanceSnapshot(4);
            return document.querySelector(".balance-method-step");
        },
        undo() {
            setBalanceSnapshot(3, false);
        }
    },
    {
        announcement: "Deel ook de rechterkant door 3, zodat de balans gelijk blijft.",
        action() {
            setBalanceSnapshot(5);
            return document.querySelector(".balance-method-step");
        },
        undo() {
            setBalanceSnapshot(4, false);
        }
    },
    {
        announcement: "Reken uit: x is 7.",
        action() {
            setBalanceSnapshot(6);
            return document.querySelector(".balance-method-step");
        },
        undo() {
            setBalanceSnapshot(5, false);
        }
    },
    {
        announcement: "Controlestap: vul x in met 7. De ingevulde berekening is 3 keer 7 plus 6.",
        action() {
            document.querySelector(".balance-work").classList.add("balance-control-active");
            const check = appendControlCheck(".balance-work", "balance-control-check", "3 ×", "7", "+ 6");
            appendEquationMessage(
                "<p class=\"balance-explanation\">Controlestap: vul x in met 7.</p>",
                "balance-control-introduction",
                ".balance-explanations"
            );
            return check;
        },
        undo() {
            removeMathElement(document.querySelector(".balance-control-check"));
            removeMathElement(document.querySelector(".balance-control-introduction"));
            document.querySelector(".balance-work").classList.remove("balance-control-active");
        }
    },
    {
        announcement: "Reken uit: 3 keer 7 plus 6 is 27. De vergelijking klopt.",
        action() {
            const result = revealControlAnswer("balance-control-check", "27");
            appendEquationMessage(
                "<p class=\"balance-explanation\">3 × 7 + 6 = 27. De vergelijking klopt.</p>",
                "balance-control-result",
                ".balance-explanations"
            );
            return result;
        },
        undo() {
            removeMathElement(document.querySelector(".balance-control-result"));
            removeMathElement(document.querySelector(".balance-control-check .control-answer"));
        }
    }
];

const stepsList = document.querySelector("#lesson-steps");
const nextButton = document.querySelector("#next-step");
const previousButton = document.querySelector("#previous-step");
const restartButton = document.querySelector("#restart");
const partPicker = document.querySelector("#lesson-part");
const announcement = document.querySelector("#step-announcement");
const renderWarning = document.querySelector("#render-warning");
let currentStep = 0;
let pendingTypeset = Promise.resolve();

const lessonParts = [
    { start: 0, end: 1 },
    { start: 2, end: 4 },
    { start: 5, end: 13 },
    { start: 14, end: 22 },
    { start: 23, end: 35 },
    { start: 36, end: 36 },
    { start: 37, end: lessonSteps.length }
];

function updateProgress() {
    const activePart = lessonParts.find((part) => currentStep >= part.start && currentStep <= part.end);
    partPicker.value = String(activePart ? activePart.start : lessonParts[0].start);
    previousButton.disabled = currentStep === 0;
    nextButton.disabled = currentStep === lessonSteps.length;
    nextButton.textContent = currentStep === lessonSteps.length
        ? "Klaar!"
        : "Volgende stap (→)";
}

function showFormulaFallback(element) {
    element.querySelectorAll(".math-formula").forEach((formula) => {
        formula.textContent = formula.dataset.fallback;
    });

    if (element.matches(".math-formula")) {
        element.textContent = element.dataset.fallback;
    }
}

function typesetStep(element) {
    if (!window.MathJax || typeof window.MathJax.typesetPromise !== "function") {
        showFormulaFallback(element);
        renderWarning.hidden = false;
        renderWarning.textContent = "De formuleweergave is niet geladen. De uitleg blijft beschikbaar, maar formules worden mogelijk niet netjes opgemaakt.";
        return;
    }

    pendingTypeset = window.MathJax.typesetPromise([element]).catch((error) => {
        showFormulaFallback(element);
        renderWarning.hidden = false;
        renderWarning.textContent = "Een formule kon niet worden opgemaakt. De uitleg blijft beschikbaar.";
        console.error("MathJax kon een lesstap niet opmaken.", error);
    });
    return pendingTypeset;
}

function removeMathElement(element) {
    if (!element) {
        return;
    }

    if (window.MathJax && typeof window.MathJax.typesetClear === "function") {
        window.MathJax.typesetClear([element]);
    }
    element.remove();
}

function appendEquationStep(equation, explanation, className = "") {
    const step = document.createElement("li");
    step.className = `lesson-step paired-step-item ${className}`.trim();
    step.innerHTML = `
        <div class="paired-step">
            <div class="equation-side equation-display">${equation}</div>
            <div class="equation-side equation-explanation">${explanation}</div>
        </div>`;
    stepsList.append(step);
    typesetStep(step);
    return step;
}

function appendEquationMessage(content, className, targetSelector) {
    const message = document.createElement("div");
    message.className = `equation-addition ${className}`;
    message.innerHTML = content.trimStart().startsWith("<")
        ? content
        : `<p class="equation-copy">${content}</p>`;
    document.querySelector(targetSelector).append(message);
    typesetStep(message);
    return message;
}

function setBalanceSnapshot(index, appendExplanation = true) {
    const snapshot = balanceSnapshots[index];
    const step = document.querySelector(".balance-method-step");
    const work = step.querySelector(".balance-work");
    const latexRows = snapshot.rows.map((row) => row.type === "equation"
        ? `${row.left} &=& ${row.right}`
        : `${row.left} & & ${row.right}`).join(" \\\\ ");
    const fallback = snapshot.rows.map((row) => row.type === "equation"
        ? `${row.left} = ${row.right}`
        : `${row.left}          ${row.right}`).join("\n");
    const formula = document.createElement("span");
    formula.className = "math-formula";
    formula.dataset.fallback = fallback;
    formula.textContent = `\\[\\begin{array}{rcr}${latexRows}\\end{array}\\]`;

    if (window.MathJax && typeof window.MathJax.typesetClear === "function") {
        window.MathJax.typesetClear([work]);
    }
    work.replaceChildren(formula);
    typesetStep(work);

    const explanations = step.querySelector(".balance-explanations");
    if (appendExplanation) {
        const explanation = document.createElement("p");
        explanation.className = "balance-explanation";
        explanation.innerHTML = snapshot.explanation.replace(
            /(Bedenk de bewerking|Houd de balans|Reken uit)/g,
            "<strong>$1</strong>"
        );
        explanations.append(explanation);
    } else {
        explanations.lastElementChild.remove();
    }
}

function showNextStep() {
    if (currentStep >= lessonSteps.length) {
        return;
    }

    const stepElement = lessonSteps[currentStep].action();
    currentStep += 1;
    updateProgress();
    announcement.textContent = lessonSteps[currentStep - 1].announcement;
    keepStepAboveControls(stepElement);
}

function showPreviousStep() {
    if (currentStep === 0) {
        return;
    }

    lessonSteps[currentStep - 1].undo();
    currentStep -= 1;
    updateProgress();
    announcement.textContent = currentStep === 0
        ? "Je bent terug bij het begin van de les."
        : `Je bent terug bij de uitleg na stap ${currentStep}.`;
    keepStepAboveControls(stepsList.lastElementChild);
}

function goToPart() {
    const targetStep = Number(partPicker.value);
    if (!Number.isInteger(targetStep) || targetStep < 0 || targetStep > lessonSteps.length) {
        throw new Error(`Ongeldig lesonderdeel geselecteerd: ${partPicker.value}`);
    }

    let stepElement = null;
    while (currentStep < targetStep) {
        stepElement = lessonSteps[currentStep].action();
        currentStep += 1;
    }
    while (currentStep > targetStep) {
        lessonSteps[currentStep - 1].undo();
        currentStep -= 1;
    }

    updateProgress();
    announcement.textContent = `Je bent bij onderdeel ${partPicker.selectedOptions[0].textContent}.`;
    keepStepAboveControls(stepElement || stepsList.lastElementChild);
}

function keepStepAboveControls(element) {
    if (!element) {
        return;
    }

    const alignStep = () => {
        const controlsTop = document.querySelector(".lesson-controls").getBoundingClientRect().top;
        const elementBottom = element.getBoundingClientRect().bottom;
        const overflow = elementBottom - controlsTop + 32;
        if (overflow > 0) {
            window.scrollBy({
                top: overflow,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
            });
        }
    };

    alignStep();
    pendingTypeset.then(() => requestAnimationFrame(alignStep));
}

function restartLesson() {
    if (window.MathJax && typeof window.MathJax.typesetClear === "function") {
        window.MathJax.typesetClear([stepsList]);
    }

    while (stepsList.children.length > 1) {
        stepsList.lastElementChild.remove();
    }

    const result = document.querySelector(".first-result");
    if (result) {
        result.remove();
    }
    document.querySelector("#first-equation").setAttribute("aria-label", "Drie plus vijf is");
    document.querySelector("#first-explanation").textContent = "3 + 5 is een rekensom. Je kunt deze uitrekenen.";
    currentStep = 0;
    announcement.textContent = "De les begint opnieuw. We beginnen met 3 plus 5.";
    updateProgress();
    window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
}

nextButton.addEventListener("click", showNextStep);
previousButton.addEventListener("click", showPreviousStep);
restartButton.addEventListener("click", restartLesson);
partPicker.addEventListener("change", goToPart);
updateProgress();
if (!window.MathJax || typeof window.MathJax.typesetPromise !== "function") {
    showFormulaFallback(document.querySelector(".lesson-step-start"));
    renderWarning.hidden = false;
    renderWarning.textContent = "De formuleweergave is niet geladen. De uitleg blijft beschikbaar, maar formules worden mogelijk niet netjes opgemaakt.";
}
