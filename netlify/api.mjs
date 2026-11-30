import { getStore } from "@netlify/blobs";

// 最初の参加者名簿（管理者パネルで後から編集できます）
const NAMES = `masomi541
EminetLoyalStove
abc315315
Niwatori0503
FufilledJollywave
Otokohawai
MattyaNihon
192837465h
KazuIshikawa
uta1222
maguro1022
FavoredComet1
Chopinfrederi
SSSho2
lovelead16man
0n08r10
abcdefeiei
2VP20G909G
abcabc12345678
SelfMadeBacker67
MightyTambour1
yuki_setu
hamabenokai
Clumsy shuhei
JocularHappyClover
Daviazubabon
T1ajd12345
osaruboy0228
sontyu1023
NanasiNOmi
kurara148
resame
HIKAKINFoxch
st4rplayer890
Kingura 101
TwinklingMistyTomo
InvolvedLoveMona
FreeLeanRifleman
riku20100929
skYAJU114514
remekota
MellowPunipuni
gxkxhwhy0x
GenuineExpertMedic
mumu7802
kumashiyun
minichikin22
mlmlnull
ElevatedGentleSoap
DebonairShunske
tomotarou6646
SABABORU
PlacidRipePopsicle
DuiablePluckyKale
2CQU2UGRPG
ExpensiveRocket85
ikakun25
EIegantTimeyUdon
studiousEpiccopper
HypnoticCryoTank50
Tineko
BrashPureEnchanter
GON214
MituyaSaidamutou
tyokko3dayo
budou2012906
276534KEI
ReflectiveKarisa
pipi051800
Densetsunosyouya45
terradayo
abcdepoigr
SHIRATAKI
MiraculousS3kji5
kinopitadao
zawataku
BrokenSillyTellus
purinnprinn
SubtleIkasumi
AdmiredProudSalt
EnjoyedBshsh
F3Human
VanillaSuger
Taigabrawlstars501
RenewedSquirrel36
SherlockHolmes54
BreezyNuttyCymbal
INARI24sora
FirmMuThority
EndearingAceMusca
ChattyDeepSentry
marujun4439
UnrulyPaunter87
pokogen2435
mandicendiiiii
skmoonkusi
67ga67de67has67no67
AlpineTefu
LuminousCuteIodine
de4rkokoro
ramengames
OpenMindedSlyFairy
ab15970
baka0711
ryu1tsuijima
RomanticLuckyLead
iLyqLyq
taro1227`.split("\n");

const out = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const pad = (n) => String(n).padStart(13, "0");

export default async (req) => {
  if (req.method !== "POST") return out({ error: "POST only" }, 405);
  const b = await req.json().catch(() => ({}));
  const st = getStore({ name: "bropass", consistency: "strong" });
  const now = Date.now();
  // 管理者パスワードは Netlify の環境変数 ADMIN_PASS で変えられます（未設定なら narukami）
  const admin = b.pass === (process.env.ADMIN_PASS || "narukami");
  const a = b.a;

  let S = (await st.get("state", { type: "json" })) ||
    { v: 1, names: NAMES, winners: [], dur: 60, chatOn: true, spin: null, forced: ["", ""] };
  const save = async () => { S.v++; await st.setJSON("state", S); };
  const ev = (e) => st.setJSON(`c/${pad(Date.now())}-${Math.random().toString(36).slice(2, 6)}`, e);
  const view = () => { const { forced, ...pub } = S; return { v: S.v, state: admin ? S : pub }; };

  if (a === "login") return out({ ok: admin, ...(admin ? view() : {}) });

  if (a === "chat" || a === "emo") {
    const text = String(b.text || "").slice(0, 40), name = String(b.name || "ゲスト").slice(0, 12);
    if (!text) return out({ ok: false });
    if (a === "chat" && !S.chatOn && !admin) return out({ ok: false, error: "チャットは停止中" });
    await ev({ t: a, name, text, admin: a === "chat" && admin, from: b.id });
    return out({ ok: true });
  }

  if (a === "sync") {
    const dels = [];
    if (b.hb && b.id) {
      await st.set(`p/${now}_${b.id}`, "1");
      if (b.prevTs) dels.push(st.delete(`p/${b.prevTs}_${b.id}`));
    }
    const [ps, cs] = await Promise.all([st.list({ prefix: "p/" }), st.list({ prefix: "c/" })]);
    let online = 0;
    for (const { key } of ps.blobs) {
      const ts = +key.slice(2).split("_")[0];
      if (now - ts < 10000) online++; else if (now - ts > 60000) dels.push(st.delete(key));
    }
    const keys = cs.blobs.map((x) => x.key).sort();
    let since = b.since || `c/${pad(now)}`;
    const fresh = b.since ? keys.filter((k) => k > b.since).slice(-20) : [];
    const events = (await Promise.all(fresh.map((k) => st.get(k, { type: "json" })))).filter(Boolean);
    if (fresh.length) since = fresh[fresh.length - 1];
    for (const k of keys) if (now - +k.slice(2, 15) > 120000) dels.push(st.delete(k));
    await Promise.all(dels);
    const r = { now, ts: now, online: Math.max(online, 1), events, since };
    if (b.v !== S.v) Object.assign(r, view());
    return out(r);
  }

  if (!admin) return out({ error: "パスワードが違います" }, 401);

  switch (a) {
    case "spin": {
      if (S.spin && now < S.spin.startAt + S.spin.dur * 1000) return out({ error: "回転中です" });
      const taken = S.winners.map((w) => w.name), pool = S.names.filter((n) => !taken.includes(n));
      if (!pool.length) return out({ error: "参加者がいません" });
      const round = S.winners.length + 1, f = b.test ? "" : S.forced[round - 1];
      const winner = f && pool.includes(f) ? f : pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length];
      const startAt = now + 2500; // 全員の画面で同時に始まるよう少し先にする
      S.spin = { id: now, wheel: pool, winner, round, dur: S.dur, startAt, test: !!b.test };
      if (!b.test) { S.winners.push({ name: winner, round, at: startAt + S.dur * 1000 }); S.forced[round - 1] = ""; }
      break;
    }
    case "setlist": S.names = [...new Set((b.names || []).map((s) => String(s).trim()).filter(Boolean))].slice(0, 500); break;
    case "dur": S.dur = Math.min(180, Math.max(15, +b.dur || 60)); break;
    case "force": S.forced[b.i ? 1 : 0] = String(b.name || "").trim(); break;
    case "chaton": S.chatOn = !S.chatOn; break;
    case "undo": {
      const w = S.winners.pop();
      if (w && S.spin && !S.spin.test && S.spin.winner === w.name) S.spin = null;
      break;
    }
    case "reset": S.winners = []; S.forced = ["", ""]; S.spin = null; break;
    case "notice": await ev({ t: "notice", text: String(b.text || "").slice(0, 40) }); return out({ ok: true });
    case "confetti": case "clearlog": await ev({ t: a }); return out({ ok: true });
    default: return out({ error: "unknown" }, 400);
  }
  await save();
  return out({ ok: true, ...view() });
};

export const config = { path: "/api" };
