const express = require('express');

const router = express.Router();

const {
  getProfile, updateProfile, changePassword,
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
router.get('/profile', protect, getProfile);
router.post('/profile', protect, updateProfile);
router.post('/change-password', protect, changePassword);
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