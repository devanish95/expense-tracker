const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const mongoose = require("mongoose");
const nodemailer = require("nodemailer");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");

const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const mail = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
});
const FIVE_MIN = 300000;
const cookieName = "expense_reset";
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production" || !!process.env.VERCEL,
  path: "/api/auth/reset-password",
};

// Shared counters across server instances. MongoDB expires old time buckets.
const limits =
  mongoose.models.AuthWindow ||
  mongoose.model(
    "AuthWindow",
    new mongoose.Schema({
      _id: String,
      count: Number,
      expiresAt: { type: Date, expires: 0 },
    }),
  );

function digest(value) {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(value)
    .digest("hex");
}
async function allowed(action, email, max, minutes) {
  const span = minutes * 60000;
  const slot = Math.floor(Date.now() / span);
  const key = digest(JSON.stringify([action, email, slot]));
  const counter = await limits.findOneAndUpdate(
    { _id: key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((slot + 2) * span) },
    },
{ upsert: true, returnDocument: "after" },  );
  return counter.count <= max;
}
function emailOf(input) {
  if (typeof input !== "string") return "";
  const value = input.trim().toLowerCase();
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ? value
    : "";
}
function validPassword(p) {
  return (
    typeof p === "string" &&
    p.length >= 12 &&
    Buffer.byteLength(p, "utf8") <= 72
  );
}
const passwordHint =
  "Use at least 12 characters and no more than 72 UTF-8 bytes.";
const slowDown = "Too many requests. Please wait and try again.";
function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}
function wrap(fn) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      if (!process.env.JWT_SECRET)
        return fail(res, 503, "Authentication is unavailable.");
      return await fn(req, res, req.body || {});
    } catch (error) {
      console.error("Authentication request failed", error.name);
      if (error.code === 11000)
        return fail(res, 409, "Unable to complete request. Please try again.");
      return fail(
        res,
        500,
        "Unable to complete this request. Please try again later.",
      );
    }
  };
}
function profile(user) {
  return { id: user._id, _id: user._id, name: user.name, email: user.email };
}
function session(res, user, status = 200) {
  const token = jwt.sign(
    { id: user._id, version: user.__v ?? 0 },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "1d" },
  );
  return res
    .status(status)
    .json({
      success: true,
      token,
      user: profile(user),
      message: status === 201 ? "Registration successful" : "Login successful",
    });
}

const registerUser = wrap(async (req, res, body) => {
  const email = emailOf(body.email);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!email || name.length < 2 || name.length > 100)
    return fail(res, 400, "Enter a valid name and email.");
  if (!validPassword(body.password)) return fail(res, 400, passwordHint);
  if (!(await allowed("register", email, 5, 15)))
    return fail(res, 429, slowDown);
  if (await User.exists({ email }))
    return fail(
      res,
      409,
      "Unable to register. Try signing in or recovering your account.",
    );
  const user = new User({
    name,
    email,
    password: body.password,
    authProvider: "password",
  });
  // Leave the optional unique Google field absent for password accounts.
  user.googleId = undefined;
  await user.save();
  return session(res, user, 201);
});
const loginUser = wrap(async (req, res, body) => {
  const email = emailOf(body.email);
  const password = body.password;
  if (!email || typeof password !== "string" || !password)
    return fail(res, 400, "Enter your email and password.");
  if (!(await allowed("login", email, 15, 15))) return fail(res, 429, slowDown);
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password)))
    return fail(res, 401, "Invalid email or password.");
  return session(res, user);
});
const googleLogin = wrap(async (req, res, { credential }) => {
  if (!process.env.GOOGLE_CLIENT_ID)
    return fail(res, 503, "Google login unavailable.");
  if (typeof credential !== "string" || !credential)
    return fail(res, 400, "Google credential required.");
  let payload;
  try {
    const ticket = await google.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    return fail(res, 401, "Google login failed.");
  }
  const email = emailOf(payload?.email);
  if (!email || !payload.sub || payload.email_verified !== true)
    return fail(res, 401, "Verified Google email required.");
  let user = await User.findOne({ googleId: payload.sub });
  if (!user) {
    if (await User.exists({ email }))
      return fail(
        res,
        409,
        "Please use your original sign-in method or reset your password.",
      );
    const name = String(payload.name || email.split("@")[0]).trim();
    user = await User.create({
      name: name.length >= 2 ? name : "User",
      email,
      googleId: payload.sub,
      authProvider: "google",
      isVerified: true,
    });
  }
  return session(res, user);
});

const sendOtp = wrap(async (req, res, body) => {
  const email = emailOf(body.email ?? body.identifier);
  if (!email) return fail(res, 400, "Enter a valid email address.");
  if (!(await allowed("mail", email, 3, 15))) return fail(res, 429, slowDown);
  const otp = crypto.randomInt(100000, 1000000).toString();
  const proof = "otp:" + digest("otp:" + email + ":" + otp);
  const result = await User.updateOne(
    { email },
    {
      $set: {
        resetPasswordToken: proof,
        resetPasswordExpires: new Date(Date.now() + FIVE_MIN),
      },
    },
  );
  if (result.matchedCount) {
    try {
      await mail.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "Expense Tracker password reset",
        text:
          "Your password reset code is " +
          otp +
          ". It expires in five minutes. Do not share this code. If you did not request it, ignore this email.",
        html: `
          <div style="background:#f1f5f9;padding:20px 10px;font-family:Arial,sans-serif;color:#172033">
            <div style="max-width:460px;margin:auto;background:#fff;border-radius:14px;overflow:hidden">
              <div style="background:#101b31;color:#fff;padding:18px 24px;font-size:19px;font-weight:bold">
                <span style="color:#5eead4">₹</span> Expense Tracker
              </div>
              <div style="padding:24px;text-align:center">
                <h2 style="margin:0 0 12px;font-size:21px">Reset your password</h2>
                <p>Enter this code in Expense Tracker.</p>
                <div style="background:#ecfeff;color:#155e75;padding:16px 0;border-radius:10px;font-size:30px;font-weight:bold;letter-spacing:5px">${otp}</div>
                <p>Valid for <strong>5 minutes</strong>.</p>
                <p style="font-size:14px;line-height:1.6;color:#475569">Never share this code. If you didn’t request a password reset, you can ignore this email.</p>
              </div>
            </div>
          </div>
        `,
      });
    } catch {
      await User.updateOne(
        { email, resetPasswordToken: proof },
        { $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } },
      );
      return fail(res, 503, "Unable to send email. Please try later.");
    }
  }
  return res.json({
    success: true,
    message: "If the account exists, a reset code has been sent.",
  });
});

const verifyOtp = wrap(async (req, res, body) => {
  const email = emailOf(body.email);
  if (!email || typeof body.otp !== "string" || !/^\d{6}$/.test(body.otp))
    return fail(res, 400, "Enter a valid email and six-digit code.");
  if (!(await allowed("verify", email, 5, 5))) return fail(res, 429, slowDown);
  const ticket = crypto.randomBytes(32).toString("hex");
  // Exchange the code atomically for a one-use, reset-only browser cookie.
  const used = await User.updateOne(
    {
      email,
      resetPasswordToken: "otp:" + digest("otp:" + email + ":" + body.otp),
      resetPasswordExpires: { $gt: new Date() },
    },
    {
      $set: {
        resetPasswordToken: "reset:" + digest("reset:" + ticket),
        resetPasswordExpires: new Date(Date.now() + FIVE_MIN),
      },
    },
  );
  if (!used.matchedCount)
    return fail(res, 400, "Invalid or expired code. Please retry.");
  res.cookie(cookieName, ticket, { ...cookieOptions, maxAge: FIVE_MIN });
  return res.json({
    success: true,
    message: "Code verified. Choose a new password.",
  });
});

const resetPassword = wrap(async (req, res, body) => {
  const email = emailOf(body.identifier ?? body.email);
  const ticket = (req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  const invalid =
    "Use Forgot Password and verify the email code in this browser.";
  if (!email || !ticket || !/^[a-f0-9]{64}$/.test(ticket))
    return fail(res, 400, invalid);
  if (!validPassword(body.password)) return fail(res, 400, passwordHint);
  const match = {
    email,
    resetPasswordToken: "reset:" + digest("reset:" + ticket),
    resetPasswordExpires: { $gt: new Date() },
  };
  if (!(await User.exists(match))) return fail(res, 400, invalid);
  // updateOne does not run the User pre-save hook. Hash exactly once here.
  const password = await bcrypt.hash(body.password, 12);
  match.resetPasswordExpires.$gt = new Date();
  const changed = await User.updateOne(match, {
    $set: { password, isVerified: true },
    $inc: { __v: 1 },
    $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
  });
  res.clearCookie(cookieName, cookieOptions);
  if (!changed.matchedCount) return fail(res, 400, invalid);
  return res.json({
    success: true,
    message: "Password changed. Please sign in again.",
  });
});
const getMe = wrap(async (req, res) =>
  res.json({ success: true, user: profile(req.user) }),
);
module.exports = {
  registerUser,
  loginUser,
  googleLogin,
  sendOtp,
  verifyOtp,
  getMe,
  forgotPassword: sendOtp,
  resetPassword,
};
