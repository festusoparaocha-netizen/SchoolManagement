
import prisma from "../lib/prisma.js";

// Standard grading scale.
// These boundaries can be adjusted to match your school's policy.
export function calculateGrade(percentage) {
  if (percentage >= 70) return "A";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C";
  if (percentage >= 45) return "D";
  if (percentage >= 40) return "E";
  return "F";
}

// Round numbers to two decimal places.
function roundToTwo(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// Standardize errors so controllers can handle them.
function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Relations returned with a report card.
const reportCardInclude = {
  student: {
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true
        }
      }
    }
  },
  schoolClass: true,
  academicSession: true,
  subjects: {
    include: {
      subject: true,
      commentedByTeacher: {
        select: {
          id: true,
          staffNumber: true
        }
      }
    },
    orderBy: {
      subject: {
        name: "asc"
      }
    }
  }
};

// Generate report cards for all active students enrolled
// in a particular class, academic session and term.
export async function generateReportCards({
  schoolClassId,
  academicSessionId,
  term
}) {
  // 1. Confirm that the class exists.
  const schoolClass = await prisma.schoolClass.findUnique({
    where: { id: schoolClassId }
  });

  if (!schoolClass) {
    throw createError("School class not found", 404);
  }

  // 2. Confirm that the academic session exists.
  const academicSession = await prisma.academicSession.findUnique({
    where: { id: academicSessionId }
  });

  if (!academicSession) {
    throw createError("Academic session not found", 404);
  }

  // 3. Retrieve active students enrolled in this class and session.
  const enrollments = await prisma.classEnrollment.findMany({
    where: {
      schoolClassId,
      academicSessionId,
      student: {
        status: "ACTIVE"
      }
    },
    include: {
      student: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true
            }
          }
        }
      }
    }
  });

  if (enrollments.length === 0) {
    throw createError(
      "No active students are enrolled in this class and academic session",
      404
    );
  }

  // 4. Retrieve assessments and eligible student results.
  // DRAFT and SUBMITTED results are deliberately excluded.
  const assessments = await prisma.assessment.findMany({
    where: {
      schoolClassId,
      academicSessionId,
      term
    },
    include: {
      subject: true,
      results: {
        where: {
          status: {
            in: ["APPROVED", "PUBLISHED"]
          }
        },
        select: {
          id: true,
          studentId: true,
          score: true,
          status: true
        }
      }
    }
  });

  // 5. Prepare a score collection for every enrolled student.
  const studentScores = new Map();

  for (const enrollment of enrollments) {
    studentScores.set(enrollment.studentId, {
      student: enrollment.student,
      subjects: new Map()
    });
  }

  // 6. Group approved assessment results by student and subject.
  for (const assessment of assessments) {
    const subjectId = assessment.subjectId;
    const subjectName = assessment.subject.name;
    const maximumScore = Number(assessment.maxScore);

    for (const result of assessment.results) {
      const studentData = studentScores.get(result.studentId);

      // Ignore results for students not enrolled in this class.
      if (!studentData) continue;

      if (!studentData.subjects.has(subjectId)) {
        studentData.subjects.set(subjectId, {
          subjectId,
          subjectName,
          totalScore: 0,
          maximumScore: 0
        });
      }

      const subjectData = studentData.subjects.get(subjectId);

      subjectData.totalScore += Number(result.score);
      subjectData.maximumScore += maximumScore;
    }
  }

  // 7. Calculate subject totals, averages and grades.
  const preparedReports = [];

  for (const [studentId, studentData] of studentScores) {
    const subjectReports = [];

    let overallTotalScore = 0;
    let overallMaximumScore = 0;

    for (const subjectData of studentData.subjects.values()) {
      const totalScore = roundToTwo(subjectData.totalScore);
      const maximumScore = roundToTwo(subjectData.maximumScore);

      const average =
        maximumScore > 0
          ? roundToTwo((totalScore / maximumScore) * 100)
          : 0;

      subjectReports.push({
        subjectId: subjectData.subjectId,
        totalScore,
        maximumScore,
        average,
        grade: calculateGrade(average)
      });

      overallTotalScore += totalScore;
      overallMaximumScore += maximumScore;
    }

    overallTotalScore = roundToTwo(overallTotalScore);
    overallMaximumScore = roundToTwo(overallMaximumScore);

    const overallAverage =
      overallMaximumScore > 0
        ? roundToTwo(
            (overallTotalScore / overallMaximumScore) * 100
          )
        : 0;

    preparedReports.push({
      studentId,
      totalScore: overallTotalScore,
      maximumScore: overallMaximumScore,
      average: overallAverage,
      subjects: subjectReports
    });
  }

  // 8. Save report cards and subject breakdowns.
  // Existing approved or published report cards cannot be regenerated.
  const reportCards = await prisma.$transaction(async (tx) => {
    const existingReports = await tx.reportCard.findMany({
      where: {
        schoolClassId,
        academicSessionId,
        term,
        studentId: {
          in: preparedReports.map((report) => report.studentId)
        }
      },
      select: {
        studentId: true,
        status: true
      }
    });

    const lockedReport = existingReports.find(
      (report) => report.status !== "DRAFT"
    );

    if (lockedReport) {
      throw createError(
        "Some report cards have already been approved or published. They cannot be regenerated.",
        409
      );
    }

    const savedReports = [];

    for (const report of preparedReports) {
      const subjectCreateData = report.subjects.map((subject) => ({
        subjectId: subject.subjectId,
        totalScore: subject.totalScore,
        maximumScore: subject.maximumScore,
        average: subject.average,
        grade: subject.grade
      }));

      const savedReport = await tx.reportCard.upsert({
        where: {
          studentId_schoolClassId_academicSessionId_term: {
            studentId: report.studentId,
            schoolClassId,
            academicSessionId,
            term
          }
        },

        update: {
          totalScore: report.totalScore,
          maximumScore: report.maximumScore,
          average: report.average,
          position: null,
          generatedAt: new Date(),

          subjects: {
            deleteMany: {},
            create: subjectCreateData
          }
        },

        create: {
          studentId: report.studentId,
          schoolClassId,
          academicSessionId,
          term,
          totalScore: report.totalScore,
          maximumScore: report.maximumScore,
          average: report.average,
          status: "DRAFT",

          subjects: {
            create: subjectCreateData
          }
        },

        select: {
          id: true,
          studentId: true,
          average: true,
          totalScore: true
        }
      });

      savedReports.push(savedReport);
    }

    // 9. Rank students by overall average.
    // Equal averages receive equal positions (1, 1, 3).
    const rankedReports = [...savedReports].sort((a, b) => {
      const averageDifference =
        Number(b.average) - Number(a.average);

      if (averageDifference !== 0) {
        return averageDifference;
      }

      return Number(b.totalScore) - Number(a.totalScore);
    });

    let previousAverage = null;
    let previousPosition = null;

    for (let index = 0; index < rankedReports.length; index++) {
      const report = rankedReports[index];
      const currentAverage = roundToTwo(Number(report.average));

      const position =
        previousAverage !== null &&
        currentAverage === previousAverage
          ? previousPosition
          : index + 1;

      await tx.reportCard.update({
        where: {
          id: report.id
        },
        data: {
          position
        }
      });

      previousAverage = currentAverage;
      previousPosition = position;
    }

    // 10. Return the generated report cards with their details.
    return tx.reportCard.findMany({
      where: {
        schoolClassId,
        academicSessionId,
        term
      },
      include: reportCardInclude,
      orderBy: [
        { position: "asc" },
        { student: { admissionNumber: "asc" } }
      ]
    });
  });

  return {
    count: reportCards.length,
    schoolClass: schoolClass.name,
    academicSession: academicSession.name,
    term,
    reportCards
  };
}


// Retrieve report cards using pagination and optional filters.
export async function listReportCards({
  page = 1,
  limit = 10,
  studentId,
  schoolClassId,
  academicSessionId,
  term,
  status
}) {
  const skip = (page - 1) * limit;

  const where = {
    ...(studentId && { studentId }),
    ...(schoolClassId && { schoolClassId }),
    ...(academicSessionId && { academicSessionId }),
    ...(term !== undefined && { term }),
    ...(status && { status })
  };

  const [reportCards, total] = await prisma.$transaction([
    prisma.reportCard.findMany({
      where,
      skip,
      take: limit,
      include: reportCardInclude,
      orderBy: [
        { academicSession: { startDate: "desc" } },
        { term: "desc" },
        { position: "asc" }
      ]
    }),

    prisma.reportCard.count({ where })
  ]);

  return {
    reportCards,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

// Retrieve one report card by its ID.
export async function getReportCardById(id) {
  const reportCard = await prisma.reportCard.findUnique({
    where: { id },
    include: reportCardInclude
  });

  if (!reportCard) {
    throw createError("Report card not found", 404);
  }

  return reportCard;
}


/**
 * Add or update a teacher's comment on a report-card subject.
 *
 * A teacher must:
 * 1. Have an active Teacher profile.
 * 2. Be assigned to the report card's class, subject and session.
 * 3. Own the existing comment if one has already been entered.
 */
export async function saveTeacherSubjectComment({
  reportCardId,
  subjectId,
  userId,
  teacherComment
}) {
  const teacher = await prisma.teacher.findUnique({
    where: { userId }
  });

  if (!teacher || teacher.status !== "ACTIVE") {
    throw createError("Active teacher profile not found", 403);
  }

  const reportCard = await prisma.reportCard.findUnique({
    where: { id: reportCardId },
    select: {
      id: true,
      schoolClassId: true,
      academicSessionId: true,
      status: true
    }
  });

  if (!reportCard) {
    throw createError("Report card not found", 404);
  }

  if (reportCard.status !== "DRAFT") {
    throw createError(
      "Comments can only be added or updated on draft report cards",
      400
    );
  }

  // Confirm that this teacher teaches this subject
  // in this class and academic session.
  const assignment = await prisma.teacherAssignment.findFirst({
    where: {
      teacherId: teacher.id,
      schoolClassId: reportCard.schoolClassId,
      subjectId,
      academicSessionId: reportCard.academicSessionId
    }
  });

  if (!assignment) {
    throw createError(
      "You are not assigned to teach this subject for this class and session",
      403
    );
  }

  const reportCardSubject = await prisma.reportCardSubject.findFirst({
    where: {
      reportCardId,
      subjectId
    }
  });

  if (!reportCardSubject) {
    throw createError(
      "This subject is not included in the report card",
      404
    );
  }

  // A subject has one comment field in the current schema.
  // Do not allow another teacher to overwrite the comment.
  if (
    reportCardSubject.commentedByTeacherId &&
    reportCardSubject.commentedByTeacherId !== teacher.id
  ) {
    throw createError(
      "Another teacher has already entered this subject comment",
      403
    );
  }

  return prisma.reportCardSubject.update({
    where: {
      id: reportCardSubject.id
    },
    data: {
      teacherComment,
      commentedByTeacherId: teacher.id
    },
    include: {
      subject: true,
      commentedByTeacher: {
        select: {
          id: true,
          staffNumber: true
        }
      }
    }
  });
}

/**
 * Add or update the administrator's overall report-card remark.
 */
export async function updateAdministratorRemark({
  reportCardId,
  administratorRemark
}) {
  const reportCard = await prisma.reportCard.findUnique({
    where: { id: reportCardId },
    select: {
      id: true,
      status: true
    }
  });

  if (!reportCard) {
    throw createError("Report card not found", 404);
  }

  if (reportCard.status !== "DRAFT") {
    throw createError(
      "Administrator remarks can only be changed on draft report cards",
      400
    );
  }

  return prisma.reportCard.update({
    where: { id: reportCardId },
    data: { administratorRemark },
    include: reportCardInclude
  });
}

/**
 * Approve a draft report card.
 */
export async function approveReportCard(reportCardId) {
  const reportCard = await prisma.reportCard.findUnique({
    where: { id: reportCardId }
  });

  if (!reportCard) {
    throw createError("Report card not found", 404);
  }

  if (reportCard.status !== "DRAFT") {
    throw createError(
      "Only draft report cards can be approved",
      400
    );
  }

  return prisma.reportCard.update({
    where: { id: reportCardId },
    data: {
      status: "APPROVED"
    },
    include: reportCardInclude
  });
}

/**
 * Publish an approved report card.
 */
export async function publishReportCard(reportCardId) {
  const reportCard = await prisma.reportCard.findUnique({
    where: { id: reportCardId }
  });

  if (!reportCard) {
    throw createError("Report card not found", 404);
  }

  if (reportCard.status !== "APPROVED") {
    throw createError(
      "Only approved report cards can be published",
      400
    );
  }

  return prisma.reportCard.update({
    where: { id: reportCardId },
    data: {
      status: "PUBLISHED",
      publishedAt: new Date()
    },
    include: reportCardInclude
  });
}


/**
 * Retrieve the authenticated student's published report cards.
 */
export async function getMyPublishedReportCards(userId) {
  // Find the student profile linked to the authenticated user.
  const student = await prisma.student.findUnique({
    where: {
      userId
    },
    select: {
      id: true
    }
  });

  if (!student) {
    throw createError("Student profile not found", 404);
  }

  // Retrieve only this student's published report cards.
  const reportCards = await prisma.reportCard.findMany({
    where: {
      studentId: student.id,
      status: "PUBLISHED"
    },
    include: reportCardInclude,
    orderBy: [
      {
        academicSession: {
          startDate: "desc"
        }
      },
      {
        term: "desc"
      }
    ]
  });

  return reportCards;
}


/**
 * Retrieve published report cards belonging to the
 * authenticated parent's linked children.
 */
export async function getMyChildrenPublishedReportCards(userId) {
  // Find the parent profile linked to the authenticated user.
  const parent = await prisma.parent.findUnique({
    where: {
      userId
    },
    include: {
      children: {
        select: {
          studentId: true
        }
      }
    }
  });

  if (!parent) {
    throw createError("Parent profile not found", 404);
  }

  // Extract the IDs of students linked to this parent.
  const studentIds = parent.children.map(
    (child) => child.studentId
  );

  // Retrieve only published reports belonging to those children.
  const reportCards = await prisma.reportCard.findMany({
    where: {
      studentId: {
        in: studentIds
      },
      status: "PUBLISHED"
    },
    include: reportCardInclude,
    orderBy: [
      {
        academicSession: {
          startDate: "desc"
        }
      },
      {
        term: "desc"
      }
    ]
  });

  return reportCards;
}

