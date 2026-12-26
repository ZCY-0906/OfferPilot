// Scene rules are deliberately grounded in the latest answer. Role and JD
// can narrow a rule, but cannot establish that an activity took place.
function interviewScene(c, rows, previous = null) {
  const {a = '', d = {}} = rows.at(-1) || {}
  const role = c.role || ''
  const proposal = (label, q, why) => ({label, q, why, origin:'本地'})
  const fallback = () => proposal('判断依据', '你会拿出哪条原始记录来支持刚才的判断？', '缺少适用场景的直接证据，先核对依据。')
  const termOnly = a.replace(/不确定(?:性|表述|措辞|语气|用语|表达|样本|标签)|(?:语气|措辞|表述)不确定/g, '')
  if (!a || c.kind === 'HR 面' || d.conflict || (d.team && !d.who) ||
      (d.uncertain && /记不清|没印象|不好说|忘了|不确定|不记得|没记住|忘记|待核实|没[有做]过|记不得/.test(termOnly))) return previous

  const transcript = /转写|转录|语音识别/.test(a) && /摘要|纪要/.test(a)
  const signup = /报名/.test(a) && /订单/.test(a)
  function select() {
    if (/AI|模型/i.test(role)) {
      if (/语气不确定|措辞不确定|表述不确定/.test(a)) {
        return proposal('标注边界','什么样的表达会被你标为语气不确定？','描述对象是句子，核对标注标准。')
      }
      if (/合同|条款|协议/.test(a) && /过期|失效|旧版|版本/.test(a)) {
        return proposal('版本追溯','你会怎样核对被引用条款在当时是否有效？','先确认版本与生效时间，避免假设错误发生在哪个环节。')
      }
      if (/换货/.test(a) && /退款/.test(a) && /分到|误分|归类|识别|分类|标签/.test(a)) {
        return proposal('分类边界','你会用什么例子检验模型能否区分换货和退款请求？','回答给出了两类意图，追问区分依据。')
      }
      if (transcript && /错误|偏差|不一致|有误/.test(a)) {
        return proposal('错误归因','你会如何区分原始转写错误和摘要改写带来的偏差？','原话同时包含转写和摘要，可以分环节定位。')
      }
    }
    if (/数据|分析/.test(role)) {
      if (/签收/.test(a) && /包裹|运单|快递/.test(a)) {
        return proposal('签收口径','如果同一运单有多条签收记录，你会依据什么决定保留哪一条？','追问重复记录的处理，保留物流场景。')
      }
      const reload = /刷新|重载|重新加载/.test(a)
      const duplicate = /重复(?:上报|埋点|发送)|(?:发|报|触发|发送|上报)了?(?:两|2)(?:次|遍)/.test(a)
      const checked = /(?:查|看|核对|比对|检查|核查)(?:了|过)订单(?:号|编号)|(?:按|用)订单(?:号|编号).{0,7}(?:核对|比对|查|检查)/.test(a)
      const pending = /(?:未|没有|没|无法|不曾|未能)(?:来得及)?(?:按|用)?(?:查|看|核对|比对|检查|核查)?(?:了|过)?订单(?:号|编号)|(?:打算|计划|准备|将要|需要).{0,8}订单(?:号|编号)/.test(a)
      const resolved = /已(?:经)?(?:确认|排除|验证|证实)|并非|不可能|不是|排除了|确认了|证实了/.test(a)
      if (reload && duplicate && checked && !pending && !resolved && /可能|怀疑|猜测|疑似|或许|推测/.test(a)) {
        return proposal('假设验证','除了订单号，还需要什么证据验证页面刷新是否导致了重复上报？','已核对订单标识，仍需验证重复上报的原因。')
      }
      if (previous?.label === '假设验证' && (pending || resolved)) return fallback()
    }
    if (/用户研究|用研/.test(role) && /样本|补招/.test(a) && /补齐|补足|补全|完成补招/.test(a)) {
      return proposal('样本覆盖','你依据什么判断补招后的样本已覆盖原先的缺口？','候选人已说明补招完成，改问覆盖标准。')
    }
    return previous
  }
  let out = select()
  if (!out) return null
  // Check the generated question, not the quoted part of a candidate's answer.
  const text = out.q.replace(/「[^」]*」/g, '')
  if ((/原始转写|摘要改写/.test(text) && !transcript) ||
      (/报名用户数/.test(text) && !signup) ||
      (/看板数字/.test(text) && !/看板/.test(a)) ||
      (/新文案/.test(text) && !/文案/.test(a)) ||
      (/访客跨天报名/.test(text) && !/报名/.test(a))) {
    if (/转化率/.test(a) && /付款/.test(a)) {
      out = proposal('转化窗口','如果用户跨天付款，当前统计窗口会怎样影响转化率？','沿用原话中的付款行为。')
    } else {
      out = fallback()
    }
  }
  if (rows.some(r => r.q === out.q)) {
    const next = fallback()
    if (!rows.some(r => r.q === next.q)) return next
    return previous ? proposal('复盘','回看这段经历，你最想重新验证哪一个判断？','前面已问过依据，改问复盘。') : null
  }
  return out
}
