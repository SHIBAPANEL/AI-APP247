import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
export const Route=createFileRoute("/api/public/jobs/staking-rewards")({server:{handlers:{POST:async({request})=>{
 const failure=await authenticateCronRequest(request);if(failure)return failure;
 const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
 const result=await supabaseAdmin.rpc("process_staking_rewards");
 if(result.error)return Response.json({ok:false},{status:500});
 return Response.json({ok:true,...result.data as object});
}}}});