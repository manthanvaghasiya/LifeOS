const mongoose = require('mongoose');

/**
 * Standardized lock/mutation order across ALL multi-document transactions
 * to prevent circular deadlocks / excessive write conflicts:
 *   IdempotencyKey -> User -> Project -> KhataParty -> Ipo -> RecurringItem -> RecurringExecution -> Asset -> Transaction
 */

const isDuplicateKeyError = (err) =>
  Boolean(err && (err.code === 11000 || err.codeName === 'DuplicateKey'));

const isValidObjectId = (id) =>
  Boolean(id && mongoose.Types.ObjectId.isValid(String(id)) && String(new mongoose.Types.ObjectId(String(id))) === String(id));

const isTransactionUnsupportedError = (err) => {
  const msg = String(err?.message || '');
  return (
    err?.code === 20 ||
    /Transaction numbers are only allowed on a replica set member or mongos/i.test(msg)
  );
};

/**
 * Executes `fn(session)` inside a MongoDB multi-document ACID transaction.
 * Uses snapshot read concern + majority write concern on primary,
 * and retries automatically on TransientTransactionError / UnknownTransactionCommitResult.
 *
 * NOTE: Never perform external HTTP calls or slow CPU work inside `fn`.
 */
async function withTransaction(fn, { maxRetries = 3, maxCommitTimeMS = 10000 } = {}) {
  const session = await mongoose.startSession();
  try {
    for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
      try {
        let result;
        await session.withTransaction(
          async () => {
            result = await fn(session);
          },
          {
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            readPreference: 'primary',
            maxCommitTimeMS,
          }
        );
        return result;
      } catch (err) {
        if (isTransactionUnsupportedError(err)) {
          throw Object.assign(
            new Error('MongoDB replica set is required for ACID transactions.'),
            { status: 503, cause: err }
          );
        }
        const retryable =
          err?.hasErrorLabel?.('TransientTransactionError') ||
          err?.hasErrorLabel?.('UnknownTransactionCommitResult');
        if (!retryable || attempt === maxRetries) throw err;
        const backoffMs = 40 * attempt + Math.floor(Math.random() * 60);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
    throw new Error('Transaction failed after maximum retries.');
  } finally {
    await session.endSession();
  }
}

module.exports = {
  withTransaction,
  isDuplicateKeyError,
  isValidObjectId,
};
