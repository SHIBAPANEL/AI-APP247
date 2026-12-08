import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { deliverQueuedEmails } from "@/lib/email.server";

async function runEmailJob(request:Request) {
 const failure=await authenticateCronRequest(request);
 if(failure)return failure;
 try{
  const result=await deliverQueuedEmails(25,true);
  return Response.json({ok:true,...result});
 }catch(error){
  console.error("[email] Scheduled notification worker failed",error);
  return Response.json({ok:false,error:"Email notification processing failed."},{status:500});
 }
}

export const Route=createFileRoute("/api/public/jobs/email-notifications")({server:{handlers:{
 GET:async({request})=>runEmailJob(request),
 POST:async({request})=>runEmailJob(request)
}}});
