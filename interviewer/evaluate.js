function evaluate(t) {
  const history=[...t.rows,{q:t.q,a:t.a}]
  const rows=history.map((r,i)=>({...r,d:diagnose(t.c,history.slice(0,i),r.a)}))
  const before=suggest(t.c,rows,31)
  return {before,after:interviewScene(t.c,rows,before)}
}
