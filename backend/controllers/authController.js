const sessions = require("../middleware/sessions");
const { clientIP } = require("../middleware/security");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const mongoose = require("mongoose");
const nodemailer = require("nodemailer");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");

// Only server-generated codes and UTC timestamps are passed to this template.
function accountMail(kind, value) {
  const [title, intro] = {
    signup: ["Verify your email", "Enter this code in Expense Tracker to finish creating your account."],
    login: ["Your sign-in code", "Enter this code in Expense Tracker to sign in."],
    reset: ["Reset your password", "Enter this code in Expense Tracker to choose a new password."],
    alert: ["New sign-in", "Someone signed in to your Expense Tracker account. If this was you, no action is needed."]
  }[kind];
  const alert = kind === "alert";
  return `<div style="background:#edf3f7;padding:24px 10px;font:15px/1.55 Arial,sans-serif;color:#415269">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:auto;max-width:492px;background:#ffffff;border-radius:20px;border:1px solid #dce5ec">
      <tr><td style="background:#101e33;border-radius:19px 19px 0 0;padding:20px 24px;color:white;font:bold 18px Arial,sans-serif">
        <span style="display:inline-block;background:#62e3d8;color:#102138;border-radius:10px;font:bold 22px/36px Arial;width:36px;text-align:center;vertical-align:middle">₹</span>&nbsp; Expense Tracker
      </td></tr>
      <tr><td style="padding:28px 24px 24px">
        <h1 style="color:#14233a;margin:0 0 10px;font:bold 25px/1.2 Arial,sans-serif">${title}</h1>
        <p style="margin:0 0 22px">${intro}</p>
        <div style="background:#e9faf8;color:#105b59;border:1px solid #c3eee8;text-align:center;padding:18px 4px;border-radius:14px">
          ${alert ? '<div style="font-size:13px">Sign-in time</div>' : ""}
          <strong style="font-size:${alert ? "16px" : "32px"};letter-spacing:${alert ? "0" : "5px"}">${value}</strong>
          ${alert ? "" : '<div style="font-size:13px">Expires in 5 minutes</div>'}
        </div>
        <p style="margin:22px 0 0;font-size:14px">${alert
          ? "<b>Don’t recognize this sign-in?</b><br>Secure your email account, then reset your Expense Tracker password to sign out on all devices."
          : "<b>Never share this code.</b><br>If you didn’t request it, ignore this email."}</p>
      </td></tr>
      <tr><td style="padding:16px 24px;border-top:1px solid #e3ebf0;font-size:12px;color:#53647a">Expense Tracker &nbsp;·&nbsp; Account security</td></tr>
    </table></div>`;
}

const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const mail = nodemailer.createTransport({
  service: "gmail",
  connectionTimeout: 7000, greetingTimeout: 7000, socketTimeout: 12000,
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
      console.error("Authentication request failed");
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
const Challenge = mongoose.models.SignInCode || mongoose.model("SignInCode",
  new mongoose.Schema({
    _id: String, binding: String, proof: String,
    expiresAt: { type: Date, expires: 0 },
  })
);

// Recheck credentials on confirmation. A code is tied to one request and cannot
// cross accounts, purposes or password/session version changes.
async function confirmEmail(res, body, email, purpose, identity) {
  const binding = digest(JSON.stringify([purpose, email, identity]));
  if (body.challenge !== undefined || body.code !== undefined) {
    if (typeof body.challenge !== "string" || !/^[a-f0-9]{48}$/.test(body.challenge) ||
        typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) {
      fail(res, 400, "Enter the six-digit code.");
      return false;
    }
    if (!(await allowed("code-check", email, 5, 5))) {
      fail(res, 429, slowDown);
      return false;
    }
    const used = await Challenge.findOneAndDelete({
      _id: body.challenge, binding,
      proof: digest(body.challenge + ":" + body.code),
      expiresAt: { $gt: new Date() }
    });
    if (!used) fail(res, 400, "Incorrect or expired code. Try again or request a fresh code.");
    return !!used;
  }
  if (!(await allowed("sign-in-mail", email, 5, 15))) {
    fail(res, 429, slowDown);
    return false;
  }
  const challenge = crypto.randomBytes(24).toString("hex");
  const code = String(crypto.randomInt(100000, 1000000));
  const action = purpose === "signup" ? "create an account" : "sign in";
  await Challenge.create({
    _id: challenge, binding, proof: digest(challenge + ":" + code),
    expiresAt: new Date(Date.now() + FIVE_MIN)
  });
  try {
    await mail.sendMail({
      from: process.env.EMAIL_USER, to: email,
      subject: "Expense Tracker • Verify your email to " + action,
      html: accountMail(purpose === "signup" ? "signup" : "login", code),
      text: "Your code is " + code + " to " + action +
        ". It expires in 5 minutes. Never share it. If this wasn't you, ignore the code and review your account security."
    });
    res.status(202).json({success:true, challenge});
  } catch {
    await Challenge.deleteOne({_id:challenge});
    fail(res, 503, "Email delivery failed. Please try again later.");
  }
  return false;
}

async function session(res, user, status = 200, remember = false) {
  if (status === 200) {
    try {
      await mail.sendMail({
        from: process.env.EMAIL_USER, to: user.email,
        subject: "Expense Tracker • Sign-in alert",
        html: accountMail("alert", new Date().toUTCString()),
        text: "Your account was signed in at " + new Date().toUTCString() +
          ". If this wasn't you, secure your email, reset your Expense Tracker password and log out all devices."
      });
    } catch { console.error("Sign-in alert delivery failed"); }
  }
  sessions.issue(res, user);
  if (remember) sessions.remember(res, user);
  return res.status(status).json({
    success:true, user:profile(user),
    message: status === 201 ? "Registration successful" : "Login successful"
  });
}

const logout = wrap(async (req,res) => {
  await sessions.revoke(req);
  sessions.clear(res);
  return res.json({success:true});
});
const logoutAll = wrap(async (req,res) => {
  await User.updateOne({_id:req.user._id}, {
    $inc:{__v:1}, $unset:{resetPasswordToken:1,resetPasswordExpires:1}
  });
  sessions.clear(res);
  sessions.forget(res);
  return res.json({success:true});
});

async function ipLimit(req,res,next) {
  if (req.method !== "POST" || /^\/logout(?:-all)?\/?$/i.test(req.path)) return next();
  try {
    if (!(await allowed("auth-ip", clientIP(req), 60, 15))) {
      res.set("Retry-After", "900");
      return fail(res,429,slowDown);
    }
    next();
  } catch { return fail(res,503,"Sign-in temporarily unavailable."); }
}

const registerUser = wrap(async (req, res, body) => {
  const email = emailOf(body.email);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!email || name.length < 2 || name.length > 100)
    return fail(res, 400, "Enter a valid name and email.");
  if (!validPassword(body.password)) return fail(res, 400, passwordHint);
  if (!(await allowed("register", email, 10, 15)))
    return fail(res, 429, slowDown);
  if (await User.exists({ email }))
    return fail(
      res,
      409,
      "Unable to register. Try signing in or recovering your account.",
    );
  if (!(await confirmEmail(res, body, email, "signup", [name,body.password]))) return;
  const user = new User({
    isVerified: true,
    name,
    email,
    password: body.password,
    authProvider: "password",
  });
  // Leave the optional unique Google field absent for password accounts.
  user.googleId = undefined;
  await user.save();
  return session(res, user, 201, body.rememberBrowser === true);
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
  if (body.challenge === undefined && body.code === undefined && sessions.trusted(req,user))
    return session(res,user);
  if (!(await confirmEmail(res, body, email, "login", [user.id,user.__v ?? 0]))) return;
  return session(res, user, 200, body.rememberBrowser === true);
});
const googleLogin = wrap(async (req, res, body) => {
  const {credential} = body;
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
    if (!(await confirmEmail(res, body, email, "google-signup", payload.sub))) return;
    user = await User.create({
      name: name.length >= 2 ? name : "User",
      email,
      googleId: payload.sub,
      authProvider: "google",
      isVerified: true,
    });
    return session(res, user, 201, body.rememberBrowser === true);
  }
  if (user.email !== email) return fail(res,401,"Google email does not match this account.");
  if (body.challenge === undefined && body.code === undefined && sessions.trusted(req,user))
    return session(res,user);
  if (!(await confirmEmail(res, body, email, "google", [user.id,user.__v ?? 0]))) return;
  return session(res, user, 200, body.rememberBrowser === true);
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
        html: accountMail("reset", otp),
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
  sessions.clear(res);
  sessions.forget(res);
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
// Scope edits to the authenticated account and the session version we checked.
function accountMatch(user) {
  return { _id: user._id, __v: user.__v ?? { $exists: false } };
}
const getProfile = wrap(async (req, res) => {
  const user = await User.findOne(accountMatch(req.user))
    .select("name email password authProvider createdAt");
  if (!user) return fail(res, 401, "Please sign in again.");
  return res.json({ success: true, user: {
    ...profile(user), hasPassword: Boolean(user.password),
    provider: user.authProvider, joined: user.createdAt,
    trusted: sessions.trusted(req, req.user)
  }});
});

const updateProfile = wrap(async (req, res, body) => {
  if (Object.keys(body).some(key => key !== "name"))
    return fail(res, 400, "Only the display name can be edited.");
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2 || name.length > 100 || /[\p{Cc}\p{Bidi_Control}]/u.test(name))
    return fail(res, 400, "Enter a display name of 2 to 100 characters.");
  if (!(await allowed("edit-profile", req.user.id, 15, 15)))
    return fail(res, 429, slowDown);
  const user = await User.findOneAndUpdate(accountMatch(req.user), { $set: { name } },
    { returnDocument: "after", runValidators: true }).select("name email");
  if (!user) return fail(res, 401, "Please sign in again.");
  return res.json({ success: true, user: profile(user) });
});

const changePassword = wrap(async (req, res, body) => {
  const { currentPassword, newPassword } = body;
  if (typeof currentPassword !== "string" || !currentPassword)
    return fail(res, 400, "Enter the current password.");
  if (!validPassword(newPassword)) return fail(res, 400, passwordHint);
  if (!(await allowed("change-password", req.user.id, 5, 15)))
    return fail(res, 429, slowDown);
  const match = accountMatch(req.user);
  const user = await User.findOne(match).select("password");
  if (!user) return fail(res, 401, "Please sign in again.");
  if (!user.password) return fail(res, 400, "Use email recovery to set a password.");
  if (!(await user.comparePassword(currentPassword)))
    return fail(res, 403, "Current password is incorrect.");
  if (await user.comparePassword(newPassword))
    return fail(res, 400, "Choose a different password.");
  // Prevent two simultaneous changes from both succeeding.
  const password = await bcrypt.hash(newPassword, 12);
  const changed = await User.updateOne({ ...match, password: user.password }, {
    $set: { password }, $inc: { __v: 1 },
    $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 }
  });
  if (!changed.matchedCount) return fail(res, 409, "Account changed. Sign in again.");
  sessions.clear(res);
  sessions.forget(res);
  res.clearCookie(cookieName, cookieOptions);
  return res.json({ success: true });
});

module.exports = {
  getProfile, updateProfile, changePassword,
  logout, logoutAll, ipLimit,
  registerUser,
  loginUser,
  googleLogin,
  sendOtp,
  verifyOtp,
  getMe,
  forgotPassword: sendOtp,
  resetPassword,
};
