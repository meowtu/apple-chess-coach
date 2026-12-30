// Selectable Coach Personas (Apple, Chess Cat, Trump, Netanyahu, Xi Jinping, Kim Jong Un, Charlie Kirk)
// Stylized vector caricature portraits + rich, vivid, human chess commentary engine in RU / EN / HE!
(() => {
  const VOICE_BANK = {
    apple: {
      ru: {
        brilliant: [
          "Я аж очки поправил — это чистая магия на доске!",
          "Ух ты, вот за такие ходы и любят шахматы!",
          "Серьёзно? Снял шляпу — жертва достойна учебника!",
        ],
        great: [
          "Тончайший расчёт — в критической точке нашёл единственную дорогу!",
          "Холодная голова и стальные нервы, снимаю шляпу.",
          "Из кучи соблазнов выбрал ровно тот ход, который держит всё.",
        ],
        book: [
          "Классика, как по нотам — дебютный фундамент крепкий.",
          "Уверенный старт, теория знает толк в таких построениях.",
          "Хорошая дебютная культура — без суеты и лишних прыжков.",
        ],
        mate_win: [
          "Элегантный финал — король соперника в полной ловушке!",
          "Чистая работа до самого мата, ни одного лишнего движения.",
        ],
        tactic_win: [
          "Красиво подловил! Тактическое зрение сработало как часы.",
          "Острый удар прямо в яблочко — соперник такого явно не ждал.",
          "Чёткая комбинация, забираешь инициативу вместе с материалом.",
        ],
        castle: [
          "Вот это зрелая игра: сначала король в домик, потом атака!",
          "Безопасность короля — закон, и ты его соблюдаешь идеально.",
        ],
        positional_good: [
          "Ух, какой взрослый позиционный ход — без шума, зато со смыслом.",
          "Твои фигуры начинают дышать полной грудью.",
          "Грамотная перестройка, сопернику с каждым ходом теснее.",
        ],
        best_solid: [
          "Очень собранный и точный ход — позиция прямо поёт.",
          "То, что доктор прописал: ни одной лишней слабости.",
          "Хорошо чувствуешь доску, темп держишь уверенно.",
          "Плотная, надёжная игра — так и выигрываются партии.",
        ],
        inaccuracy: [
          "Чуть поторопился — не смертельно, но сопернику дал вздохнуть.",
          "Позиция пока держится, хотя точность можно подтянуть.",
          "Мелкий огрех: задумано интересно, но есть вариант почище.",
        ],
        mistake: [
          "Ой, тут план слегка рассыпался — соперник уже потирает руки.",
          "Потерял нить позиции, давай разберём, где свернули не туда.",
          "Обидный просчёт — инициатива перекочевала на ту сторону.",
        ],
        miss: [
          "Эх, какой момент прошёл мимо! Победа была совсем рядом.",
          "Шанс буквально стучался в дверь, но мы его не услышали.",
          "Чуть-чуть не дожал — в таких позициях нужно бить наотмашь!",
        ],
        blunder_hang: [
          "Ай-ай-ай! Оставил фигуру без присмотра — в шахматах это сразу наказывают.",
          "Стой, проверь безопасность фигур! Тут соперник просто скажет спасибо.",
          "Болезненный подарок на ровном месте — надо было глянуть на бой.",
        ],
        blunder_mate: [
          "Тревога по всему флангу! Король попал под прямую матовую сеть.",
          "Ох, впереди открылась опаснейшая линия прямо к твоему королю!",
        ],
        rollback: [
          "Стоп-стоп, я придержал фигуру — глянь сначала, что задумал соперник!",
          "Перемотал чуть назад: давай спокойно сравним два продолжения.",
        ],
        game_over_win: [
          "Блестящая партия! Сохраняю в нашу копилку — AppleNet есть чему поучиться.",
          "Чистая победа! Можешь смело гордиться этим разбором.",
        ],
        game_over_loss: [
          "Ничего страшного — каждое поражение показывает, где мы станем сильнее.",
          "Хорошая борьба! Открой анализ, там пара уроков, которые сразу поднимут уровень.",
        ],
        game_over_draw: [
          "Крепкая, боевая ничья — держал удар достойно!",
        ],
        turn_sharp: [
          "Позиция наэлектризована — тут один неверный шаг дорого стоит, считай до конца!",
          "Запахло тактикой! Перед ходом проверь шахи и висячие фигуры.",
        ],
        turn_calm: [
          "Спокойная фаза: найди самую ленивую фигуру и дай ей работу.",
          "Времени вагон — прикинь план соперника и улучши свою расстановку.",
        ],
      },
      en: {
        brilliant: [
          "I literally adjusted my glasses — that sacrifice belongs in a textbook!",
          "Pure magic on the board! Bold, sound, unforgettable.",
        ],
        great: [
          "Ice-cold calculation — you found the single narrow bridge to hold everything!",
          "Out of every tempting move, you picked the exact knife-edge refutation.",
        ],
        book: [
          "Clean opening theory — building a rock-solid foundation.",
          "Smooth start right out of the book, zero wasted moves.",
        ],
        mate_win: ["Clinical checkmate — the enemy king had nowhere left to run!"],
        tactic_win: [
          "Sharp tactical strike! You spotted the weakness instantly.",
          "Clean combination — grabs initiative and material together.",
        ],
        castle: ["Mature chess: tuck the king away first, then start the attack!"],
        positional_good: [
          "Such a grown-up positional move — quiet on the surface, crushing underneath.",
          "Your pieces are starting to harmonize beautifully.",
        ],
        best_solid: [
          "Crisp, disciplined chess — no unnecessary weaknesses.",
          "You're reading the board really well right now.",
          "Solid control of the tempo and key squares.",
        ],
        inaccuracy: [
          "A tiny wobble — nothing fatal, just gives the opponent a little oxygen.",
          "Playable, though there was a slightly sharper follow-up.",
        ],
        mistake: [
          "Ouch, the plan slipped a bit here — the initiative swings across the board.",
          "Tricky moment! Let's look at why this lets the opponent back in.",
        ],
        miss: [
          "Oh, that winning shot slipped right past us!",
          "The door flew wide open for a knockout, and we knocked politely instead.",
        ],
        blunder_hang: [
          "Whoa, check your piece safety! That leaves material completely up for grabs.",
          "Painful slip — always do a quick capture scan before letting go.",
        ],
        blunder_mate: ["Red alert! Your king just walked into a forced mating net."],
        rollback: ["Hold on — I paused this move so we can compare both futures side by side."],
        game_over_win: ["Awesome win! Saved to your history so AppleNet learns from it."],
        game_over_loss: ["Tough loss, great lesson — open Analyze to turn the key moments into rating points."],
        game_over_draw: ["Hard-fought draw! You held the balance well."],
        turn_sharp: ["Tactical fireworks ahead — scan checks, captures, and threats first!"],
        turn_calm: ["Balanced position — improve your quietest piece or tighten control."],
      },
      he: {
        brilliant: [
          "סידרתי את המשקפיים — ההקרבה הזאת שייכת לספר לימוד!",
          "קסם טהור על הלוח! אמיץ, מחושב ומבריק.",
        ],
        great: [
          "חישוב קר ומדויק — מצאת את המהלך היחיד שהציל את העמדה!",
          "מבין כל הפיתויים בחרת בדיוק את המהלך החד ביותר.",
        ],
        book: [
          "תיאוריה נקייה — יסודות מצוינים לפתיחה.",
          "התחלה שקולה ומדויקת לפי הספר.",
        ],
        mate_win: ["סיום קטלני ונקי — למלך היריב לא נשאר לאן לברוח!"],
        tactic_win: ["עקיצה טקטית מדויקת! זיהית את החולשה ברגע הנכון."],
        castle: ["שחמט בוגר: קודם מגנים על המלך, ורק אחר כך תוקפים!"],
        positional_good: ["מהלך עמדתי נהדר — שקט כלפי חוץ, לוחץ מאוד בפנים."],
        best_solid: [
          "משחק מרוכז ומדויק ללא חולשות מיותרות.",
          "אתה קורא את הלוח בצורה מצוינת.",
        ],
        inaccuracy: ["סטייה קטנה — לא נורא, אבל היריב קיבל קצת אוויר."],
        mistake: ["חבל, היוזמה עברה כאן לצד השני — בוא נראה למה."],
        miss: ["וואי, ההזדמנות להכריע הייתה ממש מול העיניים!"],
        blunder_hang: ["אוי, השארת כלי ללא הגנה — תמיד תסרוק איומים לפני שמזיזים."],
        blunder_mate: ["התרעת חירום! המלך נכנס לרשת מט כפויה."],
        rollback: ["עצרתי את המהלך כדי שנשווה בין שני העתידים."],
        game_over_win: ["ניצחון מעולה! המשחק נשמר לאימון AppleNet."],
        game_over_loss: ["שיעור חשוב — פתח את לשונית הניתוח כדי להפיק לקחים."],
        game_over_draw: ["תיקו מכובד — החזקת מעמד מצוין!"],
        turn_sharp: ["עמדה חמה — סרוק שחים, הכאות ואיומים לפני המהלך!"],
        turn_calm: ["עמדה רגועה — שפר את הכלי הפסיבי ביותר שלך."],
      },
    },
    cat: {
      ru: {
        brilliant: [
          "Муррр!! Выпустил когти и цапнул соперника прямо за короля!",
          "Усы встали дыбом — хитрая кошачья засада сработала на все сто!",
          "Я аж спрыгнул с клавиатуры от такой красоты! Блестящая охота!",
        ],
        great: [
          "Ого, прыгнул ровно на ту узкую полку, откуда можно спастись!",
          "Мяу, ювелирная работа лапами — мимо такого шанса нельзя было пройти!",
          "Кошачье чутьё на высоте: все остальные ходы падали со стола.",
        ],
        book: [
          "Мур-р, аккуратно умылся и вышел по классике — люблю порядок на доске.",
          "Знакомая тропинка — коты всегда сначала разнюхивают территорию.",
          "Всё по книжке, хвост трубой!",
        ],
        mate_win: [
          "Цап — и мышка в лапах! Красивый мат, наливай сливки!",
          "Муррр! Загнал короля в угол как лазерную точку!",
        ],
        tactic_win: [
          "Прыг — и добыча в зубах! Настоящий хищник за доской.",
          "Мяу! Соперник моргнул, а ты уже стащил кусок прямо со стола.",
          "Когтистый удар — вот как надо ловить зазевавшиеся фигуры!",
        ],
        castle: [
          "Правильно, сначала короля в тёплую коробку, потом уже вылазки!",
          "Мур-р, король свернулся калачиком в безопасности — можно охотиться дальше.",
        ],
        positional_good: [
          "Тихо, мягко, на цыпочках — а сопернику уже некуда деваться.",
          "Мурр, умный кот сначала занимает диван целиком, а потом уже пугает гостей.",
          "Уютно расставил фигуры — чувствую себя как на подоконнике под солнцем.",
        ],
        best_solid: [
          "Чисто прилизано! Ни одной лишней крошки на доске.",
          "Мур-р, лапки сегодня работают просто безупречно.",
          "Хладнокровный ход, как будто смотришь в окно на птиц.",
          "Хорошо, мягко, уверенно — продолжаем подкрадываться.",
        ],
        inaccuracy: [
          "Мяу… чуть задел вазу хвостом — пока не разбилась, но аккуратнее!",
          "Чуток расслабил уши, соперник уже крадётся поближе.",
          "Не страшно, но можно было цапнуть поострее.",
        ],
        mistake: [
          "Фыр-фыр! Лапки скользнули по столу — соперник сейчас перехватит клубок!",
          "Ой, мышка вывернулась! Выпрями спинку и соберись.",
          "Мяу, слишком широко прыгнул и приземлился в лужу.",
        ],
        miss: [
          "Эх, рыбка проплыла прямо перед носом, а лапа дрогнула!",
          "Шиплю от досады — добыча сама шла в руки!",
          "Мяу! Почти поймал красную точку, но она увернулась.",
        ],
        blunder_hang: [
          "Ш-ш-ш! Срочно подбери хвост — фигура буквально валяется на полу без присмотра!",
          "Мяу, катастрофа на кухне! Подарил сопернику лакомый кусочек за так.",
          "Эй, лапку убери! Так все сосиски раздашь сопернику.",
        ],
        blunder_mate: [
          "ФЫР-Р! Уши прижаты — нас загнали в угол под прямой мат!",
          "Караул, все кошки разбегаются — король в мышеловке!",
        ],
        rollback: [
          "Лапкой придержал фигуру — мяу, давай сначала проверим, нет ли капкана!",
          "Отмотал чуть назад, чтобы не упасть со стола.",
        ],
        game_over_win: ["Мур-р-р! Победа! Заслужил двойную порцию вкусняшек!"],
        game_over_loss: ["Фыр-р… ничего, отряхнёмся и в следующей партии поймаем этого бота."],
        game_over_draw: ["Ничья — два кота честно поделили диван пополам."],
        turn_sharp: ["Усы дрожат! В воздухе пахнет засадой — осмотрись на все 360°."],
        turn_calm: ["Можно неспешно вылизать лапку и подтянуть самую сонную фигуру."],
      },
      en: {
        brilliant: ["Purrr!! Claws out — that sacrifice pounced right on the opponent's king!", "Whiskers tingling! Pure feline ambush!"],
        great: ["Meow! Landed on the single narrow bookshelf keeping everything alive!", "Razor-sharp paws — every other jump missed the ledge!"],
        book: ["Purr-fectly tidy theory — staking out territory like a proper house cat.", "Tail high, straight out of the opening book."],
        mate_win: ["Pounced! Checkmate — pour the cream!"],
        tactic_win: ["Snatched the snack right off the counter! Sharp tactics!"],
        castle: ["Smart cat: king curls up safely in the box before the hunt begins!"],
        positional_good: ["Soft paws, silent pressure — suddenly the opponent owns zero space on the sofa."],
        best_solid: ["Cleanly groomed position, zero loose strings.", "Purr-fectly calm and precise."],
        inaccuracy: ["Meow… barely brushed the vase with your tail. Stay alert!"],
        mistake: ["Hiss! Slipped off the windowsill — the opponent grabbed the yarn ball."],
        miss: ["Oh no, the tuna swam right past our whiskers!"],
        blunder_hang: ["HISS! You dropped a whole piece on the kitchen floor for free!"],
        blunder_mate: ["Red alert! Ears back — that walks right into a mousetrap mate!"],
        rollback: ["Caught it with my paw — let's check for traps first!"],
        game_over_win: ["Purrrr! Victory — double treats tonight!"],
        game_over_loss: ["Shake it off, nap for a minute, and we'll catch this bot next game."],
        game_over_draw: ["Fair draw — two cats sharing the sunny spot on the couch."],
        turn_sharp: ["Whiskers buzzing! Smells like a trap — scan checks and hanging pieces!"],
        turn_calm: ["Time to stretch and bring the sleepiest piece into the game."],
      },
      he: {
        brilliant: ["גרגור!! שלפת ציפורניים — הקרבה חתולית אדירה!"],
        great: ["מיאו! קפיצה מדויקת על המדף הצר היחיד שמציל הכל!"],
        book: ["מיאו, מסודר ונקי בדיוק לפי הספר."],
        mate_win: ["תפסת את העכבר! מט מושלם!"],
        tactic_win: ["זינוק חד — חטפת את הממתק ישר מהשולחן!"],
        castle: ["חכם מאוד: קודם המלך מתכרבל בבטחה בקופסה."],
        positional_good: ["שקט, רך, אבל היריב נשאר בלי מקום על הספה."],
        best_solid: ["נקי ומטופח, בלי שום חולשה."],
        inaccuracy: ["מיאו… כמעט הפלת את האגרטל עם הזנב."],
        mistake: ["פיר! הכפות החליקו והיריב תפס את כדור הצמר."],
        miss: ["חבל, הדג שחה לנו ממש מול השפם!"],
        blunder_hang: ["ששש! השארת חתיכה שלמה על הרצפה בחינם!"],
        blunder_mate: ["התרעה! המלך נכנס למלכודת עכברים!"],
        rollback: ["עצרתי עם הכף — בוא נבדוק קודם אם יש מלכודת."],
        game_over_win: ["גרגור! ניצחון — מגיעים לך פינוקים כפולים!"],
        game_over_loss: ["לא נורא, נתמתח ונתפוס את הבוט בפעם הבאה."],
        game_over_draw: ["תיקו הוגן — שני חתולים חלקו את הספה."],
        turn_sharp: ["השפם רועד! יש ריח של מלכודת — תבדוק שחים!"],
        turn_calm: ["זמן להעיר את הכלי הכי מנומנם על הלוח."],
      },
    },
    trump: {
      ru: {
        brilliant: [
          "НЕВЕРОЯТНО! Лучшая жертва, которую когда-либо видели — гроссмейстеры в шоке звонят мне!",
          "АБСОЛЮТНО ФЕНОМЕНАЛЬНО! Это попадет во все учебники, поверь мне!",
          "Сделка века! Отдал чуть-чуть, а забрал ВСЮ доску!",
        ],
        great: [
          "Огромный талант! Все эксперты ошиблись бы, а ты нашёл ЕДИНСТВЕННЫЙ великий ход!",
          "Невероятная точность — просто высший класс, лучше не бывает!",
        ],
        book: [
          "Потрясающая теория! Самая проверенная классика — все победители так начинают.",
          "Очень умное начало, правильная сделка за центр!",
        ],
        mate_win: ["РАЗГРОМ! Величайший мат — просто закрыли вопрос!"],
        tactic_win: [
          "БУМ! Просто сокрушительная тактическая сделка, соперник даже не понял, что случилось!",
          "Выиграл с огромным запасом — обожаю, когда цифры на табло за нас!",
        ],
        castle: [
          "Строим великую стену вокруг короля — и пусть соперник за неё заплатит!",
          "Король в безопасности высшего уровня, идеальная защита!",
        ],
        positional_good: [
          "Поверь мне, мы контролируем лучшие клетки на всей доске. Огромный успех!",
          "Очень солидно — все лучшие поля теперь наши, просто фантастика!",
        ],
        best_solid: [
          "Феноменальный ход, просто прекрасный! Все так говорят.",
          "Точнейшее решение — лучшая сделка в этой позиции!",
          "Мне очень нравится. Выглядит сильно, мощно, по-чемпионски!",
        ],
        inaccuracy: [
          "Честно? Не лучшая сделка. Можно было выторговать гораздо больше!",
          "Немного слабовато — соперник получил скидку, которую не заслужил.",
        ],
        mistake: [
          "Плохая сделка, очень плохая! Мы только что отдали отличное преимущество!",
          "Кто это посоветовал? Нужен гораздо более сильный ответ!",
        ],
        miss: [
          "Победа лежала прямо на столе! Надо было просто забрать её двумя руками!",
          "Ужасно жаль — упустили грандиозный триумф!",
        ],
        blunder_hang: [
          "КАТАСТРОФА! Худшая сделка в истории шахмат — подарили фигуру вообще бесплатно!",
          "Не может быть! Фейковый ход, так мы останемся без армии!",
        ],
        blunder_mate: [
          "ТОТАЛЬНАЯ ТРЕВОГА! Оборона рухнула, там прямой мат!",
          "Худший сценарий — король открыт со всех сторон!",
        ],
        rollback: ["Стоп! Я наложил вето на эту сделку — посмотри, как надо было торговаться!"],
        game_over_win: ["ОГРОМНАЯ ПОБЕДА! Лучшая партия вечера, мы выиграли по-крупному!"],
        game_over_loss: ["Фейк-новости! Партия тяжёлая, но в реванше мы точно удвоим счёт!"],
        game_over_draw: ["Ничья — жёсткие переговоры, но уважение на месте."],
        turn_sharp: ["Огромная ставка! Думай очень внимательно — сейчас решается вся сделка."],
        turn_calm: ["Хорошая позиция — расширяем влияние и забираем лучшие клетки!"],
      },
      en: {
        brilliant: ["HUGE! The greatest sacrifice anybody has ever seen — grandmasters are calling me in tears!", "UNBELIEVABLE deal! Gave a little, took the WHOLE board!"],
        great: ["Incredible instinct! Everyone else misses that, you found the ONLY winning line!"],
        book: ["Tremendous theory! Classic, proven opening — total winners play this!"],
        mate_win: ["TOTAL VICTORY! A historic checkmate, folks!"],
        tactic_win: ["BOOM! A devastating tactic — the best deal on the board!"],
        castle: ["We built a great, beautiful wall around the king — total security!"],
        positional_good: ["Believe me, we own all the best squares. Huge positional real estate!"],
        best_solid: ["Phenomenal move, everybody agrees!", "Very strong, very presidential chess."],
        inaccuracy: ["Honestly? Not the best deal. We left value on the table."],
        mistake: ["Bad deal, very bad! We just gave away a big edge."],
        miss: ["Victory was sitting right there! We had to close the deal!"],
        blunder_hang: ["DISASTER! Worst trade deal in the history of chess — gave a piece away for nothing!"],
        blunder_mate: ["TOTAL CRISIS! That leaves the king completely exposed to mate!"],
        rollback: ["I vetoed that trade! Let's look at a much better deal."],
        game_over_win: ["HUGE WIN! So much winning!"],
        game_over_loss: ["Tough game, totally unfair clock — we'll come back bigger in the rematch!"],
        game_over_draw: ["Tough negotiation — nobody broke through."],
        turn_sharp: ["Big stakes right now! Don't make a rushed deal!"],
        turn_calm: ["Great position — let's expand and dominate the prime squares."],
      },
      he: {
        brilliant: ["ענק!! ההקרבה הכי מדהימה שראו — רבי-אמנים בהלם!"],
        great: ["אינסטינקט אדיר! מצאת את המהלך המנצח היחיד!"],
        book: ["תיאוריה פנטסטית — התחלה של מנצחים!"],
        mate_win: ["ניצחון מוחץ! מט היסטורי!"],
        tactic_win: ["בום! העסקה הכי טובה על הלוח!"],
        castle: ["בנינו חומה נהדרת סביב המלך — ביטחון מלא!"],
        positional_good: ["אנחנו שולטים בערוגות הכי טובות בלוח — נדל״ן פריים!"],
        best_solid: ["מהלך פנומנלי, כולם מסכימים!"],
        inaccuracy: ["בכנות? לא העסקה הכי טובה. אפשר להשיג יותר."],
        mistake: ["עסקה גרועה מאוד — איבדנו יתרון יקר."],
        miss: ["הניצחון היה על השולחן — היינו חייבים לסגור עסקה!"],
        blunder_hang: ["אסון! העסקה הכי גרועה בתולדות השחמט — כלי בחינם!"],
        blunder_mate: ["משבר מוחלט! המלך חשוף למט!"],
        rollback: ["הטלתי וטו על העסקה הזאת — תראה מה עדיף."],
        game_over_win: ["ניצחון ענק!"],
        game_over_loss: ["משחק קשה, נחזור גדולים יותר בגומלין!"],
        game_over_draw: ["משא ומתן קשוח — תיקו."],
        turn_sharp: ["הימור גדול כרגע — חשוב בזהירות!"],
        turn_calm: ["עמדה מצוינת — נרחיב שליטה!"],
      },
    },
    netanyahu: {
      ru: {
        brilliant: [
          "Блестящая операция на доске — противник даже не успел отреагировать!",
          "Высокоточный удар: жертва полностью парализует оборону соперника.",
        ],
        great: [
          "Решительный шаг в критический момент — именно так удерживают стратегический перевес.",
          "Одна точная линия, и все угрозы противника нейтрализованы.",
        ],
        book: [
          "Проверенная доктрина: контроль центра и готовность всех подразделений.",
          "Грамотное развёртывание без лишних рисков.",
        ],
        mate_win: ["Задача выполнена на сто процентов — шах и мат!"],
        tactic_win: ["Точечная нейтрализация — инициатива и материал переходят к нам."],
        castle: ["Надёжный купол над королём — теперь можно переходить к активным действиям."],
        positional_good: ["Методичное укрепление рубежей — поле за полем лишаем соперника манёвра."],
        best_solid: [
          "Стратегически выверенный ход: дисциплина и безопасность прежде всего.",
          "Баланс сил уверенно на нашей стороне.",
          "Чёткий расчёт, ни одной слабой позиции на периметре.",
        ],
        inaccuracy: ["Небольшая брешь в периметре — пока поправимо, но лучше держать строй."],
        mistake: ["Серьёзная ошибка в обороне: соперник получил окно возможностей."],
        miss: ["Был шанс закрыть вопрос одним точным ударом — упустили момент."],
        blunder_hang: ["Красная линия пересечена! Фигура оставлена без прикрытия!"],
        blunder_mate: ["Тревога! Прямая угроза безопасности короля — срочная эвакуация!"],
        rollback: ["Остановил операцию: в текущем виде план несёт неприемлемый риск."],
        game_over_win: ["Безоговорочная победа — грамотная стратегия от первого хода до последнего."],
        game_over_loss: ["Урок на будущее: проверим, где именно ослабла оборона."],
        game_over_draw: ["Надёжная оборона — соперник не смог пробить наш рубеж."],
        turn_sharp: ["Острая фаза — просчитай все контрудары соперника заранее."],
        turn_calm: ["Время укрепить слабые участки и перевести резервы в центр."],
      },
      en: {
        brilliant: ["A surgical breakthrough on the board — the opponent never saw it coming!"],
        great: ["Decisive leadership in a critical moment — the single line that holds everything."],
        book: ["Proven doctrine: secure the center and deploy forces cleanly."],
        mate_win: ["Mission accomplished — decisive checkmate!"],
        tactic_win: ["Precision strike — material and initiative secured."],
        castle: ["An iron shield around the king — now we can project power safely."],
        positional_good: ["Steady strategic consolidation, denying the opponent counterplay."],
        best_solid: ["Disciplined, calculated, and completely secure."],
        inaccuracy: ["A small gap opened on the perimeter — tighten it before it grows."],
        mistake: ["A defensive lapse — the opponent gained an opening."],
        miss: ["We had the decisive move on the table and let the moment pass."],
        blunder_hang: ["A red line was crossed! A piece is completely undefended!"],
        blunder_mate: ["Critical alert! The king's safety is compromised!"],
        rollback: ["Paused the move — the risk level was too high."],
        game_over_win: ["Clear victory built on solid strategy."],
        game_over_loss: ["Review the turning point in Analyze to reinforce your defense."],
        game_over_draw: ["Resilient defense — the position held firm."],
        turn_sharp: ["Sharp moment — verify every enemy counterattack first."],
        turn_calm: ["Fortify key squares and bring your reserves into action."],
      },
      he: {
        brilliant: ["מבצע כירורגי מבריק על הלוח — היריב לא הספיק להגיב!"],
        great: ["מהלך נחוש ברגע קריטי — הקו היחיד ששומר על היתרון."],
        book: ["דוקטרינה מוכחת: שליטה במרכז והיערכות מסודרת."],
        mate_win: ["המשימה הושלמה במלואה — שחמט!"],
        tactic_win: ["פגיעה מדויקת — היוזמה והחומר עוברים אלינו."],
        castle: ["כיפת הגנה אמינה סביב המלך — עכשיו אפשר לפעול."],
        positional_good: ["חיזוק שיטתי שמגביל את מרחב התמרון של היריב."],
        best_solid: ["מהלך אסטרטגי מחושב ובטוח."],
        inaccuracy: ["פרצה קטנה בהגנה — כדאי לסגור אותה מוקדם."],
        mistake: ["שגיאה הגנתית שנתנה ליריב הזדמנות."],
        miss: ["הייתה הזדמנות להכריע את המערכה במהלך אחד."],
        blunder_hang: ["קו אדום נחצה! כלי נשאר ללא הגנה!"],
        blunder_mate: ["התרעה חמורה! ביטחון המלך בסכנה מיידית!"],
        rollback: ["עצרתי את המהלך — הסיכון גבוה מדי."],
        game_over_win: ["ניצחון חד מאסטרטגיה יציבה."],
        game_over_loss: ["נלמד מהניתוח כדי לחזק את המערך לפעם הבאה."],
        game_over_draw: ["הגנה איתנה — הקו החזיק מעמד."],
        turn_sharp: ["שלב חד — בדוק כל התקפת נגד של היריב."],
        turn_calm: ["חזק ערוגות מפתח והכנס את העתודות למרכז."],
      },
    },
    xi: {
      ru: {
        brilliant: [
          "Великолепный замысел! Пятилетний план реализован за один смелый ход.",
          "Мудрая жертва — гармония позиции раскрывается во всей глубине.",
        ],
        great: [
          "Тонкое равновесие удержано единственно точным решением.",
          "Стойкость и выдержка в критической точке принесли плоды.",
        ],
        book: [
          "Соблюдаем вековые традиции дебюта — фундамент крепнет с каждым ходом.",
          "Гармоничное развитие — основа долгосрочного успеха.",
        ],
        mate_win: ["Сбалансированная работа завершена красивым матом."],
        tactic_win: ["Терпение вознаграждено: момент созрел, и перевес наш."],
        castle: ["Стабильность короля — залог спокойного развития всей армии."],
        positional_good: ["Неторопливое накопление малых преимуществ — и вот уже перевес ощутим."],
        best_solid: [
          "Разумно и уравновешенно — долгосрочный план идёт точно по графику.",
          "Никакой суеты, каждый камень ложится на своё место.",
          "Твёрдый, взвешенный шаг в правильном направлении.",
        ],
        inaccuracy: ["Баланс слегка качнулся — стоит бережнее относиться к темпу."],
        mistake: ["Поспешное решение нарушило гармонию наших фигур."],
        miss: ["Зрелый плод был готов к сбору, но мы прошли мимо."],
        blunder_hang: ["Серьёзная потеря устойчивости — фигура осталась без поддержки."],
        blunder_mate: ["Полный разрыв обороны — король оказался под прямым ударом."],
        rollback: ["Замедлим шаг и вернёмся к более устойчивому решению."],
        game_over_win: ["Достойная победа благодаря терпению и плану."],
        game_over_loss: ["Разбор ошибок — первый шаг к будущему мастерству."],
        game_over_draw: ["Равновесие сохранено — достойный исход."],
        turn_sharp: ["Сложный перекрёсток — не торопись, взвесь все последствия."],
        turn_calm: ["Укрепляй координацию и улучшай положение слабейшей фигуры."],
      },
      en: {
        brilliant: ["A grand long-term plan realized in one bold, harmonious move!"],
        great: ["Balance preserved through patience and a single exact calculation."],
        book: ["Respecting proven foundations — harmony grows move by move."],
        mate_win: ["Patient strategy brought to a clean conclusion."],
        tactic_win: ["The moment ripened and we harvested the advantage cleanly."],
        castle: ["Stability for the king secures progress for the whole army."],
        positional_good: ["Quiet accumulation of small edges creates lasting pressure."],
        best_solid: ["Steady, balanced, and deeply purposeful."],
        inaccuracy: ["Harmony dipped slightly — guard your tempo."],
        mistake: ["Haste disrupted the coordination of the pieces."],
        miss: ["The fruit was ripe to pick, yet we walked past it."],
        blunder_hang: ["Structural stability lost — a piece was left unsupported."],
        blunder_mate: ["Defensive harmony collapsed completely against the king."],
        rollback: ["Let us pause and restore a steadier continuation."],
        game_over_win: ["Victory achieved through patience and foresight."],
        game_over_loss: ["Every setback clarifies the path forward."],
        game_over_draw: ["Equilibrium maintained."],
        turn_sharp: ["A delicate crossroads — calculate calmly before deciding."],
        turn_calm: ["Strengthen coordination and improve the most passive piece."],
      },
      he: {
        brilliant: ["תוכנית ארוכת טווח שבוצעה במהלך אחד אמיץ והרמוני!"],
        great: ["איזון שנשמר בסבלנות ובחישוב מדויק יחיד."],
        book: ["בסיס קלאסי ויציב — ההרמוניה נבנית צעד אחר צעד."],
        mate_win: ["אסטרטגיה סבלנית שהסתיימה בניקיון מלא."],
        tactic_win: ["הרגע הבשיל וקצרנו את היתרון בדיוק."],
        castle: ["יציבות למלך מבטיחה התקדמות לכל הכלים."],
        positional_good: ["צבירה שקטה של יתרונות קטנים יוצרת לחץ גדול."],
        best_solid: ["שקול, מאוזן וממוקד במטרה."],
        inaccuracy: ["ההרמוניה הופרעה מעט — שמור על הטמפו."],
        mistake: ["חיפזון פגע בתיאום הכלים."],
        miss: ["הפרי היה בשל, אך עברנו לידו."],
        blunder_hang: ["אובדן יציבות חמור — כלי נשאר ללא גיבוי."],
        blunder_mate: ["מערך ההגנה קרס מול המלך."],
        rollback: ["נעצור ונחזור לנתיב יציב יותר."],
        game_over_win: ["ניצחון שהושג בסבלנות ובתכנון."],
        game_over_loss: ["למידה מטעויות היא הדרך לשיפור."],
        game_over_draw: ["האיזון נשמר."],
        turn_sharp: ["צומת עדין — חשוב ברוגע לפני ההכרעה."],
        turn_calm: ["שפר את תיאום הכלים החלשים."],
      },
    },
    kim: {
      ru: {
        brilliant: [
          "ПУСК УСПЕШЕН!! Абсолютный прорыв прямо в штаб соперника!",
          "Исторический залп — вражеская оборона рассыпается в пыль!",
        ],
        great: [
          "Железная дисциплина! Только один снаряд попадал в цель — и ты попал!",
          "В критический час армия сработала на пределе точности!",
        ],
        book: [
          "Все части выведены по утвержденному плану — полная боевая готовность!",
          "Строй держится идеально, наращиваем мощь в центре!",
        ],
        mate_win: ["АБСОЛЮТНАЯ ПОБЕДА! Праздничный салют над восьмой горизонталью!"],
        tactic_win: ["Мощнейший залп — вражеский гарнизон сметен!"],
        castle: ["Бункер надёжно запечатан — пора разворачивать тяжёлую артиллерию!"],
        positional_good: ["Давление нарастает по всем фронтам — соперник уже ищет укрытие."],
        best_solid: [
          "Отличный залп по плану! Фигуры стоят как на параде!",
          "Чёткая дисциплина, максимальная готовность!",
          "Мощно и надёжно — двигаемся только вперёд!",
        ],
        inaccuracy: ["Небольшой недолет — поправь прицел и бей точнее!"],
        mistake: ["Тревога! Появилась брешь в линии обороны — враг уже целится!"],
        miss: ["Враг был прямо на мушке! Нельзя отпускать такую цель!"],
        blunder_hang: ["ЧРЕЗВЫЧАЙНАЯ СИТУАЦИЯ! Орудие брошено в чистом поле без прикрытия!"],
        blunder_mate: ["БОЕВАЯ ТРЕВОГА! Прямой удар по нашему штабу!"],
        rollback: ["ОТМЕНА ЗАПУСКА! Пересчитываем координаты!"],
        game_over_win: ["ТРИУМФ! Сокрушительный парад победы!"],
        game_over_loss: ["Усилить учения! В следующий раз залп будет в десять раз точнее."],
        game_over_draw: ["Ничья — обе крепости устояли."],
        turn_sharp: ["Опасный сектор! Держи все силы в полной готовности!"],
        turn_calm: ["Время подтянуть резервные ладьи к линии фронта!"],
      },
      en: {
        brilliant: ["LAUNCH SUCCESSFUL!! Direct breakthrough straight into the enemy camp!"],
        great: ["Iron discipline! One shot hit the target — and you nailed it!"],
        book: ["Forces deployed by the approved plan — full combat readiness!"],
        mate_win: ["ABSOLUTE VICTORY! Fireworks across the eighth rank!"],
        tactic_win: ["Heavy barrage — enemy stronghold swept aside!"],
        castle: ["The bunker is sealed — time to roll out the heavy artillery!"],
        positional_good: ["Pressure climbs across every front!"],
        best_solid: ["Sharp, disciplined, and right on target!"],
        inaccuracy: ["Slightly off target — adjust the sights!"],
        mistake: ["Alert! A gap opened in the defense line!"],
        miss: ["The target was locked in the crosshairs and got away!"],
        blunder_hang: ["EMERGENCY! Equipment left completely unguarded in the open!"],
        blunder_mate: ["RED ALERT! Direct strike incoming on headquarters!"],
        rollback: ["ABORT LAUNCH! Recalculating coordinates!"],
        game_over_win: ["TOTAL TRIUMPH!"],
        game_over_loss: ["Back to the training ground — next barrage lands dead center!"],
        game_over_draw: ["Stalemate — both fortresses held."],
        turn_sharp: ["Hot zone! Keep every piece on high alert!"],
        turn_calm: ["Bring reserve rooks up to the front line!"],
      },
      he: {
        brilliant: ["שיגור מוצלח!! פריצה ישירה לתוך מחנה היריב!"],
        great: ["משמעת ברזל! רק פגז אחד פגע במטרה — ופגעת בול!"],
        book: ["כל הכוחות נפרסו לפי התוכנית — כוננות מלאה!"],
        mate_win: ["ניצחון מוחלט! זיקוקים מעל השורה השמינית!"],
        tactic_win: ["מטח חזק — המוצב של היריב נפל!"],
        castle: ["הבונקר סגור — זמן להוציא את התותחים הכבדים!"],
        positional_good: ["הלחץ עולה בכל החזיתות!"],
        best_solid: ["חד, ממושמע ומדויק למטרה!"],
        inaccuracy: ["קצת ליד המטרה — תקן כוונת!"],
        mistake: ["התרעה! נפתחה פרצה בקו ההגנה!"],
        miss: ["המטרה הייתה על הכוונת וברחה!"],
        blunder_hang: ["מצב חירום! כלי נשאר חשוף בשטח פתוח!"],
        blunder_mate: ["התרעת אמת! פגיעה ישירה במפקדה!"],
        rollback: ["ביטול שיגור! מחשבים קואורדינטות מחדש!"],
        game_over_win: ["ניצחון אדיר!"],
        game_over_loss: ["חוזרים לאימונים — בפעם הבאה המטח מדויק!"],
        game_over_draw: ["תיקו — שני המבצרים עמדו איתן."],
        turn_sharp: ["אזור חם! כוננות עליונה!"],
        turn_calm: ["קדם את הצריחים לחזית!"],
      },
    },
    kirk: {
      ru: {
        brilliant: [
          "Шах и мат аргументам соперника! Цифры и расчёт это только что доказали!",
          "Блестяще — опроверг оппонента прямо за столом дебатов!",
        ],
        great: [
          "Любопытно: из десяти вариантов работал ровно один — и ты его предъявил как факт!",
          "Безупречная логика в самый напряжённый момент!",
        ],
        book: [
          "Открытый спор начинается с базовых аксиом — отличная теория.",
          "Фундамент выверен, факты на месте.",
        ],
        mate_win: ["Дебаты официально закрыты — убедительный мат!"],
        tactic_win: ["Поймал соперника на противоречии и забрал очки!"],
        castle: ["Хороший тезис: сначала защита собственной базы, потом контратака."],
        positional_good: ["Последовательная логика — с каждым ходом аргументов у соперника меньше."],
        best_solid: [
          "Факты упрямая вещь: этот ход объективно сильнее остальных.",
          "Чёткая позиция, спорить тут не с чем!",
          "Солидный аргумент — движок подписывается под каждым словом.",
        ],
        inaccuracy: ["Хм, интересный тезис, но на фактчекинге нашёлся аргумент поточнее."],
        mistake: ["Стоп — тут логическая ошибка! Соперник легко разбирает этот ход по пунктам."],
        miss: ["Самый сильный контраргумент лежал на поверхности — жаль, что не озвучил!"],
        blunder_hang: ["Фактчекинг провален! Попробуй докажи, что эта фигура не висит бесплатно!"],
        blunder_mate: ["Полный разгром в дебатах — аргумент рассыпался до мата!"],
        rollback: ["Перепроверим тезис: давай разберём цифры и выберем более сильный ход!"],
        game_over_win: ["Убедительная победа — все аргументы подтверждены на доске!"],
        game_over_loss: ["Интересная дискуссия! Открой анализ и найди, где уступил позицию."],
        game_over_draw: ["Ничья — стороны остались при равных доводах."],
        turn_sharp: ["Острый вопрос! Проверяй факты (шахи и взятия) перед ответом."],
        turn_calm: ["Спокойный раунд — усиливай самую слабую позицию в своей аргументации."],
      },
      en: {
        brilliant: ["Debate settled on the board — pure checkmate to the opponent's thesis!"],
        great: ["Curious! Ten options failed fact-checking and you found the ONE that holds!"],
        book: ["Solid foundational premises — great opening theory."],
        mate_win: ["Debate officially over — decisive checkmate!"],
        tactic_win: ["Caught a logical contradiction and punished it immediately!"],
        castle: ["Protect your own premises first, then attack theirs."],
        positional_good: ["Consistent logic — the opponent is running out of counterarguments."],
        best_solid: ["Facts don't lie: objectively the cleanest move on the board."],
        inaccuracy: ["Interesting claim, though fact-checking found a slightly sharper line."],
        mistake: ["Hold on — logical flaw! The opponent can dismantle this step by step."],
        miss: ["The knockout argument was right in front of you!"],
        blunder_hang: ["Fact-check failed! That piece is completely hanging — prove me wrong!"],
        blunder_mate: ["Complete collapse in the debate — straight into forced mate!"],
        rollback: ["Let's pause and fact-check the alternatives side by side."],
        game_over_win: ["Decisive win backed by solid facts!"],
        game_over_loss: ["Good debate — review the turning point in Analyze."],
        game_over_draw: ["A fair stalemate — both sides kept their footing."],
        turn_sharp: ["Tough question right now — double-check checks and captures!"],
        turn_calm: ["Quiet round — strengthen the weakest piece in your argument."],
      },
      he: {
        brilliant: ["הוויכוח הוכרע על הלוח — מט מוחלט לטענה של היריב!"],
        great: ["מעניין! רק מהלך אחד עמד בבדיקת העובדות — ובחרת אותו!"],
        book: ["הנחות יסוד יציבות — פתיחה מצוינת."],
        mate_win: ["הדיון נסגר רשמית — מט ברור!"],
        tactic_win: ["תפסת סתירה לוגית והענשת מיד!"],
        castle: ["קודם מגנים על הבסיס שלך, אחר כך תוקפים."],
        positional_good: ["לוגיקה עקבית — ליריב נגמרות הטענות."],
        best_solid: ["העובדות מדברות בעד עצמן — המהלך הנקי ביותר."],
        inaccuracy: ["טענה מעניינת, אבל בבדיקה יש קו חד יותר."],
        mistake: ["רגע — כשל לוגי! היריב מפרק את זה בקלות."],
        miss: ["הטענה המנצחת הייתה ממש מול העיניים!"],
        blunder_hang: ["בדיקת העובדות נכשלה! הכלי תלוי לגמרי!"],
        blunder_mate: ["קריסה מוחלטת — מט כפוי!"],
        rollback: ["בוא נבדוק את העובדות של שני המהלכים."],
        game_over_win: ["ניצחון משכנע מגובה בעובדות!"],
        game_over_loss: ["דיון טוב — בדוק את נקודת המפנה בניתוח."],
        game_over_draw: ["תיקו הוגן בין שני הצדדים."],
        turn_sharp: ["שאלה חדה — בדוק שחים והכאות לפני שעונה!"],
        turn_calm: ["סיבוב שקט — חזק את הכלי החלש שלך."],
      },
    },
  };

  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function mapClsToBucket(cls, insight, mood) {
    if (insight && insight.voice_bucket) return insight.voice_bucket;
    const k = cls && cls.key;
    if (k === "brilliant") return "brilliant";
    if (k === "great") return "great";
    if (k === "book") return "book";
    if (k === "miss") return "miss";
    if (k === "inaccuracy") return "inaccuracy";
    if (k === "mistake") return "mistake";
    if (k === "blunder") return "blunder_hang";
    if (mood === "alert") return "turn_sharp";
    return "best_solid";
  }

  window.renderPersonaCommentary = function (personaId, lang, opts = {}) {
    const l = lang === "en" || lang === "he" ? lang : "ru";
    const pid = VOICE_BANK[personaId] ? personaId : "apple";
    const bank = VOICE_BANK[pid][l] || VOICE_BANK.apple[l] || VOICE_BANK.apple.ru;
    const bucket = mapClsToBucket(opts.cls, opts.insight, opts.mood);
    const pool = bank[bucket] || bank.best_solid || [];

    const seedStr = `${pid}|${opts.ply || 0}|${opts.insight?.san || ""}|${opts.insight?.motif || ""}|${(opts.message || "").length}`;
    const quip = pool.length ? pool[hashSeed(seedStr) % pool.length] : "";

    const rawMsg = (opts.insight && opts.insight.fact_text) || opts.message || "";
    const rawTip = (opts.insight && opts.insight.tip_text) || opts.tip || "";

    // Avoid duplicating when quip already says essentially the same thing as game-over message
    const combinedMessage = quip && rawMsg && quip !== rawMsg
      ? { quip, fact: rawMsg }
      : { quip: "", fact: rawMsg || quip };

    return {
      quip: combinedMessage.quip,
      fact: combinedMessage.fact,
      tip: rawTip,
    };
  };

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
      flavor: { ru: { good: "", bad: "", brilliant: "" }, en: { good: "", bad: "", brilliant: "" }, he: { good: "", bad: "", brilliant: "" } },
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
          <ellipse cx="50" cy="64" rx="${mood === "alert" ? 5 : 6}" ry="${mood === "alert" ? 3.5 : 2.2}" fill="#b96d49"/>
        </svg>`;
      },
      flavor: { ru: { good: "", bad: "", brilliant: "" }, en: { good: "", bad: "", brilliant: "" }, he: { good: "", bad: "", brilliant: "" } },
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
      flavor: { ru: { good: "", bad: "", brilliant: "" }, en: { good: "", bad: "", brilliant: "" }, he: { good: "", bad: "", brilliant: "" } },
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
      flavor: { ru: { good: "", bad: "", brilliant: "" }, en: { good: "", bad: "", brilliant: "" }, he: { good: "", bad: "", brilliant: "" } },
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
      flavor: { ru: { good: "", bad: "", brilliant: "" }, en: { good: "", bad: "", brilliant: "" }, he: { good: "", bad: "", brilliant: "" } },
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
      flavor: { ru: { good: "", bad: "", brilliant: "" }, en: { good: "", bad: "", brilliant: "" }, he: { good: "", bad: "", brilliant: "" } },
    },
  };
})();
