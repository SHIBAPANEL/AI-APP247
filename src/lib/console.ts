import { queryOptions } from "@tanstack/react-query";
import { getConsoleSnapshot } from "./console.functions";
import { getAdminSnapshot } from "./admin.functions";
import { getDepositWorkspace } from "./deposits.functions";

export const depositOptions = queryOptions({ queryKey: ["deposit-workspace"], queryFn: () => getDepositWorkspace(), staleTime: 0 });

export const consoleOptions = queryOptions({
  queryKey: ["member-console"],
  queryFn: () => getConsoleSnapshot(),
});

export const adminOptions = queryOptions({
  queryKey: ["admin-console"],
  queryFn: () => getAdminSnapshot(),
});
