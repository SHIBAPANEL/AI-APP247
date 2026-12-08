type UploadError = { message?: string | undefined; statusCode?: string | number | undefined; status?: number | undefined; error?: string | undefined };

// Never expose raw provider messages: they may include object paths or URLs.
export function documentUploadError(error: UploadError): string {
 const status = Number(error.statusCode ?? error.status);
 const message = `${error.message ?? ""} ${error.error ?? ""}`.toLowerCase();
 if (/bucket.*not found|bucket.*does not exist/.test(message)) return "Identity document storage has not been set up on this website. The administrator needs to create the private KYC document storage.";
 if (/row.level security|policy|permission|unauthorized/.test(message) || status === 403) return "Document upload permission was denied. Sign in again; if it continues, the administrator needs to check private KYC upload permissions.";
 if (status === 401 || /jwt|token|session/.test(message)) return "Your sign-in has expired. Sign in again before uploading your document.";
 if (status === 413 || /maximum.*size|too large|exceed.*size/.test(message)) return "This document exceeds the website's upload limit. Choose a smaller file, up to 10 MB.";
 if (status === 415 || /mime|content.type|file type/.test(message)) return "This file type is not accepted by document storage. Use a JPG, PNG or PDF.";
 if (/fetch|network|connection/.test(message)) return "The upload connection failed. Check your internet connection and try again.";
 return "Your document couldn't be uploaded. Please retry; if it continues, ask the administrator to check private KYC storage and upload permissions.";
}
// Deposit receipts use the private deposit-proofs storage; same safe mapping, receipt-specific guidance.
export function receiptUploadError(error: UploadError): string {
 const status = Number(error.statusCode ?? error.status);
 const message = `${error.message ?? ""} ${error.error ?? ""}`.toLowerCase();
 if (/bucket.*not found|bucket.*does not exist/.test(message)) return "Receipt storage has not been set up on this website. The administrator needs to create the private deposit-proofs storage.";
 if (/row.level security|policy|permission|unauthorized/.test(message) || status === 403) return "Receipt upload permission was denied. Sign in again; if it continues, the administrator needs to apply the latest deposit permissions.";
 if (status === 401 || /jwt|token|session/.test(message)) return "Your sign-in has expired. Sign in again before uploading your receipt.";
 if (status === 413 || /maximum.*size|too large|exceed.*size/.test(message)) return "This receipt exceeds the website's upload limit. Choose a smaller file, up to 10 MB.";
 if (status === 415 || /mime|content.type|file type/.test(message)) return "This file type is not accepted by receipt storage. Use a JPG, PNG or PDF.";
 if (/fetch|network|connection/.test(message)) return "The upload connection failed. Check your internet connection and try again.";
 return "Your receipt couldn't be uploaded. Please retry; if it continues, ask the administrator to check private deposit receipt storage and upload permissions.";
}
