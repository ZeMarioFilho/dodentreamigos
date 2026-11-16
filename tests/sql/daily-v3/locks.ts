import type { Client } from 'pg';

/** Deadline limits observation; pg_blocking_pids, not elapsed time, proves blocking. */
export async function observeBlocking(observer: Client, waiter: number, blocker: number) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const { rows } = await observer.query(`SELECT a.pid,a.wait_event_type,a.wait_event,pg_blocking_pids(a.pid) blockers,
      (SELECT jsonb_agg(jsonb_build_object('locktype',l.locktype,'mode',l.mode,'granted',l.granted,'relation',l.relation::regclass::text,'transactionid',l.transactionid)) FROM pg_locks l WHERE l.pid=a.pid) locks
      FROM pg_stat_activity a WHERE a.pid=$1`, [waiter]);
    const observed = rows[0];
    if (observed?.wait_event_type === 'Lock' && observed.blockers.includes(blocker)) return observed;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error(`No observed PostgreSQL blocking edge ${waiter} -> ${blocker}`);
}