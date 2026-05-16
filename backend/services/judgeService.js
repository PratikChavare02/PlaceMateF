const axios = require('axios');

const JUDGE0_API_URL = 'https://judge0-ce.p.rapidapi.com';
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST;

const submitToJudge = async (sourceCode, languageId, stdin, expectedOutput) => {
  try {
    const response = await axios.post(
      `${JUDGE0_API_URL}/submissions?base64_encoded=false&wait=true`,
      {
        source_code: sourceCode,
        language_id: languageId,
        stdin: stdin || '',
        expected_output: expectedOutput || ''
      },
      {
        headers: {
          'content-type': 'application/json',
          'X-RapidAPI-Key': RAPIDAPI_KEY,
          'X-RapidAPI-Host': RAPIDAPI_HOST
        }
      }
    );
    return response.data;
  } catch (error) {
    const errorMsg = error.response?.data?.message || error.message;
    const statusCode = error.response?.status || 500;
    console.error(`Judge0 Submission Error [${statusCode}]:`, errorMsg);
    throw new Error(`Judge0 API Error: ${statusCode} - ${errorMsg}`);
  }
};

module.exports = { submitToJudge };
