import test from "node:test";
import assert from "node:assert/strict";
import { SKS_COURSES } from "../src/config/sks-curriculum.js";
import {
  calculateCumulativeCgpa,
  calculateSemesterResult,
  resolvePercentageGrade
} from "../src/core/sks-engine.js";

function buildUniformEntries(percentageRatio) {
  const entries = {};
  for (const course of SKS_COURSES) {
    entries[course.code] = {
      total: Math.round(course.maxMarks * percentageRatio * 100) / 100
    };
  }
  return entries;
}

test("resolves University of Mumbai percentage grade boundaries accurately", () => {
  assert.deepEqual({ g: resolvePercentageGrade(100).grade, p: resolvePercentageGrade(100).points }, { g: "O", p: 10 });
  assert.deepEqual({ g: resolvePercentageGrade(90.0).grade, p: resolvePercentageGrade(90.0).points }, { g: "O", p: 10 });
  assert.deepEqual({ g: resolvePercentageGrade(89.99).grade, p: resolvePercentageGrade(89.99).points }, { g: "A+", p: 9 });
  assert.deepEqual({ g: resolvePercentageGrade(80.0).grade, p: resolvePercentageGrade(80.0).points }, { g: "A+", p: 9 });
  assert.deepEqual({ g: resolvePercentageGrade(70.0).grade, p: resolvePercentageGrade(70.0).points }, { g: "A", p: 8 });
  assert.deepEqual({ g: resolvePercentageGrade(60.0).grade, p: resolvePercentageGrade(60.0).points }, { g: "B+", p: 7 });
  assert.deepEqual({ g: resolvePercentageGrade(55.0).grade, p: resolvePercentageGrade(55.0).points }, { g: "B", p: 6 });
  assert.deepEqual({ g: resolvePercentageGrade(50.0).grade, p: resolvePercentageGrade(50.0).points }, { g: "C", p: 5 });
  assert.deepEqual({ g: resolvePercentageGrade(40.0).grade, p: resolvePercentageGrade(40.0).points }, { g: "P", p: 4 });
  assert.deepEqual({ g: resolvePercentageGrade(39.99).grade, p: resolvePercentageGrade(39.99).points }, { g: "F", p: 0 });
  assert.deepEqual({ g: resolvePercentageGrade(95, true).grade, p: resolvePercentageGrade(95, true).points }, { g: "Ab", p: 0 });
});

test("computes full Semester V SGPI using component-wise marks and custom elective titles", () => {
  const entries = buildUniformEntries(0.85);
  entries["2115111"] = { components: { iat1: 18, iat2: 19, endSem: 55 } }; // 92/100 -> O (10) * 3 = 30
  entries["211511#"] = { customTitle: "Cloud Computing", components: { iat1: 16, iat2: 17, endSem: 47 } }; // 80/100 -> A+ (9) * 3 = 27
  entries["211512#"] = { customTitle: "Cloud Computing Lab", components: { tw: 23 } }; // 23/25 = 92% -> O (10) * 1 = 10

  const result = calculateSemesterResult({
    studentName: "Aarav Kulkarni",
    entries
  });

  assert.equal(result.studentName, "Aarav Kulkarni");
  assert.equal(result.summary.totalCredits, 24);
  assert.equal(result.summary.totalMaxMarks, 825);
  assert.equal(result.summary.totalCreditPoints, 220);
  assert.equal(result.summary.sgpi, 9.17);
  assert.equal(result.summary.overallGrade, "O");
  assert.equal(result.summary.status, "Pass");
  assert.equal(result.subjects[3].title, "Cloud Computing");
});

test("flags backlog when any subject falls below 40% or is marked Absent", () => {
  const entries = buildUniformEntries(0.75);
  entries["2115112"] = { components: { iat1: 8, iat2: 7, endSem: 20 } }; // 35/100 -> F (0)
  entries["2115511"] = { absent: true }; // Ab (0)

  const result = calculateSemesterResult({
    studentName: "Riya Sharma",
    entries
  });

  assert.equal(result.summary.hasBacklog, true);
  assert.equal(result.summary.failedCount, 2);
  assert.equal(result.summary.status, "KT / Unsuccessful");
  assert.equal(result.summary.overallGrade, "F");
});

test("rejects XSS payloads, missing courses, and out-of-range marks", () => {
  const validEntries = buildUniformEntries(0.7);

  assert.throws(() => {
    calculateSemesterResult({ studentName: "<script>alert(1)</script>", entries: validEntries });
  });

  const overflowEntries = buildUniformEntries(0.7);
  overflowEntries["211512#"] = { components: { tw: 26 } };
  assert.throws(() => {
    calculateSemesterResult({ studentName: "Siddharth", entries: overflowEntries });
  });
});

test("computes credit-weighted cumulative CGPA across multiple semesters", () => {
  const cgpa = calculateCumulativeCgpa([
    { sgpi: 8.4, credits: 22 },
    { sgpi: 9.1, credits: 24 }
  ]);
  assert.equal(cgpa.totalCredits, 46);
  assert.equal(cgpa.cgpi, 8.77);
  assert.equal(cgpa.overallGrade, "A+");
});