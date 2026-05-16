// Standardized Response Format
const sendResponse = (res, success, message, data = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success,
    message,
    data
  });
};

const sendError = (res, message, statusCode = 500) => {
  return res.status(statusCode).json({
    success: false,
    message
  });
};

module.exports = { sendResponse, sendError };
