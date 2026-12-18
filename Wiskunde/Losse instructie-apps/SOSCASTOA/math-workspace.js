"use strict";

(function () {
    const emptyCalculator = "\\displaylines{}";

    function mount({
        workField,
        calculatorContainer,
        calculatorTemplate,
        loadStatus,
        addLineButton,
        clearButton,
        insertButton,
        status,
        onCalculate,
        onInsertFormula,
        onClear
    }) {
        if (!window.MathfieldElement) {
            loadStatus.hidden = false;
            addLineButton.disabled = true;
            clearButton.disabled = true;
            insertButton.disabled = true;
            return null;
        }

        window.MathfieldElement.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive@0.104.2/dist/fonts";
        calculatorContainer.replaceChildren(calculatorTemplate.content.cloneNode(true));
        const calculator = calculatorContainer.querySelector("math-field");
        if (!calculator) {
            throw new Error("Het rekenveld staat niet in de opgegeven template.");
        }

        let workSelection = document.createRange();
        let isSettingCalculator = false;
        let lastProgrammaticValue = null;

        function rememberSelection() {
            const selection = document.getSelection();
            if (selection?.rangeCount && workField.contains(selection.anchorNode)) {
                workSelection = selection.getRangeAt(0).cloneRange();
            }
        }

        function insertMath(latex) {
            const formula = document.createElement("span");
            formula.className = "work-math";
            formula.contentEditable = "false";
            formula.textContent = latex;
            insertAtWorkCursor(formula);
            insertAtWorkCursor(document.createTextNode("\n"));
            if (window.MathJax?.typesetPromise) {
                window.MathJax.typesetPromise([formula]).catch((error) => {
                    console.error("De ingevoegde formule kon niet worden weergegeven.", error);
                });
            }
        }

        function resetCalculator() {
            isSettingCalculator = true;
            calculator.setValue(emptyCalculator, { selectionMode: "after" });
            isSettingCalculator = false;
            lastProgrammaticValue = calculator.value;
            insertButton.disabled = true;
            status.textContent = "";
            requestAnimationFrame(() => calculator.focus());
        }

        function insertAtWorkCursor(node) {
            workField.focus();
            const selection = document.getSelection();
            if (!workSelection.collapsed || workField.contains(workSelection.startContainer)) {
                selection.removeAllRanges();
                selection.addRange(workSelection);
            } else {
                workSelection.selectNodeContents(workField);
                workSelection.collapse(false);
                selection.removeAllRanges();
                selection.addRange(workSelection);
            }
            const range = selection.getRangeAt(0);
            range.deleteContents();
            range.insertNode(node);
            range.setStartAfter(node);
            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
            workSelection = range.cloneRange();
        }

        function addWorkLine() {
            rememberSelection();
            insertAtWorkCursor(document.createTextNode("\n"));
        }

        function reset() {
            workField.replaceChildren();
            workSelection = document.createRange();
            workSelection.selectNodeContents(workField);
            workSelection.collapse(false);
            resetCalculator();
        }

        function calculate() {
            try {
                const evaluation = onCalculate(calculator.value);
                isSettingCalculator = true;
                calculator.setValue(evaluation.latex, { selectionMode: "after" });
                isSettingCalculator = false;
                lastProgrammaticValue = calculator.value;
                insertButton.disabled = false;
                status.textContent = "";
            } catch (error) {
                isSettingCalculator = false;
                insertButton.disabled = calculator.value === emptyCalculator;
                status.textContent = error instanceof Error
                    ? error.message
                    : "Deze berekening kan niet worden uitgerekend.";
            }
        }

        function startFractionWithPreviousNumber() {
            const value = calculator.value;
            const match = value.match(/^(\\displaylines\{)(.*?)(-?\d+(?:[.,]\d+)?)\s*\}$/);
            if (!match) {
                return false;
            }

            isSettingCalculator = true;
            calculator.setValue(
                `${match[1]}${match[2]}\\frac{${match[3].replace(",", ".")}}{#?}}`,
                { selectionMode: "placeholder" }
            );
            isSettingCalculator = false;
            lastProgrammaticValue = calculator.value;
            insertButton.disabled = false;
            status.textContent = "";
            return true;
        }

        function insertCurrent() {
            try {
                insertMath(onInsertFormula(calculator.value));
                resetCalculator();
            } catch (error) {
                status.textContent = error instanceof Error
                    ? error.message
                    : "Deze formule kan niet worden ingevoegd.";
            }
        }

        document.addEventListener("selectionchange", rememberSelection);
        workField.addEventListener("keyup", rememberSelection);
        workField.addEventListener("click", rememberSelection);
        workField.addEventListener("input", () => {
            rememberSelection();
        });
        calculator.addEventListener("input", (event) => {
            if (isSettingCalculator || calculator.value === lastProgrammaticValue) {
                return;
            }
            lastProgrammaticValue = null;
            insertButton.disabled = calculator.value === emptyCalculator;
            status.textContent = "";
        });
        calculator.addEventListener("keydown", (event) => {
            if (event.key === "/") {
                if (startFractionWithPreviousNumber()) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                }
            }
        }, { capture: true });
        calculator.addEventListener("keydown", (event) => {
            if (event.key === "*" || event.code === "NumpadMultiply") {
                event.preventDefault();
                event.stopImmediatePropagation();
                calculator.executeCommand("insert", "\\times");
            }
        }, { capture: true });
        calculator.addEventListener("keydown", (event) => {
            if (
                /^[\d.,]$/.test(event.key)
                && calculator.selectionIsCollapsed
                && calculator.value.includes("\\left(\\right)")
                && calculator.position === 3
            ) {
                calculator.executeCommand("moveToPreviousChar");
            }
            if (event.key === "Enter") {
                event.preventDefault();
                if (event.ctrlKey) {
                    insertCurrent();
                } else {
                    calculate();
                }
            }
        });
        addLineButton.addEventListener("click", addWorkLine);
        insertButton.addEventListener("click", insertCurrent);
        clearButton.addEventListener("click", () => {
            reset();
            onClear();
            workField.focus();
        });

        reset();
        return { calculator, workField, reset, resetCalculator };
    }

    window.MathWorkspace = { mount };
}());
