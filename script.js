const SENDER_MAP = {
  '1772736025':'Неизвестно',
  '200745102':'Людвиг',
  '211156208':'Елена',
  '252175047':'Анна',
  '299115404':'Ксения',
  '308470426':'Света'
};

const monthGenitiveMap = {
  "январь": "января",
  "февраль": "февраля",
  "март": "марта",
  "апрель": "апреля",
  "май": "мая",
  "июнь": "июня",
  "июль": "июля",
  "август": "августа",
  "сентябрь": "сентября",
  "октябрь": "октября",
  "ноябрь": "ноября",
  "декабрь": "декабря"
};

function weekdayDistance(dtWeekday, todayWeekday){
  const d = Math.abs(dtWeekday - todayWeekday);
  return Math.min(d, 7-d);
}
// selects the rows whose dates are “closest” to today (weekday → month → day distance)
function choose(rows, dateCol, today=null){
  if (!today) today = new Date();
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const weekday = (todayDate.getDay() + 6) % 7;

  const parsed = [];
  for (const r of rows){
    const raw = r[dateCol] || '';
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) {
      throw new Error(`Invalid ISO date: ${raw}`);
    }

    if (!dt) continue;
    parsed.push({r, dt});
  }
  if (!parsed.length) return [];

  const parsedWithWd = parsed.map(item=>({item, wd: weekdayDistance((item.dt.getDay()+6)%7, weekday)}));
  const minWd = Math.min(...parsedWithWd.map(x=>x.wd));
  const candidates = parsedWithWd.filter(x=>x.wd===minWd).map(x=>x.item);

  function dayNumberDiff(item){ return Math.abs(item.dt.getDate() - todayDate.getDate()); }
  function absoluteDayDistance(item){
    const a = new Date(item.dt.getFullYear(), item.dt.getMonth(), item.dt.getDate());
    return Math.abs((a - todayDate) / (1000*60*60*24));
  }

  const monthMatches = candidates.filter(item => item.dt.getMonth() === todayDate.getMonth());
  if (monthMatches.length){
    monthMatches.sort((a,b)=> dayNumberDiff(a)-dayNumberDiff(b));
    return monthMatches.map(x=>x.r);
  }
}
function renderResults(rows){
  const results = document.getElementById('results');
  results.innerHTML = '';

  if (!rows.length){
    results.classList.remove('has-data');
    results.textContent = 'No matching rows found for the selected date.';
    return;
  }

  const table = document.createElement('table');
  const tbody = document.createElement('tbody');

  const keys = ['sender_id', 'description'];

  const dateKey = "date"
  const descKey = "description";
  const durKey = "duration";

  rows.forEach((r, index) => {
    const tr = document.createElement('tr');
    for (const k of keys){
      const td = document.createElement('td');

      if (k === 'sender_id') {
        const id = String(r[k] || '');
        let name;
        let imgSrc;

        if (id) {
            name = SENDER_MAP[id] || id; 
            imgSrc = `att/people/${id}.jpg`;
        } else {
            name = 'Чат'; 
            imgSrc = 'att/people/no_id.jpg';
        }

        const div = document.createElement('div');
        div.className = 'sender-cell';

        const avatar = document.createElement('div');
        avatar.className = 'sender-avatar';

        const img = document.createElement('img');
        img.src = imgSrc;
        img.alt = name;

        const meta = document.createElement('div');
        meta.className = 'sender-meta';

        // DATE ON TOP
        if (dateKey) {
          const raw = r[dateKey] || '';
          const dt = new Date(raw);
          if (Number.isNaN(dt.getTime())) {
            throw new Error(`Invalid ISO date: ${raw}`);
          }

          const dateSpan = document.createElement('span');
          dateSpan.className = 'sender-date';
          if (dt) {
            const dayMonth = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'numeric' }).format(dt);
            const year = dt.getFullYear();
            dateSpan.textContent = `${dayMonth}.${year}`;
          } else {
            dateSpan.textContent = raw;
          }
          meta.appendChild(dateSpan);
        }

        // SENDER NAME
        const nameSpan = document.createElement('span');
        nameSpan.className = 'sender-name';
        nameSpan.textContent = name;
        meta.appendChild(nameSpan);

        // DURATION UNDER NAME
        if (durKey in r) {
          const seconds = Number(r[durKey]) || 0;
          const minutes = Math.ceil(seconds / 60);
          const durationSpan = document.createElement('span');
          durationSpan.className = 'sender-duration';
          durationSpan.textContent = `${minutes} мин`;
          meta.appendChild(durationSpan);
        }

        avatar.appendChild(img);
        div.appendChild(avatar);
        div.appendChild(meta);
        td.appendChild(div);
      } else if (k === descKey){
          const txt = r[k] || '';
          td.className = (td.className ? td.className + ' ' : '') + 'description-cell';
          if (txt){
            const txtEl = document.createElement('div');
            txtEl.className = 'description-text';
            txtEl.textContent = txt;
            txtEl.title = txt;
            td.appendChild(txtEl);
          } 
        } 
      tr.appendChild(td);
    }

    // last column with arrow icon
    const tdIcon = document.createElement('td');
    tdIcon.className = 'icon-cell';

    tdIcon.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" height="12px" viewBox="0 -960 960 960" width="24px" fill="currentColor">
      <path d="M321-72.35 242.35-151l329-329-329-329L321-887.65 728.65-480 321-72.35Z"/>
    </svg>
    `;

    tr.appendChild(tdIcon);

    // make row clickable like the jump button (use message_id/msg_id/id)
    const mid = r['message_id'];
    const base = 'https://t.me/meditatatatation';
    if (mid){
      tr.classList.add('clickable');
      tr.addEventListener('click', ()=> window.open(`${base}/${mid}`, '_blank'));
    }

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  results.appendChild(table);

  // Mark that results have data so the footer text shows
  results.classList.add('has-data');
}

function loadAndShow(dateOverride=null){
  document.getElementById('status').textContent = 'медитации загружаются...';
  // If we've already parsed a CSV (uploaded from file picker), reuse it so date changes work
  if (window.__parsedCsvCache){
    processParsedResult(window.__parsedCsvCache, dateOverride);
    return;
  }

  Papa.parse('output.csv', {
    download: true,
    header: true,
    skipEmptyLines: true,
    complete: function(res){
      window.__parsedCsvCache = res;
      processParsedResult(res, dateOverride);
    },
    error: function(err){
      document.getElementById('status').textContent = 'Could not load output.csv automatically. Use the file picker below.';
      document.getElementById('file-picker').style.display = 'block';
    }
  });

  const fileInput = document.getElementById('fileInput');
  if (!fileInput._listenerAdded){
    fileInput.addEventListener('change', (ev)=>{
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      document.getElementById('status').textContent = 'Parsing uploaded CSV...';
      Papa.parse(f, { header: true, skipEmptyLines: true, complete: function(res){
        window.__parsedCsvCache = res;
        const d = getDateOverrideFromInput();
        processParsedResult(res, d);
        // hide the file picker after successful upload
        const fp = document.getElementById('file-picker');
        if (fp) fp.style.display = 'none';
      } });
    });
    fileInput.addEventListener('change', handler, { once: true });
  }
}

function processParsedResult(res, dateOverride){
  const dateCol = "date";
  const chosen = choose(res.data, dateCol, dateOverride);
  document.getElementById('status').textContent = `нашлось ${chosen.length} медитаций:`;
  
  renderResults(chosen);
  document.querySelector('.results.has-data').style.setProperty('--after-text', `"нашлось ${chosen.length} медитаций"`);
}

function getDateOverrideFromInput(){
  const el = document.getElementById('dateOverride');
  if (!el) return null;
  const v = el.value;
  return v ? new Date(v + 'T00:00:00') : null;
}

function setHeaderForDate(d){
  const headerEl = document.getElementById('headerText');
  if (!headerEl) return;
  if (!d) d = new Date();
  const weekday = new Intl.DateTimeFormat('ru-RU', {weekday:'long'}).format(d || new Date());
  const month = new Intl.DateTimeFormat('ru-RU', {month:'long'}).format(d || new Date());
  // Replace month with genitive form
  const monthGenitive = monthGenitiveMap[month] || month;

  // Set header text
  headerEl.textContent = `${weekday} ${monthGenitive}`;
}

const dateInput = document.getElementById('dateOverride');
if (dateInput){
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth()+1).padStart(2,'0');
  const dd = String(today.getDate()).padStart(2,'0');
  if (!dateInput.value) dateInput.value = `${yyyy}-${mm}-${dd}`;
  const initial = getDateOverrideFromInput() || new Date();
  setHeaderForDate(initial);
  dateInput.addEventListener('change', ()=>{
    const d = getDateOverrideFromInput();
    setHeaderForDate(d || new Date());
    loadAndShow(d);
  });
}

const refreshEl = document.getElementById('refresh');
if (refreshEl){
  refreshEl.addEventListener('click', ()=>{
    const dateOverride = getDateOverrideFromInput();
    loadAndShow(dateOverride);
  });
}

// Function to apply dark mode based on system preference
function applySystemTheme() {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    if (prefersDark) {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
}

// Initial check
applySystemTheme();

// Listen for changes in system theme
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySystemTheme);

loadAndShow(getDateOverrideFromInput() || new Date());
