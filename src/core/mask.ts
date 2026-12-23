export function validateTCKN(tc: string): boolean {
  if (!/^[1-9][0-9]{10}$/.test(tc)) return false;
  const digits = tc.split('').map(Number);
  
  const oddSum = digits[0]! + digits[2]! + digits[4]! + digits[6]! + digits[8]!;
  const evenSum = digits[1]! + digits[3]! + digits[5]! + digits[7]!;
  
  const d10 = ((oddSum * 7 - evenSum) % 10 + 10) % 10;
  if (d10 !== digits[9]!) return false;
  
  const sum10 = digits.slice(0, 10).reduce((a, b) => a + b, 0);
  if (sum10 % 10 !== digits[10]!) return false;
  
  return true;
}

export function validateIBAN(iban: string): boolean {
  const clean = iban.replace(/[\s\-]/g, "").toUpperCase();
  if (!/^TR[0-9]{24}$/.test(clean)) return false;
  
  const moved = clean.slice(4) + clean.slice(0, 4);
  let digits = "";
  for (let i = 0; i < moved.length; i++) {
    const code = moved.charCodeAt(i);
    if (code >= 65 && code <= 90) digits += (code - 55).toString();
    else digits += moved[i];
  }
  
  let remainder = 0;
  for (let i = 0; i < digits.length; i++) {
    remainder = (remainder * 10 + parseInt(digits[i]!, 10)) % 97;
  }
  return remainder === 1;
}

export function maskPII(text: string): { masked: string, found: { type: string, count: number }[] } {
  let masked = text;
  const counts: Record<string, number> = { TCKN: 0, IBAN: 0, TEL: 0, EMAIL: 0 };
  
  // TCKN
  masked = masked.replace(/\b([1-9][0-9]{10})\b/g, (match) => {
    if (validateTCKN(match)) {
      counts.TCKN!++;
      return "[TCKN]";
    }
    return match;
  });
  
  // IBAN
  masked = masked.replace(/\bTR(?:[\s\-]*\d){24}\b/gi, (match) => {
    if (validateIBAN(match)) {
      counts.IBAN!++;
      return "[IBAN]";
    }
    return match;
  });
  
  // TEL
  masked = masked.replace(/(?:\+90|0090|0)?[\s\-]*5[0-9]{2}[\s\-]*[0-9]{3}[\s\-]*[0-9]{2}[\s\-]*[0-9]{2}\b/g, (match) => {
    counts.TEL!++;
    return "[TEL]";
  });
  
  // EMAIL
  masked = masked.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (match) => {
    counts.EMAIL!++;
    return "[EMAIL]";
  });
  
  const found = Object.entries(counts)
    .filter(([_, count]) => count > 0)
    .map(([type, count]) => ({ type, count }));
    
  return { masked, found };
}
