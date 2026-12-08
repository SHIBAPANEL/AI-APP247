-- Data setup, not a schema migration. Run AFTER 0008_manual_deposits.sql.
-- Reruns do not overwrite an admin's saved wallet changes.
INSERT INTO public.deposit_wallets(network,asset,address,enabled,instructions) VALUES
 ('BEP20','USDT','0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE',true,'Send USDT using BNB Smart Chain (BEP20) only.'),
 ('ERC20','USDT','0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE',true,'Send USDT using Ethereum (ERC20) only.'),
 ('TRC20','USDT','TXKDbYRN7a7QKVwY8xYWwf8vwysBUwUjtr',true,'Send USDT using TRON (TRC20) only.'),
 ('SOL','USDT','ANoRy1AJwfMVyHGZKhferReyZeu7PRE1KcYq74je2jb7',true,'Send USDT using Solana only. Do not send native SOL.')
ON CONFLICT(network) DO NOTHING;