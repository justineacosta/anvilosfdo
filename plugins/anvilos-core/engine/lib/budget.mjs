// Resource governance (countable limits). Real token/cost metering is roadmap P4.
export function recordDispatch(state, { agent, task } = {}, _ctx) {
  const u = state.budget.used;
  u.agentDispatches = (u.agentDispatches || 0) + 1;
  u.byAgent ??= {};
  if (agent) u.byAgent[agent] = (u.byAgent[agent] || 0) + 1;
  if (task) { u.byTask ??= {}; u.byTask[task] = (u.byTask[task] || 0) + 1; }
  return state;
}

export function recordEstimate(state, { tokens, costUsd } = {}, _ctx) {
  const u = state.budget.used;
  if (Number.isFinite(tokens)) u.estimatedTokens = (u.estimatedTokens || 0) + tokens;
  if (Number.isFinite(costUsd)) u.estimatedCostUsd = Math.round(((u.estimatedCostUsd || 0) + costUsd) * 1e6) / 1e6;
  return state;
}

export function checkLimits(state) {
  const { limits, used } = state.budget;
  const reasons = [];
  if (Number.isFinite(limits.agentDispatches) && used.agentDispatches > limits.agentDispatches) reasons.push(`agent dispatches ${used.agentDispatches} > ${limits.agentDispatches}`);
  if (Number.isFinite(limits.estimatedTokens) && used.estimatedTokens > limits.estimatedTokens) reasons.push(`estimated tokens ${used.estimatedTokens} > ${limits.estimatedTokens}`);
  if (Number.isFinite(limits.estimatedCostUsd) && used.estimatedCostUsd > limits.estimatedCostUsd) reasons.push(`estimated cost $${used.estimatedCostUsd} > $${limits.estimatedCostUsd}`);
  for (const t of state.tasks) if (Number.isFinite(limits.retriesPerTask) && t.retries > limits.retriesPerTask) reasons.push(`task ${t.id} retries ${t.retries} > ${limits.retriesPerTask}`);
  return { breached: reasons.length > 0, reasons };
}

/** Pause the delivery for a budget breach and record the escalation as an issue. */
export function pauseForBudget(state, reasons, _ctx) {
  state.status = 'paused';
  state.issues.push(`Budget limit reached — delivery paused for human decision: ${reasons.join('; ')}`);
  state.nextActions = [`Escalate to the user: ${reasons.join('; ')}. Resume with \`delivery resume\` only after they decide (raise limits in .anvilos/config.json or reduce scope).`, ...state.nextActions.filter(a => !a.startsWith('Escalate to the user'))];
  return state;
}
