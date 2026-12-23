const mongoose = require("mongoose");
const amount = {type:Number,required:true,min:0,max:99999999999,validate:Number.isSafeInteger};
const schema = new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
  name:{type:String,required:true,maxLength:40},
  scene:{type:String,enum:["Travel","Emergency","Laptop","Car","Bike","Other","Coast","Summit","Orbit"],required:true},
  due:String,
  target:{...amount,min:1}, saved:{...amount},
  revision:{type:Number,default:0}
},{timestamps:true});
const Goal = mongoose.model("SavingsGoal",schema);
const fields = "name scene due target saved revision";
module.exports = async (req,res) => {
  res.set("Cache-Control","private, no-store");
  const user = req.user._id;
  const fail = (status,message)=>res.status(status).json({success:false,message});
  try {
    if (req.method==="GET" || req.method==="HEAD") {
      const goals = await Goal.find({user}).sort({createdAt:1,_id:1}).select(fields).lean();
      return res.json({success:true,goals});
    }
    const {name,scene,due,target,saved,revision} = req.body || {};
    const key = {user,_id:req.params.id,revision};
    if (req.method!=="POST" && (!mongoose.isObjectIdOrHexString(key._id) ||
        !Number.isSafeInteger(revision) || revision<0)) return fail(400,"Invalid goal.");
    const conflict = ()=>fail(409,"Goal changed or removed. Refresh the page and try again.");
    if (req.method==="DELETE") {
      if (!(await Goal.deleteOne(key)).deletedCount) return conflict();
      return res.json({success:true});
    }
    if (typeof name!=="string" || !name.trim() || name.trim().length>40 ||
        !schema.path("scene").enumValues.includes(scene)) return fail(400,"Check the name and cover.");
    if (![target,saved].every(Number.isSafeInteger) || target<1 || target>amount.max ||
        saved<0 || saved>target) return fail(400,"Check the target and saved amount.");
    if(due!==undefined && (typeof due!=="string" || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(due))) return fail(400,"Choose a target month through 2099.");
    const values = {name:name.trim(),scene,due,target,saved};
    if (req.method==="POST") {
      const goal = await Goal.create({...values,user});
      return res.status(201).json({success:true,goal:{...values,_id:goal._id,revision:0}});
    }
    // Compare revisions to prevent overwriting a contribution made in another tab.
    const goal = await Goal.findOneAndUpdate(key,{$set:values,$inc:{revision:1}},
      {returnDocument:"after",runValidators:true}).select(fields).lean();
    if (!goal) return conflict();
    return res.json({success:true,goal});
  } catch (error) {
    console.error("Savings goals",error.name);
    return fail(500,"Could not save or load goals. Refresh to check the latest amounts.");
  }
};
