const feedbackService = require("../../services/admin/feedbackService");

module.exports = {

  async getAllFeedbacks(req, res) {
    try {
      const result = await feedbackService.getAllFeedbacks(req.query);

      if (result.feedbacks.length === 0) {
        return res.status(200).json({
          data: [],
          pagination: result.pagination,
          message: "No feedbacks found",
          status: 200,
          success: false
        });
      }

      return res.status(200).json({
        data: result.feedbacks,
        pagination: result.pagination,
        message: "Feedbacks fetched successfully",
        status: 200,
        success: true
      });

    } catch (error) {
      return res.status(500).json({
        data: [],
        message: error.message,
        status: 500,
        success: false
      });
    }
  },
  async exportFeedbacks(req, res){
    const workbook = await feedbackService.exportFeedbacksToExcel(req.query);
  
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
  
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=feedbacks.xlsx`
    );
  
    await workbook.xlsx.write(res);
  
    res.end();
  }

};