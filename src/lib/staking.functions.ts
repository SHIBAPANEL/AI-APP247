import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { stakingSchema, reserveSchema, subscriptionSchema, stakingMessage, type StakingWorkspace } from "./staking";
export const getStakingWorkspace = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<StakingWorkspace> => {
 const { data, error } = await context.supabase.rpc("my_staking_workspace");
 const workspace: StakingWorkspace = { ready: !error, wallet: 0, eligible: false, trialClaimed: true, plans: [], positions: [], ...(error ? {} : data as Omit<StakingWorkspace,"ready">) };
 if (!workspace.ready || workspace.positions.length === 0) return workspace;
 const ids = workspace.positions.map(p => p.id);
 const [subscriptions, cycles] = await Promise.all([
  context.supabase.from("bot_subscription_periods").select("position_id,starts_at,ends_at").eq("user_id", context.userId).in("position_id", ids),
  context.supabase.from("staking_reward_cycles").select("position_id,cycle_end").eq("user_id", context.userId).in("position_id", ids),
 ]);
 if (subscriptions.error || cycles.error) return workspace;
 return { ...workspace, positions: workspace.positions.map(p => ({ ...p, progress: {
  periods: (subscriptions.data ?? []).filter(s => s.position_id === p.id).map(s => ({ startsAt: s.starts_at, endsAt: s.ends_at })),
  lastCreditedAt: (cycles.data ?? []).filter(c => c.position_id === p.id).map(c => c.cycle_end).sort((a,b) => Date.parse(b)-Date.parse(a))[0] ?? null,
 } })) };
});
export const stakingOptions = queryOptions({ queryKey:["staking-workspace"],queryFn:()=>getStakingWorkspace(),staleTime:0 });
export const activateBot = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>stakingSchema.parse(v)).handler(async({data,context})=>{
 const r=await context.supabase.rpc("activate_staking_bot",{_id:data.id,_slug:data.slug,_amount:data.amount,_mode:data.mode,_trial:data.trial});
 if(!r.error&&r.data==="activated"){try{await(await import("./email.server")).deliverQueuedEmails(10);}catch(error){console.error("[email] Stake confirmation deferred",error);}}
 return {ok:!r.error&&["activated","already_activated"].includes(r.data??""),message:stakingMessage(r.error?"unavailable":r.data??"")};
});
export const renewBot = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>subscriptionSchema.parse(v)).handler(async({data,context})=>{const r=await context.supabase.rpc("continue_bot_subscription",{_id:data.id});return {ok:!r.error&&(r.data==="renewed"||r.data==="extended"),message:stakingMessage(r.data??"")};});
export const releasePrincipal = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>subscriptionSchema.parse(v)).handler(async({data,context})=>{const r=await context.supabase.rpc("release_matured_principal",{_id:data.id});return {ok:!r.error&&r.data==="released",message:r.data==="released"?"Principal returned to your allocation wallet.":"Principal is not ready for release."};});
export const getReserve = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{const r=await context.supabase.rpc("admin_staking_workspace");if(r.error)throw new Error("Reward reserve is unavailable.");return r.data as {reserve:number;funding:{id:string;amount:number;reference:string;created_at:string}[];cycles:{id:string;amount:number;user_id:string;cycle_end:string}[]};});
export const reserveOptions=queryOptions({queryKey:["reward-reserve"],queryFn:()=>getReserve()});
export const fundReserve=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>reserveSchema.parse(v)).handler(async({data,context})=>{const r=await context.supabase.rpc("admin_fund_reward_reserve",{_amount:data.amount,_reference:data.reference,_confirmed:data.confirmed});return {ok:!r.error&&r.data==="funded",message:stakingMessage(r.data??"")};});
export const processRewards=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{const r=await context.supabase.rpc("admin_process_staking_rewards");if(r.error)throw new Error("Reward processing is unavailable.");return r.data as {processed:number;reserveBlocked:number};});
export const configureBot=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({slug:z.string(),name:z.string(),min:z.number().positive(),max:z.number().positive().max(2000000),days:z.number().int().min(1).max(3650),fee:z.number().min(0),rate:z.number().positive().max(.1),trial:z.number().int().min(0).max(30),enabled:z.boolean()}).strict().parse(v)).handler(async({data,context})=>{const r=await context.supabase.rpc("admin_configure_staking_bot",{_slug:data.slug,_name:data.name,_min:data.min,_max:data.max,_days:data.days,_fee:data.fee,_rate:data.rate,_trial:data.trial,_enabled:data.enabled});return {ok:!r.error&&r.data==="saved",message:r.data==="saved"?"Staking terms saved.":"Check the staking terms."};});