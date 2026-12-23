const express = require('express');

const router = express.Router();

const {
  logout, logoutAll, ipLimit,
  registerUser,
  loginUser,
  googleLogin,
  sendOtp,
  verifyOtp,
  getMe,
  forgotPassword,
  resetPassword
} = require('../controllers/authController');

const { protect } = require('../middleware/authMiddleware');

router.use(ipLimit);
router.post('/logout', logout);
router.post('/logout-all', protect, logoutAll);

router.post('/register', registerUser);

router.post('/login', loginUser);

router.post('/google', googleLogin);

router.post('/send-otp', sendOtp);

router.post('/verify-otp', verifyOtp);

router.get('/me', protect, getMe);

router.post('/forgot-password', forgotPassword);

router.post('/reset-password', resetPassword);

module.exports = router;