import { SKS_COURSES, SKS_PROGRAM_META } from "../config/sks-curriculum.js";
import { calculateCumulativeCgpa } from "../core/sks-engine.js";
import { validateStudentName } from "../core/sks-validator.js";
import { initAnalytics, trackEvent } from "./sks-analytics.js";
import { requestSemesterCalculation } from "./sks-api-client.js";
import { renderFeedbackCard } from "./sks-feedback.js";

const STORAGE_NAME_KEY = "sks_student_name";
const STORAGE_DRAFTS_KEY = "sks_marks_drafts_v1";

function createEmptyDrafts() {
  const drafts = {};
  for (const course of SKS_COURSES) {
    const components = {};
    for (const comp of course.components) {
      components[comp.key] = "";
    }
    drafts[course.code] = {
      customTitle: course.title,
      absent: false,
      total: "",
      components
    };
  }
  return drafts;
}

function loadSavedDrafts() {
  const base = createEmptyDrafts();
  try {
    const raw = sessionStorage.getItem(STORAGE_DRAFTS_KEY);
    if (!raw) {
      return base;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return base;
    }
    for (const course of SKS_COURSES) {
      const saved = parsed[course.code];
      if (!saved || typeof saved !== "object") {
        continue;
      }
      if (course.customTitleAllowed && typeof saved.customTitle === "string" && saved.customTitle.trim()) {
        base[course.code].customTitle = saved.customTitle.slice(0, 80);
      }
      base[course.code].absent = saved.absent === true;
      if (typeof saved.total === "string") {
        base[course.code].total = saved.total;
      }
      if (saved.components && typeof saved.components === "object") {
        for (const comp of course.components) {
          if (typeof saved.components[comp.key] === "string") {
            base[course.code].components[comp.key] = saved.components[comp.key];
          }
        }
      }
    }
  } catch {
    return base;
  }
  return base;
}

function persistDrafts(drafts) {
  try {
    sessionStorage.setItem(STORAGE_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore restricted storage contexts
  }
}

const state = {
  studentName: "",
  entryMode: "components",
  drafts: loadSavedDrafts(),
  latestResult: null
};

const dom = {
  globalError: document.getElementById("sks-global-error"),
  studentPill: document.getElementById("sks-student-pill"),
  activeStudentName: document.getElementById("sks-active-student-name"),
  changeNameBtn: document.getElementById("sks-change-name-btn"),

  viewEntry: document.getElementById("sks-view-entry"),
  nameForm: document.getElementById("sks-name-form"),
  nameInput: document.getElementById("sks-student-name-input"),
  nameError: document.getElementById("sks-name-error"),

  viewCalculator: document.getElementById("sks-view-calculator"),
  modeComponentsBtn: document.getElementById("sks-mode-components"),
  modeTotalBtn: document.getElementById("sks-mode-total"),
  clearMarksBtn: document.getElementById("sks-clear-marks-btn"),
  marksForm: document.getElementById("sks-marks-form"),
  coursesContainer: document.getElementById("sks-courses-container"),
  liveMarksTotal: document.getElementById("sks-live-marks-total"),
  subjectProgress: document.getElementById("sks-subject-progress"),
  calculateBtn: document.getElementById("sks-calculate-btn"),

  viewResult: document.getElementById("sks-view-result"),
  verificationBadge: document.getElementById("sks-verification-badge"),
  resStudentName: document.getElementById("sks-res-student-name"),
  resProgramMeta: document.getElementById("sks-res-program-meta"),
  resSgpi: document.getElementById("sks-res-sgpi"),
  resMarks: document.getElementById("sks-res-marks"),
  resPercentage: document.getElementById("sks-res-percentage"),
  resCreditPoints: document.getElementById("sks-res-credit-points"),
  resStatus: document.getElementById("sks-res-status"),
  resTableBody: document.getElementById("sks-res-table-body"),
  footMarks: document.getElementById("sks-foot-marks"),
  footPct: document.getElementById("sks-foot-pct"),
  footGrade: document.getElementById("sks-foot-grade"),
  printTimestamp: document.getElementById("sks-print-timestamp"),
  editMarksBtn: document.getElementById("sks-edit-marks-btn"),
  printBtn: document.getElementById("sks-print-btn"),

  cgpaSem5Preview: document.getElementById("sks-cgpa-sem5-preview"),
  prevSemList: document.getElementById("sks-prev-sem-list"),
  calcCgpaBtn: document.getElementById("sks-calc-cgpa-btn"),
  cgpaOutput: document.getElementById("sks-cgpa-output"),
  cgpaValue: document.getElementById("sks-cgpa-value"),
  cgpaGrade: document.getElementById("sks-cgpa-grade"),
  cgpaCredits: document.getElementById("sks-cgpa-credits")
};

function showGlobalError(message) {
  if (!message) {
    dom.globalError.hidden = true;
    dom.globalError.textContent = "";
    return;
  }
  dom.globalError.textContent = message;
  dom.globalError.hidden = false;
  dom.globalError.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function switchView(viewName) {
  showGlobalError("");
  dom.viewEntry.hidden = viewName !== "entry";
  dom.viewCalculator.hidden = viewName !== "calculator";
  dom.viewResult.hidden = viewName !== "result";

  const hasName = Boolean(state.studentName);
  dom.studentPill.hidden = !hasName;
  if (hasName) {
    dom.activeStudentName.textContent = state.studentName;
  }
}

function parseNumericInput(rawStr) {
  if (rawStr === "" || rawStr === null || rawStr === undefined) {
    return null;
  }
  const num = Number(rawStr);
  return Number.isFinite(num) ? num : NaN;
}

function isCourseComplete(course, draft) {
  if (draft.absent) {
    return true;
  }
  if (state.entryMode === "total") {
    const val = parseNumericInput(draft.total);
    return val !== null && Number.isFinite(val) && val >= 0 && val <= course.maxMarks;
  }
  return course.components.every((comp) => {
    const val = parseNumericInput(draft.components[comp.key]);
    return val !== null && Number.isFinite(val) && val >= 0 && val <= comp.maxMarks;
  });
}

function computeCourseDraftSubtotal(course, draft) {
  if (draft.absent) {
    return 0;
  }
  if (state.entryMode === "total") {
    const val = parseNumericInput(draft.total);
    return val !== null && Number.isFinite(val) && val >= 0 ? val : 0;
  }
  let sum = 0;
  for (const comp of course.components) {
    const val = parseNumericInput(draft.components[comp.key]);
    if (val !== null && Number.isFinite(val) && val >= 0) {
      sum += val;
    }
  }
  return Math.round(sum * 100) / 100;
}

function updateLiveTally() {
  let grandTotal = 0;
  let completedCount = 0;

  for (const course of SKS_COURSES) {
    const draft = state.drafts[course.code];
    const subtotal = computeCourseDraftSubtotal(course, draft);
    const complete = isCourseComplete(course, draft);
    grandTotal += subtotal;
    if (complete) {
      completedCount += 1;
    }

    const subtotalEl = document.getElementById(`sks-sub-${course.code}`);
    if (subtotalEl) {
      subtotalEl.textContent = draft.absent ? "Absent (Ab)" : `${subtotal} / ${course.maxMarks}`;
    }

    const cardEl = document.getElementById(`sks-card-${course.code}`);
    if (cardEl) {
      cardEl.classList.toggle("is-complete", complete);
    }
  }

  const roundedGrand = Math.round(grandTotal * 100) / 100;
  dom.liveMarksTotal.textContent = `${roundedGrand} / ${SKS_PROGRAM_META.totalMaxMarks}`;
  dom.subjectProgress.textContent = `${completedCount} / ${SKS_COURSES.length} subjects`;
  persistDrafts(state.drafts);
}

function renderCourseCards() {
  dom.coursesContainer.replaceChildren();

  for (const course of SKS_COURSES) {
    const draft = state.drafts[course.code];

    const card = document.createElement("article");
    card.className = "sks-course-card";
    card.id = `sks-card-${course.code}`;

    const headerWrap = document.createElement("div");
    const topMeta = document.createElement("div");
    topMeta.className = "sks-course-top";

    const codeBadge = document.createElement("span");
    codeBadge.className = "sks-course-code";
    codeBadge.textContent = course.code;

    const creditTag = document.createElement("span");
    creditTag.className = "sks-course-credits";
    creditTag.textContent = `${course.credits} ${course.credits === 1 ? "Credit" : "Credits"} • Max ${course.maxMarks}`;

    topMeta.append(codeBadge, creditTag);
    headerWrap.appendChild(topMeta);

    if (course.customTitleAllowed) {
      const titleInput = document.createElement("input");
      titleInput.type = "text";
      titleInput.className = "sks-input sks-custom-title-input";
      titleInput.value = draft.customTitle;
      titleInput.maxLength = 80;
      titleInput.setAttribute("aria-label", `Subject name for ${course.code}`);
      titleInput.addEventListener("input", (e) => {
        draft.customTitle = e.target.value;
        persistDrafts(state.drafts);
      });
      headerWrap.appendChild(titleInput);
    } else {
      const titleEl = document.createElement("h3");
      titleEl.className = "sks-course-title";
      titleEl.textContent = course.title;
      headerWrap.appendChild(titleEl);
    }

    const inputsRow = document.createElement("div");
    inputsRow.className = "sks-comp-row";
    const cardInputs = [];

    if (state.entryMode === "components") {
      for (const comp of course.components) {
        const cell = document.createElement("div");
        const label = document.createElement("label");
        label.className = "sks-comp-label";
        const inputId = `sks-in-${course.code}-${comp.key}`;
        label.htmlFor = inputId;
        label.textContent = `${comp.label} (/${comp.maxMarks})`;

        const input = document.createElement("input");
        input.type = "number";
        input.id = inputId;
        input.className = "sks-input";
        input.min = "0";
        input.max = String(comp.maxMarks);
        input.step = "0.5";
        input.inputMode = "decimal";
        input.placeholder = "0";
        input.disabled = draft.absent;
        input.value = draft.components[comp.key];

        input.addEventListener("input", (e) => {
          draft.components[comp.key] = e.target.value;
          const val = parseNumericInput(e.target.value);
          const invalid = val !== null && (!Number.isFinite(val) || val < 0 || val > comp.maxMarks);
          input.classList.toggle("is-invalid", invalid);
          updateLiveTally();
        });

        cardInputs.push(input);
        cell.append(label, input);
        inputsRow.appendChild(cell);
      }
    } else {
      const cell = document.createElement("div");
      const label = document.createElement("label");
      label.className = "sks-comp-label";
      const inputId = `sks-in-${course.code}-total`;
      label.htmlFor = inputId;
      label.textContent = `Total Marks (/${course.maxMarks})`;

      const input = document.createElement("input");
      input.type = "number";
      input.id = inputId;
      input.className = "sks-input";
      input.min = "0";
      input.max = String(course.maxMarks);
      input.step = "0.5";
      input.inputMode = "decimal";
      input.placeholder = "0";
      input.disabled = draft.absent;
      input.value = draft.total;

      input.addEventListener("input", (e) => {
        draft.total = e.target.value;
        const val = parseNumericInput(e.target.value);
        const invalid = val !== null && (!Number.isFinite(val) || val < 0 || val > course.maxMarks);
        input.classList.toggle("is-invalid", invalid);
        updateLiveTally();
      });

      cardInputs.push(input);
      cell.append(label, input);
      inputsRow.appendChild(cell);
    }

    const bottomBar = document.createElement("div");
    bottomBar.className = "sks-course-bottom";

    const absentLabel = document.createElement("label");
    absentLabel.className = "sks-absent-toggle";
    const absentCheckbox = document.createElement("input");
    absentCheckbox.type = "checkbox";
    absentCheckbox.checked = draft.absent;
    absentCheckbox.addEventListener("change", (e) => {
      draft.absent = e.target.checked;
      for (const inp of cardInputs) {
        inp.disabled = draft.absent;
        if (draft.absent) {
          inp.classList.remove("is-invalid");
        }
      }
      updateLiveTally();
    });
    const absentText = document.createElement("span");
    absentText.textContent = "Absent (Ab)";
    absentLabel.append(absentCheckbox, absentText);

    const subtotalSpan = document.createElement("span");
    subtotalSpan.className = "sks-course-subtotal";
    subtotalSpan.id = `sks-sub-${course.code}`;

    bottomBar.append(absentLabel, subtotalSpan);
    card.append(headerWrap, inputsRow, bottomBar);
    dom.coursesContainer.appendChild(card);
  }

  updateLiveTally();
}

function buildApiPayloadFromDrafts() {
  const entries = {};

  for (const course of SKS_COURSES) {
    const draft = state.drafts[course.code];
    const customTitle = course.customTitleAllowed ? draft.customTitle : undefined;

    if (draft.absent) {
      entries[course.code] = { absent: true, customTitle };
      continue;
    }

    if (state.entryMode === "components") {
      const components = {};
      for (const comp of course.components) {
        const parsed = parseNumericInput(draft.components[comp.key]);
        const inputEl = document.getElementById(`sks-in-${course.code}-${comp.key}`);
        if (parsed === null) {
          inputEl?.classList.add("is-invalid");
          inputEl?.focus();
          throw new Error(`Please enter ${comp.label} marks for ${draft.customTitle || course.title} (${course.code}).`);
        }
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > comp.maxMarks) {
          inputEl?.classList.add("is-invalid");
          inputEl?.focus();
          throw new Error(`${comp.label} for ${draft.customTitle || course.title} must be between 0 and ${comp.maxMarks}.`);
        }
        components[comp.key] = parsed;
      }
      entries[course.code] = { customTitle, components };
    } else {
      const parsedTotal = parseNumericInput(draft.total);
      const inputEl = document.getElementById(`sks-in-${course.code}-total`);
      if (parsedTotal === null) {
        inputEl?.classList.add("is-invalid");
        inputEl?.focus();
        throw new Error(`Please enter total marks for ${draft.customTitle || course.title} (${course.code}).`);
      }
      if (!Number.isFinite(parsedTotal) || parsedTotal < 0 || parsedTotal > course.maxMarks) {
        inputEl?.classList.add("is-invalid");
        inputEl?.focus();
        throw new Error(`Total marks for ${draft.customTitle || course.title} must be between 0 and ${course.maxMarks}.`);
      }
      entries[course.code] = { customTitle, total: parsedTotal };
    }
  }

  return {
    studentName: state.studentName,
    entries
  };
}

function renderScorecard(result) {
  state.latestResult = result;
  const { summary, subjects, program, verification } = result;
  const issuedDate = verification?.issuedAt ? new Date(verification.issuedAt) : new Date();

  dom.resStudentName.textContent = result.studentName;
  dom.resProgramMeta.textContent = `${program.university} • ${program.program} • ${program.semester}`;
  dom.resSgpi.textContent = summary.sgpi.toFixed(2);
  dom.resMarks.textContent = `${summary.totalObtained} / ${summary.totalMaxMarks}`;
  dom.resPercentage.textContent = `${summary.overallPercentage.toFixed(2)}%`;
  dom.resCreditPoints.textContent = `${summary.totalCreditPoints} / ${summary.totalCredits * 10}`;

  dom.resStatus.textContent = `${summary.overallGrade} (${summary.status})`;
  dom.resStatus.className = `sks-kpi-value ${summary.hasBacklog ? "sks-status-fail" : "sks-status-pass"}`;

  dom.verificationBadge.textContent =
    verification?.source === "server-verified"
      ? `Verified • ${issuedDate.toLocaleDateString("en-IN")}`
      : "Verified Calculation";

  if (dom.printTimestamp) {
    dom.printTimestamp.textContent = `Issued: ${issuedDate.toLocaleString("en-IN")}`;
  }

  dom.resTableBody.replaceChildren();

  for (const sub of subjects) {
    const tr = document.createElement("tr");

    const tdCode = document.createElement("td");
    tdCode.textContent = sub.code;

    const tdTitle = document.createElement("td");
    tdTitle.textContent = sub.title;

    const tdMarks = document.createElement("td");
    tdMarks.className = "sks-num";
    tdMarks.textContent = sub.absent ? "Ab" : `${sub.obtained} / ${sub.maxMarks}`;

    const tdPct = document.createElement("td");
    tdPct.className = "sks-num";
    tdPct.textContent = sub.absent ? "—" : `${sub.percentage.toFixed(2)}%`;

    const tdGrade = document.createElement("td");
    tdGrade.className = "sks-center";
    const gradeChip = document.createElement("span");
    gradeChip.className = `sks-grade-chip ${sub.passed ? "" : "is-fail"}`;
    gradeChip.textContent = sub.grade;
    tdGrade.appendChild(gradeChip);

    tr.append(tdCode, tdTitle, tdMarks, tdPct, tdGrade);
    dom.resTableBody.appendChild(tr);
  }

  dom.footMarks.textContent = `${summary.totalObtained} / ${summary.totalMaxMarks}`;
  dom.footPct.textContent = `${summary.overallPercentage.toFixed(2)}%`;
  dom.footGrade.textContent = summary.overallGrade;

  dom.cgpaSem5Preview.textContent = summary.sgpi.toFixed(2);
  dom.cgpaOutput.hidden = true;

  renderFeedbackCard(document.getElementById("sks-feedback-slot"), {
    submissionId: verification?.submissionId || "",
    studentName: result.studentName,
    sgpi: summary.sgpi
  });
}

function initPreviousSemestersInputs() {
  dom.prevSemList.replaceChildren();
  const priorSemesters = ["Semester I", "Semester II", "Semester III", "Semester IV"];

  priorSemesters.forEach((label, idx) => {
    const semNumber = idx + 1;
    const box = document.createElement("div");
    box.className = "sks-prev-sem-box";

    const heading = document.createElement("h4");
    heading.textContent = label;

    const row = document.createElement("div");
    row.className = "sks-prev-sem-inputs";

    const sgpiInput = document.createElement("input");
    sgpiInput.type = "number";
    sgpiInput.className = "sks-input";
    sgpiInput.id = `sks-prev-sgpi-${semNumber}`;
    sgpiInput.min = "0";
    sgpiInput.max = "10";
    sgpiInput.step = "0.01";
    sgpiInput.placeholder = "SGPI (0-10)";
    sgpiInput.setAttribute("aria-label", `${label} SGPI`);

    const credInput = document.createElement("input");
    credInput.type = "number";
    credInput.className = "sks-input";
    credInput.id = `sks-prev-cred-${semNumber}`;
    credInput.min = "1";
    credInput.max = "40";
    credInput.step = "1";
    credInput.placeholder = "Credits";
    credInput.setAttribute("aria-label", `${label} Credits`);

    row.append(sgpiInput, credInput);
    box.append(heading, row);
    dom.prevSemList.appendChild(box);
  });
}

function bindEvents() {
  dom.nameForm.addEventListener("submit", (e) => {
    e.preventDefault();
    dom.nameError.hidden = true;

    try {
      const cleanedName = validateStudentName(dom.nameInput.value);
      state.studentName = cleanedName;
      try {
        sessionStorage.setItem(STORAGE_NAME_KEY, cleanedName);
      } catch {
        // Ignore restricted storage contexts
      }
      renderCourseCards();
      switchView("calculator");
      trackEvent("sks_session_started");
    } catch (err) {
      dom.nameError.textContent = err instanceof Error ? err.message : "Enter a valid name.";
      dom.nameError.hidden = false;
      dom.nameInput.focus();
    }
  });

  dom.changeNameBtn.addEventListener("click", () => {
    dom.nameInput.value = state.studentName;
    switchView("entry");
    dom.nameInput.focus();
  });

  function setEntryMode(mode) {
    if (state.entryMode === mode) {
      return;
    }
    state.entryMode = mode;
    dom.modeComponentsBtn.classList.toggle("is-active", mode === "components");
    dom.modeTotalBtn.classList.toggle("is-active", mode === "total");
    renderCourseCards();
    trackEvent("sks_mode_switched", { mode });
  }

  dom.modeComponentsBtn.addEventListener("click", () => setEntryMode("components"));
  dom.modeTotalBtn.addEventListener("click", () => setEntryMode("total"));

  dom.clearMarksBtn.addEventListener("click", () => {
    state.drafts = createEmptyDrafts();
    try {
      sessionStorage.removeItem(STORAGE_DRAFTS_KEY);
    } catch {
      // Ignore restricted storage contexts
    }
    renderCourseCards();
    showGlobalError("");
  });

  dom.marksForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showGlobalError("");

    let payload;
    try {
      payload = buildApiPayloadFromDrafts();
    } catch (err) {
      showGlobalError(err instanceof Error ? err.message : "Please review your entered marks.");
      return;
    }

    dom.calculateBtn.disabled = true;
    dom.calculateBtn.textContent = "Calculating...";

    try {
      const result = await requestSemesterCalculation(payload);
      renderScorecard(result);
      switchView("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
      trackEvent("sks_sgpi_calculated", {
        mode: state.entryMode,
        status: result.summary.status
      });
    } catch (err) {
      showGlobalError(err instanceof Error ? err.message : "Unable to calculate SGPI right now.");
    } finally {
      dom.calculateBtn.disabled = false;
      dom.calculateBtn.textContent = "Calculate SGPI";
    }
  });

  dom.editMarksBtn.addEventListener("click", () => {
    switchView("calculator");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  dom.printBtn.addEventListener("click", () => {
    trackEvent("sks_scorecard_printed");
    window.print();
  });

  dom.calcCgpaBtn.addEventListener("click", () => {
    showGlobalError("");
    if (!state.latestResult) {
      return;
    }

    const records = [
      {
        sgpi: state.latestResult.summary.sgpi,
        credits: state.latestResult.summary.totalCredits
      }
    ];

    try {
      for (let sem = 1; sem <= 4; sem += 1) {
        const sgpiRaw = document.getElementById(`sks-prev-sgpi-${sem}`).value;
        const credRaw = document.getElementById(`sks-prev-cred-${sem}`).value;

        if (sgpiRaw === "" && credRaw === "") {
          continue;
        }
        if (sgpiRaw === "" || credRaw === "") {
          throw new Error(`Enter both SGPI and Credits for Semester ${sem}, or leave both blank.`);
        }
        records.push({
          sgpi: Number(sgpiRaw),
          credits: Number(credRaw)
        });
      }

      const cgpaResult = calculateCumulativeCgpa(records);
      dom.cgpaValue.textContent = cgpaResult.cgpi.toFixed(2);
      dom.cgpaGrade.textContent = `Grade ${cgpaResult.overallGrade}`;
      dom.cgpaCredits.textContent = String(cgpaResult.totalCredits);
      dom.cgpaOutput.hidden = false;
      trackEvent("sks_cgpa_calculated", { semestersIncluded: records.length });
    } catch (err) {
      showGlobalError(err instanceof Error ? err.message : "Invalid previous semester values.");
    }
  });
}

function bootstrap() {
  initAnalytics();
  initPreviousSemestersInputs();
  bindEvents();

  let savedName = "";
  try {
    savedName = sessionStorage.getItem(STORAGE_NAME_KEY) || "";
  } catch {
    savedName = "";
  }

  if (savedName) {
    try {
      state.studentName = validateStudentName(savedName);
      dom.nameInput.value = state.studentName;
      renderCourseCards();
      switchView("calculator");
      return;
    } catch {
      // Fall through to clean entry screen
    }
  }

  switchView("entry");
}

bootstrap();
