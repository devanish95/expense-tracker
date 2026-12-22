const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function protect(req, res, next) {

  const deny = () => res.status(401).json({
    success: false,
    message: "Session expired. Please sign in again."
  });

  const match = /^Bearer\s+(\S+)$/i.exec(
    req.headers.authorization || ""
  );

  if (!match) return deny();

  let claims;

  try {
    claims = jwt.verify(
      match[1],
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"]
      }
    );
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