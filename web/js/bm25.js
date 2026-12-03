export const K1 = 1.2;
export const B = 0.75;

export const idf = (total, containing) =>
  Math.log(1 + (total - containing + 0.5) / (containing + 0.5));

export const termScore = (frequency, length, average, inverse) =>
  (inverse * frequency * (K1 + 1)) / (frequency + K1 * (1 - B + (B * length) / average));
