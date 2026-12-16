import { validateFeedbackPayload } from "../core/sks-validator.js";
import { trackEvent } from "./sks-analytics.js";
import { submitStudentFeedback } from "./sks-api-client.js";

export function renderFeedbackCard(container, { studentName, sgpi }) {
    if (!container) {
        return;
    }

    container.replaceChildren();

    const card = document.createElement("section");
    card.className = "sks-card sks-feedback-card";
    card.setAttribute("aria-labelledby", "sks-feedback-heading");

    const header = document.createElement("div");
    header.className = "sks-feedback-header";

    const titleWrap = document.createElement("div");
    const badge = document.createElement("span");
    badge.className = "sks-badge";
    badge.textContent = "Optional";

    const heading = document.createElement("h3");
    heading.id = "sks-feedback-heading";
    heading.className = "sks-heading-md";
    heading.style.marginTop = "0.45rem";
    heading.textContent = "Suggestions & Future Semester Updates";

    const sub = document.createElement("p");
    sub.className = "sks-muted-sm";
    sub.textContent =
        "Share a suggestion using just your name (no email needed), or optionally leave your email if you want updates for upcoming semesters.";

    titleWrap.append(badge, heading, sub);

    const identityTag = document.createElement("span");
    identityTag.className = "sks-course-code";
    identityTag.textContent = `Name: ${studentName}`;

    header.append(titleWrap, identityTag);

    const statusBanner = document.createElement("div");
    statusBanner.className = "sks-alert";
    statusBanner.hidden = true;

    const form = document.createElement("form");
    form.className = "sks-stack";
    form.style.marginTop = "1rem";
    form.noValidate = true;

    // Suggestion input (name-only, no email required)
    const sugField = document.createElement("div");
    sugField.className = "sks-field";

    const sugLabelRow = document.createElement("div");
    sugLabelRow.className = "sks-label-row";

    const sugLabel = document.createElement("label");
    sugLabel.className = "sks-label";
    sugLabel.htmlFor = "sks-suggestion-input";
    sugLabel.textContent = "Suggestion or Bug Report (Name only — no email required)";

    const charCount = document.createElement("span");
    charCount.className = "sks-muted-sm";
    charCount.textContent = "0 / 500";

    sugLabelRow.append(sugLabel, charCount);

    const sugInput = document.createElement("textarea");
    sugInput.id = "sks-suggestion-input";
    sugInput.className = "sks-input sks-textarea";
    sugInput.rows = 3;
    sugInput.maxLength = 500;
    sugInput.placeholder = "Found a UI issue or want Sem VI subjects added next? Let us know...";

    sugInput.addEventListener("input", () => {
        charCount.textContent = `${sugInput.value.length} / 500`;
    });

    sugField.append(sugLabelRow, sugInput);

    // Email opt-in input (strictly optional)
    const emailField = document.createElement("div");
    emailField.className = "sks-field";

    const emailLabel = document.createElement("label");
    emailLabel.className = "sks-label";
    emailLabel.htmlFor = "sks-updates-email-input";
    emailLabel.textContent = "Email ID for Future Updates (Optional)";

    const emailInput = document.createElement("input");
    emailInput.type = "email";
    emailInput.id = "sks-updates-email-input";
    emailInput.className = "sks-input";
    emailInput.maxLength = 120;
    emailInput.autocomplete = "email";
    emailInput.placeholder = "Leave blank if you only want to send a suggestion";

    emailField.append(emailLabel, emailInput);

    const actionsRow = document.createElement("div");
    actionsRow.className = "sks-feedback-actions";

    const submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = "sks-btn sks-btn-secondary";
    submitBtn.textContent = "Send Response";

    actionsRow.appendChild(submitBtn);
    form.append(sugField, emailField, actionsRow);

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        statusBanner.hidden = true;

        let validated;
        try {
            validated = validateFeedbackPayload({
                studentName,
                suggestion: sugInput.value,
                email: emailInput.value,
                sgpi
            });
        } catch (err) {
            statusBanner.className = "sks-alert sks-alert-error";
            statusBanner.textContent = err instanceof Error ? err.message : "Please review your entry.";
            statusBanner.hidden = false;
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";

        try {
            await submitStudentFeedback(validated);
            statusBanner.className = "sks-alert sks-alert-success";
            statusBanner.textContent = `Thank you, ${studentName}! Your response has been recorded.`;
            statusBanner.hidden = false;

            trackEvent("sks_feedback_submitted", {
                hasSuggestion: Boolean(validated.suggestion),
                hasEmail: Boolean(validated.email)
            });

            sugInput.value = "";
            emailInput.value = "";
            charCount.textContent = "0 / 500";
        } catch (err) {
            statusBanner.className = "sks-alert sks-alert-error";
            statusBanner.textContent =
                err instanceof Error ? err.message : "Could not send response right now.";
            statusBanner.hidden = false;
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Send Response";
        }
    });

    card.append(header, statusBanner, form);
    container.appendChild(card);
}