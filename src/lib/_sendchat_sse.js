  async function sendChat() {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim(); chatInput='';
    chatMessages=[...chatMessages,{role:'user',content:msg}];
    chatLoading=true;
    agentSteps=[{icon:'🧠',text:'Loading memory & knowledge base...',done:true}];
    stepsFading=false;

    try {
      const res = await fetch('/api/chat', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          messages:chatMessages.map(m=>({role:m.role,content:m.content})),
          platform:activePlatform.id,
          subscriptionId:selectedSub||formValues.subscriptionId
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      // Read SSE stream
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalAnswer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream:true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep incomplete line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));

            if (event.type === 'status') {
              // Add live status step
              agentSteps = [...agentSteps, { icon:event.data.icon, text:event.data.text, done:true }];
            }
            else if (event.type === 'tool') {
              // Show which tool/action is being called
              const label = ACTION_LABELS[event.data.action] || `🔧 ${event.data.action}`;
              agentSteps = [...agentSteps, { icon:'⚡', text:label, done:false }];
            }
            else if (event.type === 'answer') {
              finalAnswer = event.data;
            }
            else if (event.type === 'error') {
              finalAnswer = `❌ Error: ${event.data}`;
            }
          } catch {}
        }
      }

      // Mark last step as done
      agentSteps = agentSteps.map(s => ({...s, done:true}));

      // Brief pause so user sees completed steps, then fade out
      await new Promise(r=>setTimeout(r,800));
      stepsFading=true;
      await new Promise(r=>setTimeout(r,450));

      chatMessages=[...chatMessages,{role:'assistant',content:finalAnswer||'No response.'}];
      loadPlatformData(activePlatform.id);

    } catch(e) {
      stepsFading=true;
      await new Promise(r=>setTimeout(r,300));
      chatMessages=[...chatMessages,{role:'assistant',content:`❌ Error: ${e.message}`}];
    }

    setTimeout(()=>{ agentSteps=[]; stepsFading=false; }, 300);
    chatLoading=false;
  }