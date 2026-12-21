export const schema = `CREATE TABLE IF NOT EXISTS scores (
 tag TEXT PRIMARY KEY, owner TEXT NOT NULL, name INTEGER NOT NULL, score INTEGER NOT NULL, updated INTEGER NOT NULL
); CREATE INDEX IF NOT EXISTS best ON scores(score DESC,tag);`
export const submit = `INSERT INTO scores(tag,owner,name,score,updated) VALUES(?,?,?,?,?)
 ON CONFLICT(tag) DO UPDATE SET score=MAX(scores.score,excluded.score),updated=excluded.updated
 WHERE scores.owner=excluded.owner AND scores.name=excluded.name RETURNING score`
export const remove = 'DELETE FROM scores WHERE tag=? AND owner=?'
export const top =
  'SELECT tag,name,score,RANK() OVER (ORDER BY score DESC) AS rank FROM scores ORDER BY score DESC,tag LIMIT 30'
export const mine =
  'SELECT tag,name,score,1+(SELECT COUNT(*) FROM scores WHERE score>s.score) AS rank FROM scores s WHERE tag=?'
