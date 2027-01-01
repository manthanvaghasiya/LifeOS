/**
 * Exact monetary helpers using integer minor units (paise: 1 INR = 100 paise).
 * Eliminates IEEE-754 floating-point drift (e.g., 0.1 + 0.2 !== 0.3) in ledger math.
 */

const toPaise = (rupees) => {
  const n = Number(rupees);
  if (!Number.isFinite(n)) {
    throw new TypeError(`Invalid monetary amount: ${rupees}`);
  }
  const paise = Math.round((n + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError(`Monetary amount exceeds safe integer range: ${rupees}`);
  }
  return paise;
};

const fromPaise = (paise) => {
  if (!Number.isSafeInteger(paise)) {
    throw new TypeError(`Invalid integer paise value: ${paise}`);
  }
  return Number((paise / 100).toFixed(2));
};

const paiseValidator = {
  validator: (v) => v === null || v === undefined || Number.isSafeInteger(v),
  message: (props) => `${props.path} must be an exact integer in paise (got ${props.value})`,
};

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const round4 = (n) => Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;

module.exports = {
  toPaise,
  fromPaise,
  paiseValidator,
  round2,
  round4,
};
