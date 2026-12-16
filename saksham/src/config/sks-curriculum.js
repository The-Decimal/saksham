export const SKS_NAMESPACE = "sks_";

export const SKS_PROGRAM_META = Object.freeze({
  university: "University of Mumbai",
  program: "Third Year Computer Engineering",
  semester: "Semester V",
  effectiveFrom: "2026-2027",
  totalCredits: 24,
  totalMaxMarks: 825,
  passingPercentage: 40
});

export const SKS_GRADE_SLABS = Object.freeze([
  Object.freeze({ minPct: 90.0, maxPct: 100.0, minGpa: 9.0, maxGpa: 10.0, grade: "O", label: "Outstanding", points: 10 }),
  Object.freeze({ minPct: 80.0, maxPct: 90.0, minGpa: 8.0, maxGpa: 9.0, grade: "A+", label: "Excellent", points: 9 }),
  Object.freeze({ minPct: 70.0, maxPct: 80.0, minGpa: 7.0, maxGpa: 8.0, grade: "A", label: "Very Good", points: 8 }),
  Object.freeze({ minPct: 60.0, maxPct: 70.0, minGpa: 6.0, maxGpa: 7.0, grade: "B+", label: "Good", points: 7 }),
  Object.freeze({ minPct: 55.0, maxPct: 60.0, minGpa: 5.5, maxGpa: 6.0, grade: "B", label: "Above Average", points: 6 }),
  Object.freeze({ minPct: 50.0, maxPct: 55.0, minGpa: 5.0, maxGpa: 5.5, grade: "C", label: "Average", points: 5 }),
  Object.freeze({ minPct: 40.0, maxPct: 50.0, minGpa: 4.0, maxGpa: 5.0, grade: "P", label: "Pass", points: 4 }),
  Object.freeze({ minPct: 0.0, maxPct: 40.0, minGpa: 0.0, maxGpa: 4.0, grade: "F", label: "Fail", points: 0 })
]);

export const SKS_ABSENT_GRADE = Object.freeze({
  grade: "Ab",
  label: "Absent",
  points: 0
});

export const SKS_COURSES = Object.freeze([
  Object.freeze({
    code: "2115111",
    title: "Software Engineering",
    category: "theory",
    credits: 3,
    maxMarks: 100,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "iat1", label: "IAT-I", maxMarks: 20 }),
      Object.freeze({ key: "iat2", label: "IAT-II", maxMarks: 20 }),
      Object.freeze({ key: "endSem", label: "End Sem Exam", maxMarks: 60 })
    ])
  }),
  Object.freeze({
    code: "2115112",
    title: "Computer Network",
    category: "theory",
    credits: 3,
    maxMarks: 100,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "iat1", label: "IAT-I", maxMarks: 20 }),
      Object.freeze({ key: "iat2", label: "IAT-II", maxMarks: 20 }),
      Object.freeze({ key: "endSem", label: "End Sem Exam", maxMarks: 60 })
    ])
  }),
  Object.freeze({
    code: "2115113",
    title: "Artificial Intelligence & Soft Computing",
    category: "theory",
    credits: 3,
    maxMarks: 100,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "iat1", label: "IAT-I", maxMarks: 20 }),
      Object.freeze({ key: "iat2", label: "IAT-II", maxMarks: 20 }),
      Object.freeze({ key: "endSem", label: "End Sem Exam", maxMarks: 60 })
    ])
  }),
  Object.freeze({
    code: "211511#",
    title: "Program Electives - I",
    category: "theory",
    credits: 3,
    maxMarks: 100,
    customTitleAllowed: true,
    components: Object.freeze([
      Object.freeze({ key: "iat1", label: "IAT-I", maxMarks: 20 }),
      Object.freeze({ key: "iat2", label: "IAT-II", maxMarks: 20 }),
      Object.freeze({ key: "endSem", label: "End Sem Exam", maxMarks: 60 })
    ])
  }),
  Object.freeze({
    code: "2115211",
    title: "Multi-Disciplinary Minor",
    category: "theory",
    credits: 3,
    maxMarks: 100,
    customTitleAllowed: true,
    components: Object.freeze([
      Object.freeze({ key: "iat1", label: "IAT-I", maxMarks: 20 }),
      Object.freeze({ key: "iat2", label: "IAT-II", maxMarks: 20 }),
      Object.freeze({ key: "endSem", label: "End Sem Exam", maxMarks: 60 })
    ])
  }),
  Object.freeze({
    code: "2115117",
    title: "Software Engineering Lab",
    category: "lab",
    credits: 1,
    maxMarks: 50,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 25 }),
      Object.freeze({ key: "oralPract", label: "Oral & Practical", maxMarks: 25 })
    ])
  }),
  Object.freeze({
    code: "2115118",
    title: "Computer Network Lab",
    category: "lab",
    credits: 1,
    maxMarks: 50,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 25 }),
      Object.freeze({ key: "oralPract", label: "Oral & Practical", maxMarks: 25 })
    ])
  }),
  Object.freeze({
    code: "2115119",
    title: "Artificial Intelligence & Soft Computing Lab",
    category: "lab",
    credits: 1,
    maxMarks: 50,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 25 }),
      Object.freeze({ key: "oralPract", label: "Oral & Practical", maxMarks: 25 })
    ])
  }),
  Object.freeze({
    code: "211512#",
    title: "Program Electives - I Lab",
    category: "elective-lab",
    credits: 1,
    maxMarks: 25,
    customTitleAllowed: true,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 25 })
    ])
  }),
  Object.freeze({
    code: "2115212",
    title: "Multi-Disciplinary Minor Lab",
    category: "lab",
    credits: 1,
    maxMarks: 50,
    customTitleAllowed: true,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 25 }),
      Object.freeze({ key: "oralPract", label: "Oral & Practical", maxMarks: 25 })
    ])
  }),
  Object.freeze({
    code: "2115311",
    title: "Open Elective (University Bucket Course)",
    category: "bucket",
    credits: 2,
    maxMarks: 50,
    customTitleAllowed: true,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 50 })
    ])
  }),
  Object.freeze({
    code: "2115511",
    title: "Indian Knowledge System",
    category: "iks",
    credits: 2,
    maxMarks: 50,
    customTitleAllowed: false,
    components: Object.freeze([
      Object.freeze({ key: "tw", label: "Term Work", maxMarks: 50 })
    ])
  })
]);

export const SKS_COURSE_MAP = Object.freeze(
  Object.fromEntries(SKS_COURSES.map((course) => [course.code, course]))
);