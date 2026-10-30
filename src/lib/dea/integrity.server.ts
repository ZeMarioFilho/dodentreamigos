/** Database-enforced operation boundaries; callers must validate the admin first. */
type Client = any;

export async function assertNightMutable(client: Client, sessionId: string) {
  const { error } = await client.rpc("dea_assert_night_mutable", { p_session: sessionId });
  if (error) throw new Error(error.message);
}

export async function beginNightOperation(client: Client, sessionId: string, actor: string, operation: string) {
  const { data, error } = await client.rpc("dea_begin_night_operation", { p_session: sessionId, p_actor: actor, p_operation: operation });
  if (error) throw new Error(error.message);
  return String(data);
}

export async function finishNightOperation(client: Client, operationId: string, succeeded: boolean) {
  const { error } = await client.rpc("dea_finish_night_operation", { p_operation: operationId, p_succeeded: succeeded });
  if (error) throw new Error(error.message);
}

export async function sourceRevision(client: Client, sessionIds: string[]) {
  const { data, error } = await client.from("game_sessions").select("id, source_revision").in("id", sessionIds).order("id");
  if (error) throw new Error(error.message);
  return Object.fromEntries((data ?? []).map((row: any) => [row.id, Number(row.source_revision)])) as Record<string, number>;
}