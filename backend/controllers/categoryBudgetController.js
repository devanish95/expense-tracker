const Limit = require("../models/CategoryBudget");
const categories = ["Food","Shopping","Transport","Bills","Entertainment","Other"];
const {Category} = require("./planner");

// Keep category limits independent of the existing monthly budget.
module.exports = async function categoryBudget(req, res) {
  res.set("Cache-Control", "private, no-store");
  const {month, category} = req.query;
  const invalid = message => res.status(400).json({success:false, message});
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    return invalid("Choose a valid month.");
  const scope = {user:req.user._id, month};
  try {
    if (req.method === "PUT" || req.method === "DELETE") {
      if (typeof category!=="string" || (!categories.includes(category) && !await Category.exists({user:scope.user,name:category}))) return invalid("Choose an expense category.");
      const key = {...scope, category};
      if (req.method === "PUT") {
        const paise = req.body?.paise;
        if (!Number.isSafeInteger(paise) || paise < 1 || paise > 99999999999)
          return invalid("Enter a limit between ₹0.01 and ₹99,99,99,999.99.");
        await Limit.updateOne(key, {$set:{paise}}, {upsert:true, runValidators:true});
      } else {
        await Limit.deleteOne(key);
      }
      return res.json({success:true, month, category});
    }
    const rows = await Limit.find(scope).select("category paise -_id").lean();
    return res.json({success:true, month, limits:rows});
  } catch (error) {
    console.error("Category budget operation failed", req.method, error.name);
    return res.status(500).json({success:false, message:"Could not access category budgets. Try again."});
  }
};
