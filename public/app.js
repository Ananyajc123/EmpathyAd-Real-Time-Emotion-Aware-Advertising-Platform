// ═══════════════════════════════════════════════════════
// EMOTION META (display config only — scoring happens server-side)
// ═══════════════════════════════════════════════════════
const EMOTION_META = {
  frustrated:{ label:'😤 Frustrated', chipBg:'rgba(248,91,91,0.12)', chipColor:'#ff8080', dotColor:'#f85b5b', adBg:'rgba(248,91,91,0.05)', badgeBg:'rgba(248,91,91,0.12)' },
  excited:{ label:'😍 Excited', chipBg:'rgba(245,166,35,0.12)', chipColor:'#ffd166', dotColor:'#f5a623', adBg:'rgba(245,166,35,0.05)', badgeBg:'rgba(245,166,35,0.12)' },
  satisfied:{ label:'😊 Satisfied', chipBg:'rgba(34,211,165,0.12)', chipColor:'#6ee7c7', dotColor:'#22d3a5', adBg:'rgba(34,211,165,0.05)', badgeBg:'rgba(34,211,165,0.12)' },
  urgent:{ label:'🚨 Urgent', chipBg:'rgba(213,90,48,0.12)', chipColor:'#ffb347', dotColor:'#D85A30', adBg:'rgba(213,90,48,0.05)', badgeBg:'rgba(213,90,48,0.12)' },
  confused:{ label:'🤔 Confused', chipBg:'rgba(123,110,246,0.12)', chipColor:'#A89CF8', dotColor:'#7B6EF6', adBg:'rgba(123,110,246,0.05)', badgeBg:'rgba(123,110,246,0.12)' },
  neutral:{ label:'😐 Neutral', chipBg:'rgba(107,114,128,0.12)', chipColor:'#9ca3af', dotColor:'#6b7280', adBg:'rgba(107,114,128,0.04)', badgeBg:'rgba(107,114,128,0.1)' }
};

const heightMap = { frustrated:90, excited:80, satisfied:60, urgent:85, confused:50, neutral:30 };

// ═══════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════
let totalAnalyzed = 0, totalSwitches = 0;
let logRows = [];
let activeChannels = new Set(['email','push','banner','chat','sms']);
let sentimentHistory = [];
let lastAnalysis = null;
let latencies = [];
let chatHistory = [];
let mousePositions = [];
let voiceRecognition = null;
let isRecording = false;

// ═══════════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════════
async function checkHealth(){
  const tag = document.getElementById('apiStatusTag');
  try{
    const res = await fetch('/api/health');
    const data = await res.json();
    if(data.apiKeyConfigured){
      tag.textContent = '🟢 AI Engine Active';
      tag.classList.add('online');
    } else {
      tag.textContent = '🟡 Demo Mode';
      tag.classList.add('offline');
    }
  } catch(e){
    tag.textContent = '🔴 System Offline';
    tag.classList.add('offline');
  }
}
checkHealth();

// ═══════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════
function setInput(t){ document.getElementById('userInput').value = t; }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }

function toggleChannel(ch){
  const btn = document.getElementById('ch-'+ch);
  if(activeChannels.has(ch)){ activeChannels.delete(ch); btn.classList.remove('active'); }
  else{ activeChannels.add(ch); btn.classList.add('active'); }
}

function switchTab(name, el){
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('tab-'+name).classList.add('active');
}

function updateStatus(msg){
  document.getElementById('statusBar').textContent = msg;
}

// ═══════════════════════════════════════════════════════
// MAIN ANALYSIS — calls real backend
// ═══════════════════════════════════════════════════════
async function analyzeEmotion(){
  const text = document.getElementById('userInput').value.trim();
  if(!text){ updateStatus('Please enter a customer message first.'); return; }

  const btn = document.getElementById('analyzeBtn');
  const pb = document.getElementById('progressBar');
  btn.disabled = true;
  document.getElementById('btnIcon').textContent = '⟳';
  document.getElementById('btnText').textContent = 'Analyzing...';
  pb.style.width='0'; pb.classList.add('running');

  updateStatus('Sending session signal to backend...');
  await sleep(200);
  updateStatus('Running emotion classification...');

  try{
    const res = await fetch('/api/analyze', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ text, channels: Array.from(activeChannels) })
    });

    if(!res.ok){
      const err = await res.json().catch(()=>({error:'Unknown server error'}));
      throw new Error(err.error || 'Server error');
    }

    updateStatus('Generating matched creative...');
    await sleep(150);

    const data = await res.json();
    const dominant = data.emotion.dominant;
    const meta = EMOTION_META[dominant];

    latencies.push(data.latency);
    lastAnalysis = { text, emotion: data.emotion, ad: data.ad };

    updateEmotionUI(data.emotion, meta);
    updateAdUI(meta, data.ad, dominant);
    updateMetrics(data.ad, data.latency);
    updateCompare(meta, data.ad);
    updateTimeline(dominant);
    addLogRow(text, data.ad, meta, dominant);

    pb.classList.remove('running'); pb.style.width='100%';
    const sourceMsg = data.usedClaude ? '✅ AI-generated creative' : '✅ Generated with smart templates';
    updateStatus(`${sourceMsg} · ${data.latency}ms · ${meta.label}`);

  } catch(e){
    pb.classList.remove('running'); pb.style.width='0';
    updateStatus('❌ Error: '+e.message+' — Is the backend server running?');
  }

  btn.disabled=false;
  document.getElementById('btnIcon').textContent='⚡';
  document.getElementById('btnText').textContent='Analyze Emotion + Generate Ad';
}

function updateEmotionUI(emotionData, meta){
  const chip = document.getElementById('emotionChip');
  chip.style.background = meta.chipBg;
  chip.style.color = meta.chipColor;
  document.getElementById('emotionLabel').textContent = emotionData.label;
  document.getElementById('chipDot').style.background = meta.dotColor;

  Object.entries(emotionData.scores).forEach(([e,s])=>{
    const fill = document.getElementById('m-'+e);
    const val = document.getElementById('v-'+e);
    if(fill) fill.style.width = s+'%';
    if(val) val.textContent = s+'%';
  });

  document.getElementById('confFill').style.width = emotionData.confidence+'%';
  document.getElementById('confVal').textContent = emotionData.confidence+'% model confidence';
}

function updateAdUI(meta, ad, dominant){
  document.getElementById('adHeader').style.background = meta.adBg;
  document.getElementById('adHeadline').textContent = ad.headline;
  document.getElementById('adBody').textContent = ad.body;
  const cta = document.getElementById('adCTA');
  cta.textContent = ad.cta;
  cta.style.background = meta.dotColor;
  cta.style.color = 'white';
  
  // Make CTA clickable and functional
  cta.style.cursor = 'pointer';
  cta.onclick = function() {
    // Open relevant pages based on emotion
    const emotionLinks = {
      frustrated: {
        url: 'https://support.shopify.com/contact',
        message: '🔴 Customer Support - We\'re here to help resolve your issue'
      },
      excited: {
        url: 'https://www.shopify.com/trending',
        message: '🎉 Trending Products - Check out what\'s hot right now!'
      },
      satisfied: {
        url: 'https://www.shopify.com/recommendations',
        message: '😊 Personalized Recommendations - More items you\'ll love'
      },
      urgent: {
        url: 'https://www.fedex.com/en-us/shipping/express.html',
        message: '⚡ Express Delivery - Get it delivered fast!'
      },
      confused: {
        url: 'https://help.shopify.com/en',
        message: '💡 Help Center - Let us guide you to the right choice'
      },
      neutral: {
        url: 'https://www.shopify.com',
        message: '🏠 Browse Products - Explore our full collection'
      }
    };
    
    const link = emotionLinks[dominant] || emotionLinks.neutral;
    alert(`✅ Ad Clicked! CTR tracked.\n\n${link.message}`);
    window.open(link.url, '_blank');
  };
  
  document.getElementById('adChannel').textContent = ad.channel;
  document.getElementById('adCTR').textContent = 'CTR Lift: '+ad.ctrLift;
  const badge = document.getElementById('adBadge');
  badge.textContent = ad.badge;
  badge.style.background = meta.badgeBg;
  badge.style.color = meta.chipColor;
  document.getElementById('channelReason').textContent = ad.channelReason;
}

function updateCompare(meta, ad){
  document.getElementById('cmp-ea-hl').textContent = ad.headline;
  document.getElementById('cmp-ea-tx').textContent = ad.body;
  const compareBtn = document.getElementById('cmp-ea-btn');
  compareBtn.textContent = ad.cta;
  compareBtn.style.background = meta.adBg;
  compareBtn.style.color = meta.chipColor;
  
  // Make compare CTA clickable too
  compareBtn.style.cursor = 'pointer';
  compareBtn.onclick = function() {
    alert('✅ EmpathyAd version clicked! This demonstrates the improved CTR.');
  };
  
  document.getElementById('cmp-lift').textContent = ad.ctrLift;
}

function updateMetrics(ad, latency){
  totalAnalyzed++; totalSwitches++;
  document.getElementById('m-total').textContent = totalAnalyzed;
  document.getElementById('m-ctr').textContent = ad.ctrLift;
  document.getElementById('m-switch').textContent = totalSwitches;
  const avgLat = Math.round(latencies.reduce((a,b)=>a+b,0)/latencies.length);
  document.getElementById('m-latency').textContent = avgLat+'ms';
}

function updateTimeline(dominant){
  sentimentHistory.push(dominant);
  if(sentimentHistory.length > 20) sentimentHistory.shift();
  const container = document.getElementById('sentTimeline');
  container.innerHTML = sentimentHistory.map(e=>{
    const meta = EMOTION_META[e] || EMOTION_META.neutral;
    return `<div class="timeline-bar" style="height:${heightMap[e]||30}%;background:${meta.dotColor};opacity:0.7;" title="${meta.label}"></div>`;
  }).join('');
}

function addLogRow(text, ad, meta, dominant){
  const now = new Date();
  const t = now.toTimeString().slice(0,8);
  const sig = text.length>50 ? text.slice(0,50)+'...' : text;
  logRows.unshift({ time:t, signal:sig, emotion:meta.label, channel:ad.channel, ctr:ad.ctrLift,
    chipBg:meta.chipBg, chipColor:meta.chipColor });
  renderLog();
}

function renderLog(){
  const tbody = document.getElementById('logBody');
  if(!logRows.length){
    tbody.innerHTML='<tr><td colspan="5" style="text-align:center;color:var(--text-dim);padding:2.5rem;">No campaigns analyzed yet. Run the platform demo above to start tracking.</td></tr>';
    return;
  }
  tbody.innerHTML = logRows.map(r=>`
    <tr>
      <td class="log-time">${r.time}</td>
      <td class="log-sig">"${escapeHtml(r.signal)}"</td>
      <td><span class="emo-pill" style="background:${r.chipBg};color:${r.chipColor};">${r.emotion}</span></td>
      <td style="font-size:0.82rem;color:var(--text-muted);">${r.channel}</td>
      <td class="log-ctr">${r.ctr}</td>
    </tr>
  `).join('');
}

function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function clearLog(){
  logRows=[]; totalAnalyzed=0; totalSwitches=0; latencies=[]; sentimentHistory=[];
  renderLog();
  ['m-total','m-switch'].forEach(id=>document.getElementById(id).textContent='0');
  ['m-ctr','m-latency'].forEach(id=>document.getElementById(id).textContent='—');
  document.getElementById('sentTimeline').innerHTML=
    '<div class="timeline-bar" style="height:4px;background:var(--border)"></div>';
}

// ═══════════════════════════════════════════════════════
// AI CHAT — calls real backend
// ═══════════════════════════════════════════════════════
async function sendChat(){
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if(!msg) return;
  input.value='';
  addChatMsg(msg, 'user');
  const sendBtn = document.getElementById('chatSend');
  sendBtn.disabled=true;
  sendBtn.textContent='...';

  try{
    const res = await fetch('/api/chat', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        message: msg,
        history: chatHistory,
        context: lastAnalysis
      })
    });
    const data = await res.json();
    chatHistory.push({role:'user', content:msg});
    chatHistory.push({role:'assistant', content:data.reply});
    addChatMsg(data.reply, 'ai');
  } catch(e){
    addChatMsg('Unable to reach backend. Is the server running?', 'ai');
  }

  sendBtn.disabled=false;
  sendBtn.textContent='Send';
}

function addChatMsg(text, role){
  const msgs = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-msg '+role;
  div.textContent = (role==='ai'?'🤖 ':'👤 ')+text;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

document.getElementById('chatInput').addEventListener('keydown', e=>{
  if(e.key==='Enter') sendChat();
});

// ═══════════════════════════════════════════════════════
// SCROLL REVEAL
// ═══════════════════════════════════════════════════════
const revealObs = new IntersectionObserver(entries=>{
  entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('visible'); });
},{threshold:0.12});
document.querySelectorAll('.reveal').forEach(el=>revealObs.observe(el));

// ═══════════════════════════════════════════════════════
// VOICE INPUT (Web Speech API)
// ═══════════════════════════════════════════════════════
let recognition = null;

function toggleVoice(){
  if(!('webkitSpeechRecognition' in window)){
    alert('Voice input requires Chrome/Edge browser');
    return;
  }
  
  if(!recognition){
    recognition = new webkitSpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    
    recognition.onresult = (e)=>{
      let transcript = '';
      for(let i = e.resultIndex; i < e.results.length; i++){
        transcript += e.results[i][0].transcript;
      }
      document.getElementById('voiceTranscript').textContent = transcript;
      document.getElementById('userInput').value = transcript;
    };
    
    recognition.onerror = (e)=>{
      console.error('Speech recognition error:', e);
      stopVoiceRecording();
    };
    
    recognition.onend = ()=>{
      if(isRecording) recognition.start(); // Auto-restart if still active
    };
  }
  
  if(!isRecording){
    recognition.start();
    isRecording = true;
    document.getElementById('voiceBtn').classList.add('recording');
    document.getElementById('voiceIcon').textContent = '⏹️';
    document.getElementById('voiceText').textContent = 'Stop Recording';
    document.getElementById('voiceWave').style.display = 'flex';
    document.getElementById('livePulse').style.display = 'block';
  } else {
    stopVoiceRecording();
  }
}

function stopVoiceRecording(){
  if(recognition) recognition.stop();
  isRecording = false;
  document.getElementById('voiceBtn').classList.remove('recording');
  document.getElementById('voiceIcon').textContent = '🎤';
  document.getElementById('voiceText').textContent = 'Start Voice Input';
  document.getElementById('voiceWave').style.display = 'none';
  document.getElementById('livePulse').style.display = 'none';
}

// ═══════════════════════════════════════════════════════
// INPUT MODE SWITCHING
// ═══════════════════════════════════════════════════════
function switchInputMode(mode, el){
  document.querySelectorAll('.mode-tab').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  
  const voicePanel = document.getElementById('voicePanel');
  if(mode === 'voice'){
    voicePanel.style.display = 'block';
  } else if(mode === 'behavior'){
    voicePanel.style.display = 'none';
    startMouseTracking();
  } else {
    voicePanel.style.display = 'none';
    stopMouseTracking();
  }
}

// ═══════════════════════════════════════════════════════
// MOUSE MOVEMENT HEATMAP (Frustration Detection)
// ═══════════════════════════════════════════════════════
let mouseTrackingActive = false;
let heatmapInterval = null;

function startMouseTracking(){
  if(mouseTrackingActive) return;
  mouseTrackingActive = true;
  mousePositions = [];
  
  document.addEventListener('mousemove', trackMouse);
  
  heatmapInterval = setInterval(()=>{
    updateHeatmap();
  }, 100);
}

function stopMouseTracking(){
  mouseTrackingActive = false;
  document.removeEventListener('mousemove', trackMouse);
  if(heatmapInterval) clearInterval(heatmapInterval);
}

function trackMouse(e){
  const now = Date.now();
  mousePositions.push({
    x: e.clientX,
    y: e.clientY,
    time: now,
    speed: calculateMouseSpeed(e)
  });
  
  // Keep only last 100 positions
  if(mousePositions.length > 100) mousePositions.shift();
}

function calculateMouseSpeed(e){
  if(mousePositions.length < 2) return 0;
  const last = mousePositions[mousePositions.length - 1];
  const dx = e.clientX - last.x;
  const dy = e.clientY - last.y;
  const dt = Date.now() - last.time;
  return Math.sqrt(dx*dx + dy*dy) / (dt || 1);
}

function updateHeatmap(){
  const canvas = document.getElementById('heatmapCanvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  if(mousePositions.length < 2) return;
  
  // Analyze movement pattern
  const speeds = mousePositions.map(p=>p.speed);
  const avgSpeed = speeds.reduce((a,b)=>a+b,0) / speeds.length;
  const variance = speeds.reduce((a,b)=>a+Math.pow(b-avgSpeed,2),0) / speeds.length;
  
  // High variance + high speed = frustration
  const frustrationScore = Math.min(100, (variance * 100 + avgSpeed * 20));
  
  // Draw heatmap visualization
  ctx.strokeStyle = frustrationScore > 50 ? '#f85b5b' : '#22d3a5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  
  for(let i = 0; i < mousePositions.length - 1; i++){
    const x = (i / mousePositions.length) * canvas.width;
    const y = canvas.height - (mousePositions[i].speed * 200);
    if(i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  
  // Update emotion prediction based on mouse behavior
  if(frustrationScore > 60){
    predictEmotionTrajectory('frustrated');
  } else if(avgSpeed > 0.5){
    predictEmotionTrajectory('urgent');
  } else {
    predictEmotionTrajectory('neutral');
  }
}

// ═══════════════════════════════════════════════════════
// PREDICTIVE EMOTION TRAJECTORY
// ═══════════════════════════════════════════════════════
function predictEmotionTrajectory(predictedEmotion){
  const predEl = document.getElementById('trajectoryPred');
  if(!predEl) return;
  
  predEl.classList.add('active');
  const meta = EMOTION_META[predictedEmotion] || EMOTION_META.neutral;
  predEl.querySelector('.traj-label').textContent = 
    `Predicting: ${meta.label} (ML-based forecast)`;
  predEl.style.background = meta.chipBg;
  predEl.style.borderColor = meta.dotColor;
  predEl.style.color = meta.chipColor;
}

// ═══════════════════════════════════════════════════════
// ROI CALCULATOR
// ═══════════════════════════════════════════════════════
function calculateROI(){
  const impressions = parseFloat(document.getElementById('roiImpressions').value) || 1000000;
  const baseCTR = parseFloat(document.getElementById('roiBaseCTR').value) || 2.1;
  const aov = parseFloat(document.getElementById('roiAOV').value) || 85;
  
  const avgLift = 0.61; // 61% average lift from EmpathyAd
  const newCTR = baseCTR * (1 + avgLift);
  
  const baseClicks = impressions * (baseCTR / 100);
  const newClicks = impressions * (newCTR / 100);
  const additionalClicks = newClicks - baseClicks;
  
  const conversionRate = 0.15; // Assume 15% conversion
  const additionalRevenue = additionalClicks * conversionRate * aov;
  const annualImpact = additionalRevenue * 12;
  
  document.getElementById('roiRevenue').textContent = 
    '$' + additionalRevenue.toLocaleString('en-US', {maximumFractionDigits:0});
  document.getElementById('roiAnnual').textContent = 
    '$' + annualImpact.toLocaleString('en-US', {maximumFractionDigits:0});
  
  drawROIChart(impressions, baseClicks, newClicks);
}

function drawROIChart(impressions, baseClicks, newClicks){
  const canvas = document.getElementById('roiChart');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Simple bar chart
  const barWidth = 80;
  const maxHeight = 120;
  const baseHeight = (baseClicks / newClicks) * maxHeight;
  const newHeight = maxHeight;
  
  // Base bar
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(80, canvas.height - baseHeight, barWidth, baseHeight);
  ctx.fillStyle = '#9ca3af';
  ctx.font = '12px Inter';
  ctx.fillText('Baseline', 90, canvas.height - baseHeight - 5);
  
  // EmpathyAd bar
  ctx.fillStyle = '#22d3a5';
  ctx.fillRect(240, canvas.height - newHeight, barWidth, newHeight);
  ctx.fillStyle = '#6ee7c7';
  ctx.fillText('EmpathyAd', 245, canvas.height - newHeight - 5);
  
  // Labels
  ctx.fillStyle = '#6b7280';
  ctx.font = '10px Inter';
  ctx.fillText(Math.round(baseClicks).toLocaleString() + ' clicks', 70, canvas.height - 10);
  ctx.fillText(Math.round(newClicks).toLocaleString() + ' clicks', 230, canvas.height - 10);
}

// Initialize ROI calculator on load
calculateROI();

// ═══════════════════════════════════════════════════════
// AD MORPHING ANIMATION
// ═══════════════════════════════════════════════════════
function addMorphAnimation(){
  const adCreative = document.querySelector('.ad-creative');
  if(adCreative){
    adCreative.classList.add('morphing');
    setTimeout(()=>adCreative.classList.remove('morphing'), 800);
  }
}

// Add morphing to updateAdUI
const originalUpdateAdUI = updateAdUI;
updateAdUI = function(...args){
  originalUpdateAdUI.apply(this, args);
  addMorphAnimation();
};


// ═══════════════════════════════════════════════════════
// WINNING FEATURE FUNCTIONS
// ═══════════════════════════════════════════════════════

// Feature 1: Real-Time Revenue Impact Meter
let revenueSimulationInterval;
let currentRevenue = 0;
let rescuedCustomers = 0;
let frustrationsDetected = 0;
let interventions = 0;

function startRevenueSimulation(){
  const btn = document.getElementById('revSimBtn');
  const feed = document.getElementById('liveFeed');
  
  if(revenueSimulationInterval){
    // Stop simulation
    clearInterval(revenueSimulationInterval);
    revenueSimulationInterval = null;
    btn.textContent = '▶️ Start Live Simulation';
    return;
  }
  
  btn.textContent = '⏸️ Pause Simulation';
  feed.innerHTML = '<div style="text-align:center;color:var(--text-dim);padding:1rem;">Monitoring live customer sessions...</div>';
  
  revenueSimulationInterval = setInterval(()=>{
    // Simulate frustration detection
    if(Math.random() > 0.7){
      frustrationsDetected++;
      document.getElementById('frustrationDetected').textContent = frustrationsDetected;
      
      // 80% chance of successful intervention
      if(Math.random() > 0.2){
        interventions++;
        rescuedCustomers++;
        const recoveredAmount = 50 + Math.floor(Math.random() * 200);
        currentRevenue += recoveredAmount;
        
        document.getElementById('interventionsDeployed').textContent = interventions;
        document.getElementById('revenueCounter').textContent = '$' + currentRevenue.toLocaleString();
        document.getElementById('rescuedCount').textContent = rescuedCustomers;
        
        // Add to live feed
        const timestamp = new Date().toLocaleTimeString();
        const feedItem = document.createElement('div');
        feedItem.style.cssText = 'padding:1rem;background:rgba(34,211,165,0.1);border:1px solid rgba(34,211,165,0.2);border-radius:var(--r-sm);margin-bottom:0.8rem;animation:slideIn 0.5s ease;';
        feedItem.innerHTML = `
          <div style="font-size:0.75rem;color:var(--text-dim);margin-bottom:0.3rem;">${timestamp}</div>
          <div style="font-size:0.9rem;color:var(--green);font-weight:700;">💰 +$${recoveredAmount} recovered</div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.3rem;">Frustrated customer detected → Empathy ad deployed → Customer retained</div>
        `;
        feed.insertBefore(feedItem, feed.firstChild);
        
        // Keep only last 5 items
        while(feed.children.length > 5) feed.removeChild(feed.lastChild);
      }
    }
  }, 2000);
}

// Feature 2: Emotion→Money Calculator
function calculateEmotionMoney(){
  const visitors = parseInt(document.getElementById('calcVisitors').value) || 500000;
  const bounceRate = parseFloat(document.getElementById('calcBounce').value) || 45;
  const aov = parseFloat(document.getElementById('calcAOV').value) || 120;
  const conversionRate = parseFloat(document.getElementById('calcConversion').value) || 2.5;
  
  // Calculate frustrated visitors (assuming 35% of bounces are frustration-related)
  const frustratedVisitors = visitors * (bounceRate / 100) * 0.35;
  
  // EmpathyAd can recover 65% of frustrated customers
  const recoverable = frustratedVisitors * 0.65;
  
  // Calculate revenue impact
  const monthlyLoss = frustratedVisitors * (conversionRate / 100) * aov;
  const monthlyRecovery = recoverable * (conversionRate / 100) * aov;
  const annualLoss = monthlyLoss * 12;
  const annualRecovery = monthlyRecovery * 12;
  
  // Display results
  document.getElementById('lossAmount').textContent = '$' + annualLoss.toLocaleString('en-US', {maximumFractionDigits:0});
  document.getElementById('recoveryAmount').textContent = '$' + annualRecovery.toLocaleString('en-US', {maximumFractionDigits:0});
  
  document.getElementById('savedCustomers').textContent = Math.floor(recoverable).toLocaleString();
  document.getElementById('churnReduction').textContent = ((recoverable / frustratedVisitors) * 100).toFixed(1) + '%';
  document.getElementById('firstMonthROI').textContent = (monthlyRecovery / 5000).toFixed(1) + 'x'; // Assuming $5k/month cost
  
  document.getElementById('calcResults').style.display = 'block';
  
  // Scroll to results
  setTimeout(()=>{
    document.getElementById('calcResults').scrollIntoView({behavior:'smooth',block:'nearest'});
  }, 100);
}

// Feature 3: Live Customer Emotion Heatmap
// heatmapInterval already declared above
let customers = [];
let heatmapRunning = false;

function startHeatmap(){
  const btn = document.getElementById('heatmapBtn');
  const canvas = document.getElementById('heatmapGrid');
  
  if(heatmapRunning){
    // Stop heatmap
    clearInterval(heatmapInterval);
    heatmapRunning = false;
    btn.textContent = '▶️ Start Monitoring';
    return;
  }
  
  // Initialize 100 customers
  customers = [];
  for(let i = 0; i < 100; i++){
    customers.push({
      x: (i % 10) * 80,
      y: Math.floor(i / 10) * 40,
      emotion: Math.random() > 0.5 ? 'neutral' : (Math.random() > 0.6 ? 'frustrated' : 'satisfied')
    });
  }
  
  heatmapRunning = true;
  btn.textContent = '⏸️ Stop Monitoring';
  
  // Start animation
  heatmapInterval = setInterval(()=>{
    updateHeatmapDisplay();
  }, 500);
}

function updateHeatmapDisplay(){
  const canvas = document.getElementById('heatmapGrid');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  let frustrated = 0, neutral = 0, satisfied = 0;
  
  customers.forEach((c, i)=>{
    // Gradually shift emotions
    const rand = Math.random();
    if(rand > 0.9){
      const emotions = ['frustrated', 'neutral', 'satisfied'];
      c.emotion = emotions[Math.floor(Math.random() * 3)];
    }
    
    // Count
    if(c.emotion === 'frustrated') frustrated++;
    else if(c.emotion === 'neutral') neutral++;
    else satisfied++;
    
    // Draw customer dot
    const colors = {
      frustrated: '#f85b5b',
      neutral: '#6b7280',
      satisfied: '#22d3a5'
    };
    
    ctx.fillStyle = colors[c.emotion];
    ctx.beginPath();
    ctx.arc(c.x + 40, c.y + 20, 12, 0, Math.PI * 2);
    ctx.fill();
  });
  
  // Update stats
  document.getElementById('heatFrustrated').textContent = frustrated;
  document.getElementById('heatNeutral').textContent = neutral;
  document.getElementById('heatSatisfied').textContent = satisfied;
  
  const avgSat = ((satisfied / 100) * 100).toFixed(0);
  const churnRisk = ((frustrated / 100) * 100).toFixed(0);
  
  document.getElementById('avgSatisfaction').textContent = avgSat + '%';
  document.getElementById('churnRisk').textContent = churnRisk + '%';
}

function deployIntervention(){
  if(!heatmapRunning){
    alert('Start monitoring first!');
    return;
  }
  
  // Convert frustrated customers to satisfied
  customers.forEach(c=>{
    if(c.emotion === 'frustrated'){
      c.emotion = Math.random() > 0.3 ? 'satisfied' : 'neutral';
    }
  });
  
  const count = parseInt(document.getElementById('interventionCount').textContent) || 0;
  document.getElementById('interventionCount').textContent = count + 1;
  
  updateHeatmapDisplay();
}

// ═══════════════════════════════════════════════════════
// INTERACTIVE FEATURE CARDS (Updated for winning features)
// ═══════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════
// WINNING FEATURES - JavaScript Functions
// ═══════════════════════════════════════════════════════

// Feature 1: Live Revenue Recovery
let liveRevInterval;
let totalRevenue = 0;
let customersSaved = 0;

function startLiveRevenue(){
  const btn = document.getElementById('liveRevBtn');
  const feed = document.getElementById('revenueFeed');
  
  if(liveRevInterval){
    clearInterval(liveRevInterval);
    liveRevInterval = null;
    btn.textContent = '▶️ Start Live Simulation';
    return;
  }
  
  btn.textContent = '⏸️ Pause';
  feed.innerHTML = '';
  
  liveRevInterval = setInterval(()=>{
    if(Math.random() > 0.6){
      const amount = 50 + Math.floor(Math.random() * 200);
      totalRevenue += amount;
      customersSaved++;
      
      document.getElementById('liveRevenueCounter').textContent = '$' + totalRevenue.toLocaleString();
      document.getElementById('savedCustomerCount').textContent = customersSaved;
      
      const item = document.createElement('div');
      item.style.cssText = 'padding:1rem;background:rgba(34,211,165,0.1);border:1px solid rgba(34,211,165,0.3);border-radius:var(--r-sm);margin-bottom:0.8rem;animation:slideIn 0.5s;';
      item.innerHTML = `
        <div style="font-size:0.75rem;color:var(--text-dim);">${new Date().toLocaleTimeString()}</div>
        <div style="font-size:1rem;color:var(--green);font-weight:800;">+$${amount}</div>
        <div style="font-size:0.8rem;color:var(--text-muted);">Frustrated customer → Empathy ad → Saved!</div>
      `;
      feed.insertBefore(item, feed.firstChild);
      
      while(feed.children.length > 5) feed.removeChild(feed.lastChild);
    }
  }, 2500);
}

// Feature 2: Churn Radar
let radarInterval;
let radarAngle = 0;

function startChurnRadar(){
  const btn = document.getElementById('radarBtn');
  const canvas = document.getElementById('churnRadar');
  
  if(radarInterval){
    clearInterval(radarInterval);
    radarInterval = null;
    btn.textContent = '📡 Start Radar';
    return;
  }
  
  btn.textContent = '⏸️ Stop Radar';
  
  radarInterval = setInterval(()=>{
    drawRadar();
    radarAngle += 5;
  }, 50);
}

function drawRadar(){
  const canvas = document.getElementById('churnRadar');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = 180;
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Draw circles
  ctx.strokeStyle = 'rgba(123,110,246,0.3)';
  ctx.lineWidth = 1;
  for(let r = 60; r <= radius; r += 60){
    ctx.beginPath();
    ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  
  // Draw crosshairs
  ctx.beginPath();
  ctx.moveTo(centerX, 0);
  ctx.lineTo(centerX, canvas.height);
  ctx.moveTo(0, centerY);
  ctx.lineTo(canvas.width, centerY);
  ctx.stroke();
  
  // Draw scanning beam
  ctx.strokeStyle = 'rgba(34,211,165,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  const beamX = centerX + Math.cos(radarAngle * Math.PI / 180) * radius;
  const beamY = centerY + Math.sin(radarAngle * Math.PI / 180) * radius;
  ctx.lineTo(beamX, beamY);
  ctx.stroke();
  
  // Draw random customers
  for(let i = 0; i < 8; i++){
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * radius;
    const x = centerX + Math.cos(angle) * dist;
    const y = centerY + Math.sin(angle) * dist;
    const emotion = Math.random();
    
    ctx.fillStyle = emotion > 0.7 ? '#f85b5b' : (emotion > 0.4 ? '#6b7280' : '#22d3a5');
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function triggerChurn(){
  document.getElementById('churnAlert').style.display = 'block';
  setTimeout(()=>{
    document.getElementById('churnAlert').style.display = 'none';
  }, 3000);
}

// Feature 3: Money Calculator
function calculateMoney(){
  const visitors = parseInt(document.getElementById('calcVisitors').value) || 500000;
  const bounce = parseFloat(document.getElementById('calcBounce').value) || 45;
  const aov = parseFloat(document.getElementById('calcAOV').value) || 120;
  const conv = parseFloat(document.getElementById('calcConv').value) || 2.5;
  
  const frustrated = visitors * (bounce / 100) * 0.35;
  const recoverable = frustrated * 0.65;
  
  const loss = frustrated * (conv / 100) * aov * 12;
  const gain = recoverable * (conv / 100) * aov * 12;
  
  document.getElementById('lossAmount').textContent = '$' + (loss / 1000000).toFixed(1) + 'M';
  document.getElementById('gainAmount').textContent = '$' + (gain / 1000000).toFixed(2) + 'M';
  
  document.getElementById('moneyResults').style.display = 'block';
  setTimeout(()=>{
    document.getElementById('moneyResults').scrollIntoView({behavior:'smooth',block:'nearest'});
  }, 100);
}

// Update setupFeatureCards to include winning features
function setupFeatureCards(){
  console.log('Setting up feature cards...');
  const cards = document.querySelectorAll('.interactive-feature');
  console.log('Found', cards.length, 'feature cards');
  
  cards.forEach(card=>{
    card.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      const feature = this.dataset.feature;
      console.log('Feature clicked:', feature);
      
      document.querySelectorAll('.feature-demo-panel').forEach(p=>p.style.display='none');
      
      const demoMap = {
        'live-revenue': 'live-revenueDemo',
        'churn-radar': 'churn-radarDemo',
        'money-calculator': 'money-calculatorDemo',
        'epsilon-fusion': 'epsilon-fusionDemo',
        'emotion-replay': 'emotion-replayDemo',
        'competitor-emotion': 'competitor-emotionDemo',
        'segment-builder': 'segment-builderDemo',
        'copy-optimizer': 'copy-optimizerDemo',
        'trigger-library': 'trigger-libraryDemo',
        'multilang-emotion': 'multilang-emotionDemo'
      };
      
      const demoId = demoMap[feature];
      console.log('Looking for demo:', demoId);
      
      if(demoId){
        const demoPanel = document.getElementById(demoId);
        if(demoPanel){
          console.log('Found demo panel, showing...');
          demoPanel.style.display = 'block';
          setTimeout(()=>{
            demoPanel.scrollIntoView({behavior:'smooth',block:'center'});
            initializeFeature(feature);
          }, 100);
        } else {
          console.error('Demo panel not found:', demoId);
        }
      }
    });
  });
}

function initializeFeature(feature){
  console.log('Initializing feature:', feature);
  switch(feature){
    case 'emotion-replay':
      initReplayStudio();
      break;
    case 'trigger-library':
      loadTriggerLibrary();
      break;
  }
}

// Replay Studio Functions
function initReplayStudio(){
  const canvas = document.getElementById('replayCanvas');
  if(!canvas) return;
  drawReplayTimeline();
}

function drawReplayTimeline(){
  const canvas = document.getElementById('replayCanvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  const emotions = [
    {time:0, emotion:'neutral', color:'#6b7280'},
    {time:45, emotion:'confused', color:'#7B6EF6'},
    {time:90, emotion:'frustrated', color:'#f85b5b'},
    {time:135, emotion:'satisfied', color:'#22d3a5'},
    {time:180, emotion:'excited', color:'#f5a623'}
  ];
  
  emotions.forEach((e, i)=>{
    const x = (e.time / 225) * canvas.width;
    ctx.fillStyle = e.color;
    ctx.fillRect(x, 50, canvas.width/(emotions.length), 50);
    
    ctx.fillStyle = '#fff';
    ctx.font = '11px Inter';
    ctx.textAlign = 'center';
    ctx.fillText(e.emotion, x + 60, 80);
  });
}

// Trigger Library
function loadTriggerLibrary(){
  filterTriggers('all');
}

function filterTriggers(emotion){
  const triggers = {
    frustrated: ['We understand','Let us help','We hear you','Make it right'],
    excited: ['Amazing','Incredible','Love it','Perfect'],
    all: ['We understand','Amazing','Act now','Simple']
  };
  
  const words = triggers[emotion] || triggers.all;
  const grid = document.getElementById('triggerLibraryGrid');
  if(!grid) return;
  
  grid.innerHTML = words.map(w=>`
    <div style="padding:1rem;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-sm);cursor:pointer;" onclick="alert('Copied: ${w}')">
      <div style="font-size:0.9rem;font-weight:600;color:var(--text);">${w}</div>
    </div>
  `).join('');
}

// Initialize when DOM is ready
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', setupFeatureCards);
} else {
  // DOM already loaded
  setupFeatureCards();
}

function closeFeatureDemo(){
  document.querySelectorAll('.feature-demo-panel').forEach(p=>p.style.display='none');
  
  // Stop any running simulations
  if(revenueSimulationInterval){
    clearInterval(revenueSimulationInterval);
    revenueSimulationInterval = null;
    const btn = document.getElementById('revSimBtn');
    if(btn) btn.textContent = '▶️ Start Live Simulation';
  }
  
  if(heatmapInterval){
    clearInterval(heatmapInterval);
    heatmapRunning = false;
    const btn = document.getElementById('heatmapBtn');
    if(btn) btn.textContent = '▶️ Start Monitoring';
  }
}

// OLD FEATURE FUNCTIONS REMOVED - Replaced with winning features above


// ═══════════════════════════════════════════════════════
// NEW FEATURES FROM TEAMMATE - MERGED
// ═══════════════════════════════════════════════════════

// FEATURE 1: LIVE TYPING EMOTION DETECTION
let liveTypingTimer = null;

const userInputElement = document.getElementById('userInput');
if (userInputElement) {
  userInputElement.addEventListener('input', function(){
    const text = this.value.trim();
    const indicator = document.getElementById('liveTypingIndicator');
    const label = document.getElementById('liveTypingLabel');

    if (!text) {
      if (indicator) indicator.classList.remove('active');
      if (liveTypingTimer) clearTimeout(liveTypingTimer);
      return;
    }

    if (indicator) indicator.classList.add('active');

    clearTimeout(liveTypingTimer);
    liveTypingTimer = setTimeout(() => {
      const liveEmotion = detectEmotionLocalFast(text);
      const meta = EMOTION_META[liveEmotion.dominant] || EMOTION_META.neutral;

      Object.entries(liveEmotion.scores).forEach(([e, s]) => {
        const fill = document.getElementById('m-' + e);
        const val = document.getElementById('v-' + e);
        if (fill) fill.style.width = s + '%';
        if (val) val.textContent = s + '%';
      });

      if (label) label.textContent = `Live: ${meta.label} detected`;
      applyEmotionTheme(liveEmotion.dominant);
    }, 350);
  });
}

function detectEmotionLocalFast(text) {
  const KEYWORDS = {
    frustrated: ['frustrated','frustration','annoyed','disappointed','broke','terrible','broken','angry','worst','never','hate','failed','useless','ugh','issue','problem','wrong','bad','awful','ridiculous','unacceptable','upset','furious','disgusted','refund','cancel','horrible'],
    excited: ['wow','amazing','love','awesome','fantastic','omg','incredible','obsessed','perfect','beautiful','excited','great','finally','can\'t wait','so good','best','stunning','brilliant','adore','obsess','must have','want'],
    satisfied: ['happy','satisfied','good','nice','thanks','excellent','wonderful','appreciate','enjoying','best','working','great service','pleased','glad','content','smooth'],
    urgent: ['urgent','asap','immediately','right now','need','deadline','tomorrow','today','quick','fast','hurry','critical','emergency','express','rush','tonight','within hours','need it now','last minute'],
    confused: ['confused','not sure','don\'t know','which','difference','between','explain','help me','understand','wondering','compare','unsure','option','what\'s','how do','unclear','lost','overwhelmed','too many','choices'],
    neutral: []
  };

  const lower = text.toLowerCase();
  const scores = { frustrated:0, excited:0, satisfied:0, urgent:0, confused:0, neutral:0 };

  Object.entries(KEYWORDS).forEach(([emo, kws]) => {
    kws.forEach(kw => { if (lower.includes(kw)) scores[emo] += 20; });
  });

  if (/[!]{2,}/.test(text)) { scores.urgent += 15; scores.excited += 10; }
  if (/\?/.test(text)) scores.confused += 12;
  if (/(frustrated|frustration|annoyed|broken|angry|terrible|worst|never again|disappoint|ridiculous|unacceptable)/.test(lower)) scores.frustrated += 25;
  if (/(need|asap|urgent|immediately|quick|now|help)/.test(lower)) scores.urgent += 20;
  if (/(great|happy|love|good|nice|wow|amazing)/.test(lower)) { scores.excited += 15; scores.satisfied += 15; }

  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const norm = {};
  Object.keys(scores).forEach(e => { norm[e] = Math.min(Math.round((scores[e]/total)*100), 100); });
  Object.keys(norm).forEach(e => { if (norm[e] === 0) norm[e] = Math.floor(Math.random()*4)+1; });

  let dominant = 'neutral', max = 0;
  Object.entries(norm).forEach(([e, s]) => { if (s > max) { max = s; dominant = e; } });
  if (max < 15) dominant = 'neutral';

  return { dominant, scores: norm };
}

// FEATURE 2: WHOLE-UI EMOTION COLOR MORPHING
const EMOTION_CLASSES = ['emotion-frustrated','emotion-excited','emotion-satisfied','emotion-urgent','emotion-confused','emotion-neutral'];
let lastEmotionClass = '';

function applyEmotionTheme(dominant) {
  const newClass = 'emotion-' + dominant;
  if (newClass === lastEmotionClass) return;

  const body = document.body;
  body.classList.add('emotion-morphing');
  setTimeout(() => body.classList.remove('emotion-morphing'), 700);

  EMOTION_CLASSES.forEach(c => body.classList.remove(c));
  body.classList.add(newClass);
  lastEmotionClass = newClass;
}

// FEATURE 3: VOICE EMOTION DETECTION
let audioRecognition = null;
let isAudioRecording = false;

function toggleVoiceInput() {
  if (isAudioRecording) {
    stopVoice();
  } else {
    startVoice();
  }
}

function startVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    updateStatus('⚠️ Speech recognition not supported. Try Chrome.');
    return;
  }

  audioRecognition = new SpeechRecognition();
  audioRecognition.continuous = true;
  audioRecognition.interimResults = true;

  const micBtn = document.getElementById('micBtn');
  const micIcon = document.getElementById('micIcon');
  const voiceStatus = document.getElementById('voiceStatus');
  const voiceStatusText = document.getElementById('voiceStatusText');

  if (micBtn) micBtn.classList.add('recording');
  if (micIcon) micIcon.textContent = '🔴';
  if (voiceStatus) voiceStatus.style.display = 'flex';
  if (voiceStatusText) voiceStatusText.textContent = 'Listening…';
  isAudioRecording = true;

  audioRecognition.onresult = function(event) {
    let transcript = '';
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    document.getElementById('userInput').value = transcript;
    if (voiceStatusText) voiceStatusText.textContent = 'Transcribing: "' + transcript.slice(-40) + '"';

    const lang = detectLanguage(transcript);
    showLangBadge(lang);

    const inputEvent = new Event('input', { bubbles: true });
    document.getElementById('userInput').dispatchEvent(inputEvent);
  };

  audioRecognition.onerror = function(event) {
    console.error('Speech error:', event.error);
    if (voiceStatusText) voiceStatusText.textContent = '⚠️ Error: ' + event.error;
    stopVoice();
  };

  audioRecognition.onend = function() {
    if (isAudioRecording) {
      try { audioRecognition.start(); } catch(e) {}
    }
  };

  audioRecognition.start();
  updateStatus('🎙️ Voice input active');
}

function stopVoice() {
  isAudioRecording = false;
  if (audioRecognition) {
    audioRecognition.onend = null;
    audioRecognition.stop();
    audioRecognition = null;
  }
  const micBtn = document.getElementById('micBtn');
  const micIcon = document.getElementById('micIcon');
  const voiceStatus = document.getElementById('voiceStatus');
  if (micBtn) micBtn.classList.remove('recording');
  if (micIcon) micIcon.textContent = '🎙️';
  if (voiceStatus) voiceStatus.style.display = 'none';
  updateStatus('🎙️ Voice stopped');
}

// FEATURE 4: MULTI-LANGUAGE DETECTION
const LANG_PATTERNS = {
  'HI': /[\u0900-\u097F]/,
  'JA': /[\u3040-\u30FF\u4E00-\u9FFF]/,
  'ES': /\b(hola|gracias|por favor|necesito|estoy|tengo|quiero|bueno|malo|ayuda|problema)\b/i,
  'FR': /\b(bonjour|merci|s'il vous|je suis|besoin|problème|aide|content|furieux)\b/i,
  'DE': /\b(danke|bitte|ich bin|brauche|problem|hilfe|wütend|zufrieden)\b/i,
  'ZH': /[\u4E00-\u9FFF]/,
  'KO': /[\uAC00-\uD7AF]/,
  'AR': /[\u0600-\u06FF]/,
  'PT': /\b(obrigado|preciso|estou|problema|ajuda|satisfeito|frustrado)\b/i,
};

function detectLanguage(text) {
  for (const [lang, pattern] of Object.entries(LANG_PATTERNS)) {
    if (pattern.test(text)) return lang;
  }
  return 'EN';
}

function showLangBadge(lang) {
  const badge = document.getElementById('langBadge');
  if (badge) {
    badge.textContent = lang;
    badge.style.display = 'inline-block';
    if (lang !== 'EN') {
      badge.style.background = 'rgba(245,166,35,0.15)';
      badge.style.color = '#f5a623';
      badge.style.borderColor = 'rgba(245,166,35,0.3)';
    } else {
      badge.style.background = 'rgba(34,211,165,0.15)';
      badge.style.color = 'var(--green)';
      badge.style.borderColor = 'rgba(34,211,165,0.3)';
    }
  }
}

// FEATURE 5: WEBCAM FACIAL EMOTION
let webcamStream = null;
let webcamInterval = null;
let faceApiLoaded = false;

async function toggleWebcam() {
  const btn = document.getElementById('webcamToggleBtn');
  const container = document.getElementById('webcamContainer');
  const placeholder = document.getElementById('webcamPlaceholder');

  if (webcamStream) {
    webcamStream.getTracks().forEach(t => t.stop());
    webcamStream = null;
    clearInterval(webcamInterval);
    if (container) container.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
    if (btn) {
      btn.textContent = 'Enable Camera';
      btn.classList.remove('active');
    }
    const badge = document.getElementById('webcamEmotionBadge');
    if (badge) badge.textContent = 'No face detected';
    return;
  }

  if (btn) {
    btn.textContent = 'Loading models…';
    btn.disabled = true;
  }

  try {
    if (!faceApiLoaded && typeof faceapi !== 'undefined') {
      const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
      ]);
      faceApiLoaded = true;
    }

    webcamStream = await navigator.mediaDevices.getUserMedia({
      video: { width: 280, height: 210, facingMode: 'user' }
    });

    const video = document.getElementById('webcamVideo');
    if (video) {
      video.srcObject = webcamStream;
      if (container) container.style.display = 'block';
      if (placeholder) placeholder.style.display = 'none';
      if (btn) {
        btn.textContent = 'Disable Camera';
        btn.disabled = false;
        btn.classList.add('active');
      }

      await new Promise(r => video.onloadeddata = r);

      const canvas = document.getElementById('webcamOverlay');
      const badge = document.getElementById('webcamEmotionBadge');

      webcamInterval = setInterval(async () => {
        if (!faceApiLoaded || !webcamStream || !video) return;
        try {
          const detections = await faceapi
            .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.2, inputSize: 320 }))
            .withFaceExpressions();

          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (detections.length > 0) {
            const expressions = detections[0].expressions;
            let maxExpr = 'neutral', maxVal = 0;
            Object.entries(expressions).forEach(([expr, val]) => {
              if (val > maxVal) { maxVal = val; maxExpr = expr; }
            });

            const EXPR_MAP = {
              happy: '😊 Happy',
              sad: '😢 Sad',
              angry: '😠 Angry',
              surprised: '😲 Surprised',
              disgusted: '🤢 Disgusted',
              fearful: '😨 Fearful',
              neutral: '😐 Neutral'
            };

            if (badge) badge.textContent = (EXPR_MAP[maxExpr] || maxExpr) + ' (' + Math.round(maxVal*100) + '%)';

            const box = detections[0].detection.box;
            ctx.strokeStyle = '#7B6EF6';
            ctx.lineWidth = 2;
            ctx.strokeRect(box.x, box.y, box.width, box.height);
          } else {
            if (badge) badge.textContent = 'No face detected';
          }
        } catch(e) {
          console.error('Webcam detection error:', e);
        }
      }, 500);
    }
  } catch(e) {
    console.error('Webcam error:', e);
    if (btn) {
      btn.textContent = 'Enable Camera';
      btn.disabled = false;
    }
    const badge = document.getElementById('webcamEmotionBadge');
    if (badge) badge.textContent = '⚠️ ' + (e.message || 'Camera access denied');
  }
}

// FEATURE 6: EMOTION WAVEFORM CANVAS
const waveformData = [];
const EMOTION_COLORS = {
  frustrated: '#f85b5b',
  excited: '#f5a623',
  satisfied: '#22d3a5',
  urgent: '#ff6b35',
  confused: '#7B6EF6',
  neutral: '#666'
};

function addWaveformPoint(dominant, confidence) {
  waveformData.push({
    emotion: dominant,
    value: confidence,
    time: Date.now()
  });
  const counter = document.getElementById('waveformCount');
  if (counter) counter.textContent = waveformData.length + ' data points';
  drawWaveform();
}

function drawWaveform() {
  const canvas = document.getElementById('waveformCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  if (waveformData.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Run analyses to build the waveform…', W/2, H/2);
    return;
  }

  const maxPoints = 30;
  const data = waveformData.slice(-maxPoints);
  const step = W / (maxPoints - 1);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(0, H);
  data.forEach((d, i) => {
    const x = i * step;
    const y = H - (d.value / 100) * (H - 10);
    if (i === 0) ctx.lineTo(x, y);
    else {
      const prevX = (i - 1) * step;
      const prevY = H - (data[i-1].value / 100) * (H - 10);
      const cpx = (prevX + x) / 2;
      ctx.bezierCurveTo(cpx, prevY, cpx, y, x, y);
    }
  });
  ctx.lineTo((data.length - 1) * step, H);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  const lastColor = EMOTION_COLORS[data[data.length-1].emotion] || '#7B6EF6';
  grad.addColorStop(0, lastColor + '40');
  grad.addColorStop(1, lastColor + '05');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  data.forEach((d, i) => {
    const x = i * step;
    const y = H - (d.value / 100) * (H - 10);
    if (i === 0) ctx.moveTo(x, y);
    else {
      const prevX = (i - 1) * step;
      const prevY = H - (data[i-1].value / 100) * (H - 10);
      const cpx = (prevX + x) / 2;
      ctx.bezierCurveTo(cpx, prevY, cpx, y, x, y);
    }
  });
  ctx.strokeStyle = lastColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  data.forEach((d, i) => {
    const x = i * step;
    const y = H - (d.value / 100) * (H - 10);
    const color = EMOTION_COLORS[d.emotion] || '#7B6EF6';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (i === data.length - 1) {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = color + '40';
      ctx.fill();
    }
  });
}

// FEATURE 7: ENHANCED ROI WITH ANIMATED COUNTERS
function animateCounter(el, targetVal, prefix, suffix) {
  if (!el) return;
  prefix = prefix || '';
  suffix = suffix || '';
  const start = parseInt(el.dataset.currentVal || '0');
  const diff = targetVal - start;
  const duration = 600;
  const startTime = Date.now();

  function tick() {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + diff * eased);
    el.textContent = prefix + current.toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(tick);
    else el.dataset.currentVal = targetVal;
  }
  tick();
}

// Patch analyzeEmotion to add waveform points
const _originalAnalyze = analyzeEmotion;
analyzeEmotion = async function() {
  await _originalAnalyze();
  
  if (lastAnalysis && lastAnalysis.emotion) {
    const dominant = lastAnalysis.emotion.dominant;
    const confidence = lastAnalysis.emotion.confidence || lastAnalysis.emotion.scores[dominant] || 50;
    addWaveformPoint(dominant, confidence);
  }
};

console.log('✅ Teammate features merged successfully!');
