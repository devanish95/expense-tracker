const mongoose=require("mongoose");
const Tx=require("../models/Transaction");
const {createHash}=require("node:crypto");
const owner={type:mongoose.Schema.Types.ObjectId,index:true,required:true};
const catSchema=new mongoose.Schema({user:owner,name:String,key:String,icon:String,color:String});
catSchema.index({user:1,key:1},{unique:true});
const Category=mongoose.model("PersonalCategory",catSchema);
const Rule=mongoose.model("MonthlyRule",new mongoose.Schema({
  user:owner,type:String,category:String,description:String,amount:Number,day:Number,next:String
}));
const defaults=["Food","Shopping","Transport","Bills","Entertainment","Other"];
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const isDay=s=>typeof s==="string" && /^20\d\d-\d\d-\d\d$/.test(s) && isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
function advance(date,day){
  const [y,m]=date.split("-").map(Number);
  return new Date(Date.UTC(y,m,Math.min(day,new Date(Date.UTC(y,m+1,0)).getUTCDate()))).toISOString().slice(0,10);
}
// The same occurrence always has the same id, including concurrent tabs and retries.
async function processDue(user){
  const until=today();
  let posted=0;
  for(const r of await Rule.find({user,next:{$lte:until}}).lean()){
    let date=r.next;
    while(date<=until){
      const key={user,_id:r._id,next:date};
      if(!await Rule.exists(key))break;
      const _id=new mongoose.Types.ObjectId(createHash("sha256").update(r._id+":"+date).digest("hex").slice(0,24));
      const {category,description,type,amount}=r;
      await Tx.updateOne({_id,user},{$setOnInsert:{category,description,type,amount,date:new Date(date),createdAt:new Date(),updatedAt:new Date()}},
        {upsert:true,runValidators:true,timestamps:false});
      const next=advance(date,r.day);
      if(!(await Rule.updateOne(key,{$set:{next}})).modifiedCount)break;
      posted++; date=next;
    }
  }
  return posted;
}
async function handler(req,res){
  const user=req.user._id, body=req.body||{};
  const bad=message=>res.status(400).json({success:false,message});
  try{
    if(req.method==="DELETE"){
      if(!mongoose.isObjectIdOrHexString(req.params.id))return bad("Invalid schedule.");
      await Rule.deleteOne({_id:req.params.id,user});
    }else if(req.method==="POST" && req.path==="/category"){
      const {name,icon,color}=body;
      if(typeof name!=="string" || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} &-]{0,23}$/u.test(name)
        || !["Heart","Book","Home","Gift","Work"].includes(icon) || typeof color!=="string" || !/^#[a-f0-9]{6}$/i.test(color))
        return bad("Check the category name, icon and colour.");
      const key=name.toLowerCase();
      if([...defaults,"all","salary","freelance","constructor","prototype"].some(x=>x.toLowerCase()===key) ||
        await Category.exists({user,key}))return bad("Choose a different category name.");
      await Category.create({user,key,name,icon,color});
    }else if(req.method==="POST" && req.path==="/schedule"){
      const {description,category,type,paise,start}=body;
      if(!Number.isSafeInteger(paise)||paise<1||paise>99999999999||!isDay(start)||start<today()
        ||typeof description!=="string"||!description.trim()||description.length>100||typeof category!=="string"
        ||!["expense","income"].includes(type))return bad("Check amount, description and start date (today or later, IST).");
      if(type==="income"?!["Salary","Freelance","Other"].includes(category):
        !defaults.includes(category)&&!await Category.exists({user,name:category}))return bad("Choose a valid category.");
      await Rule.create({user,description:description.trim(),category,type,amount:paise/100,next:start,day:Number(start.slice(-2))});
    }
    const posted=req.method==="POST"&&["/sync","/schedule"].includes(req.path)?await processDue(user):0;
    const categories=await Category.find({user}).select("name color icon").lean();
    const rules=await Rule.find({user}).sort({next:1}).select("-user -__v").lean();
    res.json({success:true,categories,rules,posted});
  } catch (err) {
    // The response middleware logs this once with the request ID and status.
    const types = ["MongoServerError", "MongoNetworkError", "MongoServerSelectionError",
      "MongooseServerSelectionError", "CastError", "ValidationError", "TypeError"];
    res.locals.plannerFailure = {
      operation: "planner",
      errorType: types.includes(err?.name) ? err.name : "Error"
    };
    res.status(500).json({success:false,message:"Refresh to check the latest planner changes."});
  }
}
const router=require("express").Router();
router.post("/sync",handler).post("/category",handler).post("/schedule",handler).delete("/schedule/:id",handler);
module.exports={router,Category,Rule,advance};
