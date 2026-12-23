// Describe one field's problem in plain words. A value of the wrong type gets our
// own message, because Mongoose's version is technical.
function describeProblem(problem) {
  return problem.name === 'CastError' ? `${problem.path} has an invalid value` : problem.message;
}

// Turn any error into a safe response. Every route's catch block calls this,
// so the caller never sees a raw error or a stack trace.
export function sendError(err, res) {
  // The data broke one of the model's rules
  if (err.name === 'ValidationError') {
    const problems = Object.values(err.errors ?? {}).map(describeProblem);
    return res.status(400).json({ error: problems.join(', ') || 'Invalid data' });
  }
  // A value couldn't be converted to the right type, like the id "banana"
  if (err.name === 'CastError') {
    const message = err.kind === 'ObjectId' ? 'Invalid ID format' : describeProblem(err);
    return res.status(400).json({ error: message });
  }
  // Anything else is our problem: log the details here, keep the reply vague
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
}
