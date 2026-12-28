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
    "assistant.inputs": "Данные для справки",
    "assistant.local": "Справка составлена по шаблону",
    "upload.drop": "Перетащите CSV или выберите файл",
    "upload.columns": "8 обязательных колонок",
    "upload.limit": "До 10 МБ · UTF-8 · разделитель , или ;",
    "upload.pick": "Выбрать файл",
    "upload.sample": "Скачать пример CSV",
    "upload.preview": "Пример из демо",
    "live.title": "Проверить перевод",
    "live.hint": "Введите обезличенные данные. Оценка учитывает историю до выбранного момента. Проверка не меняет набор и не выполняет перевод.",
    "live.offline": "Для проверки запустите API и заново откройте демо.",
    "live.run": "Рассчитать риск",
    "live.context": "Учтено операций в файле — {n}",
    "live.monitor": "Наблюдать",
    "live.review": "Передать аналитику",
    "live.error": "Проверьте поля и доступность API.",
    "live.duplicate": "Такой ID уже есть в файле.",
    "live.expired": "Загрузите файл повторно после перезапуска API.",
    "kpi.ungrouped": "Вне дел с высоким риском — {n}",
    // Brand & header
    "brand.subtitle": "Помощник L1-аналитика",
    "brand.badge": "Консоль расследований L1",
    "brand.heroSubtitle": "Загрузите переводы и проследите путь денег. TRACE объединит связанные операции в дела и покажет причины риска.",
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
    "upload.demoDesc": "1 000 операций · 205 счетов · 16 дел",
    "upload.footerEthical": "Автоблокировка отключена · Все решения принимает аналитик",
    "upload.errorTitle": "Не удалось загрузить файл",
    "upload.fileNotLoaded": "Файл не загружен",
    "upload.fixAndUpload": "Исправить и загрузить",
    "upload.hintLabel": "Подсказка",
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
    "kpi.casesSubtitle": "из {alerts} тревог",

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
    "risk.threshold": "Порог",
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
      "Также {count} операций среднего риска → открыть в Транзакциях",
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
    "modal.txRouteNormal": "Маршрут между городами (Казахстан)",
    "modal.txTransferGraph": "Схема перевода",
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
    "case.activeBadge": "Открыто",
    "case.allCasesBtn": "Все дела ({total}) · сортировка →",
    "case.moreCasesBtn": "Другие дела (+{more}) · все ({total}) →",
    "case.allCasesTitle": "Очередь дел",
    "case.searchPlaceholder": "Поиск по ID дела, счёту или схеме...",
    "case.sortLabel": "Сортировка",
    "case.sort.priority": "По приоритету",
    "case.sort.risk": "По риску ↓",
    "case.sort.amount": "По сумме ↓",
    "case.sort.duration": "По срочности ↑",
    "case.sort.txCount": "По операциям ↓",
    "case.statusFilter.all": "Все статусы",
    "case.statusFilter.unreviewed": "Не просмотрено",
    "case.statusFilter.flagged": "На проверке",
    "case.statusFilter.cleared": "Норма",
    "case.noMatchingCases": "По выбранным фильтрам дел не найдено.",
    "stream.headerBtn": "Поток банка",
    "stream.title": "Мониторинг потока транзакций",
    "stream.badge": "Live-реплей датасета",
    "stream.start": "Запустить поток",
    "stream.pause": "Пауза",
    "stream.reset": "Сбросить",
    "stream.scanned": "Просканировано: {done} из {total} оп.",
    "stream.alertsFound": "Тревог ≥ 70: {count}",
    "stream.completed": "Поток завершён",
    "stream.webhookToggle": "Формат события Kafka / Webhook",
    "stream.webhookHint": "В продакшене TRACE Lite получает такие же обезличенные 8 полей из шины банка без ФИО и ИИН.",
    "stream.toastTitle": "Сигнал из потока банка",
    "stream.toastOpenCase": "Открыть дело {id}",
    "stream.toastOpenTx": "Открыть операцию",
    "stream.toastFlag": "Отметить для проверки",
    "stream.toastFlagged": "Отмечено",
    "stream.toastDismiss": "Закрыть уведомление",
    "stream.suggestAtm": "Рекомендация: проверить время и точку снятия ATM, запросить KYC по точке вывода.",
    "stream.suggestShortHistory": "Рекомендация: сверить новые счета (n < 3) с профилем клиента и назначением перевода.",
    "stream.suggestDefault": "Рекомендация: проверить связанность участников в графе и запросить подтверждение операций.",
    "stream.injectTitle": "Проверить граничный случай в потоке:",
    "stream.scenario.transit": "Быстрый транзит 950 000 ₸",
    "stream.scenario.travel": "Алматы → Астана за 18 мин",
    "stream.scenario.night": "Ночной ATM 02:40",
    "stream.scenario.payroll": "Зарплата 420 000 ₸ (норма)",
    "stream.apiLive": "Live API",
    "stream.localScore": "Локальный скоринг",
    "hero.cap1": "6 скрытых граф-схем",
    "hero.cap2": "Объяснимый скор 0–100",
    "hero.cap3": "Live-поток банка",
    "hero.cap4": "RU · KZ · EN",
    "cmd.btn": "Поиск",
    "cmd.placeholder": "Поиск по делам (C01), счетам (ACC…), транзакциям (T…) или действиям…",
    "cmd.cases": "Дела",
    "cmd.accounts": "Счета",
    "cmd.transactions": "Транзакции",
    "cmd.actions": "Быстрые действия",
    "cmd.empty": "Ничего не найдено — попробуйте ID счёта, дела или транзакции.",
    "cmd.actStream": "Открыть «Поток банка»",
    "cmd.actUpload": "Загрузить другой CSV",
    "cmd.actDownload": "Скачать results.csv",
    "cmd.actTheme": "Переключить светлую/тёмную тему",
    "assistant.askPlaceholder": "Задайте вопрос по делу (риск, ATM, суммы, участники)…",
    "assistant.askBtn": "Спросить",
    "assistant.thinking": "Анализирую признаки дела…",
    "modal.accGraphError": "Ошибка построения графа",
    "ruler.risk": "Риск {score}",
    "ruler.threshold": "Порог {threshold}",
    "table.range": "{start}–{end} из {total}",
    "table.zero": "0 из 0",
    "table.rows": "Строк:",
    "table.prev": "Предыдущая страница",
    "table.next": "Следующая страница",
    "dropzone.title": "Перетащите CSV или выберите файл",
    "dropzone.loading": "Анализ файла…",
    "dropzone.requiredCols": "Обязательные колонки (8):",
    "dropzone.chooseFile": "Выбрать файл",
    "dropzone.uploading": "Загрузка…",
    "dropzone.openDemo": "Открыть демо-файл",
    "dropzone.limits": "До 10 МБ, UTF-8, разделитель , или ;",
    "map.kmInMin": "~{km} км за {min} мин",
    "map.kmOnly": "~{km} км",
    "map.minOnly": "{min} мин",
    "map.normalBadge": "Межгородской перевод · норма",
  },

  kz: {
    "assistant.inputs": "Анықтама деректері",
    "assistant.local": "Анықтама үлгі бойынша жасалды",
    "upload.drop": "CSV файлын осында апарыңыз немесе таңдаңыз",
    "upload.columns": "8 міндетті баған",
    "upload.limit": "10 МБ дейін · UTF-8 · бөлгіш , немесе ;",
    "upload.pick": "Файлды таңдау",
    "upload.sample": "CSV үлгісін жүктеу",
    "upload.preview": "Демо мысалы",
    "live.title": "Аударымды тексеру",
    "live.hint": "Жеке деректерсіз толтырыңыз. Есепке таңдалған уақытқа дейінгі тарих кіреді. Деректер өзгермейді, ақша аударылмайды.",
    "live.offline": "Тексеру үшін API іске қосып, демонстрацияны қайта ашыңыз.",
    "live.run": "Тәуекелді есептеу",
    "live.context": "Файлда ескерілген операциялар — {n}",
    "live.monitor": "Бақылау",
    "live.review": "Талдаушыға жіберу",
    "live.error": "Өрістерді және API қосылымын тексеріңіз.",
    "live.duplicate": "Бұл ID файлда бар.",
    "live.expired": "API қайта іске қосылғаннан кейін файлды қайта жүктеңіз.",
    "kpi.ungrouped": "Іске кірмеген жоғары тәуекелді аударымдар — {n}",
    // Brand & header
    "brand.subtitle": "L1-аналитик көмекшісі",
    "brand.badge": "L1 тергеу консолі",
    "brand.heroSubtitle": "Аударымдарды жүктеп, қаражаттың қозғалысын бақылаңыз. TRACE байланысты операцияларды істерге топтап, тәуекел себептерін көрсетеді.",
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
    "upload.demoDesc": "1 000 операция · 205 шот · 16 іс",
    "upload.footerEthical": "Автобұғаттау өшірілген · Барлық шешімді аналитик қабылдайды",
    "upload.errorTitle": "Файлды жүктеу мүмкін болмады",
    "upload.fileNotLoaded": "Файл жүктелмеді",
    "upload.fixAndUpload": "Түзетіп жүктеу",
    "upload.hintLabel": "Кеңес",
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
    "kpi.casesSubtitle": "{alerts} дабылдан",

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
    "risk.threshold": "Шек",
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
      "Сондай-ақ орташа тәуекелді {count} операция → Транзакцияларда ашу",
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
    "modal.txRouteNormal": "Қалааралық бағыт (Қазақстан)",
    "modal.txTransferGraph": "Аударым схемасы",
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
    "case.activeBadge": "Ашық",
    "case.allCasesBtn": "Барлық істер ({total}) · сұрыптау →",
    "case.moreCasesBtn": "Басқа істер (+{more}) · барлығы ({total}) →",
    "case.allCasesTitle": "Істер кезегі",
    "case.searchPlaceholder": "Іс ID, шот немесе схема бойынша іздеу...",
    "case.sortLabel": "Сұрыптау",
    "case.sort.priority": "Басымдық бойынша",
    "case.sort.risk": "Тәуекел ↓",
    "case.sort.amount": "Сома ↓",
    "case.sort.duration": "Жеделдік ↑",
    "case.sort.txCount": "Операция саны ↓",
    "case.statusFilter.all": "Барлық мәртебе",
    "case.statusFilter.unreviewed": "Қаралмаған",
    "case.statusFilter.flagged": "Тексеруде",
    "case.statusFilter.cleared": "Қалыпты",
    "case.noMatchingCases": "Таңдалған сүзгілер бойынша істер табылмады.",
    "stream.headerBtn": "Банк ағыны",
    "stream.title": "Транзакциялар ағынын бақылау",
    "stream.badge": "Деректердің Live-ойнатуы",
    "stream.start": "Ағынды қосу",
    "stream.pause": "Кідірту",
    "stream.reset": "Қалпына келтіру",
    "stream.scanned": "Тексерілді: {done} / {total} оп.",
    "stream.alertsFound": "Дабыл ≥ 70: {count}",
    "stream.completed": "Ағын аяқталды",
    "stream.webhookToggle": "Kafka / Webhook оқиға форматы",
    "stream.webhookHint": "Нақты банкте TRACE Lite дәл осындай иесіздендірілген 8 өрісті ЖСН мен Аты-жөнінсіз алады.",
    "stream.toastTitle": "Банк ағынынан сигнал",
    "stream.toastOpenCase": "{id} ісін ашу",
    "stream.toastOpenTx": "Операцияны ашу",
    "stream.toastFlag": "Тексеруге белгілеу",
    "stream.toastFlagged": "Белгіленді",
    "stream.toastDismiss": "Хабарламаны жабу",
    "stream.suggestAtm": "Ұсыныс: ATM арқылы шешу уақыты мен терминалын тексеріп, KYC сұрату.",
    "stream.suggestShortHistory": "Ұсыныс: жаңа шоттарды (n < 3) клиент профилімен және аударым мақсатымен салыстыру.",
    "stream.suggestDefault": "Ұсыныс: графтағы қатысушылар байланысын тексеріп, операцияны растауды сұрату.",
    "stream.injectTitle": "Ағындағы шекті жағдайды тексеру:",
    "stream.scenario.transit": "Жылдам транзит 950 000 ₸",
    "stream.scenario.travel": "Алматы → Астана 18 мин",
    "stream.scenario.night": "Түнгі ATM 02:40",
    "stream.scenario.payroll": "Жалақы 420 000 ₸ (қалыпты)",
    "stream.apiLive": "Live API",
    "stream.localScore": "Жергілікті скоринг",
    "hero.cap1": "6 жасырын граф-схема",
    "hero.cap2": "Түсіндірілетін скор 0–100",
    "hero.cap3": "Банк ағыны (Live)",
    "hero.cap4": "RU · KZ · EN",
    "cmd.btn": "Іздеу",
    "cmd.placeholder": "Істер (C01), шоттар (ACC…), транзакциялар (T…) немесе әрекеттер бойынша іздеу…",
    "cmd.cases": "Істер",
    "cmd.accounts": "Шоттар",
    "cmd.transactions": "Транзакциялар",
    "cmd.actions": "Жылдам әрекеттер",
    "cmd.empty": "Ештеңе табылмады — шот, іс немесе транзакция ID енгізіңіз.",
    "cmd.actStream": "«Банк ағынын» ашу",
    "cmd.actUpload": "Басқа CSV жүктеу",
    "cmd.actDownload": "results.csv жүктеп алу",
    "cmd.actTheme": "Жарық/қараңғы тақырыпты ауыстыру",
    "assistant.askPlaceholder": "Іс бойынша сұрақ қойыңыз (тәуекел, ATM, сома, қатысушылар)…",
    "assistant.askBtn": "Сұрау",
    "assistant.thinking": "Іс белгілерін талдап жатырмын…",
    "modal.accGraphError": "Граф құру қатесі",
    "ruler.risk": "Тәуекел {score}",
    "ruler.threshold": "Шек {threshold}",
    "table.range": "{total} ішінен {start}–{end}",
    "table.zero": "0 / 0",
    "table.rows": "Жолдар:",
    "table.prev": "Алдыңғы бет",
    "table.next": "Келесі бет",
    "dropzone.title": "CSV файлын сүйреңіз немесе таңдаңыз",
    "dropzone.loading": "Файл талдануда…",
    "dropzone.requiredCols": "Міндетті бағандар (8):",
    "dropzone.chooseFile": "Файл таңдау",
    "dropzone.uploading": "Жүктелуде…",
    "dropzone.openDemo": "Демо-файлды ашу",
    "dropzone.limits": "10 МБ дейін, UTF-8, бөлгіш , немесе ;",
    "map.kmInMin": "~{km} км · {min} мин",
    "map.kmOnly": "~{km} км",
    "map.minOnly": "{min} мин",
    "map.normalBadge": "Қалааралық аударым · қалыпты",
  },

  en: {
    "assistant.inputs": "Draft inputs",
    "assistant.local": "Generated from a template",
    "upload.drop": "Drop a CSV here or choose a file",
    "upload.columns": "8 required columns",
    "upload.limit": "Up to 10 MB · UTF-8 · comma or semicolon",
    "upload.pick": "Choose file",
    "upload.sample": "Download sample CSV",
    "upload.preview": "Demo preview",
    "live.title": "Check transfer",
    "live.hint": "Use anonymous data. Only history up to the selected time is included. This check leaves the dataset unchanged and moves no money.",
    "live.offline": "Start the API and reopen the demo to run this check.",
    "live.run": "Score transfer",
    "live.context": "File transactions considered — {n}",
    "live.monitor": "Monitor",
    "live.review": "Refer to analyst",
    "live.error": "Check the fields and the API connection.",
    "live.duplicate": "That ID is already in the file.",
    "live.expired": "Upload the file again after restarting the API.",
    "kpi.ungrouped": "High-risk transfers outside cases — {n}",
    // Brand & header
    "brand.subtitle": "L1 Analyst Assistant",
    "brand.badge": "Editorial Investigation Console",
    "brand.heroSubtitle": "Trace money across accounts. Upload transfers to group related activity into cases and inspect the reasons behind each score.",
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
    "upload.demoDesc": "1,000 transactions · 205 accounts · 16 cases",
    "upload.footerEthical": "Auto-blocking disabled · All decisions are made by the analyst",
    "upload.errorTitle": "Could not load file",
    "upload.fileNotLoaded": "File not loaded",
    "upload.fixAndUpload": "Fix & upload",
    "upload.hintLabel": "Hint",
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
    "kpi.casesSubtitle": "from {alerts} alerts",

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
    "risk.threshold": "Threshold",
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
      "Also {count} medium-risk transactions → open in Transactions",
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
    "modal.txRouteNormal": "Inter-city route (Kazakhstan)",
    "modal.txTransferGraph": "Transfer graph",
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
    "case.activeBadge": "Open",
    "case.allCasesBtn": "All cases ({total}) · sort →",
    "case.moreCasesBtn": "More cases (+{more}) · all ({total}) →",
    "case.allCasesTitle": "Case queue",
    "case.searchPlaceholder": "Search by case ID, account, or pattern...",
    "case.sortLabel": "Sort",
    "case.sort.priority": "By priority",
    "case.sort.risk": "Risk ↓",
    "case.sort.amount": "Amount ↓",
    "case.sort.duration": "Urgency ↑",
    "case.sort.txCount": "Tx count ↓",
    "case.statusFilter.all": "All statuses",
    "case.statusFilter.unreviewed": "Not reviewed",
    "case.statusFilter.flagged": "Flagged",
    "case.statusFilter.cleared": "Cleared",
    "case.noMatchingCases": "No cases match the selected filters.",
    "stream.headerBtn": "Bank stream",
    "stream.title": "Real-time transaction stream monitor",
    "stream.badge": "Live dataset replay",
    "stream.start": "Start stream",
    "stream.pause": "Pause",
    "stream.reset": "Reset",
    "stream.scanned": "Scanned: {done} of {total} tx",
    "stream.alertsFound": "Alerts ≥ 70: {count}",
    "stream.completed": "Stream completed",
    "stream.webhookToggle": "Kafka / Webhook event payload",
    "stream.webhookHint": "In production, TRACE Lite receives the exact same 8 anonymized fields from the bank bus with zero PII.",
    "stream.toastTitle": "Live bank stream alert",
    "stream.toastOpenCase": "Open case {id}",
    "stream.toastOpenTx": "Open transaction",
    "stream.toastFlag": "Flag for review",
    "stream.toastFlagged": "Flagged",
    "stream.toastDismiss": "Dismiss notification",
    "stream.suggestAtm": "Suggested action: verify ATM cash-out terminal and timing, request KYC for the sink account.",
    "stream.suggestShortHistory": "Suggested action: cross-check new accounts (n < 3) against customer profile and payment purpose.",
    "stream.suggestDefault": "Suggested action: inspect linked counterparties in the graph and verify transaction purpose.",
    "stream.injectTitle": "Test an edge case in the live stream:",
    "stream.scenario.transit": "Rapid transit 950,000 ₸",
    "stream.scenario.travel": "Almaty → Astana in 18m",
    "stream.scenario.night": "Night ATM 02:40",
    "stream.scenario.payroll": "Payroll 420,000 ₸ (normal)",
    "stream.apiLive": "Live API",
    "stream.localScore": "Local scoring",
    "hero.cap1": "6 hidden graph patterns",
    "hero.cap2": "Explainable 0–100 score",
    "hero.cap3": "Live bank stream",
    "hero.cap4": "RU · KZ · EN",
    "cmd.btn": "Search",
    "cmd.placeholder": "Jump to cases (C01), accounts (ACC…), transactions (T…), or actions…",
    "cmd.cases": "Cases",
    "cmd.accounts": "Accounts",
    "cmd.transactions": "Transactions",
    "cmd.actions": "Quick actions",
    "cmd.empty": "No matches found — try a case, account, or transaction ID.",
    "cmd.actStream": "Open Bank Stream",
    "cmd.actUpload": "Upload another CSV",
    "cmd.actDownload": "Download results.csv",
    "cmd.actTheme": "Toggle light/dark theme",
    "assistant.askPlaceholder": "Ask anything about this case (risk, ATM, amounts, accounts)…",
    "assistant.askBtn": "Ask",
    "assistant.thinking": "Analyzing case signals…",
    "modal.accGraphError": "Failed to build graph",
    "ruler.risk": "Risk {score}",
    "ruler.threshold": "Threshold {threshold}",
    "table.range": "{start}–{end} of {total}",
    "table.zero": "0 of 0",
    "table.rows": "Rows:",
    "table.prev": "Previous page",
    "table.next": "Next page",
    "dropzone.title": "Drag & drop CSV or choose a file",
    "dropzone.loading": "Analyzing file…",
    "dropzone.requiredCols": "Required columns (8):",
    "dropzone.chooseFile": "Choose file",
    "dropzone.uploading": "Uploading…",
    "dropzone.openDemo": "Open demo file",
    "dropzone.limits": "Up to 10 MB, UTF-8, comma or semicolon delimiter",
    "map.kmInMin": "~{km} km in {min} min",
    "map.kmOnly": "~{km} km",
    "map.minOnly": "{min} min",
    "map.normalBadge": "Inter-city transfer · normal",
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

export function formatDurationLocalized(min, lang = "ru") {
  const num = Number(min);
  if (min === null || min === undefined || !Number.isFinite(num)) return "—";
  if (Math.abs(num) >= 60) {
    const hours = (num / 60).toFixed(1);
    if (lang === "en") return `${hours} h`;
    if (lang === "kz") return `${hours.replace(".", ",")} сағ`;
    return `${hours.replace(".", ",")} ч`;
  }
  const rounded = Math.round(num);
  return lang === "en" ? `+${rounded} min` : `+${rounded} мин`;
}

export function formatCompactAmountLocalized(n, lang = "ru") {
  const num = Number(n);
  if (!Number.isFinite(num)) return "0 ₸";
  if (Math.abs(num) >= 1_000_000) {
    const millions = (num / 1_000_000).toFixed(1);
    if (lang === "en") return `${millions}M ₸`;
    return `${millions.replace(".", ",")} млн ₸`;
  }
  return `${Math.round(num).toLocaleString("ru-RU").replace(/[\u00A0\u202F]/g, " ")} ₸`;
}

export function localizeFileName(name, lang = "ru") {
  if (!name || lang === "ru") return name || "";
  if (lang === "en") {
    return name.replace("(демо-мок)", "(demo mock)").replace("(демо)", "(demo)");
  }
  return name.replace("(демо-мок)", "(демо-үлгі)").replace("(демо)", "(демо)");
}

export function localizeCaseTitle(c, lang = "ru") {
  if (!c) return "";
  const raw = String(c.title || c.type || "");
  if (lang === "ru") {
    return raw
      .replace(/^Ромб-распределение\s*·/i, "Ромб-схема ·")
      .replace(/входящих\s*→\s*сброс/i, "входа");
  }
  const type = String(c.type || "").toLowerCase();
  const numMatch = raw.match(/(\d+)/);
  const count = numMatch ? Number(numMatch[1]) : Math.max(1, (c.accounts?.length || 2) - 2);
  const nTx = Number(c.n_tx) || count;

  if (lang === "en") {
    switch (type) {
      case "diamond":
        return `Diamond split · ${count} drops`;
      case "collector":
        return `Collector · ${count} inflows`;
      case "chain":
        return `Drop chain · ${nTx} hops`;
      case "cycle":
        return `Circular loop · ${nTx} hops`;
      case "night_burst":
      case "burst":
        return `Night burst · ${nTx} tx`;
      case "structuring":
        return `Structuring · ${nTx} tx`;
      default:
        return raw;
    }
  }

  switch (type) {
    case "diamond":
      return `Ромб-схема · ${count} дроп`;
    case "collector":
      return `Жинақтаушы · ${count} кіріс`;
    case "chain":
      return `Дроп-тізбек · ${nTx} қадам`;
    case "cycle":
      return `Тұйық цикл · ${nTx} қадам`;
    case "night_burst":
    case "burst":
      return `Түнгі серия · ${nTx} оп.`;
    case "structuring":
      return `Бөлшектеу · ${nTx} оп.`;
    default:
      return raw;
  }
}

export function localizeStepCaption(caption, lang = "ru") {
  if (!caption || lang === "ru") return caption || "";
  if (lang === "en") {
    return caption
      .replace(/^Шаг\s+(\d+):/i, "Step $1:")
      .replace(/через\s+(\d+)\s*мин/gi, "after $1 min")
      .replace(/(\d+%)\s+полученной суммы/gi, "$1 of received")
      .replace(/(\d+%)\s+собранной суммы/gi, "$1 of collected");
  }
  return caption
    .replace(/^Шаг\s+(\d+):/i, "$1-қадам:")
    .replace(/через\s+(\d+)\s*мин/gi, "$1 мин кейін")
    .replace(/(\d+%)\s+полученной суммы/gi, "түскен соманың $1")
    .replace(/(\d+%)\s+собранной суммы/gi, "жиналған соманың $1");
}

export function localizeReasonText(reason, lang = "ru") {
  if (!reason) return "";
  const text = typeof reason === "string" ? reason : String(reason.text || "");
  if (lang === "ru" || !text) return text;

  const code = typeof reason === "object" ? String(reason.code || "").toUpperCase() : "";
  const accs = text.match(/ACC\d+/g) || [];
  const amounts = text.match(/\d[\d\s]*₸/g) || [];
  const pcts = text.match(/\d+%/g) || [];
  const mins = text.match(/(\d+)\s*мин/i);
  const days = text.match(/(\d+)\s*дн/i);

  if (lang === "en") {
    if (code === "DIAMOND_PATTERN") {
      return `Split of ${amounts[0] || "funds"} across intermediate accounts with reconvergence of ${amounts[1] || ""} (${pcts[0] || ""}) to ${accs[0] || "sink"} in ${mins ? `${mins[1]} min` : "a short window"}`.replace(/\s+/g, " ");
    }
    if (code === "FAST_PASS_THROUGH") {
      return `Rapid pass-through across new accounts (${pcts[0] ? `${pcts[0]} passed through` : "near-zero balance retained"})`;
    }
    if (code.startsWith("SHORT_HISTORY")) {
      return `Short account history (n < 3${days ? `, age ${days[1]} d` : ""})${accs[0] ? ` for ${accs[0]}` : ""}; compared against global p95/p99 thresholds`;
    }
    if (code === "COLLECTOR_HUB") {
      return `Account ${accs[0] || ""} collected transfers from multiple senders totaling ${amounts[0] || ""}${mins ? ` in ${mins[1]} min` : ""}`.trim();
    }
    if (code === "RAPID_CASHOUT" || code === "COLLECTOR_CASHOUT") {
      return `Rapid outflow of ${amounts[0] || "collected funds"} (${pcts[0] || ""}) to ${accs[0] || "destination"}${mins ? ` after ${mins[1]} min` : ""} via ATM`;
    }
    if (code === "NEW_COLLECTOR_ACCOUNT") {
      return `Collector account ${accs[0] || ""} is new (${days ? `age ${days[1]} d` : "short history"}, n < 3 outgoing)`;
    }
    if (code === "IMPOSSIBLE_TRAVEL") {
      return `Impossible travel: transactions in two distant cities within ${mins ? `${mins[1]} min` : "a short interval"}`;
    }
    if (code === "UNUSUAL_CITY") {
      return `No typical transaction history for ${accs[0] || "account"} in this city`;
    }
    if (code === "SALARY_PATTERN" || code === "SALARY_SOURCE") {
      return `Regular payroll disbursement (${amounts[0] || "corporate source"}, low risk)`;
    }
    if (code === "NORMAL_MERCHANT" || code === "MERCHANT_PROFILE") {
      return "Typical retail merchant profile (POS/card inflows, low risk)";
    }
    if (code === "HIGH_AMOUNT_P99") {
      return `Large amount ${amounts[0] || ""} above global p99 threshold`;
    }
    if (code === "MERCHANT_GUARD") {
      return `Purchase at verified merchant ${accs[0] || ""} (POS, typical city) — risk reduced`;
    }
    if (code === "POSSIBLE_PAYER") {
      return `Originating sender (${amounts[0] || ""}) in the sequence; verify whether account holder is a probable payer`;
    }
    if (code.startsWith("DIAMOND_")) {
      return `Diamond scatter-gather node (${accs[0] || "linked account"}${amounts[0] ? `, ${amounts[0]}` : ""}${pcts[0] ? `, ${pcts[0]}` : ""})`;
    }
    if (code.startsWith("COLLECTOR_") || code === "SUBSEQUENT_CASHOUT") {
      return `Collector-and-drain transfer (${amounts[0] || ""}${accs[0] ? ` → ${accs[0]}` : ""}${mins ? `, +${mins[1]} min` : ""})`;
    }
    if (code === "ATM_WITHDRAWAL" || code === "ATM_CHANNEL_LINK") {
      return "ATM cash-out channel immediately following collection/transit";
    }
    if (code === "SHARED_SINK") {
      return `Shared destination account ${accs[0] || ""} across parallel transit branches`;
    }
    if (code === "MULTI_HOP_CHAIN") {
      return "Multi-hop transit chain with step-down fee decay";
    }
    if (code === "CIRCULAR_CYCLE") {
      return "Closed circular transfer loop returning funds to the origin account";
    }
    if (code === "STRUCTURING_SERIES") {
      return "Structuring series: repeated transfers just below a round threshold";
    }
    if (code === "RAPID_FANOUT_NEXT") {
      return `Receiver ${accs[0] || "account"} split the amount across multiple accounts${mins ? ` after ${mins[1]} min` : ""}`;
    }
    if (code === "RAPID_BURST") {
      return "Rapid burst of outgoing transfers to multiple recipients in a short window";
    }
    if (/транзитн\w*\s+поведени/i.test(text)) {
      return "Pass-through transit behavior with minimal retained balance";
    }
    if (/новый\s+сч[её]т/i.test(text) && /p95\/p99/i.test(text)) {
      return `New account (${days ? `age ${days[1]} d, ` : ""}short history n < 3); compared against global p95/p99 thresholds`;
    }
    return text.replace(/мин\b/g, "min").replace(/дн\./g, "d").replace(/дн\b/g, "d");
  }

  if (code === "DIAMOND_PATTERN") {
    return `${amounts[0] || "Қаражатты"} аралық шоттар арқылы бөлшектеп, ${mins ? `${mins[1]} мин ішінде ` : ""}${accs[0] || "бір шотқа"} ${amounts[1] || ""} (${pcts[0] || ""}) қайта жинау`.replace(/\s+/g, " ");
  }
  if (code === "FAST_PASS_THROUGH") {
    return `Жаңа шоттар арқылы жылдам транзит (${pcts[0] ? `беру үлесі ${pcts[0]}` : "қалдық дерлік жоқ"})`;
  }
  if (code.startsWith("SHORT_HISTORY")) {
    return `Қысқа тарих (n < 3${days ? `, жасы ${days[1]} күн` : ""})${accs[0] ? ` — ${accs[0]}` : ""}; жалпы p95/p99 шектерімен салыстыру`;
  }
  if (code === "COLLECTOR_HUB") {
    return `${accs[0] || "Шот"} әртүрлі жіберушілерден ${amounts[0] || ""} сомасын${mins ? ` ${mins[1]} мин ішінде` : ""} жинады`;
  }
  if (code === "RAPID_CASHOUT" || code === "COLLECTOR_CASHOUT") {
    return `Жиналған ${amounts[0] || "соманы"} (${pcts[0] || ""}) ${accs[0] || "шотқа"}${mins ? ` ${mins[1]} мин кейін` : ""} ATM арқылы шығару`;
  }
  if (code === "NEW_COLLECTOR_ACCOUNT") {
    return `Жинақтаушы шот ${accs[0] || ""} жаңа (${days ? `жасы ${days[1]} күн` : "тарихы қысқа"}, n < 3 шығыс)`;
  }
  if (code === "IMPOSSIBLE_TRAVEL") {
    return `Мүмкін емес орын ауыстыру: ${mins ? `${mins[1]} мин ішінде` : "қысқа уақытта"} екі түрлі қалада операция`;
  }
  if (code === "UNUSUAL_CITY") {
    return `${accs[0] || "Шоттың"} бұл қалада әдеттегі операциялар тарихы жоқ`;
  }
  if (code === "SALARY_PATTERN" || code === "SALARY_SOURCE") {
    return `Тұрақты жалақы аударымы (${amounts[0] || "корпоративті жіберуші"}, төмен тәуекел)`;
  }
  if (code === "NORMAL_MERCHANT" || code === "MERCHANT_PROFILE") {
    return "Сауда нүктесінің қалыпты профилі (POS/карта, төмен тәуекел)";
  }
  if (code === "HIGH_AMOUNT_P99") {
    return `Ірі сома ${amounts[0] || ""} жалпы p99 шегінен жоғары`;
  }
  if (code === "MERCHANT_GUARD") {
    return `Тексерілген мерчантта (${accs[0] || ""}) сатып алу (POS, әдеттегі қала) — тәуекел төмендетілді`;
  }
  if (code === "POSSIBLE_PAYER") {
    return `Тізбектің бастапқы жіберушісі (${amounts[0] || ""}); иесі ықтимал төлеуші екенін нақтылау қажет`;
  }
  if (code.startsWith("DIAMOND_")) {
    return `Ромб-схема торабы (${accs[0] || "байланысты шот"}${amounts[0] ? `, ${amounts[0]}` : ""}${pcts[0] ? `, ${pcts[0]}` : ""})`;
  }
  if (code.startsWith("COLLECTOR_") || code === "SUBSEQUENT_CASHOUT") {
    return `Жинақтаушы схемасындағы аударым (${amounts[0] || ""}${accs[0] ? ` → ${accs[0]}` : ""}${mins ? `, +${mins[1]} мин` : ""})`;
  }
  if (code === "ATM_WITHDRAWAL" || code === "ATM_CHANNEL_LINK") {
    return "Жинақтаудан/транзиттен кейін бірден ATM арнасы арқылы шығару";
  }
  if (code === "SHARED_SINK") {
    return `Параллель транзиттік тармақтардың ортақ алушысы — ${accs[0] || ""}`;
  }
  if (code === "MULTI_HOP_CHAIN") {
    return "Комиссиялық азаюы бар көпқадамды дроп-тізбек";
  }
  if (code === "CIRCULAR_CYCLE") {
    return "Қаражатты бастапқы шотқа қайтаратын тұйық цикл";
  }
  if (code === "STRUCTURING_SERIES") {
    return "Шектен сәл төмен сомалармен сериялық бөлшектеу";
  }
  if (code === "RAPID_FANOUT_NEXT") {
    return `Алушы ${accs[0] || "шот"} соманы бірнеше шотқа${mins ? ` ${mins[1]} мин кейін` : ""} бөлшектеді`;
  }
  if (code === "RAPID_BURST") {
    return "Қысқа уақытта әртүрлі алушыларға жылдам аударымдар сериясы";
  }
  if (/транзитн\w*\s+поведени/i.test(text)) {
    return "Шотта минималды қалдықпен транзиттік мінез-құлық";
  }
  if (/новый\s+сч[её]т/i.test(text) && /p95\/p99/i.test(text)) {
    return `Жаңа шот (${days ? `жасы ${days[1]} күн, ` : ""}қысқа тарих n < 3); жалпы p95/p99 шектерімен салыстыру`;
  }
  return text.replace(/дн\./g, "күн").replace(/дн\b/g, "күн");
}
