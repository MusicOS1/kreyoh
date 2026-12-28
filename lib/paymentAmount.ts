export const MIN_PAYMENT_KES=150;
export const MAX_PAYMENT_KES=20000;
export const PAYMENT_PRESETS=[150,300,500,1000,2500,5000,10000,20000] as const;
export function validPaymentAmount(value:unknown):value is number{
 return typeof value==="number"&&Number.isSafeInteger(value)&&value>=MIN_PAYMENT_KES&&value<=MAX_PAYMENT_KES;
}
