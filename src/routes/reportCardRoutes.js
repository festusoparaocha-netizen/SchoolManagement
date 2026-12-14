
import { Router } from "express";

import {
  generateReportCardsController,
  listReportCardsController,
  getReportCardController,
  saveTeacherSubjectCommentController,
  updateAdministratorRemarkController,
  approveReportCardController,
  publishReportCardController,
  getMyPublishedReportCardsController,
  getMyChildrenPublishedReportCardsController
} from "../controllers/reportCardController.js";

import {
  generateReportCardsSchema,
  listReportCardsQuerySchema,
  reportCardIdSchema,
  teacherSubjectCommentSchema,
  administratorRemarkSchema,
  reportCardSubjectParamsSchema
} from "../schemas/reportCardSchema.js";
  

import { authenticate } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

const router = Router();

// Reusable validation middleware for request data.
function validateRequest(schema, source, property) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        data: {
          errors: result.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message
          }))
        }
      });
    }

    req[property] = result.data;
    next();
  };
}


// Generate report cards.
router.post(
  "/generate",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(
    generateReportCardsSchema,
    "body",
    "validatedBody"
  ),
  generateReportCardsController
);

// List report cards.
router.get(
  "/",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(
    listReportCardsQuerySchema,
    "query",
    "validatedQuery"
  ),
  listReportCardsController
);

//Retrieve a single report card.
router.get(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN", "TEACHER", "STUDENT", "PARENT"),
  validateRequest(
    reportCardIdSchema,
    "params",
    "validatedParams"
  ),
  getReportCardController
);


// Teacher: add or update a comment on an assigned subject.
router.patch(
  "/:id/subjects/:subjectId/comment",
  authenticate,
  authorizeRoles("TEACHER"),
  validateRequest(
    reportCardSubjectParamsSchema,
    "params",
    "validatedParams"
  ),
  validateRequest(
    teacherSubjectCommentSchema,
    "body",
    "validatedBody"
  ),
  saveTeacherSubjectCommentController
);

// Administrator: add or update the overall remark.
router.patch(
  "/:id/administrator-remark",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(
    reportCardIdSchema,
    "params",
    "validatedParams"
  ),
  validateRequest(
    administratorRemarkSchema,
    "body",
    "validatedBody"
  ),
  updateAdministratorRemarkController
);

// Administrator: approve a draft report card.
router.patch(
  "/:id/approve",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(
    reportCardIdSchema,
    "params",
    "validatedParams"
  ),
  approveReportCardController
);

// Administrator: publish an approved report card.
router.patch(
  "/:id/publish",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(
    reportCardIdSchema,
    "params",
    "validatedParams"
  ),
  publishReportCardController
);

// Student: view their own published report cards.
router.get(
  "/my",
  authenticate,
  authorizeRoles("STUDENT"),
  getMyPublishedReportCardsController
);


// Parent: view published report cards belonging to linked children.
router.get(
  "/children",
  authenticate,
  authorizeRoles("PARENT"),
  getMyChildrenPublishedReportCardsController
);

// Retrieve an individual report card.
router.get(
  "/:id",
  validateRequest(
    reportCardIdSchema,
    "params",
    "validatedParams"
  ),
  getReportCardController
);

export default router;

