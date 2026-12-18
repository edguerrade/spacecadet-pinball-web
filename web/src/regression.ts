/**
 * `?regression=N` makes the engine run the physics regression hook
 * (only present in SCP_TEST_HOOKS builds) instead of a normal game.
 */
export function regressionArgs(search: string): string[] | undefined {
  const value = new URLSearchParams(search).get('regression');
  if (value === null || !/^[1-9][0-9]*$/.test(value)) return undefined;
  return [`-regression=${value}`];
}
