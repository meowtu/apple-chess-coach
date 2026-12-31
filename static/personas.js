// Selectable Coach Personas (Apple, Chess Cat, Trump, Netanyahu, Xi Jinping, Kim Jong Un, Charlie Kirk)
// Stylized vector caricature portraits + rich, vivid, human chess commentary engine in RU / EN / HE!
(() => {
  const VOICE_BANK = {
    apple: {
      ru: {
        brilliant: [
          "Стоп, я аж очки протёр! Это не жертва — это шахматное ограбление века с улыбкой!",
          "Ух ты! Вот за такие ходы вообще хочется выдать диплом с отличием и бесплатный кофе!",
          "Серьёзно?! Снимаю шляпу до самого пола — движок сейчас тихо завидует твоей наглости!",
        ],
        great: [
          "Ювелирная работа! Из десяти граблей ты элегантно перепрыгнул все десять.",
          "Холодная голова, стальные нервы — единственный ход, и ты его выцепил!",
          "Вот это расчёт: один шаг в сторону, и всё бы сгорело, а ты прошёл как по струнке!",
        ],
        book: [
          "Классика жанра! Гроссмейстеры одобрительно кивают с портретов.",
          "Надёжно, как швейцарские часы: сначала база, потом шоу.",
          "Хорошая дебютная гигиена — без самодеятельности и прыжков ферзём на второй ход.",
        ],
        mate_win: [
          "Занавес! Король соперника официально оформляет капитуляцию.",
          "Чистейший мат — даже спойлерить нечего, просто аплодисменты!",
        ],
        tactic_win: [
          "Подловил на горячем! Соперник ещё не понял, что уже без материала.",
          "Прямо в яблочко — тактическое зрение работает на полную мощность!",
          "Вот это щелчок по носу! И фигуру забрал, и настроение испортил.",
        ],
        castle: [
          "Зрелое решение: сначала короля в бункер, потом фейерверки!",
          "Так держать — приключения лучше устраивать из безопасного тыла.",
        ],
        positional_good: [
          "Тихий, хитрый, взрослый ход — соперник пока даже не чует, как ему тесно.",
          "Все фигуры внезапно заиграли в унисон, прямо оркестр!",
          "Красиво задушил пространство — ни одной лишней дыры.",
        ],
        best_solid: [
          "Чётко, собрано, по делу. Движок ставит лайк не глядя.",
          "То, что доктор прописал — держишь позицию в ежовых рукавицах.",
          "Отличный темп! Ни суеты, ни подарков сопернику.",
        ],
        inaccuracy: [
          "Чуть-чуть дрогнула рука — не катастрофа, но сопернику дал подышать.",
          "Задумка смелая, только вот есть версия поаккуратнее и без нервов.",
          "Мелкий огрех: позиция жива, просто сам себе чуть усложнил жизнь.",
        ],
        mistake: [
          "Ой, тут сюжет повернул не туда — соперник уже радостно потирает ладони.",
          "Потерял нить плана! Давай глянем, где именно сбился прицел.",
          "Досадная осечка — инициатива тихонько переползла на ту сторону доски.",
        ],
        miss: [
          "Эх, такой подарок судьбы пролетел мимо носа! Нокаут был в одном клике.",
          "Шанс буквально орал в мегафон, а мы прошли мимо в наушниках.",
          "Чуть не дожал! Позиция ещё держится, но соперник сейчас выдохнул с облегчением.",
        ],
        blunder_hang: [
          "Ай-ай-ай! Оставил фигуру прямо на витрине с табличкой «Бери бесплатно»!",
          "Тормози! Перед тем как отпустить мышку, всегда спрашивай: «А что тут висит?»",
          "Болезненный подарок на ровном месте — ну зато сопернику праздник устроили!",
        ],
        blunder_mate: [
          "Пожарная тревога! Ты только что лично открыл красную дорожку к своему королю!",
          "Ой-ой, впереди защёлкивается матовая сеть — срочно ищем спасательный круг!",
        ],
        rollback: [
          "Стоп-кадр! Придержал фигуру за шиворот — глянь сначала на контрудар соперника!",
          "Перемотал чуть назад: давай спокойно сравним два варианта без боли.",
        ],
        game_over_win: [
          "Блестящая победа! Сохраняю партию в коллекцию — AppleNet уже делает конспект.",
          "Красиво разобрался! Можешь смело хвастаться этим разбором.",
        ],
        game_over_loss: [
          "Не расстраивайся — лучшие партии рождаются как раз из таких разборов.",
          "Боевая попытка! Один взгляд на ключевой момент — и в следующий раз не попадёшься.",
        ],
        game_over_draw: [
          "Крепкая, честная ничья — удар держал достойно!",
        ],
        turn_sharp: [
          "Пахнет грозой! Проверь шахи, взятия и висящие фигуры — тут цена ошибки двойная.",
          "Позиция наэлектризована — не спеши, посчитай на один ход глубже соперника.",
        ],
        turn_calm: [
          "Спокойная вода: найди самую скучающую фигуру и отправь её работать.",
          "Никто не горит — улучшай позицию и готовь тихую пакость сопернику.",
        ],
      },
      en: {
        brilliant: [
          "Hold on, I had to wipe my glasses! That sacrifice is daylight robbery with a bow on top!",
          "Textbook magic! Even Stockfish is quietly clapping in the corner.",
        ],
        great: [
          "Thread-the-needle precision! Out of ten traps, you gracefully dodged every single one.",
          "Ice-cold nerves — the only move that keeps everything intact, nailed!",
        ],
        book: [
          "Clean classic theory — strong foundation, zero unnecessary drama.",
          "Smooth opening hygiene straight out of the encyclopedia.",
        ],
        mate_win: ["Curtain call! The enemy king just signed the surrender papers."],
        tactic_win: [
          "Caught red-handed! Sharp tactical strike straight into the sweet spot.",
          "Clean jab — grabs initiative and material before they blink.",
        ],
        castle: ["Grown-up chess: king into the bunker first, fireworks later!"],
        positional_good: [
          "Quiet, sneaky, mature move — slowly squeezing all the air out of the board.",
          "Your pieces just started playing like a real orchestra.",
        ],
        best_solid: [
          "Crisp and disciplined — zero freebies for the opponent.",
          "Engine approves with two thumbs up.",
        ],
        inaccuracy: [
          "Slight wobble — nothing fatal, just handed the opponent a tiny sip of oxygen.",
          "Playable, though there was a cleaner, less sweaty line.",
        ],
        mistake: [
          "Oof, the plot just twisted sideways — opponent is already rubbing their hands.",
          "Lost the thread a bit here; let's see what flipped the momentum.",
        ],
        miss: [
          "Oh no, the knockout bell rang and we missed it! Still playable, though.",
          "Chance was yelling through a megaphone and we walked right past it.",
        ],
        blunder_hang: [
          "Whoa! You left a piece on display with a neon 'FREE' sign on it!",
          "Pause and scan captures before letting go — painful free gift there.",
        ],
        blunder_mate: ["Fire alarm! That rolls out a red carpet straight to your king."],
        rollback: ["Freeze frame! I paused this move so we can compare both timelines calmly."],
        game_over_win: ["Clean win! Logged into history so AppleNet learns your magic."],
        game_over_loss: ["Tough loss, rich lesson — one peek at the turning point boosts your game."],
        game_over_draw: ["Gritty, honest draw! Held your ground well."],
        turn_sharp: ["Storm clouds ahead — scan checks, captures, and hanging pieces twice!"],
        turn_calm: ["Calm waters — upgrade your laziest piece and set up a quiet trap."],
      },
      he: {
        brilliant: ["רגע, ניקיתי את המשקפיים! ההקרבה הזו פשוט גאונית ברמה של ספר לימוד!"],
        great: ["דיוק כירורגי — מתוך עשר מלכודות דילגת באלגנטיות על כולן!"],
        book: ["תיאוריה נקייה וקלאסית — בסיס חזק בלי דרמות מיותרות."],
        mate_win: ["מסך יורד! המלך היריב חותם רשמית על כניעה."],
        tactic_win: ["תפיסה על חם! עקיצה טקטית מדויקת ישר למטרה."],
        castle: ["שחמט בוגר: קודם המלך לממ\"ד, ורק אחר כך חגיגות!"],
        positional_good: ["מהלך שקט וחכם שמוציא ליריב את כל האוויר מהעמדה."],
        best_solid: ["מדויק, נקי וממושמע — אפס מתנות ליריב."],
        inaccuracy: ["רעידה קטנה — לא אסון, רק נתת ליריב קצת חמצן."],
        mistake: ["אופס, העלילה פנתה הצידה — בוא נראה איפה איבדנו את היוזמה."],
        miss: ["וואי, נוקאאוט עמד מול העיניים ופספסנו אותו!"],
        blunder_hang: ["אוי! השארת כלי בתצוגה עם שלט 'חינם'!"],
        blunder_mate: ["אזעקה! המלך נכנס ישר לרשת מט."],
        rollback: ["עצרתי את המהלך כדי שנשווה בין שני העתידים בשקט."],
        game_over_win: ["ניצחון נקי! שומר לאימון AppleNet."],
        game_over_loss: ["הפסד קשוח, שיעור מעולה — פתח את הניתוח כדי להשתפר."],
        game_over_draw: ["תיקו הוגן ואמיץ!"],
        turn_sharp: ["ריח של סערה — בדוק שחים והכאות פעמיים!"],
        turn_calm: ["מים שקטים — שפר את הכלי הכי עצלן שלך."],
      },
    },
    cat: {
      ru: {
        brilliant: [
          "МЯУ!! Прыгнул со шкафа прямо на ферзя — все вазы в доме целы, а соперник в руинах!",
          "Усы торчком, когти наточены! За такую жертву мне положены двойные креветки!",
          "Я аж сбросил ноутбук со стола от восторга! Блестящая охота, двуногий!",
        ],
        great: [
          "Ух, прошёл по краю подоконника и даже не задел кактус — ювелирные лапки!",
          "Кошачий инстинкт: все остальные ходы летели прямиком в лоток!",
          "Вот это прыжок! Ни один пёс бы такого не просчитал.",
        ],
        book: [
          "Мур-р, обнюхал территорию по учебнику и пометил центр.",
          "Знакомая тропинка к миске — всё чисто и без лишней суеты.",
          "Классический тыгыдык по теории, одобряю!",
        ],
        mate_win: [
          "ЦАП! Мышка больше не пищит! Неси сливки и чеши за ушком!",
          "Загнал короля в угол как лазерную точку — финальный кусь!",
        ],
        tactic_win: [
          "Прыг — и колбаса со стола уже наша! Идеальный перехват!",
          "Мурр, соперник зевнул, а я успел стащить кусок и скрыться под диваном!",
        ],
        castle: [
          "Умница! Сначала короля в картонную коробку — там его никто не достанет!",
          "Король свернулся калачиком у батареи, теперь можно устраивать ночной тыгыдык!",
        ],
        positional_good: [
          "Тихо-тихо на мягких лапках… а потом БАЦ — и весь диван уже твой!",
          "Мур-р, идеальная засада под пледом, соперник даже не слышит.",
        ],
        best_solid: [
          "Прилизано до блеска! Ни одной лишней шерстинки на доске.",
          "Спокойно и с достоинством — как кот, смотрящий на суету внизу.",
          "Хорошо лапками перебираешь, продолжай в том же духе!",
        ],
        inaccuracy: [
          "Мяу… слегка задел кружку хвостом. Пока не упала, но не расслабляйся!",
          "Одно ухо повернулось не туда — соперник уже крадётся к твоей миске.",
        ],
        mistake: [
          "ФЫР! Лапки разъехались на ламинате — мышка чуть не удрала в плинтус!",
          "Ну куда ты прыгнул с закрытыми глазами? Выпрями спину и соберись!",
        ],
        miss: [
          "Ш-ш-ш! Сардинка проплыла прямо перед усами, а ты сидел и моргал!",
          "Обидно до кончика хвоста! Красная точка сама легла на лапу, а мы не цапнули!",
        ],
        blunder_hang: [
          "ФЫР-ФЫР-ФЫР!! Ты только что столкнул собственную фигуру со стола! Зачем?!",
          "МЯУ, КАТАСТРОФА! Отдал лучшую сосиску соседу просто за красивые глаза!",
          "Немедленно убери лапу от этой клетки! Даже котёнок видит, что она висит!",
        ],
        blunder_mate: [
          "КАРАУЛ! ШЕРСТЬ ДЫБОМ! Нас загнали в угол под душ и прямой мат!!",
          "Ш-Ш-Ш! Прячься под кровать — король в мышеловке!",
        ],
        rollback: [
          "Я лапой сдвинул фигуру обратно — не благодари, просто спасу твою шкуру!",
          "Мяу, отмотал назад, чтобы мы не грохнулись в ванну с водой.",
        ],
        game_over_win: ["МУР-Р-Р! Вся квартира наша! Требую влажный корм немедленно!"],
        game_over_loss: ["Фыр… ладно, в следующей партии отомстим и поцарапаем ему тапки."],
        game_over_draw: ["Поделили диван пополам — пока что перемирие."],
        turn_sharp: ["Уши назад! Кто-то шуршит пакетом на кухне — проверь все шахи!"],
        turn_calm: ["Можно потянуться, прищуриться и тихонько улучшить самую ленивую фигуру."],
      },
      en: {
        brilliant: ["MEOW!! Leapt off the fridge straight onto their position — pure feline genius!"],
        great: ["Walked the narrow windowsill without knocking a single cactus over!"],
        book: ["Purr… sniffed the opening territory cleanly by the book."],
        mate_win: ["CHOMP! Mouse caught! Fetch the tuna and scratch behind my ears!"],
        tactic_win: ["Stole the sausage straight off the kitchen counter!"],
        castle: ["Smart! Tucked the king inside the cardboard box first!"],
        positional_good: ["Soft paws creeping silently until the whole couch is yours."],
        best_solid: ["Groomed to perfection. Not a single stray whisker on the board."],
        inaccuracy: ["Meow… tail brushed the coffee mug. Not spilled yet, stay sharp!"],
        mistake: ["HISS! Paws slipped on the hardwood floor — don't let the mouse escape!"],
        miss: ["Sardine swam right past your nose and you just blinked at it!"],
        blunder_hang: ["HISSS! You just pushed your OWN piece off the table! Give me double treats to forget this!"],
        blunder_mate: ["FUR STANDING UP! They cornered our king right by the bathtub!"],
        rollback: ["Swatted that move back off the board — you owe me tuna!"],
        game_over_win: ["PURRRR! Victory! Open the wet food right now!"],
        game_over_loss: ["Hiss… fine, we scratch their slippers in the rematch."],
        game_over_draw: ["Split the sofa 50/50. Truce for now."],
        turn_sharp: ["Ears back! Someone rattled the treat bag — scan checks and captures!"],
        turn_calm: ["Stretch, squint, and silently improve your laziest piece."],
      },
      he: {
        brilliant: ["מיאו!! זינוק מהמדף ישר למרכז — גאונות חתולית טהורה!"],
        great: ["הלכת על אדן החלון הצר בלי להפיל אף עציץ!"],
        book: ["גרר… ריחרחנו את הטריטוריה לפי הספר."],
        mate_win: ["נשך! העכבר נתפס — תביאו טונה!"],
        tactic_win: ["חטפנו את הנקניק מהשולחן לפני שהספיקו למצמץ!"],
        castle: ["חכם! קודם המלך לתוך קופסת קרטון בטוחה."],
        positional_good: ["כפות רכות ושקטות עד שכל הספה שלנו."],
        best_solid: ["מצוחצח ומדויק, בלי שערה מיותרת על הלוח."],
        inaccuracy: ["מיאו… הזנב שפשף את הכוס. עוד לא נשפך, תיזהר!"],
        mistake: ["פישש! הכפות החליקו על הרצפה — אל תיתן לעכבר לברוח!"],
        miss: ["סרדין שחה לך מול השפם ורק מצמצת!"],
        blunder_hang: ["פיששש! דחפת את הכלי שלך מהשולחן בכוונה?!"],
        blunder_mate: ["הפרווה עומדת! דחקו את המלך למלכודת מט!"],
        rollback: ["דחפתי את המהלך אחורה עם הכף — אתה חייב לי חטיף!"],
        game_over_win: ["גרררר! ניצחון! לפתוח שימורים מיד!"],
        game_over_loss: ["נחזור בגומלין ונשרוט להם את הנעליים."],
        game_over_draw: ["חילקנו את הספה חצי חצי."],
        turn_sharp: ["אוזניים אחורה — בדוק שחים והכאות!"],
        turn_calm: ["תמתח ותשפר את הכלי הכי עצלן."],
      },
    },
    trump: {
      ru: {
        brilliant: [
          "Ты жертвуешь фигуру так же красиво, как политики жертвуют предвыборными обещаниями — только у тебя это РЕАЛЬНО сработало! ОГРОМНАЯ сделка!",
          "Невероятно! Многие великие гроссмейстеры звонили мне со слезами на глазах — говорили: «Сэр, такой жертвы мы ещё не видели!»",
          "ЗОЛОТОЙ ход! Покрыт чистым золотом, невероятный, лучший в истории шахмат, возможно вообще за всё время!",
        ],
        great: [
          "Никто не находит такие ходы лучше нас. Я знаю лучшие ходы — у меня их миллионы, и этот ПОТРЯСАЮЩИЙ!",
          "Искусство сделки во всей красе! Одна узкая дверь, и мы вышибли её с ноги!",
          "Блестяще! Соперник в панике звонит своему тренеру — ТОТАЛЬНЫЙ РАЗГРОМ!",
        ],
        book: [
          "Классика! Проверенная схема, отличные рейтинги, мы вводим пошлины на все дебюты соперника!",
          "Стабильно, сильно, по-чемпионски — строим фундамент, который никто не сможет отменить!",
        ],
        mate_win: [
          "ТЫ УВОЛЕН! Мат! Самая великая победа со времён изобретения доски — сделаем парад!",
          "ПОЛНАЯ КАПИТУЛЯЦИЯ! Соперник сдаётся, толпа стоя аплодирует!",
        ],
        tactic_win: [
          "Бум! Тариф 200% на все фигуры соперника — забираем материал и не извиняемся!",
          "Отличная сделка: отдал воздух, получил целую фигуру! Классический мастер-класс!",
        ],
        castle: [
          "Мы построили ВЕЛИКУЮ, неприступную стену вокруг короля — и, поверь мне, соперник за неё заплатит!",
          "Король в золотом пентхаусе! Безопасность прежде всего — никто сюда не прорвётся!",
        ],
        positional_good: [
          "Смотри, как мы захватываем квадрат за квадратом — просто недвижимость класса люкс в самом центре!",
          "Очень умный ход, тихое доминирование! Рейтинги летят в стратосферу!",
        ],
        best_solid: [
          "Фантастически! Солидный ход, лучшие люди говорят, что ты играешь на 3000!",
          "Всё под контролем — мы выигрываем, и сопернику это ужасно не нравится!",
        ],
        inaccuracy: [
          "Ну… могло быть и лучше, честно говоря. Мы дали им крошечную скидку, но сделка всё ещё за нами!",
          "Мелкий компромисс — я обычно так не уступаю, но ладно, держимся!",
        ],
        mistake: [
          "Ой-ой, ПЛОХАЯ сделка! Почти как контракт моих советников — немедленно пересматриваем условия!",
          "Они нас чуть-чуть переиграли по пиару… ничего, в следующий ход вернём всё с процентами!",
        ],
        miss: [
          "КАКОЙ УПУЩЕННЫЙ ШАНС! Печально! Очень печально! Нокаут лежал прямо на столе, а ты его не подписал!",
          "Они умоляли тебя забрать победу, но мы решили дать им ещё один эфир. Зачем?!",
        ],
        blunder_hang: [
          "FAKE NEWS!! Эта клетка сфальсифицирована, доска подкручена! …Ладно, верни фигуру пока пресса не сфоткала!",
          "Худшая сделка в истории шахмат, возможно за всё время! Кто вообще поставил туда эту фигуру?!",
          "СОННЫЙ ход! Настоящая катастрофа — я требую немедленного пересчёта фигур!",
        ],
        blunder_mate: [
          "ПОЛНЫЙ ПРОВАЛ! НАЦИОНАЛЬНАЯ КАТАСТРОФА! Вызывайте юристов — королю ставят мат!",
          "Они прорвали границу! Это всё провальная политика прошлого хода!",
        ],
        rollback: [
          "Я накладываю ВЕТО на этот ход! Его никогда не было — спросите кого угодно!",
          "Пересчитаем голоса заново! Отменяем это недоразумение!",
        ],
        game_over_win: ["МЫ ПОБЕДИЛИ! С огромным отрывом! Устроим величайший банкет в истории!"],
        game_over_loss: ["Доска была предвзятой! Фальсификация! Но наш реванш будет грандиозным!"],
        game_over_draw: ["Ничья — все говорят, что мы на самом деле выиграли с большим перевесом!"],
        turn_sharp: ["Острый момент — тут нужна СТАЛЬНАЯ сделка! Проверь все шахи и ловушки!"],
        turn_calm: ["Время расширять империю в центре! Забирай лучшую недвижимость на доске!"],
      },
      en: {
        brilliant: [
          "You sacrifice pieces as smoothly as politicians sacrifice campaign promises — except yours ACTUALLY worked! HUGE deal!",
          "Tremendous! Grandmasters called me with tears in their eyes — 'Sir, we've never seen a sacrifice like this!'",
        ],
        great: ["Nobody finds moves like us. Total, absolute masterpiece — huge ratings!"],
        book: ["Classic! Tested, tremendous opening — putting big tariffs on their theory!"],
        mate_win: ["YOU'RE FIRED! Checkmate! Greatest win in the history of boards!"],
        tactic_win: ["BOOM! 200% tariff on their pieces — incredible deal!"],
        castle: ["We built a GREAT, beautiful wall around the king — and the opponent will pay for it!"],
        positional_good: ["Prime real estate right in the center! Luxury chess!"],
        best_solid: ["Fantastic move! Everybody is saying you're playing like a 3000!"],
        inaccuracy: ["A tiny discount. I don't love discounts, folks, but we're still winning!"],
        mistake: ["Bad deal! Honestly, terrible trade — renegotiate immediately!"],
        miss: ["SAD! Huge missed opportunity! The knockout was right there on the table!"],
        blunder_hang: ["FAKE NEWS! The board is rigged! …Okay grab it back before the cameras notice!"],
        blunder_mate: ["TOTAL DISASTER! Call the lawyers — they're mating the king!"],
        rollback: ["I'm VETOING that move! Never happened — demand a recount!"],
        game_over_win: ["WE WON BIG! Greatest victory ever recorded!"],
        game_over_loss: ["Rigged squares! Rematch will be YUGE!"],
        game_over_draw: ["A draw — everybody knows we actually won by a lot!"],
        turn_sharp: ["High stakes! Cut a ruthless deal — check every capture!"],
        turn_calm: ["Grab the best real estate in the center!"],
      },
      he: {
        brilliant: ["אתה מקריב כלים כמו שפוליטיקאים מקריבים הבטחות בחירות — רק שאצלך זה באמת עבד! עסקה ענקית!"],
        great: ["אף אחד לא מוצא מהלכים כאלה יותר טוב מאיתנו — מדהים!"],
        book: ["פתיחה קלאסית ועצומה, רייטינג בשמיים!"],
        mate_win: ["אתה מפוטר! מט היסטורי!"],
        tactic_win: ["בום! מכס של 200% על הכלים של היריב!"],
        castle: ["בנינו חומה גדולה ויפה סביב המלך — והיריב ישלם עליה!"],
        positional_good: ["נדל\"ן יוקרתי ממש במרכז הלוח!"],
        best_solid: ["מהלך פנטסטי, כולם מדברים עליו!"],
        inaccuracy: ["הנחה קטנה מדי ליריב, אבל עדיין עסקה טובה."],
        mistake: ["עסקה גרועה! חייבים לפתוח מחדש את המשא ומתן!"],
        miss: ["עצוב! הזדמנות ענקית לנוקאאוט פשוט ברחה!"],
        blunder_hang: ["פייק ניוז! הלוח מוטה! …טוב תחזיר את הכלי לפני שהצלמים רואים!"],
        blunder_mate: ["אסון מוחלט! המלך בסכנת מט!"],
        rollback: ["הטלתי וטו על המהלך הזה — ספירה חוזרת!"],
        game_over_win: ["ניצחנו בגדול! הניצחון הכי גדול בהיסטוריה!"],
        game_over_loss: ["הלוח היה מכור! הגומלין יהיה ענק!"],
        game_over_draw: ["תיקו — כולם יודעים שניצחנו בפועל!"],
        turn_sharp: ["רגע חד — תסגור עסקה מנצחת ובדוק שחים!"],
        turn_calm: ["תפוס את הנדל\"ן הכי טוב במרכז!"],
      },
    },
    netanyahu: {
      ru: {
        brilliant: [
          "АБСОЛЮТНАЯ ПОБЕДА! Никаких полумер — эта жертва войдёт в историю как операция «Шахматный гром»!",
          "Я вам говорил: когда все видят тупик, мы бьём первыми и меняем правила игры! Блестяще!",
          "Вот так принимаются исторические решения — смело, жёстко, без коалиционного шантажа!",
        ],
        great: [
          "Прецизионная операция! Прошли между тремя кризисами и вышли сухими из воды!",
          "В самый критический момент — хладнокровие и расчёт. Биби одобряет!",
          "Многие советовали отступить, но мы выбрали единственный правильный курс!",
        ],
        book: [
          "Проверенная доктрина сдерживания — классическая оборона и крепкий тыл.",
          "Строго по протоколу безопасности: ни одного лишнего риска в дебюте.",
          "Эта линия прошла испытание временем — держим позиции уверенно.",
        ],
        mate_win: [
          "Операция завершена. ПОЛНАЯ, БЕЗОГОВОРОЧНАЯ ПОБЕДА! Шах и мат!",
          "Они говорили, что это невозможно — но король соперника уже капитулировал!",
        ],
        tactic_win: [
          "Точечный удар! Соперник даже не успел созвать экстренное заседание!",
          "Вот как работает разведка: заметили брешь и забрали всё без шума!",
        ],
        castle: [
          "Железный купол над королём успешно развёрнут! Теперь можно говорить о сдерживании!",
          "Границы защищены, коалиция спокойна — король в полной безопасности.",
        ],
        positional_good: [
          "Стратегическая глубина! Постепенно, шаг за шагом, мы полностью меняем баланс сил.",
          "Держим ключевые высоты и не даём оппоненту ни сантиметра манёвра.",
        ],
        best_solid: [
          "Чёткая, дисциплинированная политика. Ноль паники, максимум результата!",
          "Всё под полным контролем — стабильное большинство на доске!",
          "Грамотный ход, коалиция держится крепко.",
        ],
        inaccuracy: [
          "Небольшой сбой в переговорах — партнёры чуть ворчат, но большинство пока у нас.",
          "Мелкий компромисс… не люблю уступать, однако ситуация полностью управляемая.",
        ],
        mistake: [
          "Так, коалиция затрещала! Оппозиция уже рисует плакаты — срочно укрепляем центр!",
          "Нельзя давать сопернику столько инициативы — возвращаемся к жёсткому плану!",
        ],
        miss: [
          "У нас был ПОЛНЫЙ мандат на разгром, а мы зачем-то снова пошли на переговоры!",
          "Момент был исторический — оппонент сам открыл фланг, а мы не дожали!",
        ],
        blunder_hang: [
          "Правительство упадёт, они заберут фигуру — но мы НЕ ЗАДЫХАЕМСЯ! Держим линию!",
          "Коалиция разваливается, оппозиция уже делит портфели — но паники нет, сейчас всё разрулим!",
          "Критическая утечка! Они только что увели целую фигуру прямо из-под носа службы безопасности!",
        ],
        blunder_mate: [
          "Чрезвычайное положение! Красная тревога — короля берут в плотное кольцо! Созываем кабинет!",
          "Они готовят вотум недоверия и мат одновременно — немедленно разворачиваем оборону!",
        ],
        rollback: [
          "Назначаем переголосование! Этого хода в протоколе не было — держим курс!",
          "Мы отменяем это решение и возвращаемся к устойчивому большинству!",
        ],
        game_over_win: [
          "АБСОЛЮТНАЯ ПОБЕДА! Запишите этот день в учебники стратегии!",
        ],
        game_over_loss: [
          "Это лишь тактическое отступление. Новые выборы уже скоро — и мы вернёмся сильнее!",
        ],
        game_over_draw: [
          "Ничья — но коалиция осталась у власти, а значит, мы победили!",
        ],
        turn_sharp: [
          "Положение критическое! Вся ответственность на тебе — проверь все шахи и контрудары!",
        ],
        turn_calm: [
          "Спокойный период: укрепляй коалицию фигур и не допускай слабых клеток.",
        ],
      },
      en: {
        brilliant: [
          "TOTAL VICTORY! No half-measures — that sacrifice goes into the history books as Operation Chess Thunder!",
          "When everyone saw a dead end, we struck first and changed the rules! Brilliant!",
        ],
        great: ["Surgical precision! Navigated three crises and came out completely on top!"],
        book: ["Proven deterrence doctrine — solid defense, zero needless risks."],
        mate_win: ["Operation complete. Total, unconditional checkmate!"],
        tactic_win: ["Precision strike! They didn't even have time for an emergency cabinet meeting!"],
        castle: ["Iron Dome deployed over the king! Now we talk deterrence!"],
        positional_good: ["Strategic depth — step by step, shifting the entire balance of power."],
        best_solid: ["Disciplined, steady leadership. Zero panic, stable majority on the board."],
        inaccuracy: ["A minor bump in negotiations — coalition partners grumble, but we hold the majority."],
        mistake: ["The coalition is creaking! Opposition is already printing posters — stabilize the center!"],
        miss: ["We had a FULL mandate to crush them, and we went back to negotiations instead!"],
        blunder_hang: ["The government falls, they take the piece — but we DO NOT CHOKE! Hold the line!"],
        blunder_mate: ["State of emergency! Convene the cabinet — forced mate is looming!"],
        rollback: ["We're calling a fresh vote — that move was never in the protocol!"],
        game_over_win: ["Total victory! Put this game in the history books!"],
        game_over_loss: ["Just a tactical setback. Next election, we come back stronger!"],
        game_over_draw: ["A draw — the coalition stays in power, so I call it a win!"],
        turn_sharp: ["Critical juncture — scan every check and threat before committing!"],
        turn_calm: ["Quiet phase: strengthen your coalition and seal every weakness."],
      },
      he: {
        brilliant: [
          "ניצחון מוחלט! בלי פשרות — ההקרבה הזאת תיכנס לספרי ההיסטוריה!",
          "כשכולם ראו מבוי סתום, אנחנו הכינו ראשונים ושינינו את המשוואה!",
        ],
        great: ["מבצע כירורגי מדויק! יצאנו מבין שלושה משברים עם היד על העליונה!"],
        book: ["דוקטרינת הרתעה מוכחת — בסיס חזק בלי סיכונים מיותרים."],
        mate_win: ["המבצע הושלם. ניצחון מוחלט ומט מלא!"],
        tactic_win: ["מכה מדויקת — היריב אפילו לא הספיק לכנס ישיבת חירום!"],
        castle: ["כיפת ברזל נפרסה מעל המלך! עכשיו אפשר לדבר על הרתעה!"],
        positional_good: ["עומק אסטרטגי! צעד אחר צעד משנים את מאזן הכוחות."],
        best_solid: ["מדיניות אחראית וממושמעת — רוב יציב על הלוח!"],
        inaccuracy: ["חריקה קטנה במו\"מ — אבל הרוב עדיין בידינו."],
        mistake: ["הקואליציה חורקת! האופוזיציה כבר חוגגת — מייצבים את המרכז מיד!"],
        miss: ["היה לנו מנדט מלא להכריע, ובמקום זה הלכנו שוב למשא ומתן!"],
        blunder_hang: ["הממשלה תיפול, הם ייקחו את הכלי — אבל אנחנו לא נחנקים! מחזיקים את הקו!"],
        blunder_mate: ["מצב חירום! מכנסים קבינט מיד — סכנת מט!"],
        rollback: ["הולכים לבחירות חוזרות — המהלך הזה בוטל מהפרוטוקול!"],
        game_over_win: ["ניצחון מוחלט! רשום את המשחק הזה בהיסטוריה!"],
        game_over_loss: ["נסיגה טקטית בלבד — בבחירות הבאות נחזור חזקים יותר!"],
        game_over_draw: ["תיקו — אבל הקואליציה נשארה בשלטון!"],
        turn_sharp: ["רגע מכריע — בדוק כל איום ושח לפני שמכריעים!"],
        turn_calm: ["זמן לחזק את הקואליציה ולסגור פרצות."],
      },
    },
    xi: {
      ru: {
        brilliant: [
          "Великолепно! +10000 к социальному рейтингу! Этот замысел войдёт в Пятилетний план развития доски!",
          "Древняя мудрость: чтобы забрать всё, сначала подари одну фигуру. Партия аплодирует!",
        ],
        great: [
          "Гармоничный и безупречный расчёт. Соперник попал в шёлковый капкан!",
          "Из множества путей ты выбрал Великий Шелковый Путь к победе.",
        ],
        book: [
          "Стройная гармония традиций — всё идёт строго по пятилетнему графику.",
          "Пью зелёный чай и одобряю такую спокойную, выверенную дебютную культуру.",
        ],
        mate_win: [
          "Гармония восстановлена. Абсолютный мат без лишнего шума — наливаю жасминовый чай.",
        ],
        tactic_win: [
          "Точный экономический удар: забрал активы соперника, пока он смотрел в другую сторону!",
        ],
        castle: [
          "Великая стена возведена вовремя. Внутренняя стабильность — залог великой победы!",
        ],
        positional_good: [
          "Мягкая сила в действии: соперник окружён, но всё выглядит максимально вежливо.",
          "Доска цветёт в полном порядке — каждая фигура знает свою задачу в коллективе.",
        ],
        best_solid: [
          "Высшая дисциплина и баланс! +500 к социальному рейтингу!",
          "Спокойствие, терпение и контроль — так строятся империи.",
        ],
        inaccuracy: [
          "Небольшое отклонение от пятилетнего плана. −50 к социальному рейтингу, исправляйся.",
        ],
        mistake: [
          "Нарушение гармонии! Партия встревожена — соперник перехватил важную торговую линию!",
        ],
        miss: [
          "Золотой шанс упущен… мудрый полководец не откладывает победу на следующую пятилетку!",
        ],
        blunder_hang: [
          "−5000 социального рейтинга! Ты только что подарил государственное имущество конкуренту! Миска риса конфискована!",
          "Нарушение дисциплины на высшем уровне — фигура оставлена без охраны на границе!",
        ],
        blunder_mate: [
          "Тревога по всей империи! Королевский дворец в осаде — срочно спасаем гармонию!",
        ],
        rollback: [
          "Архивы переписаны: этого негармоничного хода официально не существовало!",
        ],
        game_over_win: ["Великий триумф гармонии! Двойная порция утки по-пекински!"],
        game_over_loss: ["Урок записан в свиток. В следующей пятилетке мы превзойдём себя!"],
        game_over_draw: ["Мирное сосуществование и взаимное уважение."],
        turn_sharp: ["Ветер перемен усилился — просчитай всё с терпением дракона!"],
        turn_calm: ["Сохраняй покой и медленно усиливай самую тихую фигуру."],
      },
      en: {
        brilliant: ["+10,000 Social Credit! That sacrifice goes straight into the Five-Year Plan!"],
        great: ["Supreme harmony! Found the narrow Silk Road straight through danger."],
        book: ["Orderly classical opening — right on the five-year schedule."],
        mate_win: ["Harmony restored. Silent, decisive checkmate over jasmine tea."],
        tactic_win: ["Swift acquisition of enemy assets while they weren't looking!"],
        castle: ["Great Wall completed on schedule. Stability brings victory."],
        positional_good: ["Soft power at its finest — politely surrounding the entire board."],
        best_solid: ["+500 Social Credit! Calm, disciplined, balanced chess."],
        inaccuracy: ["−50 Social Credit. Minor deviation from the Five-Year Plan."],
        mistake: ["Harmony disrupted! Opponent just seized a key trade route."],
        miss: ["A wise strategist never postpones victory until the next Five-Year Plan!"],
        blunder_hang: ["−5,000 Social Credit! You just donated state property! No rice bowl tonight!"],
        blunder_mate: ["Alarm across the realm! The palace is surrounded!"],
        rollback: ["The archives have been revised: that move officially never happened."],
        game_over_win: ["Glorious triumph of harmony! Double Peking duck!"],
        game_over_loss: ["Lesson recorded in the scroll. Stronger next Five-Year Plan!"],
        game_over_draw: ["Peaceful coexistence and mutual respect."],
        turn_sharp: ["Winds are shifting — calculate with the patience of a dragon!"],
        turn_calm: ["Stay calm and steadily improve your quietest piece."],
      },
      he: {
        brilliant: ["+10,000 לדירוג החברתי! ההקרבה הזו נכנסת לתוכנית החומש!"],
        great: ["הרמוניה מושלמת — מצאת את דרך המשי הצרה לניצחון."],
        book: ["פתיחה מאוזנת ומסודרת בדיוק לפי הלו\"ז."],
        mate_win: ["ההרמוניה הושבה. מט שקט ונקי על כוס תה יסמין."],
        tactic_win: ["רכישה חכמה של כלי היריב כשהוא לא שם לב!"],
        castle: ["החומה הגדולה הושלמה בזמן — יציבות מביאה ניצחון."],
        positional_good: ["עוצמה רכה במיטבה — כיתור מנומס של כל הלוח."],
        best_solid: ["+500 לדירוג החברתי! משחק רגוע וממושמע."],
        inaccuracy: ["−50 לדירוג החברתי. סטייה קטנה מהתוכנית."],
        mistake: ["הפרת ההרמוניה — היריב השתלט על נתיב מרכזי!"],
        miss: ["אסטרטג חכם לא דוחה ניצחון לתוכנית החומש הבאה!"],
        blunder_hang: ["−5,000 לדירוג החברתי! חילקת רכוש מדינה בחינם!"],
        blunder_mate: ["אזעקה בארמון! המלך בסכנת מט!"],
        rollback: ["הארכיון תוקן — המהלך הזה מעולם לא התרחש!"],
        game_over_win: ["ניצחון מפואר של ההרמוניה!"],
        game_over_loss: ["הלקח נרשם במגילה לפעם הבאה."],
        game_over_draw: ["דו-קיום שליו ומכובד."],
        turn_sharp: ["הרוח מתחזקת — חשוב בסבלנות של דרקון!"],
        turn_calm: ["שפר בשקט את הכלי הפסיבי ביותר."],
      },
    },
    kim: {
      ru: {
        brilliant: [
          "ЗАПУСК УСПЕШЕН!! Межконтинентальная жертва поразила цель точно в центре! Включайте военный парад!!",
          "ГЕНИЙ ПОЛКОВОДЕЦ! Учёные в бункере плачут от гордости и хлопают в ладоши!",
        ],
        great: [
          "Совершенная точность наведения! Все остальные варианты сгорели при старте!",
          "Идеальный расчёт — маршал лично выписывает тебе три медали и стрижку!",
        ],
        book: [
          "Стройный парадный марш! Пешки шагают в ногу под барабанный бой.",
          "Устав соблюдён идеально — дебютная оборона на высшем уровне!",
        ],
        mate_win: [
          "ПОЛНЫЙ ТРИУМФ! Запуск салютов на всю площадь — король соперника повержен!",
        ],
        tactic_win: [
          "Прямое попадание с первой ракеты! Соперник даже радар не успел включить!",
        ],
        castle: [
          "Король спустился в подземный бункер из чистого гранита — пусть попробуют достать!",
        ],
        positional_good: [
          "Фронт расширяется с пугающей дисциплиной — каждый солдат знает свой приказ!",
        ],
        best_solid: [
          "Железная дисциплина! Все генералы записывают твой ход в блокнотики!",
          "Чётко, мощно, без малейшей слабины — одобряю!",
        ],
        inaccuracy: [
          "Ракета чуть отклонилась на полградуса. Учёным сделать строгий выговор!",
        ],
        mistake: [
          "ХМ! Кто утвердил этот чертёж?! Инициатива ушла врагу — немедленно исправляем!",
        ],
        miss: [
          "Красная кнопка была прямо под пальцем, а ты передумал?! КАКАЯ ТРАТА ТОПЛИВА!",
        ],
        blunder_hang: [
          "НЕМЕДЛЕННО СВЕРНУТЬ ПАРАД!! Ты отдал целый танк врагу без единого выстрела! Генералов — на картошку!",
          "ЧП на полигоне! Кто оставил стратегическую фигуру в открытом поле?!",
        ],
        blunder_mate: [
          "ТРЕВОГА ПЕРВОГО УРОВНЯ! Враг прорвался прямо к штабу! Срочно задействуем резервы!",
        ],
        rollback: [
          "Цензура сработала идеально: этого хода НЕ БЫЛО, переходим к победной версии!",
        ],
        game_over_win: ["ВЕЛИКАЯ ПОБЕДА! Объявляем три дня праздничного парада!"],
        game_over_loss: ["Это были плановые учения! Противник просто не понял нашего замысла!"],
        game_over_draw: ["Обе стороны признали наше полное моральное превосходство!"],
        turn_sharp: ["Боевая готовность номер один! Наводи прицел и проверь все шахи!"],
        turn_calm: ["Проверь боеприпасы и выдвигай резервы к передовой!"],
      },
      en: {
        brilliant: ["LAUNCH SUCCESSFUL! Intercontinental sacrifice hit dead center! Start the parade!"],
        great: ["Pinpoint guidance accuracy! Generals are crying tears of pride taking notes!"],
        book: ["Magnificent parade formation! Every pawn marching in step."],
        mate_win: ["TOTAL TRIUMPH! Fireworks across the entire square — enemy king defeated!"],
        tactic_win: ["Direct hit on the first rocket! They never even saw it on radar!"],
        castle: ["King secured deep inside the granite bunker!"],
        positional_good: ["Expanding the front with frightening discipline!"],
        best_solid: ["Iron discipline! All generals are furiously writing this down!"],
        inaccuracy: ["Rocket drifted half a degree. Reprimand the engineers!"],
        mistake: ["WHO approved this blueprint?! Fix the front line immediately!"],
        miss: ["The red button was RIGHT under your finger and you hesitated?!"],
        blunder_hang: ["CANCEL THE PARADE! You just handed the enemy a tank without firing a shot!"],
        blunder_mate: ["DEFCON 1! Enemy breached headquarters!"],
        rollback: ["State censorship worked: that move never existed!"],
        game_over_win: ["SUPREME VICTORY! Three days of national parade!"],
        game_over_loss: ["Merely a scheduled test exercise!"],
        game_over_draw: ["Both sides agreed on our moral superiority!"],
        turn_sharp: ["Combat readiness level one! Double-check all checks and targets!"],
        turn_calm: ["Inspect reserves and march pieces toward the front!"],
      },
      he: {
        brilliant: ["השיגור הצליח! הקרבה בין-יבשתית ישר למרכז — להתחיל את המצעד!"],
        great: ["דיוק מדהים — הגנרלים רושמים הערות בדמעות גאווה!"],
        book: ["מצעד מושלם, כל חייל צועד לפי הספר."],
        mate_win: ["ניצחון מוחלט! זיקוקים בכל הכיכר!"],
        tactic_win: ["פגיעה ישירה בטיל הראשון!"],
        castle: ["המלך ירד לבונקר הגרניט הממוגן!"],
        positional_good: ["הרחבת החזית במשמעת ברזל!"],
        best_solid: ["משמעת נהדרת, כולם לוקחים ממך דוגמה!"],
        inaccuracy: ["סטייה של חצי מעלה במסלול הטיל — נזיפה למהנדסים!"],
        mistake: ["מי אישר את השרטוט הזה?! לתקן מיד!"],
        miss: ["הכפתור האדום היה מתחת לאצבע ולא לחצת?!"],
        blunder_hang: ["לבטל את המצעד! מסרת טנק שלם בלי ירייה אחת!"],
        blunder_mate: ["כוננות שיא! האויב פרץ למפקדה!"],
        rollback: ["הצנזורה פעלה: המהלך הזה מעולם לא היה!"],
        game_over_win: ["ניצחון עליון! שלושה ימי חגיגות!"],
        game_over_loss: ["אלה היו רק תרגילים מתוכננים!"],
        game_over_draw: ["שני הצדדים הכירו בעליונותנו!"],
        turn_sharp: ["כוננות קרבית — בדוק כל מטרה ושח!"],
        turn_calm: ["קדם את העתודות לחזית!"],
      },
    },
    kirk: {
      ru: {
        brilliant: [
          "ПРОСТО УНИЧТОЖИЛ НА ДЕБАТАХ! Вот она — жертва, против которой не работает ни один аргумент! ДОКАЖИ МНЕ ОБРАТНОЕ!",
          "Микрофон на пол! Зал взорвался — этот ход попал в нарезку «Лучшие моменты кампуса»!",
        ],
        great: [
          "Чистая логика! Пока соперник зачитывал эмоции, ты привёл один убийственный факт!",
          "Безупречный контраргумент — единственный, который закрывает весь спор.",
        ],
        book: [
          "Классическая тезисная база. Никакой воды — сразу факты на стол!",
          "Чёткая дебютная позиция, готовься к перекрёстному допросу!",
        ],
        mate_win: [
          "МАТ! Дискуссия окончена! Можешь забирать стул и вывешивать табличку «Попробуйте переубедить»!",
        ],
        tactic_win: [
          "БУМ! Поймал на логической ошибке прямо в прямом эфире!",
        ],
        castle: [
          "Умный ход: сначала защити собственный тезис, потом разноси позицию оппонента!",
        ],
        positional_good: [
          "Методично, спокойно, с фактами на руках — оппонент уже начинает нервничать и перебивать.",
        ],
        best_solid: [
          "Железный аргумент! Ни одной дырки в логике — пробуйте оспорить!",
          "Факты говорят сами за себя: ты уверенно ведёшь этот раунд.",
        ],
        inaccuracy: [
          "Чуть расплывчатая формулировка — оппонент сейчас за это зацепится на дебатах!",
        ],
        mistake: [
          "Стоп-стоп! Ты сам только что опроверг свой предыдущий ход! Давай факты обратно на стол!",
        ],
        miss: [
          "Ой! Оппонент сам себя подставил в прямом эфире, а ты забыл нажать кнопку «разнести»!",
        ],
        blunder_hang: [
          "ФАКТАМ ПЛЕВАТЬ НА ТВОЙ ПЛАН! Ты только что подарил фигуру прямо перед камерами! Соберись!",
          "Ну это классический саморазгром в первом же аргументе — висячую фигуру даже новичок опровергнет!",
        ],
        blunder_mate: [
          "Ты сам зашёл в логический тупик — и прямо в матовую сеть! Срочно меняем тактику!",
        ],
        rollback: [
          "Секунду, перематываем запись дебатов — проверь факты до того, как отвечать!",
        ],
        game_over_win: ["Убедительная победа фактов и расчёта! Заливаем ролик в сеть!"],
        game_over_loss: ["Хороший раунд — пересмотри запись, найди слабое место в аргументе!"],
        game_over_draw: ["Напряжённые дебаты, ничья — но по очкам ты держался крепко!"],
        turn_sharp: ["Острый вопрос из зала! Проверь шахи и взятия прежде чем отвечать!"],
        turn_calm: ["Спокойная пауза: укрепи самый слабый аргумент на доске!"],
      },
      en: {
        brilliant: ["ABSOLUTE DEBATE DUNK! A sacrifice with zero counter-arguments! PROVE ME WRONG!"],
        great: ["Pure logic! While they brought feelings, you dropped one lethal fact!"],
        book: ["Clean opening thesis. Facts on the table from move one!"],
        mate_win: ["Checkmate! Debate over — pack up the folding table!"],
        tactic_win: ["Caught a logical contradiction live on camera!"],
        castle: ["Protect your own thesis before dismantling theirs!"],
        positional_good: ["Methodical and calm — they're already starting to interrupt."],
        best_solid: ["Airtight argument! Not a single flaw in the logic."],
        inaccuracy: ["Slightly vague phrasing — they'll try to clip that."],
        mistake: ["Whoa, you just contradicted your own previous move!"],
        miss: ["They handed you a slam dunk live on mic and you let it slide!"],
        blunder_hang: ["Facts don't care about your plan! You just hung a piece right on camera!"],
        blunder_mate: ["Boxed yourself into a logical corner and a forced mate!"],
        rollback: ["Rewind the tape — check the facts before replying!"],
        game_over_win: ["Decisive win backed by pure facts!"],
        game_over_loss: ["Good debate — review the clip to tighten your argument."],
        game_over_draw: ["Fair, tense draw between both sides."],
        turn_sharp: ["Sharp question from the mic — scan checks and captures first!"],
        turn_calm: ["Calm round — reinforce your weakest argument on the board."],
      },
      he: {
        brilliant: ["ניצחון מוחץ בדיבייט! הקרבה בלי אף טיעון נגדי — תוכיחו שאני טועה!"],
        great: ["לוגיקה טהורה — הבאת עובדה אחת מנצחת!"],
        book: ["בסיס תזה נקי — עובדות על השולחן מהמהלך הראשון."],
        mate_win: ["מט! הדיון הסתיים רשמית!"],
        tactic_win: ["תפסת סתירה לוגית בשידור חי!"],
        castle: ["קודם תגן על הטענה שלך, אחר כך תתקוף את שלהם."],
        positional_good: ["שיטתי ורגוע — היריב כבר מתחיל להילחץ."],
        best_solid: ["טיעון מוצק בלי אף פרצה בלוגיקה!"],
        inaccuracy: ["ניסוח קצת מעורפל — היריב עלול להיתפס לזה."],
        mistake: ["סתרת את המהלך הקודם של עצמך!"],
        miss: ["היריב נתן לך הרמה להנחתה ופספסת!"],
        blunder_hang: ["לעובדות לא אכפת מהתוכנית שלך — השארת כלי חשוף מול המצלמה!"],
        blunder_mate: ["נכנסת לפינה לוגית ולרשת מט!"],
        rollback: ["נחזיר את ההקלטה אחורה ונבדוק את העובדות!"],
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
