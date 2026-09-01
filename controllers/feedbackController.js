const feedbackService = require("../services/feedbackService");

module.exports = {

  async submitFeedback(req, res) {
    try {
      const result = await feedbackService.submitFeedback(req.body);

      return res.status(200).json({
        data: result.feedback,
        message: result.message,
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
  }

};