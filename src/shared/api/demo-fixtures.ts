import type { Message, Session, User, UserProfile } from './types';

export const demoUser: User = {
  id: 'demo',
  displayName: 'Diyor Akramov',
  email: 'demo@minitelegram.app',
  avatarUrl: '/avatars/demo.webp',
};

export const people: UserProfile[] = [
  { id: 'laylo', displayName: 'Laylo Karimova', online: true },
  { id: 'aziz', displayName: 'Aziz Rahimov', online: true },
  { id: 'madina', displayName: 'Madina Sobirova' },
  { id: 'jasur', displayName: 'Jasur Tursunov' },
  { id: 'nilufar', displayName: 'Nilufar Aliyeva', online: true },
  { id: 'sardor', displayName: 'Sardor Ismoilov' },
  { id: 'kamila', displayName: 'Kamila Ergasheva' },
  { id: 'dilshod', displayName: 'Dilshod Usmonov' },
].map((person) => ({ ...person, username: person.id, bio: '', avatarUrl: `/avatars/${person.id}.webp` }));

interface ThreadFixture {
  personId: string;
  messages: Message[];
  unreadIds: string[];
}

function demoDate(daysAgo: number, hour: number, minute: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

type Line = [author: 'self' | 'peer', text: string, daysAgo: number, hour: number, minute: number];

function thread(personId: string, lines: Line[], unread: number): ThreadFixture {
  const chatId = `chat-${personId}`;
  const messages = lines.map<Message>(([author, text, daysAgo, hour, minute], index) => ({
    id: `${chatId}-seed-${index + 1}`,
    chatId,
    senderId: author === 'self' ? demoUser.id : personId,
    text,
    createdAt: demoDate(daysAgo, hour, minute),
  }));
  const incoming = messages.filter((message) => message.senderId === personId);
  return { personId, messages, unreadIds: unread ? incoming.slice(-unread).map(({ id }) => id) : [] };
}

const archive: Line[] = [
  ['peer', 'Salom! Yangi loyihani bugun boshlaymizmi?', 6, 9, 10],
  ['self', 'Salom, Laylo. Ha, soat o‘nda studiyada bo‘laman.', 6, 9, 12],
  ['peer', 'Zo‘r! Men ham o‘sha paytda yetib boraman.', 6, 9, 14],
  ['self', 'Taqdimot uchun bir nechta g‘oya yozib qo‘ydim.', 6, 10, 45],
  ['peer', 'Men ham ikkita namunani topdim.', 6, 10, 48],
  ['self', 'Ularni birga ko‘rib chiqaylik.', 6, 10, 51],
  ['peer', 'Birgalikda ishlaydigan papkaga joyladim.', 5, 13, 5],
  ['self', 'Rahmat, hozir ko‘raman.', 5, 13, 7],
  ['self', 'Ikkinchi namunadagi shrift yaxshi ekan.', 5, 13, 18],
  ['peer', 'Ha, sarlavhalarga mos tushadi.', 5, 13, 21],
  ['self', 'Ranglar uchun iliqroq tus ko‘rib ko‘raman.', 5, 13, 35],
  ['peer', 'Mayli, ikkala variantni ham qoldirib turing.', 5, 13, 41],
  ['peer', 'Bugun studiyada qolaman. Sizga yordam kerakmi?', 3, 15, 0],
  ['self', 'Rahmat! Hozircha variantlarni yig‘yapman.', 3, 15, 4],
  ['self', 'Kechqurun qoralamalarni yuboraman.', 3, 15, 5],
  ['peer', 'Yaxshi, ertalab ko‘rib chiqaman.', 3, 15, 9],
  ['self', 'Qoralamalar tayyor. Birinchi sahifada ranglar boshqacha.', 2, 18, 0],
  ['peer', 'Havolani oldim. Rahmat!', 2, 18, 2],
  ['peer', 'Salom, Diyor. Qoralamalarni ko‘rib chiqdim.', 1, 9, 20],
  ['peer', 'Ikkinchi sahifadagi rasmlar juda mos tushibdi.', 1, 9, 21],
  ['self', 'Salom, Laylo! Izohlarni o‘qidim, rahmat.', 1, 9, 29],
  ['self', 'Bugun ikki yakuniy variant tayyorlayman.', 1, 9, 30],
  ['peer', 'Zo‘r, ranglarni ham solishtirib ko‘raylik.', 1, 9, 36],
  ['self', 'Ikkala variantni Figma fayliga qo‘ydim.', 1, 17, 32],
  ['peer', 'Bo‘ldi, ertalab ko‘rib chiqaman.', 1, 17, 38],
];

export function makeThreads(): ThreadFixture[] {
  return [
    thread('laylo', [...archive,
      ['peer', 'Salom, Diyor! Kecha gaplashgan dizayn variantlarini ko‘rib chiqdim. ✨', 0, 10, 24],
      ['peer', 'Ikkinchi variant menga ko‘proq yoqdi.\nRanglari juda yaxshi tushgan!', 0, 10, 24],
      ['self', 'Salom, Laylo! Zo‘r, men ham shu variantni tanlagandim.', 0, 10, 27],
      ['self', 'Bugun Figma faylini yakunlab, sizga yuboraman.', 0, 10, 28],
      ['peer', 'Ajoyib! Unda ertangi uchrashuvgacha ko‘rib chiqishga ulguraman. 🙌', 0, 10, 30],
      ['self', 'Kelishdik, rahmat! 😊', 0, 10, 31],
    ], 0),
    thread('aziz', [
      ['self', 'Aziz, bugun studiyada bo‘lasizmi?', 0, 10, 1],
      ['peer', 'Ha, tushgacha shu yerdaman.', 0, 10, 6],
      ['peer', 'Ertaga soat 10:00 da uchrashamizmi?', 0, 10, 12],
    ], 2),
    thread('madina', [
      ['self', 'Madina, suratlarni tayyorlab qo‘ydim.', 0, 9, 32],
      ['peer', 'Rahmat, fayllarni oldim! ✨', 0, 9, 48],
    ], 0),
    thread('jasur', [
      ['self', 'Jasur, juma kungi reja o‘zgarmadimi?', 0, 8, 35],
      ['peer', 'Ha, albatta. Ko‘rishguncha!', 0, 9, 15],
    ], 1),
    thread('nilufar', [
      ['self', 'Uchrashuv uchun joy topdingizmi?', 1, 17, 12],
      ['peer', 'Sizga bir nechta manzil yuboraman.', 1, 17, 28],
    ], 0),
    thread('sardor', [
      ['peer', 'Hujjatlarning yangi nusxasi tayyormi?', 1, 15, 38],
      ['self', 'Ha, yangilangan faylni yubordim.', 1, 16, 8],
    ], 0),
    thread('kamila', [
      ['self', 'Kamila, yakshanba kuni vaqtingiz bormi?', 2, 12, 18],
      ['peer', 'Yaxshi fikr! Bu haqda gaplashamiz.', 2, 13, 20],
    ], 0),
  ];
}

export function makeSessions(hasOtherSessions: boolean): Session[] {
  const current: Session = {
    id: 'session-current',
    device: 'Chrome · Desktop',
    lastActivity: new Date().toISOString(),
    current: true,
  };
  if (!hasOtherSessions) return [current];
  return [
    current,
    { id: 'session-mobile', device: 'Safari · iPhone', lastActivity: demoDate(1, 18, 20), current: false, location: 'Toshkent' },
    { id: 'session-tablet', device: 'Chrome · Android', lastActivity: demoDate(3, 12, 45), current: false, location: 'Samarqand' },
  ];
}
