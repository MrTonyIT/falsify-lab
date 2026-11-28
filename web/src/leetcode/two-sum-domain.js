// Validate a learner-supplied case in one pass, counting index pairs including duplicates.
export function twoSumExample(input) {
  const validInt = (n) => Number.isInteger(n) && Math.abs(n) <= 1000000000;
  if (
    !Array.isArray(input) ||
    input.length !== 2 ||
    !Array.isArray(input[0]) ||
    input[0].length < 2 ||
    input[0].length > 10000 ||
    !validInt(input[1]) ||
    !input[0].every(validInt)
  )
    throw new Error(
      "Use [nums, target] with 2–10,000 integers in the problem range.",
    );
  const [nums, target] = input;
  const indices = new Map();
  let expected;
  for (const [i, value] of nums.entries()) {
    const complement = target - value;
    if (indices.has(complement)) {
      const previous = indices.get(complement);
      if (expected || previous === null)
        throw new Error("The input must have exactly one valid pair.");
      expected = [previous, i];
    }
    indices.set(value, indices.has(value) ? null : i);
  }
  if (!expected) throw new Error("The input must have exactly one valid pair.");
  return { input, expected };
}

// Enumerate by length, then lexicographic array order, then ascending target.
// Keep only inputs with exactly one unordered pair of distinct indices.
export function* smallTwoSumCases() {
  for (const length of [2, 3]) {
    for (let encoded = 0; encoded < 5 ** length; encoded++) {
      let remaining = encoded;
      const nums = Array(length);
      for (let i = length - 1; i >= 0; i--) {
        nums[i] = (remaining % 5) - 2;
        remaining = Math.floor(remaining / 5);
      }
      const pairs = new Map();
      for (let i = 0; i < length; i++) {
        for (let j = i + 1; j < length; j++) {
          const sum = nums[i] + nums[j];
          pairs.set(sum, pairs.has(sum) ? null : [i, j]);
        }
      }
      for (let target = -4; target <= 4; target++) {
        const expected = pairs.get(target);
        if (expected) yield { input: [nums, target], expected };
      }
    }
  }
}
