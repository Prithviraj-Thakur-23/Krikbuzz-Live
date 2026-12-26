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

function scoreCompletedOver(db, innings, over, runs) {
  const actual = predictionBucket(runs);
  db.exec('BEGIN IMMEDIATE');
  try {
    const predictions = db.prepare('SELECT id,bucket FROM predictions WHERE innings=? AND over_no=?').all(innings, over);
    const update = db.prepare('UPDATE predictions SET points=? WHERE id=?');
    for (const prediction of predictions) update.run(predictionPoints(prediction.bucket, actual), prediction.id);
    db.exec('COMMIT');
    return predictions.length;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { predictionBucket, predictionPoints, scoreCompletedOver };

