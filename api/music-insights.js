const { neon } = require('@neondatabase/serverless');
const { createHash, timingSafeEqual } = require('node:crypto');

// The reader secret lives only in the private dashboard's server environment.
const readerHash = Buffer.from('079056c6d85c7c2831ec888d0dc84ede903c7c5e006569fb3426e31b98d5435b','hex');
const origins = new Set(['https://www.tr82hy.com','https://tr82hy.com']);
const sources = new Set(["instagram","tiktok","youtube","facebook","google","bing","duckduckgo","linktree","spotify","applemusic","soundcloud","tidal","reddit","threads","x","discord","email","direct","other","internal","snapchat","pinterest","yahoo","bandcamp","chatgpt"]);
const links = new Set(["6840202867","6827790784","6827785623","6823019328","6821903026","6824041052","6817236720","6821511898","6819221490","6819503642","6816244667","6814095307","6815330847","6811623995","6812703566","6808416912","6807631468","6803200453","6798507945","6799305268","6797445701","6794557918","6794184485","6793409409","6792346724","6794123473","6792330308","6772626490","6772484788","6772452681","6772560820","6773766646","6771600721","6771599518","6770714650"].map(id=>'album_'+id+'_apple_music'));
for (const name of ['album_6840202867_spotify','album_6840202867_soundcloud',
                    'thurty_video_apple_music','thurty_video_tidal']) links.add(name);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let setup;
function authorized(header){
  const match = /^Bearer ([0-9a-f]{64})$/.exec(header || '');
  return !!match && timingSafeEqual(createHash('sha256').update(match[1]).digest(),readerHash);
}
async function initialize(sql){
  if(!setup)setup=sql.transaction([
    sql`SELECT pg_advisory_xact_lock(824203)`,
    sql`CREATE TABLE IF NOT EXISTS tr82hy_report_views (
      view_id uuid PRIMARY KEY, day date NOT NULL, source varchar(24) NOT NULL,
      campaign varchar(16) NOT NULL, variant varchar(16) NOT NULL)`,
    sql`CREATE INDEX IF NOT EXISTS tr82hy_report_views_day ON tr82hy_report_views(day)`,
    sql`CREATE TABLE IF NOT EXISTS tr82hy_music_totals (
      day date NOT NULL, source varchar(24) NOT NULL, campaign varchar(16) NOT NULL,
      variant varchar(16) NOT NULL, link varchar(60) NOT NULL, clicks bigint NOT NULL,
      PRIMARY KEY(day,source,campaign,variant,link))`
  ]).catch(err=>{setup=undefined;throw err});
  return setup;
}
async function report(sql){
  const [traffic,referrals,music] = await sql.transaction([
    sql`SELECT d.day::text AS date, count(*)::int AS views,
        count(DISTINCT v.browser_hash)::int AS visitors, count(v.browser_hash)::int AS identified
      FROM tr82hy_report_views d LEFT JOIN tr82hy_site_views v USING (view_id)
      WHERE d.day >= (now() AT TIME ZONE 'UTC')::date - 729 GROUP BY d.day ORDER BY d.day`,
    sql`SELECT day::text AS date, source, campaign, variant, count(*)::int AS views
      FROM tr82hy_report_views WHERE day >= (now() AT TIME ZONE 'UTC')::date - 729
      GROUP BY day, source, campaign, variant ORDER BY day`,
    sql`SELECT day::text AS date, source, campaign, variant, link, clicks::int AS clicks
      FROM tr82hy_music_totals WHERE day >= (now() AT TIME ZONE 'UTC')::date - 729 ORDER BY day`
  ], {isolationLevel:'RepeatableRead',readOnly:true});
  return {traffic,referrals,music,checked:new Date().toISOString()};
}
module.exports = async function insights(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex');
  res.setHeader('X-Content-Type-Options','nosniff');
  const read=req.method==='GET';
  let view, event, source,campaign,variant;
  if(read){
    if(!authorized(req.headers.authorization))return res.status(401).end();
  }else if(req.method==='POST'){
    if(!origins.has(req.headers.origin))return res.status(403).end();
    if(req.headers.dnt==='1'||req.headers['sec-gpc']==='1')return res.status(204).end();
    if(typeof req.body!=='string'||req.body.length>230)return res.status(400).end();
    const f=new URLSearchParams(req.body);
    view=f.get('view');event=f.get('event');source=f.get('source');
    campaign=f.get('campaign')||'';variant=f.get('content')||'';
    if(!sources.has(source)||!['','thurty','cheffrott'].includes(campaign)||
       !['','hook','performance','studio'].includes(variant)||
       (view===null)===(event===null)||(view!==null&&!uuid.test(view))||
       (event!==null&&!links.has(event)))return res.status(400).end();
  }else{res.setHeader('Allow','GET, POST');return res.status(405).end()}
  try{
    const sql=neon(process.env.DATABASE_URL);
    await initialize(sql);
    if(read)return res.status(200).json(await report(sql));
    // Reuse the existing per-page UUID to count distinct browsers in SQL only.
    // Click tallies carry no visitor, device, IP, raw referrer or URL.
    if(view){
      await sql`INSERT INTO tr82hy_report_views (view_id,day,source,campaign,variant)
        VALUES (${view},(now() AT TIME ZONE 'UTC')::date,${source},${campaign},${variant})
        ON CONFLICT (view_id) DO NOTHING`;
    }else{
      await sql`INSERT INTO tr82hy_music_totals (day,source,campaign,variant,link,clicks)
        VALUES ((now() AT TIME ZONE 'UTC')::date,${source},${campaign},${variant},${event},1)
        ON CONFLICT(day,source,campaign,variant,link)
        DO UPDATE SET clicks=tr82hy_music_totals.clicks+1`;
    }
    return res.status(204).end();
  }catch{return res.status(503).json({error:'Report service temporarily unavailable'})}
};
