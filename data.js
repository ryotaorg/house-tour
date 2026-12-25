// Texts in three languages, rooms, doorways and the plan. x runs along the front, y into the depth, z up, metres.
const t = (en, uk, ru) => ({ en, uk, ru });
export const LANGS = { en: { label: 'EN', name: 'English' }, uk: { label: 'UA', name: 'Українська' }, ru: { label: 'RU', name: 'Русский' } };
export const UI = {
  title: t('House with a stone tower', 'Будинок із кам’яною вежею', 'Дом с каменной башней'),
  about: t('Walk around a house, enter the front door and look around every room with its real size.', 'Обійдіть будинок, зайдіть у двері й роздивіться кожну кімнату з її справжніми розмірами.', 'Обойдите дом, войдите в дверь и осмотрите каждую комнату с её настоящими размерами.'),
  loading: t('Opening the house', 'Відчиняємо дім', 'Открываем дом'), failed: t('Pictures did not load. Check the connection and reload the page.', 'Зображення не завантажилися. Перевірте з’єднання й оновіть сторінку.', 'Картинки не загрузились. Проверьте соединение и обновите страницу.'),
  language: t('language', 'мова', 'язык'), modes: t('View', 'Режим перегляду', 'Режим просмотра'),
  exterior: t('Exterior', 'Зовні', 'Снаружи'), interior: t('Interior', 'Всередині', 'Внутри'), top: t('Top view', 'Згори', 'Сверху'), plan: t('Floor plan', 'План', 'План'),
  film: t('Play the tour', 'Запустити обліт', 'Запустить облёт'), stop: t('Stop the tour', 'Зупинити обліт', 'Остановить облёт'), home: t('Back to the first view', 'До початкового ракурсу', 'К начальному ракурсу'), zoomIn: t('Closer', 'Ближче', 'Ближе'), zoomOut: t('Further', 'Далі', 'Дальше'),
  ground: t('Ground floor', 'Перший поверх', 'Первый этаж'), upper: t('Upper floor', 'Другий поверх', 'Второй этаж'), floors: t('Floor', 'Поверх', 'Этаж'),
  area: t('Total room area', 'Загальна площа приміщень', 'Общая площадь помещений'), rooms: t('Rooms', 'Приміщень', 'Помещений'), storeys: t('Floors', 'Поверхів', 'Этажей'), ceiling: t('Wall height', 'Висота стін', 'Высота стен'), outer: t('Length and width', 'Довжина й ширина', 'Длина и ширина'), height: t('Height with the tower', 'Висота з вежею', 'Высота с башней'),
  back: t('All details', 'Усі характеристики', 'Все характеристики'), enter: t('Step inside', 'Зайти всередину', 'Войти внутрь'), details: t('Details', 'Характеристики', 'Характеристики'),
  hintOrbit: t('Drag to walk around the house', 'Тягніть, щоб обійти будинок', 'Тяните, чтобы обойти дом'), hintLook: t('Drag to look around, click a doorway to go on', 'Тягніть, щоб роззирнутися, натисніть на проріз, щоб перейти', 'Тяните, чтобы осмотреться, нажмите на проём, чтобы перейти'), hintPick: t('Choose a room', 'Оберіть кімнату', 'Выберите комнату'),
  m: t('m', 'м', 'м'), m2: t('m²', 'м²', 'м²'),
  note: t('Portfolio concept. The house is fictional.', 'Концепт для портфоліо. Будинок вигаданий.', 'Концепт для портфолио. Дом вымышлен.'),
};
/** eye: where the round picture was taken, yaw: first look in degrees (0 along the front to the right, 90 into the depth) */
export const ROOMS = [
  { id: 'hall', floor: 0, name: t('Entrance hall', 'Передпокій', 'Прихожая'), eye: [6.7, 6.2], yaw: 270 },
  { id: 'living', floor: 0, name: t('Living room', 'Вітальня', 'Гостиная'), eye: [2.75, 2.35], yaw: 108 },
  { id: 'kitchen', floor: 0, name: t('Kitchen and dining', 'Кухня та їдальня', 'Кухня и столовая'), eye: [12.75, 2.75], yaw: 62 },
  { id: 'stairs', floor: 0, name: t('Staircase', 'Сходи', 'Лестница'), eye: [6.95, 2.0], yaw: 238 },
  { id: 'bath', floor: 0, name: t('Guest bathroom', 'Гостьова ванна', 'Гостевая ванная'), eye: [3.6, 7.45], yaw: 196 },
  { id: 'utility', floor: 0, name: t('Utility room', 'Господарська', 'Хозяйственная'), eye: [10.6, 8.0], yaw: 262 },
  { id: 'storage', floor: 0, name: t('Pantry', 'Комора', 'Кладовая'), eye: [14.5, 7.95], yaw: 268 },
  { id: 'landing', floor: 1, name: t('Upper hall', 'Верхній хол', 'Верхний холл'), eye: [6.7, 6.4], yaw: 270 },
  { id: 'bedroom', floor: 1, name: t('Main bedroom', 'Головна спальня', 'Главная спальня'), eye: [4.15, 2.6], yaw: 128 },
  { id: 'bathup', floor: 1, name: t('Bathroom', 'Ванна кімната', 'Ванная'), eye: [3.6, 7.45], yaw: 196 },
  { id: 'gallery', floor: 1, name: t('Gallery', 'Галерея', 'Галерея'), eye: [12.4, 7.75], yaw: 232 },
  { id: 'bedroom2', floor: 1, name: t('Bedroom', 'Спальня', 'Спальня'), eye: [9.6, 2.6], yaw: 60 },
  { id: 'study', floor: 1, name: t('Study', 'Кабінет', 'Кабинет'), eye: [13.55, 3.5], yaw: 318 },
];
/** [room, room, x, y] of every doorway; the last one is the staircase between the floors */
export const DOORS = [['hall', 'living', 4.95, 4.95], ['hall', 'kitchen', 8.4, 4.8], ['hall', 'bath', 4.95, 7.45], ['hall', 'utility', 8.4, 7.45], ['hall', 'stairs', 5.92, 2.9], ['utility', 'storage', 12.65, 7.45], ['landing', 'bedroom', 4.95, 4.75], ['landing', 'bathup', 4.95, 7.45], ['landing', 'gallery', 8.4, 7.55], ['gallery', 'bedroom2', 9.02, 6.45], ['gallery', 'study', 14.05, 6.45], ['stairs', 'landing', 5.92, 2.75]];

const y1 = [8.7, 9], both = [[0, .3, 0, 9], [.3, 1, 0, 1.3], [.3, 1.35, 1.3, 1.52], [4.85, 5.06, 1.3, 1.52], [5.06, 5.34, -1.84, 3], [8.06, 8.34, -1.84, 3], [5.34, 5.72, -1.84, -1.54], [7.9, 8.06, -1.84, -1.54], [5.34, 5.45, 2.8, 3], [6.4, 8.06, 2.8, 3], [.3, 4.9, 6.2, 6.3]];
const row = (y, th, ...xs) => xs.map(([a, b]) => [a, b, y, y + th]), col = (x, th, ...ys) => ys.map(([a, b]) => [x, x + th, a, b]);
export const PLAN = [
  { walls: [...both, ...row(8.7, .3, [.3, 1.9], [3.1, 6.1], [7.3, 9.6], [11.6, 13.8], [15.2, 16.5]), [16.2, 16.5, 1.9, 8.7], ...row(1.6, .3, [8.34, 8.9], [12.3, 13], [15.6, 16.5]), [8.35, 16.2, 6.4, 6.5], ...col(4.9, .09, [1.5, 4.3], [5.6, 7], [7.9, 8.7]), ...col(8.35, .1, [1.9, 4], [5.6, 7], [7.9, 8.7]), ...col(12.6, .1, [6.5, 7], [7.9, 8.7])],
    glass: [[1.9, 3.1, 8.88], [9.6, 11.6, 8.88], [13.8, 15.2, 8.88], [1.35, 4.85, 1.42], [5.72, 7.9, -1.68], [8.9, 12.3, 1.75], [13, 15.6, 1.75]], balconies: [], entry: true },
  { walls: [...both, ...row(8.7, .3, [.3, 1.9], [3.1, 5.7], [7.7, 9.2], [11.6, 13], [15.4, 16.5]), [16.2, 16.5, .3, 8.7], ...row(0, .3, [8.34, 9.1], [12.1, 13.3], [15.5, 16.5]), ...row(6.4, .1, [8.35, 8.6], [9.45, 13.6], [14.5, 16.2]), ...col(4.9, .09, [1.5, 4.3], [5.2, 7], [7.9, 8.7]), ...col(8.35, .1, [.3, 6.8], [8.3, 8.7]), [12.6, 12.7, .3, 6.4]],
    glass: [[1.9, 3.1, 8.88], [5.7, 7.7, 8.88], [9.2, 11.6, 8.88], [13, 15.4, 8.88], [1.35, 4.85, 1.42], [5.72, 7.9, -1.68], [9.1, 12.1, .15], [13.3, 15.5, .15]], balconies: [[0, 5.06, -1.15, 0], [8.34, 16.5, -1.45, 0]] },
];
