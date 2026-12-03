// Port of indexer/porter.py (original Porter algorithm). Keep the two in step;
// indexer/tests/test_parity.py checks them over the whole corpus.

function isConsonant(word, i) {
  const ch = word[i];
  if ("aeiou".includes(ch)) return false;
  if (ch === "y") return i === 0 || !isConsonant(word, i - 1);
  return true;
}

function measure(stem) {
  let count = 0;
  let previousVowel = false;
  for (let i = 0; i < stem.length; i++) {
    const consonant = isConsonant(stem, i);
    if (consonant && previousVowel) count++;
    previousVowel = !consonant;
  }
  return count;
}

function hasVowel(stem) {
  for (let i = 0; i < stem.length; i++) if (!isConsonant(stem, i)) return true;
  return false;
}

function doubleConsonant(word) {
  const n = word.length;
  return n >= 2 && word[n - 1] === word[n - 2] && isConsonant(word, n - 1);
}

function cvc(word) {
  const n = word.length;
  return n >= 3 && isConsonant(word, n - 3) && !isConsonant(word, n - 2) &&
    isConsonant(word, n - 1) && !"wxy".includes(word[n - 1]);
}

function replace(word, rules) {
  for (const [suffix, replacement] of rules) {
    if (word.endsWith(suffix)) {
      const stem = word.slice(0, -suffix.length);
      return measure(stem) > 0 ? stem + replacement : word;
    }
  }
  return word;
}

const STEP2 = [
  ["ational", "ate"], ["tional", "tion"], ["enci", "ence"], ["anci", "ance"],
  ["izer", "ize"], ["abli", "able"], ["alli", "al"], ["entli", "ent"],
  ["eli", "e"], ["ousli", "ous"], ["ization", "ize"], ["ation", "ate"],
  ["ator", "ate"], ["alism", "al"], ["iveness", "ive"], ["fulness", "ful"],
  ["ousness", "ous"], ["aliti", "al"], ["iviti", "ive"], ["biliti", "ble"],
];

const STEP3 = [
  ["icate", "ic"], ["ative", ""], ["alize", "al"], ["iciti", "ic"],
  ["ical", "ic"], ["ful", ""], ["ness", ""],
];

const STEP4 = [
  "al", "ance", "ence", "er", "ic", "able", "ible", "ant", "ement", "ment",
  "ent", "ion", "ou", "ism", "ate", "iti", "ous", "ive", "ize",
];

export function stem(input) {
  let word = input;
  if (word.length <= 2) return word;

  if (word.endsWith("sses") || word.endsWith("ies")) word = word.slice(0, -2);
  else if (word.endsWith("s") && !word.endsWith("ss")) word = word.slice(0, -1);

  if (word.endsWith("eed")) {
    if (measure(word.slice(0, -3)) > 0) word = word.slice(0, -1);
  } else {
    let cut = null;
    if (word.endsWith("ed") && hasVowel(word.slice(0, -2))) cut = word.slice(0, -2);
    else if (word.endsWith("ing") && hasVowel(word.slice(0, -3))) cut = word.slice(0, -3);
    if (cut !== null) {
      word = cut;
      if (word.endsWith("at") || word.endsWith("bl") || word.endsWith("iz")) word += "e";
      else if (doubleConsonant(word) && !"lsz".includes(word[word.length - 1])) word = word.slice(0, -1);
      else if (measure(word) === 1 && cvc(word)) word += "e";
    }
  }

  if (word.endsWith("y") && hasVowel(word.slice(0, -1))) word = word.slice(0, -1) + "i";

  word = replace(word, STEP2);
  word = replace(word, STEP3);

  for (const suffix of STEP4) {
    if (word.endsWith(suffix)) {
      const candidate = word.slice(0, -suffix.length);
      if (measure(candidate) > 1 &&
          (suffix !== "ion" || candidate.endsWith("s") || candidate.endsWith("t"))) {
        word = candidate;
      }
      break;
    }
  }

  if (word.endsWith("e")) {
    const candidate = word.slice(0, -1);
    const m = measure(candidate);
    if (m > 1 || (m === 1 && !cvc(candidate))) word = candidate;
  }

  if (word.endsWith("ll") && measure(word) > 1) word = word.slice(0, -1);

  return word;
}
