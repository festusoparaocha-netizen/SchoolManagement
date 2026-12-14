
import {
  generateReportCards,
  listReportCards,
  getReportCardById,

  saveTeacherSubjectComment,
  updateAdministratorRemark,
  approveReportCard,
  publishReportCard,
  getMyPublishedReportCards,

  getMyChildrenPublishedReportCards
} from "../services/reportCardService.js";


// Generate report cards for a class, session and term.
export async function generateReportCardsController(req, res, next) {
  try {
    const result = await generateReportCards(req.validatedBody);

    return res.status(201).json({
      success: true,
      message: "Report cards generated successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve report cards with optional filters.
export async function listReportCardsController(req, res, next) {
  try {
    const result = await listReportCards(req.validatedQuery);

    return res.status(200).json({
      success: true,
      message: "Report cards retrieved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve a single report card.
export async function getReportCardController(req, res, next) {
  try {
    const reportCard = await getReportCardById(
      req.validatedParams.id
    );

    return res.status(200).json({
      success: true,
      message: "Report card retrieved successfully",
      data: reportCard
    });
  } catch (error) {
    next(error);
  }
}



export async function saveTeacherSubjectCommentController(req, res, next) {
  try {
    const result = await saveTeacherSubjectComment({
      reportCardId: req.validatedParams.id,
      subjectId: req.validatedParams.subjectId,
      userId: req.user.id,
      teacherComment: req.validatedBody.teacherComment
    });

    return res.status(200).json({
      success: true,
      message: "Subject teacher comment saved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdministratorRemarkController(req, res, next) {
  try {
    const result = await updateAdministratorRemark({
      reportCardId: req.validatedParams.id,
      administratorRemark: req.validatedBody.administratorRemark
    });

    return res.status(200).json({
      success: true,
      message: "Administrator remark saved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}

export async function approveReportCardController(req, res, next) {
  try {
    const result = await approveReportCard(req.validatedParams.id);

    return res.status(200).json({
      success: true,
      message: "Report card approved successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}

export async function publishReportCardController(req, res, next) {
  try {
    const result = await publishReportCard(req.validatedParams.id);

    return res.status(200).json({
      success: true,
      message: "Report card published successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}


export async function getMyPublishedReportCardsController(req, res, next) {
  try {
    const reportCards = await getMyPublishedReportCards(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Your published report cards were retrieved successfully",
      data: reportCards
    });
  } catch (error) {
    next(error);
  }
}


export async function getMyChildrenPublishedReportCardsController(
  req,
  res,
  next
) {
  try {
    const reportCards = await getMyChildrenPublishedReportCards(
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: "Your children's published report cards were retrieved successfully",
      data: reportCards
    });
  } catch (error) {
    next(error);
  }
}
