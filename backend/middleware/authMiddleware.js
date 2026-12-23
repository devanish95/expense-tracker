const sessions = require("./sessions");
const User = require("../models/User");

async function protect(req, res, next) {

  const deny = () => res.status(401).json({
    success: false,
    message: "Session expired. Please sign in again."
  });

  let claims;
  try {
    claims = sessions.read(req);
  } catch {
    return deny();
  }

  // Validate session version
  if (
    typeof claims.id !== "string" ||
    !Number.isInteger(claims.version)
  ) {
    return deny();
  }

  try {
    if (await sessions.revoked(claims.jti)) return deny();
    const user = await User.findById(
      claims.id
    ).select("_id name email __v");

    if (!user || (user.__v ?? 0) !== claims.version) {
      return deny();
    }

    req.user = user;

  } catch {
    return res.status(503).json({
      success: false,
      message: "Could not check your session. Please try again."
    });
  }

  return next();
}

module.exports = { protect };