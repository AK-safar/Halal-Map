'use strict';

/* ====== Prayer Times ====== */
let prayerData = null;
let prayerTimer = null;

function fetchPrayerTimes() {
  const city = 'Hannover';
  const country = 'Germany';
  const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=3`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      if (data.code === 200 && data.data && data.data.timings) {
        prayerData = data.data.timings;
        updatePrayerWidget();
      }
    })
    .catch(() => {});
}

function updatePrayerWidget() {
  if (!prayerData) return;

  const prayers = [
    { key: 'Fajr', id: 'prayer-fajr' },
    { key: 'Sunrise', id: 'prayer-sunrise' },
    { key: 'Dhuhr', id: 'prayer-dhuhr' },
    { key: 'Asr', id: 'prayer-asr' },
    { key: 'Maghrib', id: 'prayer-maghrib' },
    { key: 'Isha', id: 'prayer-isha' },
  ];

  prayers.forEach(p => {
    const el = document.getElementById(p.id);
    if (el && prayerData[p.key]) el.textContent = prayerData[p.key].slice(0, 5);
  });

  updateNextPrayer();
  if (prayerTimer) clearInterval(prayerTimer);
  prayerTimer = setInterval(updateNextPrayer, 60000);
}

function updateNextPrayer() {
  if (!prayerData) return;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const prayerOrder = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const prayerIds = ['prayer-fajr', 'prayer-sunrise', 'prayer-dhuhr', 'prayer-asr', 'prayer-maghrib', 'prayer-isha'];

  let nextIdx = -1;
  let nextPrayer = null;
  let nextTime = null;

  prayerOrder.forEach((name, i) => {
    if (nextPrayer) return;
    const timeStr = prayerData[name];
    if (!timeStr) return;
    const [h, m] = timeStr.split(':').map(Number);
    const prayerDate = new Date(today);
    prayerDate.setHours(h, m, 0, 0);

    if (prayerDate > now) {
      nextPrayer = name;
      nextIdx = i;
      nextTime = prayerDate;
    }
  });

  if (!nextPrayer) {
    nextPrayer = 'Fajr';
    nextIdx = 0;
    const [h, m] = (prayerData['Fajr'] || '00:00').split(':').map(Number);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(h, m, 0, 0);
    nextTime = tomorrow;
  }

  const nameEl = document.getElementById('prayer-next-name');
  const timeEl = document.getElementById('prayer-next-time');
  const remainingEl = document.getElementById('prayer-remaining');

  if (nameEl) nameEl.textContent = nextPrayer;
  if (timeEl) timeEl.textContent = prayerData[nextPrayer] ? prayerData[nextPrayer].slice(0, 5) : '--:--';
  if (remainingEl && nextTime) {
    const diff = nextTime.getTime() - now.getTime();
    if (diff > 0) {
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const remaining = h > 0 ? h + 'h ' + m + 'm' : m + 'm';
      remainingEl.textContent = remaining + ' ' + (LANG === 'de' ? 'bis' : 'left for') + ' ' + nextPrayer;
    } else {
      remainingEl.textContent = '';
    }
  }

  document.querySelectorAll('.prayer-row').forEach(r => r.classList.remove('current-prayer'));
  const rowToHighlight = document.querySelector(`#${prayerIds[nextIdx]}`)?.closest('.prayer-row');
  if (rowToHighlight) rowToHighlight.classList.add('current-prayer');
}

// ====== Quran Player ======
const QURAN_SURAHS = [
[1,"Al-Faatiha","الفاتحة",7],[2,"Al-Baqara","البقرة",286],[3,"Aal-i-Imraan","آل عمران",200],[4,"An-Nisaa","النساء",176],[5,"Al-Maaida","المائدة",120],[6,"Al-An'aam","الأنعام",165],[7,"Al-A'raaf","الأعراف",206],[8,"Al-Anfaal","الأنفال",75],[9,"At-Tawba","التوبة",129],[10,"Yunus","يونس",109],[11,"Hud","هود",123],[12,"Yusuf","يوسف",111],[13,"Ar-Ra'd","الرعد",43],[14,"Ibraahiim","إبراهيم",52],[15,"Al-Hijr","الحجر",99],[16,"An-Nahl","النحل",128],[17,"Al-Israa","الإسراء",111],[18,"Al-Kahf","الكهف",110],[19,"Maryam","مريم",98],[20,"Taa-Haa","طه",135],[21,"Al-Anbiyaa","الأنبياء",112],[22,"Al-Hajj","الحج",78],[23,"Al-Muminoon","المؤمنون",118],[24,"An-Noor","النور",64],[25,"Al-Furqaan","الفرقان",77],[26,"Ash-Shu'araa","الشعراء",227],[27,"An-Naml","النمل",93],[28,"Al-Qasas","القصص",88],[29,"Al-Ankaboot","العنكبوت",69],[30,"Ar-Room","الروم",60],[31,"Luqmaan","لقمان",34],[32,"As-Sajda","السجدة",30],[33,"Al-Ahzaab","الأحزاب",73],[34,"Saba","سبأ",54],[35,"Faatir","فاطر",45],[36,"Yaseen","يس",83],[37,"As-Saaffaat","الصافات",182],[38,"Saad","ص",88],[39,"Az-Zumar","الزمر",75],[40,"Al-Ghaafir","غافر",85],[41,"Fussilat","فصلت",54],[42,"Ash-Shura","الشورى",53],[43,"Az-Zukhruf","الزخرف",89],[44,"Ad-Dukhaan","الدخان",59],[45,"Al-Jaathiya","الجاثية",37],[46,"Al-Ahqaf","الأحقاف",35],[47,"Muhammad","محمد",38],[48,"Al-Fath","الفتح",29],[49,"Al-Hujuraat","الحجرات",18],[50,"Qaaf","ق",45],[51,"Adh-Dhaariyat","الذاريات",60],[52,"At-Tur","الطور",49],[53,"An-Najm","النجم",62],[54,"Al-Qamar","القمر",55],[55,"Ar-Rahmaan","الرحمن",78],[56,"Al-Waaqia","الواقعة",96],[57,"Al-Hadid","الحديد",29],[58,"Al-Mujaadila","المجادلة",22],[59,"Al-Hashr","الحشر",24],[60,"Al-Mumtahana","الممتحنة",13],[61,"As-Saff","الصف",14],[62,"Al-Jumu'a","الجمعة",11],[63,"Al-Munaafiqoon","المنافقون",11],[64,"At-Taghaabun","التغابن",18],[65,"At-Talaaq","الطلاق",12],[66,"At-Tahrim","التحريم",12],[67,"Al-Mulk","الملك",30],[68,"Al-Qalam","القلم",52],[69,"Al-Haaqqa","الحاقة",52],[70,"Al-Ma'aarij","المعارج",44],[71,"Nuh","نوح",28],[72,"Al-Jinn","الجن",28],[73,"Al-Muzzammil","المزمل",20],[74,"Al-Muddaththir","المدثر",56],[75,"Al-Qiyaama","القيامة",40],[76,"Al-Insaan","الإنسان",31],[77,"Al-Mursalaat","المرسلات",50],[78,"An-Naba","النبأ",40],[79,"An-Naazi'aat","النازعات",46],[80,"Abasa","عبس",42],[81,"At-Takwir","التكوير",29],[82,"Al-Infitaar","الانفطار",19],[83,"Al-Mutaffifeen","المطففين",36],[84,"Al-Inshiqaaq","الانشقاق",25],[85,"Al-Burooj","البروج",22],[86,"At-Taariq","الطارق",17],[87,"Al-A'laa","الأعلى",19],[88,"Al-Ghaashiya","الغاشية",26],[89,"Al-Fajr","الفجر",30],[90,"Al-Balad","البلد",20],[91,"Ash-Shams","الشمس",15],[92,"Al-Layl","الليل",21],[93,"Ad-Duhaa","الضحى",11],[94,"Ash-Sharh","الشرح",8],[95,"At-Tin","التين",8],[96,"Al-Alaq","العلق",19],[97,"Al-Qadr","القدر",5],[98,"Al-Bayyina","البينة",8],[99,"Az-Zalzala","الزلزلة",8],[100,"Al-Aadiyaat","العاديات",11],[101,"Al-Qaari'a","القارعة",11],[102,"At-Takaathur","التكاثر",8],[103,"Al-Asr","العصر",3],[104,"Al-Humaza","الهمزة",9],[105,"Al-Fil","الفيل",5],[106,"Quraysh","قريش",4],[107,"Al-Maa'un","الماعون",7],[108,"Al-Kawthar","الكوثر",3],[109,"Al-Kaafiroon","الكافرون",6],[110,"An-Nasr","النصر",3],[111,"Al-Masad","المسد",5],[112,"Al-Ikhlaas","الإخلاص",4],[113,"Al-Falaq","الفلق",5],[114,"An-Naas","الناس",6]
];

const QURAN_RECITERS = [
  { id: 'ar.saadalghamdi', name: 'Saad Al-Ghamdi' },
  { id: 'ar.mahermuaiqly', name: 'Maher Al-Muaiqly' },
  { id: 'ar.hudhaify', name: 'Ali Al-Hudhaify' },
  { id: 'ar.abdulbasitmurattal', name: 'Abdul Basit' },
  { id: 'ar.khalidalqahtani', name: 'Khalid Al-Qahtani' },
  { id: 'ar.hanirifai', name: 'Hani Rifai' },
  { id: 'ar.faresabbad', name: 'Fares Abbad' },
  { id: 'ar.sadaqatali', name: 'Sadaqat Ali' },
  { id: 'ar.salahalbudair', name: 'Salah Al-Budair' },
  { id: 'ar.abdulmuhsinalqasim', name: 'AbdulMuhsin Al-Qasim' }
];

let quranAudio = null;
let quranIsPlaying = false;
let quranCurrentSurah = 0;
let quranCurrentReciter = '';

function initQuran() {
  const reciterSel = document.getElementById('quran-reciter');
  const surahSel = document.getElementById('quran-surah');
  if (!reciterSel || !surahSel) return;

  reciterSel.innerHTML = QURAN_RECITERS.map(r => '<option value="' + r.id + '">' + r.name + '</option>').join('');
  surahSel.innerHTML = '<option value="">' + (LANG === 'de' ? 'Surah auswählen' : 'Select Surah') + '</option>'
    + QURAN_SURAHS.map(s => '<option value="' + s[0] + '">' + s[0] + '. ' + s[1] + '</option>').join('');
}

function toggleQuran() {
  const section = document.getElementById('quran-section');
  if (section) section.classList.toggle('collapsed');
}

function toggleQuranPlay() {
  const surahSel = document.getElementById('quran-surah');
  const surahNum = parseInt(surahSel.value);
  if (!surahNum) return;
  const reciterSel = document.getElementById('quran-reciter');
  const reciter = reciterSel ? reciterSel.value : 'ar.abdurrahmaansudais';

  if (!quranAudio) {
    playQuran(reciter, surahNum);
  } else if (quranIsPlaying) {
    quranAudio.pause();
    quranIsPlaying = false;
    updateQuranBtn();
  } else {
    if (surahNum !== quranCurrentSurah || reciter !== quranCurrentReciter) {
      playQuran(reciter, surahNum);
    } else {
      quranAudio.play().then(() => {
        quranIsPlaying = true;
        updateQuranBtn();
      }).catch(() => {
        quranIsPlaying = false;
        updateQuranBtn();
      });
    }
  }
}

function playQuran(reciter, surahNum) {
  if (quranAudio) { quranAudio.pause(); quranAudio.removeEventListener('timeupdate', updateQuranProgress); quranAudio = null; }
  quranCurrentSurah = surahNum;
  quranCurrentReciter = reciter;
  quranAudio = new Audio('https://cdn.islamic.app/quran/audio-surah/' + reciter + '/' + surahNum + '.mp3');
  quranAudio.addEventListener('timeupdate', updateQuranProgress);
  quranAudio.addEventListener('loadedmetadata', updateQuranProgress);
  quranAudio.play().then(() => {
    quranIsPlaying = true;
    updateQuranBtn();
    quranAudio.onended = () => {
      quranIsPlaying = false;
      updateQuranBtn();
      updateQuranProgress();
    };
  }).catch(() => {
    quranIsPlaying = false;
    updateQuranBtn();
  });
}

function stopQuran() {
  if (quranAudio) {
    quranAudio.pause();
    quranAudio.removeEventListener('timeupdate', updateQuranProgress);
    quranAudio = null;
  }
  quranIsPlaying = false;
  quranCurrentSurah = 0;
  quranCurrentReciter = '';
  updateQuranBtn();
  updateQuranProgress();
}

function playSurah(surahNum) {
  const surahSel = document.getElementById('quran-surah');
  if (!surahSel) return;
  surahSel.value = surahNum;
  const reciterSel = document.getElementById('quran-reciter');
  const reciter = reciterSel ? reciterSel.value : 'ar.abdurrahmaansudais';
  if (quranAudio) {
    quranAudio.pause();
    quranAudio.removeEventListener('timeupdate', updateQuranProgress);
    quranAudio = null;
  }
  playQuran(reciter, surahNum);
}

function nextSurah() {
  const sel = document.getElementById('quran-surah');
  if (!sel) return;
  const current = parseInt(sel.value) || 0;
  const next = current < 114 ? current + 1 : 1;
  playSurah(next);
}

function prevSurah() {
  const sel = document.getElementById('quran-surah');
  if (!sel) return;
  const current = parseInt(sel.value) || 2;
  const prev = current > 1 ? current - 1 : 114;
  playSurah(prev);
}

function seekQuran(e) {
  if (!quranAudio) return;
  const bar = document.getElementById('quran-progress-bar');
  if (!bar) return;
  const rect = bar.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  if (quranAudio.duration) {
    quranAudio.currentTime = ratio * quranAudio.duration;
    updateQuranProgress();
  }
}

function updateQuranProgress() {
  const fill = document.getElementById('quran-progress-fill');
  const time = document.getElementById('quran-time');
  if (!fill) return;
  if (!quranAudio || !quranAudio.duration || !isFinite(quranAudio.duration)) {
    fill.style.width = '0%';
    if (time) time.textContent = '0:00 / 0:00';
    return;
  }
  const pct = (quranAudio.currentTime / quranAudio.duration) * 100;
  fill.style.width = pct + '%';
  if (time) {
    time.textContent = formatTime(quranAudio.currentTime) + ' / ' + formatTime(quranAudio.duration);
  }
}

function formatTime(secs) {
  if (!secs || !isFinite(secs)) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}

function updateQuranBtn() {
  const btn = document.getElementById('quran-play-btn');
  if (!btn) return;
  if (quranIsPlaying) {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  } else {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const widget = document.getElementById('prayer-times-widget');
  if (widget) {
    widget.addEventListener('click', (e) => {
      if (e.target.closest('.prayer-all') || e.target.closest('#quran-section')) return;
      const all = document.getElementById('prayer-all');
      if (all) all.classList.toggle('hidden');
    });
  }
});
