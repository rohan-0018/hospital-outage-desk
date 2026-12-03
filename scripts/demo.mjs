import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

export async function openDemo(path) {
  const db = new PGlite(path);
  await db.exec(`
    create schema if not exists auth;
    create schema if not exists realtime;
    create table if not exists realtime.messages (extension text);
    alter table realtime.messages enable row level security;
    create or replace function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    create or replace function realtime.topic() returns text language sql stable as $$ select null::text $$;
    create or replace function realtime.send(jsonb,text,text,boolean) returns void language plpgsql as $$ begin end $$;
    do $$ begin
      if not exists(select 1 from pg_roles where rolname='authenticated') then
        create role authenticated; create role anon;
      end if;
    end $$;
    create table if not exists public.demo_migrations(name text primary key);
  `);
  const folder = new URL('../supabase/migrations/', import.meta.url);
  for (const name of (await readdir(folder)).filter(file => file.endsWith('.sql')).sort()) {
    await db.transaction(async tx => {
      const done = await tx.query('select 1 from demo_migrations where name=$1', [name]);
      if (done.rows.length) return;
      await tx.exec(await readFile(new URL(name, folder), 'utf8'));
      await tx.query('insert into demo_migrations values($1)', [name]);
    });
  }
  return db;
}

export async function asUser(db, user, run) {
  return db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
    return run(tx);
  });
}

const operations = {
  new_drill: [''],
  make_invite: ['$1,$2,$3', 'd', 'staff_role', 'place'],
  accept_invite: ['$1', 'token'],
  report_outage: ['$1,$2,$3,$4,$5,$6', 'd', 'title', 'service', 'category', 'place', 'note'],
  change_pair: ['$1,$2,$3,$4,$5,$6', 'd', 'item', 'expected', 'operation', 'note', 'assigned'],
};

export function demoMiddleware(database) {
  return async (req, res, next) => {
    if (req.url !== '/api/demo') return next();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization ?? '')?.[1];
    if (req.method !== 'POST' || !token) {
      res.statusCode = 403;
      return res.end(JSON.stringify({ error: 'Demo session required' }));
    }
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16000) throw new Error('Request too large');
      }
      const { operation, args } = JSON.parse(body);
      const hash = createHash('sha256').update(token).digest('hex').slice(0, 32);
      const user = hash.replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
      const result = await asUser(await database, user, async tx => {
        if (operation === 'snapshot') {
          const params = [args.drill];
          const member = (await tx.query('select * from members where drill_id=$1', params)).rows[0];
          if (!member) throw new Error('Drill access denied or expired');
          const pairs = (await tx.query('select * from pairs where drill_id=$1 order by service,id', params)).rows;
          const incidents = (await tx.query('select * from incidents where drill_id=$1', params)).rows;
          const events = (await tx.query('select * from events where drill_id=$1 order by revision desc', params)).rows;
          const people = (await tx.query('select * from drill_people($1)', params)).rows;
          return { member, pairs, incidents, events, people };
        }
        if (!Object.hasOwn(operations, operation)) throw new Error('Unknown operation');
        const [parameters, ...fields] = operations[operation];
        return (await tx.query(`select public.${operation}(${parameters}) as result`,
          fields.map(field => args[field] ?? null))).rows[0].result;
      });
      res.end(JSON.stringify({ result }));
    } catch (error) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: error.message }));
    }
  };
}
