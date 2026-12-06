const corsHeaders = origin => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin'
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '';
    if (!allowed || origin !== allowed) return new Response('Origin not allowed', { status: 403 });
    const headers = corsHeaders(allowed);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const path = new URL(request.url).pathname;
    if (path === '/health' && request.method === 'GET') {
      const auth = request.headers.get('Authorization') || '';
      if (!env.APP_TOKEN || auth !== `Bearer ${env.APP_TOKEN}`) return Response.json({ error: '访问码不正确' }, { status: 401, headers });
      return Response.json({ configured: Boolean(env.DEEPSEEK_API_KEY), provider: 'DeepSeek', model: 'deepseek-flash' }, { headers });
    }
    if (path === '/sync' && (request.method === 'GET' || request.method === 'PUT' || request.method === 'DELETE')) {
      if (!env.KEBAN_SYNC) return Response.json({ error: '云同步 KV 尚未配置' }, { status: 503, headers });
      const bearer = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      if (!/^[a-f0-9]{64}$/i.test(bearer)) return Response.json({ error: '同步密钥无效' }, { status: 401, headers });
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bearer)));
      const key = 'notes:' + [...digest].map(x => x.toString(16).padStart(2, '0')).join('');
      if (request.method === 'DELETE') {
        await env.KEBAN_SYNC.delete(key);
        return Response.json({ ok: true }, { headers });
      }
      if (request.method === 'GET') {
        const saved = await env.KEBAN_SYNC.get(key, 'json');
        return saved ? Response.json(saved, { headers }) : Response.json({ error: '尚无云端备份' }, { status: 404, headers });
      }
      if (Number(request.headers.get('Content-Length') || 0) > 12000000) return Response.json({ error: '备份文件过大' }, { status: 413, headers });
      let backup;
      try { backup = await request.json(); } catch { return Response.json({ error: '备份格式不正确' }, { status: 400, headers }); }
      if (typeof backup.iv !== 'string' || typeof backup.ciphertext !== 'string' || backup.ciphertext.length > 11000000) {
        return Response.json({ error: '加密备份格式不正确或过大' }, { status: 400, headers });
      }
      await env.KEBAN_SYNC.put(key, JSON.stringify({ iv: backup.iv, ciphertext: backup.ciphertext, updated_at: new Date().toISOString() }));
      return Response.json({ ok: true }, { headers });
    }
    if (path === '/summarize-file' && request.method === 'POST') {
      if (!env.DEEPSEEK_API_KEY || !env.APP_TOKEN) return Response.json({ error: '服务尚未完成配置' }, { status: 503, headers });
      if ((request.headers.get('Authorization') || '') !== `Bearer ${env.APP_TOKEN}`) return Response.json({ error: '访问码不正确' }, { status: 401, headers });
      if (Number(request.headers.get('Content-Length') || 0) > 20000000) return Response.json({ error: '文件过大，请控制在 20 MB 以内' }, { status: 413, headers });
      let form;
      try { form = await request.formData(); } catch { return Response.json({ error: '文件上传格式不正确' }, { status: 400, headers }); }
      const file = form.get('file');
      if (!file || typeof file.arrayBuffer !== 'function' || !file.name) return Response.json({ error: '没有收到文件' }, { status: 400, headers });
      if (file.size > 20000000) return Response.json({ error: '文件过大，请控制在 20 MB 以内' }, { status: 413, headers });
      const parsedForm = new FormData();
      parsedForm.append('purpose', 'rich_layout_recognition');
      parsedForm.append('expires_after[anchor]', 'created_at');
      parsedForm.append('expires_after[seconds]', '3600');
      parsedForm.append('file', file, file.name);
      let parsedResponse;
      try {
        parsedResponse = await fetch('https://api.deepseek.com/files', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${env.DEEPSEEK_API_KEY}` },
          body: parsedForm
        });
      } catch { return Response.json({ error: '连接 DeepSeek 文件解析服务失败' }, { status: 502, headers }); }
      if (!parsedResponse.ok) return Response.json({ error: `文档解析失败（${parsedResponse.status}），请检查文件格式或稍后重试` }, { status: 502, headers });
      const fileInfo = await parsedResponse.json();
      if (!fileInfo.id) return Response.json({ error: 'DeepSeek 没有返回文档编号' }, { status: 502, headers });
      const title = String(form.get('title') || file.name).slice(0, 100);
      const course = String(form.get('course') || '未指定').slice(0, 80);
      const instruction = `根据附件中的课程材料，生成简体中文学习资料。只使用文件中支持的信息；不确定之处请在摘要中标注“建议核对原课件”。输出严格 JSON：{"summary":"不超过180字的摘要","key_points":["3至6条重点"],"flashcards":[{"question":"清晰的回忆问题","answer":"简洁准确的答案"}],"quiz":[{"question":"单选题题干","options":["A","B","C","D"],"answer_index":0,"explanation":"简短解析"}]}. 记忆卡 3 至 8 张，测验 2 至 4 题，选项 4 个，answer_index 为 0 至 3 的整数。课程：${course}；笔记标题：${title}。`;
      let completion;
      try {
        completion = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${env.DEEPSEEK_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'deepseek-flash',
            messages: [{ role: 'system', content: '你负责把课程文件转成可靠的复习材料。严格输出 JSON，不要使用 Markdown 代码围栏。' }, { role: 'user', content: [{ type: 'file', file_id: fileInfo.id }, { type: 'text', text: instruction }] }],
            response_format: { type: 'json_object' },
            thinking: { type: 'disabled' },
            temperature: 0.2,
            max_tokens: 3500
          })
        });
      } catch { return Response.json({ error: '连接 DeepSeek 模型失败，请稍后重试' }, { status: 502, headers }); }
      if (!completion.ok) return Response.json({ error: `DeepSeek 生成失败（${completion.status}）` }, { status: 502, headers });
      try {
        const output = JSON.parse((await completion.json()).choices?.[0]?.message?.content || '');
        if (!Array.isArray(output.flashcards) || !output.flashcards.length) throw new Error('empty');
        output.key_points = Array.isArray(output.key_points) ? output.key_points.slice(0, 8) : [];
        output.flashcards = output.flashcards.slice(0, 12);
        output.quiz = (Array.isArray(output.quiz) ? output.quiz : []).slice(0, 6).map(q => ({ question: String(q.question || ''), options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [], answer_index: Math.max(0, Math.min(3, Number(q.answer_index) || 0)), explanation: String(q.explanation || '') }));
        return Response.json(output, { headers });
      } catch { return Response.json({ error: '模型返回格式不完整，请重试或缩短文件' }, { status: 502, headers }); }
    }
    if (path !== '/summarize' || request.method !== 'POST') {
      return Response.json({ error: 'Not found' }, { status: 404, headers });
    }
    if (!env.DEEPSEEK_API_KEY || !env.APP_TOKEN) return Response.json({ error: '服务尚未完成配置' }, { status: 503, headers });
    const auth = request.headers.get('Authorization') || '';
    if (auth !== `Bearer ${env.APP_TOKEN}`) return Response.json({ error: '访问码不正确' }, { status: 401, headers });
    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > 40000) return Response.json({ error: '笔记太长，请分段整理（最多约 4 万字节）' }, { status: 413, headers });
    let input;
    try { input = await request.json(); } catch { return Response.json({ error: '请求格式不正确' }, { status: 400, headers }); }
    const text = String(input.text || '').trim();
    if (!text || new TextEncoder().encode(text).byteLength > 40000) return Response.json({ error: '笔记内容为空或过长，请分段整理（单次最多约 4 万字节）' }, { status: 400, headers });
    const prompt = `你是中文大学课程助教。请只根据用户提供的笔记生成学习材料，不能补充未经笔记支持的事实。若内容有疑点，在 summary 中标明“建议核对原课件”。输出简体中文 JSON，严格符合：{"summary":"不超过180字的摘要","key_points":["3至6条重点"],"flashcards":[{"question":"清晰的回忆问题","answer":"简洁准确的答案"}],"quiz":[{"question":"单选题题干","options":["A","B","C","D"],"answer_index":0,"explanation":"简短解析"}]}. 记忆卡 3 至 8 张，测验 2 至 4 题，选项必须有 4 个，answer_index 为 0 至 3 的整数。课程：${String(input.course || '未指定')}；笔记标题：${String(input.title || '未命名')}.\n\n笔记正文：\n${text}`;
    let upstream;
    try {
      upstream = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${env.DEEPSEEK_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'deepseek-flash',
          messages: [{ role: 'system', content: '你负责把课程笔记转成可靠的复习材料。严格输出 JSON，不要使用 Markdown 代码围栏。' }, { role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          thinking: { type: 'disabled' },
          temperature: 0.2,
          max_tokens: 3500
        })
      });
    } catch {
      return Response.json({ error: '连接 DeepSeek 失败，请稍后重试' }, { status: 502, headers });
    }
    if (!upstream.ok) return Response.json({ error: `DeepSeek 返回错误（${upstream.status}），请检查 API 账户或稍后重试` }, { status: 502, headers });
    const payload = await upstream.json();
    const content = payload.choices?.[0]?.message?.content;
    try {
      const result = JSON.parse(content);
      if (!Array.isArray(result.flashcards) || !result.flashcards.length) throw new Error('empty flashcards');
      result.key_points = Array.isArray(result.key_points) ? result.key_points.slice(0, 8) : [];
      result.flashcards = result.flashcards.slice(0, 12);
      result.quiz = (Array.isArray(result.quiz) ? result.quiz : []).slice(0, 6).map(q => ({
        question: String(q.question || ''),
        options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
        answer_index: Math.max(0, Math.min(3, Number(q.answer_index) || 0)),
        explanation: String(q.explanation || '')
      }));
      return Response.json(result, { headers });
    } catch {
      return Response.json({ error: '模型返回格式不完整，请缩短笔记后重试' }, { status: 502, headers });
    }
  }
};

