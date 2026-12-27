// Selectable Coach Personas (Apple, Chess Cat, Trump, Netanyahu, Xi Jinping, Kim Jong Un, Charlie Kirk)
// Stylized vector caricature portraits + witty chess commentary in RU / EN / HE!
window.COACH_PERSONAS = {
  apple: {
    id: "apple",
    label: { ru: "🍎 Яблоко", en: "🍎 Coach Apple", he: "🍎 המאמן תפוח" },
    isImage: true,
    getAvatar(mood) {
      const src =
        mood === "alert"
          ? "./static/assets/coach-apple-alert.jpg"
          : mood === "brilliant"
          ? "./static/assets/coach-apple-brilliant.jpg"
          : "./static/assets/coach-apple-happy.jpg";
      return `<img src="${src}" alt="Coach Apple" class="coach-avatar" />`;
    },
    flavor: {
      ru: { good: "", bad: "", brilliant: "" },
      en: { good: "", bad: "", brilliant: "" },
      he: { good: "", bad: "", brilliant: "" },
    },
  },
  cat: {
    id: "cat",
    label: { ru: "🐱 Кот-гроссмейстер", en: "🐱 Chess Cat", he: "🐱 חתול רב-אמן" },
    getAvatar(mood) {
      const eye = mood === "alert" ? "#ef4444" : "#1f2937";
      const bg = mood === "brilliant" ? "#1d3b38" : mood === "alert" ? "#3b2323" : "#2e2a25";
      return `<svg viewBox="0 0 100 100" class="coach-avatar-svg"><rect width="100" height="100" rx="16" fill="${bg}"/>
        <polygon points="22,42 18,14 42,28" fill="#e6a15c"/><polygon points="78,42 82,14 58,28" fill="#e6a15c"/>
        <polygon points="24,36 22,21 37,29" fill="#f7c8a0"/><polygon points="76,36 78,21 63,29" fill="#f7c8a0"/>
        <ellipse cx="50" cy="56" rx="30" ry="27" fill="#ebb072"/>
        <path d="M38,31 L42,41 M50,29 L50,40 M62,31 L58,41" stroke="#c47a35" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="50" cy="64" rx="18" ry="13" fill="#fff5e6"/>
        <circle cx="38" cy="52" r="6" fill="#fff"/><circle cx="62" cy="52" r="6" fill="#fff"/>
        <circle cx="38" cy="52" r="4" fill="${eye}"/><circle cx="62" cy="52" r="4" fill="${eye}"/>
        <circle cx="39.5" cy="50.5" r="1.4" fill="#fff"/><circle cx="63.5" cy="50.5" r="1.4" fill="#fff"/>
        <polygon points="46,60 54,60 50,64" fill="#e58080"/>
        <path d="M50,64 Q45,69 42,66 M50,64 Q55,69 58,66" fill="none" stroke="#5c4033" stroke-width="2" stroke-linecap="round"/>
        <path d="M16,60 L32,62 M16,67 L32,66 M84,60 L68,62 M84,67 L68,66" stroke="#b07c4f" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;
    },
    flavor: {
      ru: { good: "Мур-р, аккуратный ход! ", bad: "Мяу! Лапки дрогнули — осторожнее! ", brilliant: "Муррр!! Настоящая кошачья тактика! " },
      en: { good: "Purr-fectly tidy move! ", bad: "Meow! Watch your paws on that square! ", brilliant: "Purrr!! Sharp feline tactics! " },
      he: { good: "מיאו, מהלך מסודר ונקי! ", bad: "מיאו! זהירות עם הכפות! ", brilliant: "גרגור!! טקטיקה חתולית חדה! " },
    },
  },
  trump: {
    id: "trump",
    label: { ru: "🇺🇸 Дональд Трамп", en: "🇺🇸 Donald Trump", he: "🇺🇸 דונלד טראמפ" },
    getAvatar(mood) {
      const bg = mood === "alert" ? "#3b2020" : "#1d2c45";
      return `<svg viewBox="0 0 100 100" class="coach-avatar-svg"><rect width="100" height="100" rx="16" fill="${bg}"/>
        <path d="M18,100 Q22,74 50,74 Q78,74 82,100 Z" fill="#182236"/>
        <polygon points="45,76 55,76 53,100 47,100" fill="#dc2626"/>
        <polygon points="42,75 50,84 58,75" fill="#fff"/>
        <ellipse cx="50" cy="52" rx="22" ry="25" fill="#f2b279"/>
        <path d="M25,45 Q24,20 52,18 Q80,18 76,38 Q65,28 48,32 Q32,35 25,45 Z" fill="#facc15"/>
        <path d="M33,24 Q55,14 75,26" fill="none" stroke="#eab308" stroke-width="4" stroke-linecap="round"/>
        <circle cx="42" cy="50" r="2.7" fill="#1e293b"/><circle cx="58" cy="50" r="2.7" fill="#1e293b"/>
        <path d="M36,44 L47,45 M53,45 L64,44" stroke="#ca8a04" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="50" cy="64" rx="${mood === 'alert' ? 5 : 6}" ry="${mood === 'alert' ? 3.5 : 2.2}" fill="#b96d49"/>
      </svg>`;
    },
    flavor: {
      ru: {
        good: "Поверь мне, это феноменальный ход, просто величайшая сделка на доске! ",
        bad: "Катастрофа! Фейковый ход, худшая сделка в истории шахмат! ",
        brilliant: "НЕВЕРОЯТНО! Гроссмейстеры звонят и спрашивают, как ты это нашёл! ",
      },
      en: {
        good: "Believe me, tremendous move — the best deal on the board, everybody says so! ",
        bad: "Total disaster! Terrible deal on that square, we need a much better move! ",
        brilliant: "HUGE! Grandmasters are calling me saying they've never seen a tactic like this! ",
      },
      he: {
        good: "תאמין לי, מהלך אדיר — העסקה הכי טובה על הלוח! ",
        bad: "אסון מוחלט! עסקה גרועה, אנחנו חייבים מהלך הרבה יותר טוב! ",
        brilliant: "ענק!! רבי-אמנים מתקשרים לשאול איך מצאת את זה! ",
      },
    },
  },
  netanyahu: {
    id: "netanyahu",
    label: { ru: "🇮🇱 Б. Нетаньяху", en: "🇮🇱 B. Netanyahu", he: "🇮🇱 ב. נתניהו" },
    getAvatar(mood) {
      const bg = mood === "alert" ? "#3b2222" : "#162d47";
      return `<svg viewBox="0 0 100 100" class="coach-avatar-svg"><rect width="100" height="100" rx="16" fill="${bg}"/>
        <path d="M18,100 Q22,74 50,74 Q78,74 82,100 Z" fill="#1e293b"/>
        <polygon points="46,76 54,76 52,100 48,100" fill="#2563eb"/>
        <polygon points="42,75 50,84 58,75" fill="#fff"/>
        <ellipse cx="50" cy="52" rx="22" ry="25" fill="#ecc4a6"/>
        <path d="M27,44 Q28,22 50,21 Q73,22 73,44 Q68,31 50,30 Q33,31 27,44 Z" fill="#cbd5e1"/>
        <path d="M36,24 Q55,20 71,32" fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>
        <circle cx="42" cy="50" r="2.7" fill="#0f172a"/><circle cx="58" cy="50" r="2.7" fill="#0f172a"/>
        <path d="M36,44 L47,45 M53,45 L64,44" stroke="#64748b" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M43,64 Q50,67 57,64" fill="none" stroke="#8a5a44" stroke-width="2.3" stroke-linecap="round"/>
      </svg>`;
    },
    flavor: {
      ru: {
        good: "Стратегически выверенный шаг — безопасность короля и центра под контролем! ",
        bad: "Красная линия пересечена! Нельзя оставлять оборону открытой! ",
        brilliant: "Блестящая спецоперация на доске — угроза полностью нейтрализована! ",
      },
      en: {
        good: "A decisive strategic move — king security and center control come first! ",
        bad: "A red line has been crossed! Never leave your defense exposed! ",
        brilliant: "A surgical tactical breakthrough — the threat is completely neutralized! ",
      },
      he: {
        good: "מהלך אסטרטגי נחוש — ביטחון המלך והשליטה במרכז מעל הכל! ",
        bad: "קו אדום נחצה! אסור להשאיר את ההגנה חשופה כך! ",
        brilliant: "מבצע טקטי מבריק על הלוח — האיום נוטרל לחלוטין! ",
      },
    },
  },
  xi: {
    id: "xi",
    label: { ru: "🇨🇳 Си Цзиньпин", en: "🇨🇳 Xi Jinping", he: "🇨🇳 שי ג׳ינפינג" },
    getAvatar(mood) {
      const bg = mood === "alert" ? "#451e1e" : "#3b1d1d";
      return `<svg viewBox="0 0 100 100" class="coach-avatar-svg"><rect width="100" height="100" rx="16" fill="${bg}"/>
        <path d="M18,100 Q22,74 50,74 Q78,74 82,100 Z" fill="#18181b"/>
        <polygon points="46,76 54,76 52,100 48,100" fill="#b91c1c"/>
        <polygon points="42,75 50,84 58,75" fill="#fff"/>
        <ellipse cx="50" cy="53" rx="24" ry="24" fill="#f0c8a0"/>
        <path d="M26,46 Q27,23 50,22 Q73,23 74,46 Q67,33 50,32 Q33,33 26,46 Z" fill="#1f2937"/>
        <path d="M37,49 Q42,47 46,49 M54,49 Q58,47 63,49" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M43,64 Q50,67 57,64" fill="none" stroke="#8a5a44" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    },
    flavor: {
      ru: {
        good: "Мудрый, гармоничный план — долгосрочное развитие приносит плоды. ",
        bad: "Нарушен баланс позиции — нужно восстановить стратегическую стабильность. ",
        brilliant: "Великолепный пятилетний план реализован за один ход! ",
      },
      en: {
        good: "A wise, harmonious plan — long-term piece development pays off. ",
        bad: "Positional harmony is disrupted — restore strategic stability. ",
        brilliant: "A grand long-term plan executed in a single decisive move! ",
      },
      he: {
        good: "תוכנית חכמה והרמונית — פיתוח לטווח ארוך מביא תוצאות. ",
        bad: "האיזון בעמדה הופר — יש להחזיר יציבות אסטרטגית. ",
        brilliant: "תוכנית אב מבריקה שבוצעה במהלך אחד מכריע! ",
      },
    },
  },
  kim: {
    id: "kim",
    label: { ru: "🇰🇵 Ким Чен Ын", en: "🇰🇵 Kim Jong Un", he: "🇰🇵 קים ג׳ונג און" },
    getAvatar(mood) {
      const bg = mood === "alert" ? "#421e28" : "#252630";
      return `<svg viewBox="0 0 100 100" class="coach-avatar-svg"><rect width="100" height="100" rx="16" fill="${bg}"/>
        <path d="M16,100 Q20,73 50,73 Q80,73 84,100 Z" fill="#27272a"/>
        <path d="M44,74 L50,82 L56,74" fill="none" stroke="#52525b" stroke-width="2.5"/>
        <ellipse cx="50" cy="54" rx="25" ry="23" fill="#f1cba6"/>
        <path d="M27,42 L25,22 Q50,17 75,22 L73,42 Q64,33 50,33 Q36,33 27,42 Z" fill="#111827"/>
        <circle cx="41" cy="51" r="2.5" fill="#111"/><circle cx="59" cy="51" r="2.5" fill="#111"/>
        <path d="M36,46 L45,47 M55,47 L64,46" stroke="#111" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M43,64 Q50,67 57,64" fill="none" stroke="#8a5a44" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    },
    flavor: {
      ru: {
        good: "Мощнейший залп по центру! Все фигуры в полной боевой готовности! ",
        bad: "Тревога! Противник прорвал периметр — немедленный контрудар! ",
        brilliant: "Абсолютный запуск ладьи прямо в лагерь соперника!! ",
      },
      en: {
        good: "Maximum firepower on the center! All pieces at full readiness! ",
        bad: "Red alert! The enemy breached the perimeter — counterattack at once! ",
        brilliant: "Total tactical launch straight into the opponent's camp!! ",
      },
      he: {
        good: "עוצמת אש מלאה על המרכז! כל הכלים בכוננות עליונה! ",
        bad: "התרעה! היריב פרץ את ההגנה — התקפת נגד מיד! ",
        brilliant: "שיגור טקטי מושלם ישר לתוך מחנה היריב!! ",
      },
    },
  },
  kirk: {
    id: "kirk",
    label: { ru: "🎤 Чарли Кирк", en: "🎤 Charlie Kirk", he: "🎤 צ׳ארלי קירק" },
    getAvatar(mood) {
      const bg = mood === "alert" ? "#3d2222" : "#222b3d";
      return `<svg viewBox="0 0 100 100" class="coach-avatar-svg"><rect width="100" height="100" rx="16" fill="${bg}"/>
        <path d="M18,100 Q22,74 50,74 Q78,74 82,100 Z" fill="#1e293b"/>
        <polygon points="44,75 50,86 56,75" fill="#f8fafc"/>
        <ellipse cx="50" cy="52" rx="23" ry="25" fill="#f3c9a8"/>
        <path d="M27,44 Q28,20 52,19 Q74,20 73,43 Q66,30 50,29 Q35,30 27,44 Z" fill="#5c3d28"/>
        <circle cx="44" cy="52" r="2.2" fill="#1e293b"/><circle cx="56" cy="52" r="2.2" fill="#1e293b"/>
        <path d="M40,48 L47,48.5 M53,48.5 L60,48" stroke="#5c3d28" stroke-width="2" stroke-linecap="round"/>
        <path d="M45,61 Q50,64 55,61" fill="none" stroke="#8a5a44" stroke-width="2" stroke-linecap="round"/>
        <rect x="70" y="64" width="8" height="16" rx="4" fill="#94a3b8"/>
        <line x1="74" y1="80" x2="74" y2="95" stroke="#64748b" stroke-width="2.5"/>
      </svg>`;
    },
    flavor: {
      ru: {
        good: "Любопытно! Факты и расчёт Stockfish полностью на твоей стороне. ",
        bad: "Стоп — фактчекинг позиции! Этот ход не выдерживает проверки логикой. ",
        brilliant: "Доказано в дебатах на доске — шах и мат аргументам соперника! ",
      },
      en: {
        good: "Curious! The facts and Stockfish calculation are completely on your side. ",
        bad: "Hold on — fact check! That move fails basic chess logic. Prove me wrong! ",
        brilliant: "Debate settled on the board — checkmate to the opponent's argument! ",
      },
      he: {
        good: "מעניין! העובדות והחישוב של Stockfish לגמרי בצד שלך. ",
        bad: "רגע — בדיקת עובדות! המהלך הזה לא עומד במבחן הלוגיקה. ",
        brilliant: "הוויכוח הוכרע על הלוח — ניצחון טקטי מוחלט! ",
      },
    },
  },
};
