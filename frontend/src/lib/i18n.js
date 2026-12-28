export const LANGS = ["ru", "kz", "en"];
export const LANG_STORAGE_KEY = "trace_lang";

export function getInitialLang() {
  if (typeof window === "undefined") return "ru";
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && LANGS.includes(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return "ru";
}

export function saveLang(lang) {
  if (!LANGS.includes(lang) || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}

const DICT = {
  ru: {
    // Brand & header
    "brand.subtitle": "Помощник L1-аналитика",
    "brand.badge": "Консоль расследований L1",
    "brand.heroSubtitle":
      "Ассистент L1-аналитика: сводит сотни тревог в структурированные дела и граф связей",
    "header.rows": "строк",
    "header.api": "API",
    "header.offlineDemo": "Офлайн-демо",
    "header.apiTitle": "Подключён локальный backend API",
    "header.offlineDemoTitle": "Работает локальный офлайн-демо пакет",
    "header.uploadCsv": "Загрузить другой CSV",
    "header.uploading": "Загрузка…",
    "header.downloadResults": "Скачать results.csv",
    "header.about": "О системе",
    "header.aboutFull": "О системе и ограничениях",
    "header.openMenu": "Открыть меню действий",
    "header.actions": "Действия",
    "header.langAria": "Выбор языка интерфейса",

    // Upload & analyzing screens
    "upload.or": "или",
    "upload.openDemo": "Открыть демо-файл",
    "upload.analyzing": "Анализируем…",
    "upload.demoDesc":
      "Готовый вымышленный набор транзакций с цепочками, дроблением и скрытыми схемами",
    "upload.footerEthical": "Автоблокировка отключена · Все решения принимает аналитик",
    "upload.errorTitle": "Не удалось загрузить файл",
    "upload.fileNotLoaded": "Файл не загружен",
    "upload.missingCols": "Не хватает колонок:",
    "upload.foundCols": "Найденные колонки:",
    "upload.chooseAnother": "Выбрать другой файл",
    "upload.serverUnavailable":
      "Сервер анализа сейчас недоступен (возможно, бэкенд ещё не запущен). Откройте встроенный демо-файл, чтобы сразу перейти в консоль расследований.",
    "upload.serverUnavailableShort": "Сервер недоступен (502) — попробуйте демо-файл",
    "upload.modalHint":
      "После загрузки будет выполнен полный расчёт рисков, дел и графа связей.",
    "upload.warningsTitle": "Загружено с предупреждениями: пропущено {count} строк",
    "upload.warningsDetails": "Показать детали пропущенных строк",
    "upload.rowPrefix": "строка",
    "upload.demoSource": "Демонстрационный набор",
    "analyze.stage0": "Читаем транзакции и проверяем формат…",
    "analyze.stage30": "Строим граф связей между счетами…",
    "analyze.stage65": "Выделяем схемы риска и фильтруем ложные тревоги…",
    "analyze.stage100": "Готово — открываем консоль расследований",
    "analyze.sublabel": "Формируем дела и оцениваем поведенческие признаки",

    // Risk levels
    "risk.low": "Низкий",
    "risk.medium": "Средний",
    "risk.high": "Высокий",
    "risk.lowFull": "Низкий риск",
    "risk.mediumFull": "Средний риск",
    "risk.highFull": "Высокий риск",

    // Roles
    "role.victim": "Возможный плательщик / вероятная жертва",
    "role.transit": "Транзитный посредник",
    "role.sink": "Точка сбора / вывода — приоритет проверки",
    "role.neutral": "Обычный счёт",

    // Review statuses
    "review.flagged": "Отмечено для проверки",
    "review.cleared": "Проверено: норма",
    "review.none": "Не просмотрено",

    // KPI
    "kpi.aria": "Ключевые показатели",
    "kpi.transactions": "Транзакции",
    "kpi.txSubtitle": "низкий {low} · средний {medium} · высокий {high}",
    "kpi.accounts": "Счета",
    "kpi.accSubtitle": "{high} высокого риска",
    "kpi.totalAmount": "Общая сумма",
    "kpi.toReview": "К проверке",
    "kpi.casesValue": "{count} дел",
    "kpi.casesSubtitle": "из {alerts} тревог · −{pct}% очереди",

    // Tabs & filters
    "tab.cases": "Дела",
    "tab.transactions": "Транзакции",
    "tab.accounts": "Счета",
    "tab.aria": "Разделы анализа",
    "filter.all": "Все",
    "filter.high": "Высокий",
    "filter.medium": "Средний",
    "filter.low": "Низкий",

    // Transactions & Accounts views
    "tx.title": "Журнал транзакций",
    "tx.shown": "Показано {shown} из {total}",
    "tx.uploadHint":
      "Загрузите собственный CSV-файл транзакций для расчёта рисков и выделения дел.",
    "tx.uploadBtn": "Загрузить CSV",
    "tx.hideDropzone": "Скрыть область",
    "tx.dropFile": "Перетащить файл",
    "tx.searchPlaceholder": "Поиск по ID транзакции или счёта…",
    "tx.clearSearch": "Очистить поиск",
    "tx.empty": "Транзакции по заданному фильтру не найдены",
    "tx.col.id": "ID",
    "tx.col.time": "Время",
    "tx.col.parties": "Отправитель → Получатель",
    "tx.col.amount": "Сумма",
    "tx.col.channel": "Канал",
    "tx.col.city": "Город",
    "tx.col.risk": "Риск",
    "tx.col.reason": "Главная причина",
    "tx.col.case": "Дело",
    "tx.noDeviations": "Без выраженных отклонений",
    "tx.casePrefix": "Дело {id}",

    "acc.title": "Реестр счетов",
    "acc.searchPlaceholder": "Поиск по ID счёта…",
    "acc.empty": "Счета по заданному фильтру не найдены",
    "acc.col.id": "Счёт",
    "acc.col.role": "Роль",
    "acc.col.risk": "Риск",
    "acc.col.counts": "Вх / Исх (шт.)",
    "acc.col.sums": "Сумма вх / исх",
    "acc.col.age": "Возраст, дн",
    "acc.col.reason": "Главная причина",
    "acc.col.graph": "Граф",

    // CaseView
    "case.reviewedProgress": "Просмотрено {done} из {total}",
    "case.filterAria": "Фильтр по типу схемы",
    "case.type.diamond": "Ромб",
    "case.type.collector": "Сборщик",
    "case.type.chain": "Цепочка",
    "case.type.cycle": "Цикл",
    "case.type.night_burst": "Ночная серия",
    "case.type.structuring": "Дробление",
    "case.opsUnit": "оп.",
    "case.atmCashout": "вывод: ATM",
    "case.mediumTxBanner":
      "Также {count} операций среднего риска (невозможное перемещение) → открыть в Транзакциях",
    "case.guardTitle": "Защита от ложных тревог",
    "case.guardSalary": "{count} зарплат — 0 тревог",
    "case.guardMerchants": "{count} магазинов — 0 тревог",
    "case.guardGroup": "Групповой сбор ({count} оп.) — 0 тревог",
    "case.guardLargePurchase": "Крупная покупка {amount} — низкий риск",
    "case.emptyTitle": "Подозрительных схем не найдено",
    "case.emptyText":
      "Подозрительных схем не найдено. Это не гарантия отсутствия рисков — см. ограничения.",
    "case.graphErrorTitle": "Ошибка загрузки графа",
    "case.graphFallbackTitle": "Граф дела",
    "case.openAccountGraph": "Открыть граф счёта",
    "case.hideAccountCard": "Скрыть карточку счёта",
    "case.label": "Дело {id}",
    "case.whyTriggered": "Почему сработало",
    "case.pointsUnit": "б.",
    "case.noReasons": "Подробная разбивка факторов недоступна.",
    "case.patternMechanics": "Механика паттерна",
    "case.mechanic.diamond":
      "Средства расщепляются на несколько промежуточных счетов и почти одновременно собираются обратно на одном узле. Одиночные пороговые правила такое дробление пропускают — паттерн виден только на графе.",
    "case.mechanic.collector":
      "На один счёт поступают переводы от множества разных отправителей с последующим быстрым выводом основной доли. Система отдельно помечает вероятных плательщиков, чтобы не путать их со сборщиком.",
    "case.mechanic.chain":
      "Последовательная передача средств через цепочку транзитных счетов с уменьшением суммы на 2–6% на каждом шаге — характерный след комиссии посредников.",
    "case.mechanic.cycle":
      "Замкнутый круговой возврат средств к исходному счёту. Часто проходит через давно открытые счета, поэтому эвристика «новый счёт» его не видит.",
    "case.mechanic.night_burst":
      "Серия исходящих переводов в ночное окно на разных получателей за короткий интервал — проверяется вместе с другими поведенческими сигналами.",
    "case.mechanic.structuring":
      "Несколько переводов суммами чуть ниже круглых порогов (например, 49 000–49 900 ₸) за короткое время между связанными счетами.",
    "case.decisionTitle": "Решение аналитика",
    "case.noAutoblock": "Автоблокировка отключена — решение принимает аналитик",
    "case.flagBtn": "Отметить для проверки",
    "case.clearBtn": "Проверено: норма",
    "case.flagBtnShort": "На проверку",
    "case.clearBtnShort": "Норма",
    "case.noteLabel": "Заметка аналитика",
    "case.notePlaceholder": "Комментарий по проверке, запрос в смежное подразделение…",
    "case.noteLocalOnly": "Хранится только в этом браузере",
    "case.participantsTitle": "Участники дела",
    "case.mobileTabGraph": "Граф",
    "case.mobileTabAnalysis": "Причины и ИИ",
    "case.mobileTabParticipants": "Участники",
    "case.mobileBack": "Дела",
    "case.shortHistoryFull": "n < 3 · мало истории, сравнение с p95/p99",

    // Assistant
    "assistant.trigger": "Спросить помощника",
    "assistant.badge": "L1-черновик",
    "assistant.sourceLlm": "ИИ-черновик",
    "assistant.sourceTemplate": "Шаблон",
    "assistant.explainBtn": "Объясни это дело",
    "assistant.refreshBtn": "Обновить объяснение",
    "assistant.loading": "Готовим объяснение…",
    "assistant.errorTitle": "Не удалось получить объяснение",
    "assistant.disclaimer": "ЧЕРНОВИК ДЛЯ L1-АНАЛИТИКА — не является выводом",
    "assistant.summary": "Кратко",
    "assistant.facts": "Наблюдаемые факты",
    "assistant.unknowns": "Чего система не знает / чего не хватает для вывода",
    "assistant.nextSteps": "Что проверить дальше",
    "assistant.anonymized": "В ИИ отправлены только обезличенные признаки",
    "assistant.copy": "Копировать",
    "assistant.copied": "Скопировано",
    "assistant.whatSent": "Что отправлено",
    "assistant.quickTitle": "Быстрые уточнения",
    "assistant.q.roles": "Почему у счетов такие роли?",
    "assistant.q.priority": "Что проверить в первую очередь?",
    "assistant.q.falsePositive": "Где здесь риск ложной тревоги?",
    "assistant.unknownDefault1": "Назначение платежей и экономическое основание переводов.",
    "assistant.unknownDefault2": "Данные KYC и возможные связи между владельцами счетов.",
    "assistant.unknownDefault3":
      "История операций вне рассматриваемого периода, устройства и IP.",

    // GraphCanvas
    "graph.defaultTitle": "Граф связей",
    "graph.hidden": "+{count} скрыто",
    "graph.modeAria": "Режим отображения графа",
    "graph.modeSchema": "Схема",
    "graph.modeSteps": "По шагам",
    "graph.depthAria": "Глубина связей счёта",
    "graph.depth1": "1 шаг",
    "graph.depth2": "2 шага",
    "graph.zoomIn": "Приблизить",
    "graph.zoomOut": "Отдалить",
    "graph.zoomReset": "Сбросить масштаб",
    "graph.empty": "Нет данных для построения графа",
    "graph.back": "Назад",
    "graph.next": "Вперёд",
    "graph.stepOf": "Шаг {current} из {total}",
    "graph.showAll": "Показать всё",
    "graph.txDetails": "Детали операции",
    "graph.legendVictim": "Возможный плательщик / вероятная жертва",
    "graph.legendTransit": "Транзитный посредник",
    "graph.legendSink": "Точка сбора / вывода — приоритет проверки",
    "graph.legendOther": "Другие счета",
    "graph.legendRisk": "Риск операции: высокий / средний / низкий",
    "graph.legendDir": "→ направление денег",
    "graph.legendDisclaimer": "Роль — позиция в схеме, а не вывод о виновности",

    // Footer & Modals
    "footer.limitations":
      "Ограничения: анализ выполняется только по загруженному файлу без данных KYC, устройств и IP. Итоговое решение всегда принимает аналитик.",
    "footer.rulesLink": "Правила и ограничения →",
    "modal.txTitle": "Транзакция {id}",
    "modal.txNotFound": "Транзакция с идентификатором {id} не найдена в текущем наборе данных.",
    "modal.txAmount": "Сумма операции",
    "modal.txSender": "Отправитель",
    "modal.txReceiver": "Получатель",
    "modal.txTime": "Время",
    "modal.txChannelCity": "Канал · Город",
    "modal.txSenderAge": "Возраст счёта отправителя",
    "modal.txLinkedCase": "Связанное дело",
    "modal.txNoCase": "Не входит в дело",
    "modal.txDays": "дн.",
    "modal.txTravel": "География перемещения",
    "modal.txFactors": "Сработавшие факторы риска",
    "modal.txNoFactors": "Признаки повышенного риска по данной операции не выявлены.",
    "modal.txSenderGraph": "Граф отправителя",
    "modal.txReceiverGraph": "Граф получателя",
    "modal.txOpenCase": "Открыть дело {id}",
    "modal.accTitle": "Граф счёта {id}",
    "modal.accConnections": "Связи счёта {id}",
    "modal.accIncoming": "Входящие",
    "modal.accOutgoing": "Исходящие",
    "modal.accAge": "Возраст счёта",
    "modal.accCases": "Связанные дела",
    "modal.accNone": "Нет",
    "modal.accFactors": "Факторы риска по счёту",
    "modal.accGraphError": "Ошибка построения графа",
  },

  kz: {
    // Brand & header
    "brand.subtitle": "L1-аналитик көмекшісі",
    "brand.badge": "L1 тергеу консолі",
    "brand.heroSubtitle":
      "L1-аналитик көмекшісі: жүздеген дабылды құрылымдалған істер мен байланыс графына біріктіреді",
    "header.rows": "жол",
    "header.api": "API",
    "header.offlineDemo": "Офлайн-демо",
    "header.apiTitle": "Жергілікті backend API қосылған",
    "header.offlineDemoTitle": "Жергілікті офлайн-демо пакеті жұмыс істеуде",
    "header.uploadCsv": "Басқа CSV жүктеу",
    "header.uploading": "Жүктелуде…",
    "header.downloadResults": "results.csv жүктеп алу",
    "header.about": "Жүйе туралы",
    "header.aboutFull": "Жүйе және шектеулер туралы",
    "header.openMenu": "Әрекеттер мәзірін ашу",
    "header.actions": "Әрекеттер",
    "header.langAria": "Интерфейс тілін таңдау",

    // Upload & analyzing screens
    "upload.or": "немесе",
    "upload.openDemo": "Демо-файлды ашу",
    "upload.analyzing": "Талдау жүруде…",
    "upload.demoDesc":
      "Тізбектері, бөлшектеуі және жасырын схемалары бар дайын ойдан шығарылған транзакциялар жинағы",
    "upload.footerEthical": "Автобұғаттау өшірілген · Барлық шешімді аналитик қабылдайды",
    "upload.errorTitle": "Файлды жүктеу мүмкін болмады",
    "upload.fileNotLoaded": "Файл жүктелмеді",
    "upload.missingCols": "Жетіспейтін бағандар:",
    "upload.foundCols": "Табылған бағандар:",
    "upload.chooseAnother": "Басқа файл таңдау",
    "upload.serverUnavailable":
      "Талдау сервері қазір қолжетімсіз (бэкенд әлі іске қосылмаған болуы мүмкін). Тергеу консоліне өту үшін кіріктірілген демо-файлды ашыңыз.",
    "upload.serverUnavailableShort": "Сервер қолжетімсіз (502) — демо-файлды ашып көріңіз",
    "upload.modalHint":
      "Жүктегеннен кейін тәуекелдер, істер және байланыс графы толық есептеледі.",
    "upload.warningsTitle": "Ескертулермен жүктелді: {count} жол өткізіліп кетті",
    "upload.warningsDetails": "Өткізілген жолдардың мәліметтерін көрсету",
    "upload.rowPrefix": "жол",
    "upload.demoSource": "Демонстрациялық жинақ",
    "analyze.stage0": "Транзакцияларды оқып, форматты тексеруде…",
    "analyze.stage30": "Шоттар арасындағы байланыс графын құруда…",
    "analyze.stage65": "Тәуекел схемаларын анықтап, жалған дабылдарды сүзуде…",
    "analyze.stage100": "Дайын — тергеу консолі ашылуда",
    "analyze.sublabel": "Істерді қалыптастырып, мінез-құлық белгілерін бағалаймыз",

    // Risk levels
    "risk.low": "Төмен",
    "risk.medium": "Орташа",
    "risk.high": "Жоғары",
    "risk.lowFull": "Төмен тәуекел",
    "risk.mediumFull": "Орташа тәуекел",
    "risk.highFull": "Жоғары тәуекел",

    // Roles
    "role.victim": "Ықтимал төлеуші / бастапқы жіберуші",
    "role.transit": "Транзиттік делдал",
    "role.sink": "Жинақтау / шығару нүктесі — басым тексеру",
    "role.neutral": "Қалыпты шот",

    // Review statuses
    "review.flagged": "Тексеруге белгіленді",
    "review.cleared": "Тексерілді: қалыпты",
    "review.none": "Қаралмаған",

    // KPI
    "kpi.aria": "Негізгі көрсеткіштер",
    "kpi.transactions": "Транзакциялар",
    "kpi.txSubtitle": "төмен {low} · орташа {medium} · жоғары {high}",
    "kpi.accounts": "Шоттар",
    "kpi.accSubtitle": "{high} жоғары тәуекелді",
    "kpi.totalAmount": "Жалпы сома",
    "kpi.toReview": "Тексеруге",
    "kpi.casesValue": "{count} іс",
    "kpi.casesSubtitle": "{alerts} дабылдан · кезек −{pct}%",

    // Tabs & filters
    "tab.cases": "Істер",
    "tab.transactions": "Транзакциялар",
    "tab.accounts": "Шоттар",
    "tab.aria": "Талдау бөлімдері",
    "filter.all": "Барлығы",
    "filter.high": "Жоғары",
    "filter.medium": "Орташа",
    "filter.low": "Төмен",

    // Transactions & Accounts views
    "tx.title": "Транзакциялар журналы",
    "tx.shown": "{total} ішінен {shown} көрсетілді",
    "tx.uploadHint":
      "Тәуекелдерді есептеу және істерді бөлу үшін өз CSV транзакциялар файлыңызды жүктеңіз.",
    "tx.uploadBtn": "CSV жүктеу",
    "tx.hideDropzone": "Аймақты жасыру",
    "tx.dropFile": "Файлды сүйреп әкелу",
    "tx.searchPlaceholder": "Транзакция немесе шот ID бойынша іздеу…",
    "tx.clearSearch": "Іздеуді тазалау",
    "tx.empty": "Берілген сүзгі бойынша транзакциялар табылмады",
    "tx.col.id": "ID",
    "tx.col.time": "Уақыты",
    "tx.col.parties": "Жіберуші → Алушы",
    "tx.col.amount": "Сома",
    "tx.col.channel": "Арна",
    "tx.col.city": "Қала",
    "tx.col.risk": "Тәуекел",
    "tx.col.reason": "Негізгі себеп",
    "tx.col.case": "Іс",
    "tx.noDeviations": "Айқын ауытқулар жоқ",
    "tx.casePrefix": "Іс {id}",

    "acc.title": "Шоттар тізілімі",
    "acc.searchPlaceholder": "Шот ID бойынша іздеу…",
    "acc.empty": "Берілген сүзгі бойынша шоттар табылмады",
    "acc.col.id": "Шот",
    "acc.col.role": "Рөлі",
    "acc.col.risk": "Тәуекел",
    "acc.col.counts": "Кір / Шығ (дана)",
    "acc.col.sums": "Кір / шығ сомасы",
    "acc.col.age": "Жасы, күн",
    "acc.col.reason": "Негізгі себеп",
    "acc.col.graph": "Граф",

    // CaseView
    "case.reviewedProgress": "{total} ішінен {done} қаралды",
    "case.filterAria": "Схема түрі бойынша сүзгі",
    "case.type.diamond": "Ромб",
    "case.type.collector": "Жинақтаушы",
    "case.type.chain": "Тізбек",
    "case.type.cycle": "Цикл",
    "case.type.night_burst": "Түнгі серия",
    "case.type.structuring": "Бөлшектеу",
    "case.opsUnit": "оп.",
    "case.atmCashout": "шығару: ATM",
    "case.mediumTxBanner":
      "Сондай-ақ орташа тәуекелді {count} операция (мүмкін емес орын ауыстыру) → Транзакцияларда ашу",
    "case.guardTitle": "Жалған дабылдардан қорғау",
    "case.guardSalary": "{count} жалақы — 0 дабыл",
    "case.guardMerchants": "{count} дүкен — 0 дабыл",
    "case.guardGroup": "Топтық жинау ({count} оп.) — 0 дабыл",
    "case.guardLargePurchase": "Ірі сатып алу {amount} — төмен тәуекел",
    "case.emptyTitle": "Күдікті схемалар табылмады",
    "case.emptyText":
      "Күдікті схемалар табылмады. Бұл тәуекелдердің жоқтығына кепілдік емес — шектеулерді қараңыз.",
    "case.graphErrorTitle": "Графты жүктеу қатесі",
    "case.graphFallbackTitle": "Іс графы",
    "case.openAccountGraph": "Шот графын ашу",
    "case.hideAccountCard": "Шот карточкасын жасыру",
    "case.label": "Іс {id}",
    "case.whyTriggered": "Неліктен іске қосылды",
    "case.pointsUnit": "ұп.",
    "case.noReasons": "Факторлардың толық бөлінісі қолжетімсіз.",
    "case.patternMechanics": "Паттерн механикасы",
    "case.mechanic.diamond":
      "Қаражат бірнеше аралық шотқа бөлініп, қысқа уақытта бір торапқа қайта жиналады. Жалғыз шекті ережелер мұндай бөлшектеуді өткізіп алады — паттерн тек графта көрінеді.",
    "case.mechanic.collector":
      "Бір шотқа әртүрлі жіберушілерден аударымдар түсіп, негізгі бөлігі жылдам шығарылады. Жүйе ықтимал төлеушілерді жинақтаушымен шатастырмау үшін бөлек белгілейді.",
    "case.mechanic.chain":
      "Қаражатты транзиттік шоттар тізбегі арқылы әр қадамда соманы 2–6%-ға азайта отырып дәйекті өткізу — делдал комиссиясының тән ізі.",
    "case.mechanic.cycle":
      "Қаражаттың бастапқы шотқа тұйық шеңбер бойынша қайтарылуы. Көбіне бұрыннан ашылған шоттар арқылы өтеді, сондықтан «жаңа шот» эвристикасы оны байқамайды.",
    "case.mechanic.night_burst":
      "Қысқа аралықта түнгі уақытта әртүрлі алушыларға жасалған шығыс аударымдар сериясы — басқа мінез-құлық сигналдарымен бірге тексеріледі.",
    "case.mechanic.structuring":
      "Байланысты шоттар арасында қысқа уақыт ішінде дөңгелек шектерден сәл төмен сомалармен (мысалы, 49 000–49 900 ₸) бірнеше аударым жасау.",
    "case.decisionTitle": "Аналитик шешімі",
    "case.noAutoblock": "Автобұғаттау өшірілген — шешімді аналитик қабылдайды",
    "case.flagBtn": "Тексеруге белгілеу",
    "case.clearBtn": "Тексерілді: қалыпты",
    "case.flagBtnShort": "Тексеруге",
    "case.clearBtnShort": "Қалыпты",
    "case.noteLabel": "Аналитик жазбасы",
    "case.notePlaceholder": "Тексеру бойынша пікір, іргелес бөлімге сұрау…",
    "case.noteLocalOnly": "Тек осы браузерде сақталады",
    "case.participantsTitle": "Іс қатысушылары",
    "case.mobileTabGraph": "Граф",
    "case.mobileTabAnalysis": "Себептер және ЖИ",
    "case.mobileTabParticipants": "Қатысушылар",
    "case.mobileBack": "Істер",
    "case.shortHistoryFull": "n < 3 · тарих аз, p95/p99 шектерімен салыстыру",

    // Assistant
    "assistant.trigger": "Көмекшіден сұрау",
    "assistant.badge": "L1-жоба",
    "assistant.sourceLlm": "ЖИ-жоба",
    "assistant.sourceTemplate": "Үлгі",
    "assistant.explainBtn": "Бұл істі түсіндір",
    "assistant.refreshBtn": "Түсіндірмені жаңарту",
    "assistant.loading": "Түсіндірме дайындалуда…",
    "assistant.errorTitle": "Түсіндірме алу мүмкін болмады",
    "assistant.disclaimer": "L1-АНАЛИТИК ҮШІН ЖОБА — қорытынды болып табылмайды",
    "assistant.summary": "Қысқаша",
    "assistant.facts": "Байқалған фактілер",
    "assistant.unknowns": "Жүйе нені білмейді / қорытынды үшін не жетіспейді",
    "assistant.nextSteps": "Әрі қарай нені тексеру керек",
    "assistant.anonymized": "ЖИ-ге тек иесіздендірілген белгілер жіберілді",
    "assistant.copy": "Көшіру",
    "assistant.copied": "Көшірілді",
    "assistant.whatSent": "Не жіберілді",
    "assistant.quickTitle": "Жылдам нақтылаулар",
    "assistant.q.roles": "Шоттардың рөлдері неге осындай?",
    "assistant.q.priority": "Ең алдымен нені тексеру керек?",
    "assistant.q.falsePositive": "Жалған дабыл қаупі қайда?",
    "assistant.unknownDefault1": "Төлемдердің мақсаты және аударымдардың экономикалық негізі.",
    "assistant.unknownDefault2": "KYC деректері және шот иелері арасындағы ықтимал байланыстар.",
    "assistant.unknownDefault3":
      "Қарастырылып отырған кезеңнен тыс операциялар тарихы, құрылғылар мен IP.",

    // GraphCanvas
    "graph.defaultTitle": "Байланыс графы",
    "graph.hidden": "+{count} жасырын",
    "graph.modeAria": "Графты көрсету режимі",
    "graph.modeSchema": "Схема",
    "graph.modeSteps": "Қадамдап",
    "graph.depthAria": "Шот байланыстарының тереңдігі",
    "graph.depth1": "1 қадам",
    "graph.depth2": "2 қадам",
    "graph.zoomIn": "Жақындату",
    "graph.zoomOut": "Алыстату",
    "graph.zoomReset": "Масштабты қалпына келтіру",
    "graph.empty": "Граф құру үшін деректер жоқ",
    "graph.back": "Артқа",
    "graph.next": "Алға",
    "graph.stepOf": "{total} ішінен {current}-қадам",
    "graph.showAll": "Барлығын көрсету",
    "graph.txDetails": "Операция мәліметтері",
    "graph.legendVictim": "Ықтимал төлеуші / бастапқы жіберуші",
    "graph.legendTransit": "Транзиттік делдал",
    "graph.legendSink": "Жинақтау / шығару нүктесі — басым тексеру",
    "graph.legendOther": "Басқа шоттар",
    "graph.legendRisk": "Операция тәуекелі: жоғары / орташа / төмен",
    "graph.legendDir": "→ ақша бағыты",
    "graph.legendDisclaimer": "Рөл — схемадағы орын, кінәлілік туралы қорытынды емес",

    // Footer & Modals
    "footer.limitations":
      "Шектеулер: талдау тек жүктелген файл бойынша KYC, құрылғылар және IP деректерінсіз жүргізіледі. Соңғы шешімді әрқашан аналитик қабылдайды.",
    "footer.rulesLink": "Ережелер мен шектеулер →",
    "modal.txTitle": "Транзакция {id}",
    "modal.txNotFound": "{id} идентификаторы бар транзакция ағымдағы деректерде табылмады.",
    "modal.txAmount": "Операция сомасы",
    "modal.txSender": "Жіберуші",
    "modal.txReceiver": "Алушы",
    "modal.txTime": "Уақыты",
    "modal.txChannelCity": "Арна · Қала",
    "modal.txSenderAge": "Жіберуші шотының жасы",
    "modal.txLinkedCase": "Байланысты іс",
    "modal.txNoCase": "Іске кірмейді",
    "modal.txDays": "күн",
    "modal.txTravel": "Орын ауыстыру географиясы",
    "modal.txFactors": "Іске қосылған тәуекел факторлары",
    "modal.txNoFactors": "Бұл операция бойынша жоғары тәуекел белгілері анықталмады.",
    "modal.txSenderGraph": "Жіберуші графы",
    "modal.txReceiverGraph": "Алушы графы",
    "modal.txOpenCase": "{id} ісін ашу",
    "modal.accTitle": "{id} шотының графы",
    "modal.accConnections": "{id} шотының байланыстары",
    "modal.accIncoming": "Кіріс",
    "modal.accOutgoing": "Шығыс",
    "modal.accAge": "Шот жасы",
    "modal.accCases": "Байланысты істер",
    "modal.accNone": "Жоқ",
    "modal.accFactors": "Шот бойынша тәуекел факторлары",
    "modal.accGraphError": "Граф құру қатесі",
  },

  en: {
    // Brand & header
    "brand.subtitle": "L1 Analyst Assistant",
    "brand.badge": "Editorial Investigation Console",
    "brand.heroSubtitle":
      "L1 analyst assistant: groups hundreds of alerts into structured cases and a transaction graph",
    "header.rows": "rows",
    "header.api": "API",
    "header.offlineDemo": "Offline demo",
    "header.apiTitle": "Connected to local backend API",
    "header.offlineDemoTitle": "Running local offline demo bundle",
    "header.uploadCsv": "Upload another CSV",
    "header.uploading": "Uploading…",
    "header.downloadResults": "Download results.csv",
    "header.about": "About",
    "header.aboutFull": "About & limitations",
    "header.openMenu": "Open actions menu",
    "header.actions": "Actions",
    "header.langAria": "Select interface language",

    // Upload & analyzing screens
    "upload.or": "or",
    "upload.openDemo": "Open demo file",
    "upload.analyzing": "Analyzing…",
    "upload.demoDesc":
      "Synthetic transaction dataset with chains, structuring, and hidden graph patterns",
    "upload.footerEthical": "Auto-blocking disabled · All decisions are made by the analyst",
    "upload.errorTitle": "Could not load file",
    "upload.fileNotLoaded": "File not loaded",
    "upload.missingCols": "Missing columns:",
    "upload.foundCols": "Found columns:",
    "upload.chooseAnother": "Choose another file",
    "upload.serverUnavailable":
      "Analysis server is currently unavailable (the backend may not be running yet). Open the built-in demo file to enter the console right away.",
    "upload.serverUnavailableShort": "Server unavailable (502) — try the demo file",
    "upload.modalHint":
      "Uploading will run full risk scoring, case grouping, and graph construction.",
    "upload.warningsTitle": "Loaded with warnings: {count} rows skipped",
    "upload.warningsDetails": "Show skipped row details",
    "upload.rowPrefix": "row",
    "upload.demoSource": "Demo dataset",
    "analyze.stage0": "Reading transactions and validating format…",
    "analyze.stage30": "Building account relationship graph…",
    "analyze.stage65": "Detecting risk patterns and filtering false alarms…",
    "analyze.stage100": "Ready — opening investigation console",
    "analyze.sublabel": "Grouping cases and evaluating behavioral signals",

    // Risk levels
    "risk.low": "Low",
    "risk.medium": "Medium",
    "risk.high": "High",
    "risk.lowFull": "Low risk",
    "risk.mediumFull": "Medium risk",
    "risk.highFull": "High risk",

    // Roles
    "role.victim": "Possible payer / probable source",
    "role.transit": "Transit intermediary",
    "role.sink": "Collection / cash-out point — review priority",
    "role.neutral": "Regular account",

    // Review statuses
    "review.flagged": "Flagged for review",
    "review.cleared": "Cleared",
    "review.none": "Not reviewed",

    // KPI
    "kpi.aria": "Key metrics",
    "kpi.transactions": "Transactions",
    "kpi.txSubtitle": "low {low} · medium {medium} · high {high}",
    "kpi.accounts": "Accounts",
    "kpi.accSubtitle": "{high} high risk",
    "kpi.totalAmount": "Total volume",
    "kpi.toReview": "To review",
    "kpi.casesValue": "{count} cases",
    "kpi.casesSubtitle": "from {alerts} alerts · −{pct}% queue",

    // Tabs & filters
    "tab.cases": "Cases",
    "tab.transactions": "Transactions",
    "tab.accounts": "Accounts",
    "tab.aria": "Analysis sections",
    "filter.all": "All",
    "filter.high": "High",
    "filter.medium": "Medium",
    "filter.low": "Low",

    // Transactions & Accounts views
    "tx.title": "Transactions log",
    "tx.shown": "Showing {shown} of {total}",
    "tx.uploadHint":
      "Upload your own transactions CSV file to compute risk scores and group cases.",
    "tx.uploadBtn": "Upload CSV",
    "tx.hideDropzone": "Hide dropzone",
    "tx.dropFile": "Drop file",
    "tx.searchPlaceholder": "Search by transaction or account ID…",
    "tx.clearSearch": "Clear search",
    "tx.empty": "No transactions match the current filter",
    "tx.col.id": "ID",
    "tx.col.time": "Time",
    "tx.col.parties": "Sender → Receiver",
    "tx.col.amount": "Amount",
    "tx.col.channel": "Channel",
    "tx.col.city": "City",
    "tx.col.risk": "Risk",
    "tx.col.reason": "Primary reason",
    "tx.col.case": "Case",
    "tx.noDeviations": "No notable deviations",
    "tx.casePrefix": "Case {id}",

    "acc.title": "Accounts registry",
    "acc.searchPlaceholder": "Search by account ID…",
    "acc.empty": "No accounts match the current filter",
    "acc.col.id": "Account",
    "acc.col.role": "Role",
    "acc.col.risk": "Risk",
    "acc.col.counts": "In / Out (tx)",
    "acc.col.sums": "In / Out volume",
    "acc.col.age": "Age, days",
    "acc.col.reason": "Primary reason",
    "acc.col.graph": "Graph",

    // CaseView
    "case.reviewedProgress": "Reviewed {done} of {total}",
    "case.filterAria": "Filter by pattern type",
    "case.type.diamond": "Diamond",
    "case.type.collector": "Collector",
    "case.type.chain": "Chain",
    "case.type.cycle": "Cycle",
    "case.type.night_burst": "Night burst",
    "case.type.structuring": "Structuring",
    "case.opsUnit": "tx",
    "case.atmCashout": "cash-out: ATM",
    "case.mediumTxBanner":
      "Also {count} medium-risk transactions (impossible travel) → open in Transactions",
    "case.guardTitle": "False-positive protection",
    "case.guardSalary": "{count} payroll transfers — 0 alerts",
    "case.guardMerchants": "{count} merchants — 0 alerts",
    "case.guardGroup": "Group collection ({count} tx) — 0 alerts",
    "case.guardLargePurchase": "Large purchase {amount} — low risk",
    "case.emptyTitle": "No suspicious patterns found",
    "case.emptyText":
      "No suspicious patterns were detected. This does not guarantee absence of risk — see limitations.",
    "case.graphErrorTitle": "Failed to load graph",
    "case.graphFallbackTitle": "Case graph",
    "case.openAccountGraph": "Open account graph",
    "case.hideAccountCard": "Hide account card",
    "case.label": "Case {id}",
    "case.whyTriggered": "Why it triggered",
    "case.pointsUnit": "pts",
    "case.noReasons": "Detailed factor breakdown is unavailable.",
    "case.patternMechanics": "Pattern mechanics",
    "case.mechanic.diamond":
      "Funds split across several intermediate accounts and reconverge on a single node within a short window. Single-threshold rules miss this split — the pattern is only visible on the graph.",
    "case.mechanic.collector":
      "Multiple distinct senders transfer into one account followed by a rapid outflow of the bulk amount. The system separates probable payers so they are not confused with the collector.",
    "case.mechanic.chain":
      "Sequential pass-through across transit accounts with a 2–6% step-down at each hop — a characteristic intermediary fee signature.",
    "case.mechanic.cycle":
      "Closed circular return of funds back to the origin account. Often uses older accounts, so 'new account' heuristics miss it.",
    "case.mechanic.night_burst":
      "A burst of outgoing transfers during night hours to multiple recipients in a short window — evaluated alongside other behavioral signals.",
    "case.mechanic.structuring":
      "Multiple transfers just below round thresholds (e.g. 49,000–49,900 ₸) over a short period between linked accounts.",
    "case.decisionTitle": "Analyst decision",
    "case.noAutoblock": "Auto-blocking disabled — decision is made by the analyst",
    "case.flagBtn": "Flag for review",
    "case.clearBtn": "Cleared",
    "case.flagBtnShort": "Flag",
    "case.clearBtnShort": "Cleared",
    "case.noteLabel": "Analyst note",
    "case.notePlaceholder": "Review comment, escalation request to another team…",
    "case.noteLocalOnly": "Stored locally in this browser only",
    "case.participantsTitle": "Case participants",
    "case.mobileTabGraph": "Graph",
    "case.mobileTabAnalysis": "Reasons & AI",
    "case.mobileTabParticipants": "Participants",
    "case.mobileBack": "Cases",
    "case.shortHistoryFull": "n < 3 · short history, compared with p95/p99",

    // Assistant
    "assistant.trigger": "Ask Assistant",
    "assistant.badge": "L1 Draft",
    "assistant.sourceLlm": "AI Draft",
    "assistant.sourceTemplate": "Template",
    "assistant.explainBtn": "Explain this case",
    "assistant.refreshBtn": "Refresh explanation",
    "assistant.loading": "Preparing explanation…",
    "assistant.errorTitle": "Could not generate explanation",
    "assistant.disclaimer": "DRAFT FOR L1 ANALYST — not a conclusion",
    "assistant.summary": "Summary",
    "assistant.facts": "Observed facts",
    "assistant.unknowns": "What the system doesn't know / missing context",
    "assistant.nextSteps": "What to check next",
    "assistant.anonymized": "Only anonymized features were sent to AI",
    "assistant.copy": "Copy",
    "assistant.copied": "Copied",
    "assistant.whatSent": "What was sent",
    "assistant.quickTitle": "Quick follow-ups",
    "assistant.q.roles": "Why do accounts have these roles?",
    "assistant.q.priority": "What should I check first?",
    "assistant.q.falsePositive": "Where is the false-positive risk?",
    "assistant.unknownDefault1": "Payment purpose and economic rationale behind transfers.",
    "assistant.unknownDefault2": "KYC records and possible real-world ties between account holders.",
    "assistant.unknownDefault3":
      "Transaction history outside this period, devices, and IP addresses.",

    // GraphCanvas
    "graph.defaultTitle": "Relationship graph",
    "graph.hidden": "+{count} hidden",
    "graph.modeAria": "Graph display mode",
    "graph.modeSchema": "Schema",
    "graph.modeSteps": "Step by step",
    "graph.depthAria": "Account graph depth",
    "graph.depth1": "1 hop",
    "graph.depth2": "2 hops",
    "graph.zoomIn": "Zoom in",
    "graph.zoomOut": "Zoom out",
    "graph.zoomReset": "Reset zoom",
    "graph.empty": "No data to render graph",
    "graph.back": "Back",
    "graph.next": "Next",
    "graph.stepOf": "Step {current} of {total}",
    "graph.showAll": "Show all",
    "graph.txDetails": "Transaction details",
    "graph.legendVictim": "Possible payer / probable source",
    "graph.legendTransit": "Transit intermediary",
    "graph.legendSink": "Collection / cash-out point — review priority",
    "graph.legendOther": "Other accounts",
    "graph.legendRisk": "Transaction risk: high / medium / low",
    "graph.legendDir": "→ money flow",
    "graph.legendDisclaimer": "Role reflects graph position, not a determination of fault",

    // Footer & Modals
    "footer.limitations":
      "Limitations: analysis runs strictly on the uploaded file without KYC, device, or IP data. Final decisions are always made by the analyst.",
    "footer.rulesLink": "Rules & limitations →",
    "modal.txTitle": "Transaction {id}",
    "modal.txNotFound": "Transaction {id} was not found in the current dataset.",
    "modal.txAmount": "Transaction amount",
    "modal.txSender": "Sender",
    "modal.txReceiver": "Receiver",
    "modal.txTime": "Time",
    "modal.txChannelCity": "Channel · City",
    "modal.txSenderAge": "Sender account age",
    "modal.txLinkedCase": "Linked case",
    "modal.txNoCase": "Not part of a case",
    "modal.txDays": "d",
    "modal.txTravel": "Travel geography",
    "modal.txFactors": "Triggered risk factors",
    "modal.txNoFactors": "No elevated risk signals detected for this transaction.",
    "modal.txSenderGraph": "Sender graph",
    "modal.txReceiverGraph": "Receiver graph",
    "modal.txOpenCase": "Open case {id}",
    "modal.accTitle": "Account graph {id}",
    "modal.accConnections": "Connections of {id}",
    "modal.accIncoming": "Incoming",
    "modal.accOutgoing": "Outgoing",
    "modal.accAge": "Account age",
    "modal.accCases": "Linked cases",
    "modal.accNone": "None",
    "modal.accFactors": "Account risk factors",
    "modal.accGraphError": "Failed to build graph",
  },
};

export function t(lang, key, params = null) {
  const safeLang = LANGS.includes(lang) ? lang : "ru";
  let text = DICT[safeLang]?.[key] ?? DICT.ru[key] ?? key;
  if (params && typeof text === "string") {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v ?? ""));
    }
  }
  return text;
}

export function riskLabel(lang, level) {
  if (level === "high") return t(lang, "risk.high");
  if (level === "medium") return t(lang, "risk.medium");
  return t(lang, "risk.low");
}

export function roleLabelLocalized(lang, role) {
  if (role === "victim") return t(lang, "role.victim");
  if (role === "transit") return t(lang, "role.transit");
  if (role === "sink") return t(lang, "role.sink");
  return t(lang, "role.neutral");
}

export function reviewStatusLabel(lang, status) {
  if (status === "flagged") return t(lang, "review.flagged");
  if (status === "cleared") return t(lang, "review.cleared");
  return t(lang, "review.none");
}
