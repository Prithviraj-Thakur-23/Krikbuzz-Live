const BUCKETS = ['0-5', '6-10', '11+'];

function predictionBucket(runs) {
  if (!Number.isFinite(runs) || runs < 0) throw new TypeError('Runs must be a non-negative number');
  return runs <= 5 ? BUCKETS[0] : runs <= 10 ? BUCKETS[1] : BUCKETS[2];
}

function predictionPoints(predicted, actual) {
  const predictedIndex = BUCKETS.indexOf(predicted);
  const actualIndex = BUCKETS.indexOf(actual);
  if (predictedIndex < 0 || actualIndex < 0) throw new TypeError('Unknown prediction bucket');
  return predictedIndex === actualIndex ? 10 : Math.abs(predictedIndex - actualIndex) === 1 ? 3 : 0;
}

module.exports = { predictionBucket, predictionPoints };

