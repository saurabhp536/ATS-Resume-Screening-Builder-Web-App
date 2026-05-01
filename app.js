// ---------- TAB NAVIGATION ----------
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

// ---------- COMMON STOP WORDS ----------
const STOP_WORDS = new Set(`a an the and or but if then of in on at to for with by from is are was were be been being have has had do does did will would shall should can could may might must this that these those i you he she it we they me him her us them my your his its our their as not no so than too very can able about above across after against all almost also although among any because before below between both each either every few how however into just like more most much only other own same some such through under until up upon when where which while who whom whose why job role candidate experience years team work working`.split(/\s+/));

function tokenize(text){
  return (text || '').toLowerCase()
    .replace(/[^a-z0-9+#.\-\s]/g,' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

function extractKeywords(text, topN = 30){
  const tokens = tokenize(text);
  const freq = {};
  tokens.forEach(t => freq[t] = (freq[t]||0)+1);
  // bigrams
  for(let i=0;i<tokens.length-1;i++){
    const bg = tokens[i]+' '+tokens[i+1];
    freq[bg] = (freq[bg]||0)+1;
  }
  return Object.entries(freq)
    .sort((a,b)=>b[1]-a[1])
    .slice(0, topN)
    .map(e=>e[0]);
}

// ---------- FILE PARSING ----------
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('resumeFile');
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.style.background='#eafafa'; });
dropZone.addEventListener('dragleave', () => dropZone.style.background='');
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.style.background='';
  if(e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', e => { if(e.target.files[0]) handleFile(e.target.files[0]); });

async function handleFile(file){
  const ext = file.name.split('.').pop().toLowerCase();
  const reader = new FileReader();
  if(ext === 'pdf'){
    reader.onload = async () => {
      const pdf = await pdfjsLib.getDocument({data: reader.result}).promise;
      let text = '';
      for(let i=1;i<=pdf.numPages;i++){
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map(it=>it.str).join(' ') + '\n';
      }
      document.getElementById('resumeText').value = text;
    };
    reader.readAsArrayBuffer(file);
  } else if(ext === 'docx'){
    reader.onload = async () => {
      const result = await mammoth.extractRawText({arrayBuffer: reader.result});
      document.getElementById('resumeText').value = result.value;
    };
    reader.readAsArrayBuffer(file);
  } else {
    reader.onload = () => document.getElementById('resumeText').value = reader.result;
    reader.readAsText(file);
  }
}

// ---------- ANALYZE ----------
document.getElementById('analyzeBtn').addEventListener('click', () => {
  const resume = document.getElementById('resumeText').value.trim();
  const jd = document.getElementById('jdText').value.trim();
  if(!resume || !jd){ alert('Please provide both resume and job description.'); return; }

  const jdKeywords = extractKeywords(jd, 25);
  const resumeTokens = new Set(tokenize(resume));
  const resumeText = resume.toLowerCase();

  const matched = [], missing = [];
  jdKeywords.forEach(kw => {
    if(resumeText.includes(kw)) matched.push(kw);
    else missing.push(kw);
  });

  const score = Math.round((matched.length / jdKeywords.length) * 100);

  // Update UI
  document.getElementById('results').classList.remove('hidden');
  const ring = document.getElementById('scoreRing');
  const circumference = 326.7;
  ring.style.strokeDashoffset = circumference - (circumference * score / 100);
  document.getElementById('scoreText').innerText = score + '%';

  const matchEl = document.getElementById('matchedKw');
  const missEl = document.getElementById('missingKw');
  matchEl.innerHTML = matched.map(k => `<span class="tag match">${k}</span>`).join('') || '<em>None</em>';
  missEl.innerHTML  = missing.map(k => `<span class="tag miss">${k}</span>`).join('') || '<em>None 🎉</em>';

  // Suggestions
  const list = document.getElementById('suggestionList');
  const sugg = [];
  if(score < 60) sugg.push('Your match is low — incorporate more JD keywords naturally into your bullet points.');
  if(missing.length) sugg.push(`Add or rephrase to include: ${missing.slice(0,5).join(', ')}.`);
  if(!/\b(\d+%|\$\d+|\d+\+)\b/.test(resume)) sugg.push('Add quantifiable achievements (numbers, %, $) to bullets.');
  if(resume.length < 1500) sugg.push('Resume seems short. Add more detail to experience.');
  if(!/summary|objective|profile/i.test(resume)) sugg.push('Add a "Professional Summary" section at the top.');
  sugg.push('Use a single-column layout, standard fonts, and avoid tables/images for ATS safety.');
  list.innerHTML = sugg.map(s => `<li>${s}</li>`).join('');
});

// ---------- RESUME BUILDER ----------
const expList = document.getElementById('expList');
function addExperienceBlock(data = {}){
  const div = document.createElement('div');
  div.className = 'exp-block';
  div.innerHTML = `
    <input class="e_role" placeholder="Job Title" value="${data.role||''}"/>
    <input class="e_company" placeholder="Company" value="${data.company||''}"/>
    <input class="e_dates" placeholder="Dates (e.g., Jan 2022 - Present)" value="${data.dates||''}"/>
    <textarea class="e_desc" placeholder="• Achievements (one per line, start with action verbs)">${data.desc||''}</textarea>
    <button class="ghost-btn remove">Remove</button>
  `;
  div.querySelector('.remove').onclick = () => div.remove();
  expList.appendChild(div);
}
document.getElementById('addExp').onclick = () => addExperienceBlock();
addExperienceBlock();

// Auto-generate summary
document.getElementById('genSummary').onclick = () => {
  const jd = document.getElementById('b_jd').value;
  const title = document.getElementById('b_title').value || 'professional';
  if(!jd){ alert('Paste the JD first.'); return; }
  const kw = extractKeywords(jd, 6).join(', ');
  document.getElementById('b_summary').value =
    `Results-driven ${title} with proven experience leveraging ${kw}. Adept at delivering measurable outcomes, collaborating cross-functionally, and driving impact aligned with business goals.`;
};

// Suggest skills
document.getElementById('suggestSkills').onclick = () => {
  const jd = document.getElementById('b_jd').value;
  if(!jd){ alert('Paste the JD first.'); return; }
  const kws = extractKeywords(jd, 15);
  const existing = document.getElementById('b_skills').value.split(',').map(s=>s.trim()).filter(Boolean);
  const merged = [...new Set([...existing, ...kws])].slice(0,20);
  document.getElementById('b_skills').value = merged.join(', ');
};

// Build resume HTML
function buildResume(){
  const v = id => document.getElementById(id).value.trim();
  const exps = [...document.querySelectorAll('.exp-block')].map(b => ({
    role: b.querySelector('.e_role').value,
    company: b.querySelector('.e_company').value,
    dates: b.querySelector('.e_dates').value,
    desc: b.querySelector('.e_desc').value
  }));
  const skills = v('b_skills').split(',').map(s=>s.trim()).filter(Boolean);

  return `
    <h1>${v('b_name')||'Your Name'}</h1>
    <div class="contact">
      ${v('b_title')} | ${v('b_email')} | ${v('b_phone')} | ${v('b_location')} | ${v('b_linkedin')}
    </div>
    ${v('b_summary') ? `<h2>Professional Summary</h2><p>${v('b_summary')}</p>`:''}
    ${skills.length ? `<h2>Skills</h2><p>${skills.join(' • ')}</p>`:''}
    ${exps.some(e=>e.role) ? `<h2>Experience</h2>${
      exps.filter(e=>e.role).map(e=>`
        <div><strong>${e.role}</strong> — ${e.company} <em>(${e.dates})</em>
        <ul>${e.desc.split('\n').filter(Boolean).map(l=>`<li>${l.replace(/^•\s*/,'')}</li>`).join('')}</ul>
        </div>
      `).join('')
    }`:''}
    ${v('b_edu_degree') ? `<h2>Education</h2><p><strong>${v('b_edu_degree')}</strong>, ${v('b_edu_school')} (${v('b_edu_year')})</p>`:''}
  `;
}

document.getElementById('previewBtn').onclick = () => {
  document.getElementById('resumePreview').innerHTML = buildResume();
};

// Download PDF
document.getElementById('downloadBtn').onclick = async () => {
  document.getElementById('resumePreview').innerHTML = buildResume();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('p','pt','a4');
  await doc.html(document.getElementById('resumePreview'), {
    callback: d => d.save(`${(document.getElementById('b_name').value||'resume').replace(/\s+/g,'_')}_ATS.pdf`),
    margin: [30,30,30,30],
    autoPaging: 'text',
    width: 535,
    windowWidth: 700
  });
};