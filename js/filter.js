// 10·15. 고운 말 지킴이 — 닉네임·비밀번호·방 이름·채팅에 비속어·선정적·폭력적인 말을 못 쓰게 한다
// 띄어쓰기·기호·숫자를 섞거나(시1발, 시 발), 자음만 쓰거나(ㅅㅂ), 영어 자판으로 친 한글(tlqkf)도 잡아낸다.

// 한글 낱말 (공백·기호를 지운 뒤 '포함'되어 있으면 막음)
const KO = [
  '씨발', '시발', '씌발', '씨빨', '시빨', '씨벌', '시벌', '쓰발', '쓰벌', '씨바', '시바', '씨팔', '시팔', '씨펄', '십팔', '십알', '십새', '씹', '좆', '존나', '졸라', '존니', '좃',
  '개새', '개색', '개세끼', '개쉐', '개시키', '개같', '개년', '개놈', '개소리', '개자식', '새끼', '쌔끼', '새키', '색기', '세끼', '쉐끼', '썅', '쌍놈', '쌍년',
  '병신', '븅신', '빙신', '병싄', '등신', '멍청이', '지랄', '염병', '엠창', '앰창', '느금', '느그엄', '니미', '니애미', '니엄', '애미', '애비', '애새', '패드립',
  '미친', '미췬', '미쳤', '또라이', '돌아이', '꺼져', '닥쳐', '닥치', '죽어', '죽여', '뒤져', '뒈져', '디져', '죽일', '찔러', '살인', '살해', '자살', '테러', '학살',
  '섹스', '섹시', '쎅스', '야동', '야사', '자지', '보지', '잠지', '꼬추', '젖꼭', '성기', '성교', '정액', '강간', '성폭', '성추행', '변태', '야한', '음란', '창녀', '창년', '걸레', '매춘', '원조교', '몸매',
  '마약', '대마', '필로폰', '노출', '알몸', '나체', '빨통', '딸딸', '딸치', '자위',
  '김치녀', '된장녀', '틀딱', '급식충', '맘충', '흑형', '짱깨', '쪽발', '쪽바리', '똥꼬', '똥구멍', '찐따', '장애인', '정신병', '애자', '꼽추', '절름',
  '히틀러', '일베',
];
// 자음만으로 쓴 욕 (자음만 남겼을 때 포함되면 막음)
const JAMO = ['ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㅈㄴ', 'ㅅㄲ', 'ㄱㅅㄲ', 'ㅁㅊ', 'ㄲㅈ', 'ㄷㅊ', 'ㅆㅍ', 'ㅅㅍ', 'ㄴㄱㅁ', 'ㅇㅁ', 'ㅂㅈ', 'ㅅㅅ'];
// 영어 (소문자·숫자 바꿔치기 처리 뒤 포함되면 막음)
const EN = [
  'fuck', 'fuk', 'fck', 'phuck', 'shit', 'sh1t', 'bitch', 'btch', 'bastard', 'asshole', 'dick', 'cock', 'pussy', 'cunt', 'whore', 'slut', 'porn', 'p0rn', 'sex', 'sexy', 'nude', 'naked', 'boob', 'tits', 'penis', 'vagina', 'anal', 'horny', 'hentai',
  'rape', 'kill', 'murder', 'suicide', 'die', 'dead', 'nazi', 'hitler', 'nigger', 'nigga', 'faggot', 'retard', 'damn', 'wtf', 'stfu', 'kys', 'gtfo', 'drug', 'cocaine', 'weed',
  // 한글 욕을 영어 자판으로 친 것 (두벌식)
  'tlqkf', 'tlqk', 'tkqkf', 'ttlqkf', 'dhkd', 'qudtls', 'qudtl', 'wlfkf', 'whssk', 'whsskr', 'whfk', 'rotoRl', 'rotorl', 'roshal', 'tprtm', 'wkwl', 'qhwl', 'aocls', 'alcls', 'alcl', 'rjwu', 'ekrcu', 'whrrk', 'tkfdls', 'wkthf', 'rkdrks', 'tmfp',
  // 한글 욕을 소리대로 영어로 쓴 것
  'ssibal', 'sibal', 'shibal', 'sibbal', 'ssibbal', 'byungsin', 'byeongsin', 'byungshin', 'jiral', 'jotna', 'jonna', 'gaesaekki', 'saekki', 'michin', 'michinnom',
];
const EN_ALLOW = ['diet', 'indie', 'audience', 'dieter', 'sussex', 'essex', 'cockpit', 'peacock', 'hancock', 'skill', 'dickens', 'scunthorpe', 'shitake', 'deadline', 'analog', 'canal', 'analysis', 'ladies', 'studied', 'buddies', 'goodies', 'candies', 'soldier', 'cookies', 'hoodie', 'diesel', 'medieval', 'remedies', 'cockatoo', 'dickson'];
const EN_SHORT = new Set(['die', 'dead', 'kill', 'sex', 'anal', 'damn', 'wtf', 'kys', 'cock', 'dick', 'weed', 'drug']);

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };

function squash(text) {
  return String(text || '').normalize('NFC').toLowerCase().replace(/[\s\-_.·,~!?'"`^*+=/\\|()[\]{}<>:;@#$%&♡♥☆★]/g, '');
}

// 문제가 되는 낱말을 돌려준다 (없으면 null)
export function badWord(text) {
  const raw = String(text || '');
  if (!raw.trim()) return null;
  const s = squash(raw);
  const ko = s.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣ]/g, '');           // 한글만 (숫자·영어 끼워 넣기 무시)
  for (const w of KO) if (ko.includes(w)) return w;
  const jamo = s.replace(/[^ㄱ-ㅎ]/g, '');                  // 직접 친 자음만
  for (const w of JAMO) if (jamo.includes(w)) return w;
  const enRaw = raw.replace(/[\s\-_.]/g, '');
  // 글자 사이에 낀 숫자·기호만 글자로 바꿔 읽는다 (sh1t → shit, abcd1234는 그대로)
  const low = enRaw.toLowerCase();
  let en = '';
  for (let i = 0; i < low.length; i++) {
    const c = low[i];
    if (/[a-z]/.test(c)) { en += c; continue; }
    const inside = /[a-z]/.test(low[i - 1] || '') && /[a-z]/.test(low[i + 1] || '');
    if (inside && LEET[c]) en += LEET[c];
  }
  for (const w of EN) {
    const lw = w.toLowerCase();
    if (!en.includes(lw)) continue;
    if (EN_ALLOW.some((a) => en.includes(a) && a.includes(lw))) continue;
    if (EN_SHORT.has(lw) && en.length > lw.length + 6) continue;  // 긴 단어 속 우연한 겹침은 봐줌
    return w;
  }
  // 대소문자를 구별하는 영어 자판 욕 (rotoRl 등)
  if (/rotoRl|tlqkf|qudtls/.test(enRaw)) return 'x';
  return null;
}
export function isBad(text) { return badWord(text) !== null; }

// 채팅 표시용: 나쁜 말이 들어 있으면 통째로 가린다
export function cleanChat(text) { return isBad(text) ? '(고운 말로 바꿔 주세요 🙂)' : String(text); }

export const BAD_MSG = '바르고 고운 말을 써 주세요. 욕설·선정적·폭력적인 말은 쓸 수 없어요.';
