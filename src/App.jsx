import { useState, useMemo, useEffect, useCallback } from "react";

/* ── EmailJS ───────────────────────────────────────────── */
const EMAILJS_SERVICE_ID  = "service_g0cz3oa";
const EMAILJS_TEMPLATE_ID = "template_wtormqa";
const EMAILJS_PUBLIC_KEY  = "W-EDmfYIbqp9Mnt_J";
const ADMIN_EMAIL         = "ejyang@grucompany.co.kr";

/* ── 한국 공휴일 (2025 + 2026) ─────────────────────────── */
const HOLIDAYS = new Set([
  // 2025
  "2025-01-01","2025-01-28","2025-01-29","2025-01-30",
  "2025-03-01","2025-05-05","2025-05-06","2025-06-06",
  "2025-08-15","2025-10-03","2025-10-05","2025-10-06","2025-10-07","2025-10-09",
  "2025-12-25",
  // 2026
  "2026-01-01","2026-02-17","2026-02-18","2026-02-19",
  "2026-03-01","2026-03-02","2026-05-05","2026-06-06",
  "2026-08-15","2026-09-24","2026-09-25","2026-09-26",
  "2026-10-03","2026-10-09","2026-12-25",
]);

function dateKey(y, m, d) {
  return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}
function isWorkday(y, m, d) {
  const dow = new Date(y, m, d).getDay();
  if (dow === 0 || dow === 6) return false;
  return !HOLIDAYS.has(dateKey(y, m, d));
}

/* ── 패키지 정의 ──────────────────────────────────────── */
const PACKAGE_GROUPS = [
  {
    group:"AI 화보", color:"#a78bfa", icon:"✨",
    packages:[
      { id:"ai_standard", name:"AI스탠다드 화보", desc:"AI 화보 2장 제작",         badge:"2장",  defaultDays:3 },
      { id:"ai_deluxe",   name:"AI디럭스 화보",  desc:"AI 화보 4장 제작",         badge:"4장",  defaultDays:3 },
      { id:"ai_premier",  name:"AI프리미어 화보", desc:"AI 화보 6장 제작",         badge:"6장",  defaultDays:5 },
    ],
  },
  {
    group:"DA 소재", color:"#34d399", icon:"🎨",
    packages:[
      { id:"da_basic",   name:"DA소재 베이직",  desc:"기본 디지털 광고 소재",    badge:"BASIC",   defaultDays:3 },
      { id:"da_graphic", name:"DA소재 그래픽",  desc:"그래픽 강화 광고 소재",    badge:"GRAPHIC", defaultDays:3 },
      { id:"da_package", name:"DA소재 패키지",  desc:"통합 디지털 광고 패키지",  badge:"PACKAGE", defaultDays:3 },
    ],
  },
  {
    group:"숏폼 영상", color:"#f97316", icon:"🎬",
    packages:[
      { id:"short_light", name:"숏폼영상 라이트", desc:"기본 숏폼 영상 1편",        badge:"LIGHT", defaultDays:3 },
      { id:"short_plus",  name:"숏폼영상 플러스", desc:"숏폼 영상 2편 + 자막",      badge:"PLUS",  defaultDays:3 },
      { id:"short_pro",   name:"숏폼영상 프로",   desc:"숏폼 영상 3편 + 풀패키지",  badge:"PRO",   defaultDays:5 },
    ],
  },
];
const ALL_PACKAGES = PACKAGE_GROUPS.flatMap(g =>
  g.packages.map(p => ({ ...p, groupColor:g.color, groupName:g.group }))
);

/* 선택된 패키지 목록에서 최대 defaultDays 계산 */
function calcNeededDays(selectedPkgIds) {
  if (!selectedPkgIds.length) return 3;
  return Math.max(...selectedPkgIds.map(id => ALL_PACKAGES.find(p=>p.id===id)?.defaultDays ?? 3));
}

/* 시작 날짜부터 영업일 n일 자동 선택
   startDate: { y, m, d } | undefined → undefined면 내일부터
*/
function pickWorkdays(n, bookedSet = new Set(), startDate = null) {
  const days = [];
  let y, m, d;
  if (startDate) {
    y = startDate.y; m = startDate.m; d = startDate.d;
  } else {
    const s = new Date();
    s.setDate(s.getDate() + 1);
    y = s.getFullYear(); m = s.getMonth(); d = s.getDate();
  }
  const limit = 365;
  let checked = 0;
  while (days.length < n && checked < limit) {
    const total = new Date(y, m+1, 0).getDate();
    if (d > total) { d=1; m++; if(m>11){m=0;y++;} }
    const key = dateKey(y, m, d);
    if (isWorkday(y, m, d) && !bookedSet.has(key)) {
      days.push({ key, y, m, d });
    }
    d++; checked++;
  }
  return days;
}

function generateCalendar(y, m) {
  const first = new Date(y, m, 1).getDay();
  const total = new Date(y, m+1, 0).getDate();
  const cells = [];
  for (let i=0;i<first;i++) cells.push(null);
  for (let d=1;d<=total;d++) cells.push(d);
  return cells;
}

const MONTH_KO = ["1월","2월","3월","4월","5월","6월","7월","8월","9월","10월","11월","12월"];
const DAY_KO   = ["일","월","화","수","목","금","토"];
const ST_LABEL = { pending:"신청완료", confirmed:"예약확정", cancelled:"취소" };
const ST_COLOR = { pending:"#f59e0b", confirmed:"#34d399", cancelled:"#f87171" };

/* EmailJS */
function loadEmailJS() {
  return new Promise(resolve => {
    if (window.emailjs) { resolve(); return; }
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js";
    s.onload = () => { window.emailjs.init(EMAILJS_PUBLIC_KEY); resolve(); };
    document.head.appendChild(s);
  });
}
async function sendAdminEmail(booking) {
  await loadEmailJS();
  return window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
    to_email:   ADMIN_EMAIL,
    from_name:  booking.name,
    from_email: booking.email,
    from_phone: booking.phone,
    packages:   booking.pkgNames.join(", "),
    dates:      booking.dates.join(", "),
    created_at: booking.createdAt,
  });
}

/* ══════════════════════════════════════════════════════════
   MAIN APP
══════════════════════════════════════════════════════════ */
export default function App() {
  const today    = new Date();
  const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const [view,         setView]         = useState("calendar");
  const [calY,         setCalY]         = useState(today.getFullYear());
  const [calM,         setCalM]         = useState(today.getMonth());
  const [calViewY,     setCalViewY]     = useState(today.getFullYear());
  const [calViewM,     setCalViewM]     = useState(today.getMonth());

  const [selectedPkgs, setSelectedPkgs] = useState([]);               // 선택된 패키지 id[]
  const [selectedDays, setSelectedDays] = useState(()=>pickWorkdays(3)); // 자동 선택 날짜

  const [form,        setForm]        = useState({ name:"", email:"", phone:"" });
  const [errors,      setErrors]      = useState({});
  const [bookings,    setBookings]    = useState([]);
  const [done,        setDone]        = useState(false);
  const [sending,     setSending]     = useState(false);
  const [emailStatus, setEmailStatus] = useState(null);
  const [toast,       setToast]       = useState(null);
  const [adminPw,     setAdminPw]     = useState("");
  const [adminOk,     setAdminOk]     = useState(false);
  const [pwErr,       setPwErr]       = useState(false);
  const [filterSt,    setFilterSt]    = useState("all");
  const [filterGrp,   setFilterGrp]   = useState("all");
  const [searchQ,     setSearchQ]     = useState("");
  const [detailId,    setDetailId]    = useState(null);

  const showToast = (msg, type="ok") => {
    setToast({msg,type}); setTimeout(()=>setToast(null), 3500);
  };

  /* 예약확정(confirmed) 중 첫 번째 날짜만 선택 불가 → startDates Set */
  const confirmedStartDates = useMemo(()=>{
    const s = new Set();
    bookings.forEach(b=>{
      if(b.status==="confirmed" && b.dates.length > 0) s.add(b.dates[0]);
    });
    return s;
  },[bookings]);

  /* pickWorkdays가 피해야 할 날짜 = confirmedStartDates */
  const bookedDates = confirmedStartDates;

  /* 캘린더 표시용: 날짜별 confirmed/pending 인원 수 */
  const confirmedCount = useMemo(()=>{
    const m={};
    bookings.forEach(b=>{
      if(b.status==="confirmed") b.dates.forEach(d=>{ m[d]=(m[d]||0)+1; });
    });
    return m;
  },[bookings]);
  const pendingCount = useMemo(()=>{
    const m={};
    bookings.forEach(b=>{
      if(b.status==="pending") b.dates.forEach(d=>{ m[d]=(m[d]||0)+1; });
    });
    return m;
  },[bookings]);

  /* 패키지 변경 시 → 필요 일수 재계산 → 날짜 자동 재선택 */
  const neededDays = calcNeededDays(selectedPkgs);

  const autoSelectDays = useCallback((pkgIds, booked, startDate = null) => {
    const n = calcNeededDays(pkgIds);
    return pickWorkdays(n, booked, startDate);
  }, []);

  const togglePkg = (id) => {
    setSelectedPkgs(prev => {
      const next = prev.includes(id) ? prev.filter(p=>p!==id) : [...prev, id];
      // 현재 선택된 첫 날짜를 기준점으로 유지하며 일수만 재계산
      setSelectedDays(sd => {
        const start = sd.length > 0 ? sd[0] : null;
        return autoSelectDays(next, bookedDates, start);
      });
      return next;
    });
  };

  /* 신청 캘린더 날짜 클릭 → 클릭한 날짜부터 neededDays만큼 자동 재선택 */
  const toggleDay = (day) => {
    const key = dateKey(calViewY, calViewM, day);
    if (!isWorkday(calViewY, calViewM, day)) return;
    if (key <= todayKey || bookedDates.has(key)) return;
    const n = calcNeededDays(selectedPkgs);
    const newDays = pickWorkdays(n, bookedDates, { y: calViewY, m: calViewM, d: day });
    setSelectedDays(newDays);
  };

  /* 캘린더 이동 */
  const prevCal = ()=>{ if(calM===0){setCalY(y=>y-1);setCalM(11);}else setCalM(m=>m-1); };
  const nextCal = ()=>{ if(calM===11){setCalY(y=>y+1);setCalM(0);}else setCalM(m=>m+1); };
  const prevApply = ()=>{ if(calViewM===0){setCalViewY(y=>y-1);setCalViewM(11);}else setCalViewM(m=>m-1); };
  const nextApply = ()=>{ if(calViewM===11){setCalViewY(y=>y+1);setCalViewM(0);}else setCalViewM(m=>m+1); };

  /* 유효성 */
  const validate = () => {
    const e={};
    if(!form.name.trim())                                e.name ="이름을 입력해주세요";
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email="올바른 이메일을 입력해주세요";
    if(!/^[0-9\-]{9,14}$/.test(form.phone))             e.phone="올바른 전화번호를 입력해주세요";
    if(!selectedPkgs.length)                            e.pkg  ="패키지를 1개 이상 선택해주세요";
    if(!selectedDays.length)                            e.days ="날짜를 선택해주세요";
    setErrors(e);
    return !Object.keys(e).length;
  };

  /* 신청 제출 */
  const handleSubmit = async () => {
    if(!validate()) return;
    setSending(true);
    const pkgNames   = selectedPkgs.map(id=>ALL_PACKAGES.find(p=>p.id===id)?.name).filter(Boolean);
    const newBooking = {
      id: Date.now(),
      name:form.name, email:form.email, phone:form.phone,
      pkgs:selectedPkgs, pkgNames,
      dates: selectedDays.map(d=>d.key).sort(),
      status:"pending",
      createdAt: new Date().toLocaleString("ko-KR"),
    };
    setBookings(prev=>[...prev, newBooking]);
    try {
      await sendAdminEmail(newBooking);
      setEmailStatus("ok");
    } catch(err) {
      console.warn("EmailJS:", err);
      setEmailStatus("fail");
    }
    setSending(false);
    setDone(true);
  };

  const resetApply = () => {
    setForm({name:"",email:"",phone:""});
    setSelectedPkgs([]);
    setSelectedDays(pickWorkdays(3));
    setErrors({}); setDone(false); setEmailStatus(null);
    setView("calendar");
  };

  const MAX_CONFIRMED_PER_DAY = 2;

  const updateStatus = (id, status) => {
    if (status === "confirmed") {
      const target = bookings.find(b => b.id === id);
      // 확정하려는 예약의 날짜들 중 이미 확정 2건인 날이 있으면 차단
      const overLimit = target?.dates.some(date => {
        const count = bookings.filter(b => b.id !== id && b.status === "confirmed" && b.dates.includes(date)).length;
        return count >= MAX_CONFIRMED_PER_DAY;
      });
      if (overLimit) {
        showToast("하루 최대 2건까지만 예약 확정이 가능합니다", "err");
        return;
      }
    }
    setBookings(prev => prev.map(b => b.id === id ? { ...b, status } : b));
    showToast(
      status === "confirmed" ? "예약이 확정되었습니다 ✓" :
      status === "cancelled" ? "예약이 취소되었습니다" : "복구되었습니다",
      status === "confirmed" ? "ok" : "err"
    );
  };

  const filteredBookings = useMemo(()=>
    bookings
      .filter(b=>filterSt==="all"||b.status===filterSt)
      .filter(b=>filterGrp==="all"||b.pkgNames.some(n=>ALL_PACKAGES.find(p=>p.name===n)?.groupName===filterGrp))
      .filter(b=>!searchQ||[b.name,b.email,b.phone].some(v=>v.includes(searchQ)))
  ,[bookings,filterSt,filterGrp,searchQ]);

  const detailBooking  = detailId ? bookings.find(b=>b.id===detailId) : null;
  const applyCalendar  = generateCalendar(calViewY, calViewM);
  const mainCalendar   = generateCalendar(calY, calM);

  /* 날짜 탭 자동 이동 — 선택 첫 날로 */
  useEffect(()=>{
    if(selectedDays.length>0){
      setCalViewY(selectedDays[0].y);
      setCalViewM(selectedDays[0].m);
    }
  },[neededDays]);

  /* ════════════ RENDER ════════════ */
  return (
    <div style={{minHeight:"100vh",background:"#0d0f18",fontFamily:"'Noto Sans KR',sans-serif",color:"#e2e8f0"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        ::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-track{background:#0d0f18;}::-webkit-scrollbar-thumb{background:#2d3048;border-radius:3px;}
        input,button{font-family:inherit;outline:none;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
        @keyframes toastSlide{from{transform:translateX(110%);}to{transform:translateX(0);}}
        @keyframes spin{to{transform:rotate(360deg);}}
        .nav-btn:hover{background:#1e2235!important;color:#c4c9e2!important;}
        .d-cell:hover{background:#1e2235!important;transform:scale(1.08)!important;}
        .pkg-card{transition:all .18s;}.pkg-card:hover{transform:translateY(-2px);}
        .row-hover:hover{background:#111422!important;}
        .act-btn:hover{opacity:.8;}
        .sub-btn:hover{transform:translateY(-1px);box-shadow:0 10px 30px rgba(99,102,241,.55)!important;}
      `}</style>

      {/* Toast */}
      {toast&&(
        <div style={{position:"fixed",top:20,right:20,zIndex:9999,background:toast.type==="ok"?"#14532d":"#450a0a",border:`1px solid ${toast.type==="ok"?"#22c55e":"#ef4444"}`,color:"#fff",padding:"13px 20px",borderRadius:12,animation:"toastSlide .3s ease",fontSize:13,fontWeight:600,boxShadow:"0 8px 32px rgba(0,0,0,.5)"}}>
          {toast.type==="ok"?"✓ ":"✕ "}{toast.msg}
        </div>
      )}

      {/* Detail Modal */}
      {detailBooking&&(
        <div onClick={()=>setDetailId(null)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.72)",zIndex:9000,display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}>
          <div onClick={e=>e.stopPropagation()} style={{background:"#141726",border:"1px solid #2d3048",borderRadius:20,padding:30,maxWidth:480,width:"92%",animation:"fadeUp .3s ease"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
              <h3 style={{fontSize:16,fontWeight:700}}>신청 상세</h3>
              <button onClick={()=>setDetailId(null)} style={{background:"none",border:"none",color:"#64748b",cursor:"pointer",fontSize:22}}>×</button>
            </div>
            {[["신청자",detailBooking.name],["이메일",detailBooking.email],["전화번호",detailBooking.phone],["신청일시",detailBooking.createdAt]].map(([k,v])=>(
              <div key={k} style={{display:"flex",gap:14,marginBottom:11}}><span style={{color:"#64748b",fontSize:12,minWidth:72}}>{k}</span><span style={{fontSize:13,fontWeight:500}}>{v}</span></div>
            ))}
            <div style={{display:"flex",gap:14,marginBottom:11}}>
              <span style={{color:"#64748b",fontSize:12,minWidth:72}}>패키지</span>
              <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                {detailBooking.pkgNames.map(n=>{const p=ALL_PACKAGES.find(x=>x.name===n);return <span key={n} style={{background:`${p?.groupColor||"#6366f1"}18`,color:p?.groupColor||"#6366f1",padding:"2px 9px",borderRadius:20,fontSize:11,fontWeight:700}}>{n}</span>;})}
              </div>
            </div>
            <div style={{display:"flex",gap:14,marginBottom:14}}>
              <span style={{color:"#64748b",fontSize:12,minWidth:72}}>날짜</span>
              <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                {detailBooking.dates.map(d=><span key={d} style={{background:"#1e2a4a",color:"#60a5fa",padding:"2px 9px",borderRadius:20,fontSize:11}}>📅 {d}</span>)}
              </div>
            </div>
            <div style={{display:"flex",gap:8,marginTop:18}}>
              {detailBooking.status==="pending"&&<>
                <button className="act-btn" onClick={()=>{updateStatus(detailBooking.id,"confirmed");setDetailId(null);}} style={{flex:1,padding:"10px",background:"#14532d",border:"1px solid #22c55e",color:"#22c55e",borderRadius:8,cursor:"pointer",fontWeight:700,fontSize:13,transition:"all .2s"}}>✓ 예약 확정</button>
                <button className="act-btn" onClick={()=>{updateStatus(detailBooking.id,"cancelled");setDetailId(null);}} style={{flex:1,padding:"10px",background:"#450a0a",border:"1px solid #ef4444",color:"#ef4444",borderRadius:8,cursor:"pointer",fontSize:13,transition:"all .2s"}}>✕ 취소</button>
              </>}
              {detailBooking.status==="confirmed"&&<button className="act-btn" onClick={()=>{updateStatus(detailBooking.id,"cancelled");setDetailId(null);}} style={{flex:1,padding:"10px",background:"#450a0a",border:"1px solid #ef4444",color:"#ef4444",borderRadius:8,cursor:"pointer",fontSize:13,transition:"all .2s"}}>✕ 예약 취소</button>}
              {detailBooking.status==="cancelled"&&<button className="act-btn" onClick={()=>{updateStatus(detailBooking.id,"pending");setDetailId(null);}} style={{flex:1,padding:"10px",background:"#451a03",border:"1px solid #f59e0b",color:"#f59e0b",borderRadius:8,cursor:"pointer",fontSize:13,transition:"all .2s"}}>↺ 복구</button>}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header style={{background:"rgba(13,15,24,.96)",backdropFilter:"blur(12px)",borderBottom:"1px solid #1a1d2e",padding:"15px 28px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:100}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:36,height:36,borderRadius:9,background:"linear-gradient(135deg,#6366f1,#a78bfa)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>✦</div>
          <div>
            <div style={{fontSize:15,fontWeight:700,letterSpacing:"-0.3px"}}>디자인 소재제작</div>
            <div style={{fontSize:10,color:"#334155",letterSpacing:"1px",textTransform:"uppercase"}}>Schedule System</div>
          </div>
        </div>
        <nav style={{display:"flex",gap:4}}>
          {[["calendar","📅","일정현황"],["apply","✏️","신청하기"],["admin","🔐","관리자"]].map(([v,icon,label])=>(
            <button key={v} className="nav-btn" onClick={()=>setView(v)} style={{padding:"7px 14px",borderRadius:8,border:"none",cursor:"pointer",background:view===v?"linear-gradient(135deg,#6366f1,#a78bfa)":"transparent",color:view===v?"#fff":"#475569",fontWeight:view===v?700:400,fontSize:13,transition:"all .2s",display:"flex",alignItems:"center",gap:5}}>{icon} {label}</button>
          ))}
        </nav>
      </header>

      <main style={{maxWidth:1060,margin:"0 auto",padding:"38px 22px"}}>

        {/* ════ 일정 현황 ════ */}
        {view==="calendar"&&(
          <div style={{animation:"fadeUp .4s ease"}}>
            <div style={{marginBottom:32}}>
              <h1 style={{fontSize:27,fontWeight:900,letterSpacing:"-1px",marginBottom:5}}>일정 현황</h1>
              <p style={{color:"#475569",fontSize:13}}>소재제작 예약 현황을 확인하고 일정을 신청하세요</p>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:11,marginBottom:28}}>
              {[{label:"전체 신청",val:bookings.length,color:"#6366f1"},{label:"대기중",val:bookings.filter(b=>b.status==="pending").length,color:"#f59e0b"},{label:"예약확정",val:bookings.filter(b=>b.status==="confirmed").length,color:"#34d399"},{label:"취소",val:bookings.filter(b=>b.status==="cancelled").length,color:"#f87171"}].map(s=>(
                <div key={s.label} style={{background:"#141726",borderRadius:14,padding:"19px",border:`1px solid ${s.color}22`,textAlign:"center"}}>
                  <div style={{fontSize:28,fontWeight:900,color:s.color}}>{s.val}</div>
                  <div style={{fontSize:11,color:"#475569",marginTop:4}}>{s.label}</div>
                </div>
              ))}
            </div>
            <div style={{background:"#141726",borderRadius:18,border:"1px solid #1a1d2e",overflow:"hidden"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"19px 26px",borderBottom:"1px solid #1a1d2e"}}>
                <button onClick={prevCal} style={{background:"#1a1d2e",border:"none",color:"#e2e8f0",width:32,height:32,borderRadius:7,cursor:"pointer",fontSize:17}}>‹</button>
                <h2 style={{fontSize:18,fontWeight:700}}>{calY}년 {MONTH_KO[calM]}</h2>
                <button onClick={nextCal} style={{background:"#1a1d2e",border:"none",color:"#e2e8f0",width:32,height:32,borderRadius:7,cursor:"pointer",fontSize:17}}>›</button>
              </div>
              <div style={{padding:"16px 26px 26px"}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6,marginBottom:5}}>
                  {DAY_KO.map((d,i)=><div key={d} style={{textAlign:"center",fontSize:11,fontWeight:600,color:i===0?"#f87171":i===6?"#60a5fa":"#475569",padding:"4px 0"}}>{d}</div>)}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6}}>
                  {mainCalendar.map((day,i)=>{
                    if(!day) return <div key={`e${i}`}/>;
                    const key=dateKey(calY,calM,day);
                    const isPast=key<=todayKey;
                    const isHoliday=!isWorkday(calY,calM,day);
                    const cCnt=confirmedCount[key]||0;
                    const pCnt=pendingCount[key]||0;
                    const isStart=confirmedStartDates.has(key);
                    const isFull=cCnt>=MAX_CONFIRMED_PER_DAY; // 확정 2건 마감
                    const dow=new Date(calY,calM,day).getDay();
                    const blocked=isPast||isHoliday||isStart;
                    const bg=isFull?"#2a1a1a":cCnt>0?"#1e2a4a":pCnt>0?"#2a2010":"#0d0f18";
                    const borderCol=isFull?"#7f1d1d":cCnt>0?"#3b4f82":pCnt>0?"#78600a":"#1a1d2e";
                    return(
                      <div key={key} className="d-cell" onClick={()=>{
                        if(blocked) return;
                        const n=calcNeededDays(selectedPkgs);
                        const nd=pickWorkdays(n,bookedDates,{y:calY,m:calM,d:day});
                        setSelectedDays(nd); setCalViewY(calY); setCalViewM(calM); setView("apply");
                      }} style={{aspectRatio:"1",borderRadius:10,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2,background:bg,border:`1px solid ${borderCol}`,cursor:blocked?"default":"pointer",opacity:isPast||isHoliday?.3:isStart?.45:1,transition:"all .15s",position:"relative"}}>
                        <span style={{fontSize:13,fontWeight:600,color:isHoliday||dow===0?"#f87171":dow===6?"#60a5fa":"#e2e8f0"}}>{day}</span>
                        {isHoliday&&!isPast&&<span style={{fontSize:8,color:"#f87171"}}>휴일</span>}
                        {isStart&&<span style={{fontSize:8,color:"#f87171",lineHeight:1}}>시작일</span>}
                        {isFull
                          ? <span style={{fontSize:8,color:"#f87171",fontWeight:700,lineHeight:1}}>마감</span>
                          : cCnt>0&&<span style={{fontSize:9,color:"#60a5fa",fontWeight:700,lineHeight:1}}>확정 {cCnt}/2</span>
                        }
                        {pCnt>0&&<span style={{fontSize:9,color:"#f59e0b",fontWeight:700,lineHeight:1}}>대기 {pCnt}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div style={{display:"flex",gap:14,fontSize:11,color:"#475569",marginTop:10,flexWrap:"wrap",paddingLeft:4}}>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#3d1515",border:"1px solid #f8717166",display:"inline-block"}}/>시작일(선택불가)</span>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#2a1a1a",border:"1px solid #7f1d1d",display:"inline-block"}}/>마감(확정 2건)</span>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#1e2a4a",display:"inline-block"}}/>예약확정</span>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#2a2010",display:"inline-block"}}/>신청대기</span>
            </div>
            <div style={{textAlign:"center",marginTop:20}}>
              <button className="sub-btn" onClick={()=>setView("apply")} style={{background:"linear-gradient(135deg,#6366f1,#a78bfa)",color:"#fff",border:"none",padding:"14px 42px",borderRadius:12,fontSize:15,fontWeight:700,cursor:"pointer",boxShadow:"0 4px 20px rgba(99,102,241,.4)",transition:"all .2s"}}>✏️ 일정 신청하기</button>
            </div>
          </div>
        )}

        {/* ════ 신청 뷰 ════ */}
        {view==="apply"&&!done&&(
          <div style={{animation:"fadeUp .4s ease",maxWidth:840,margin:"0 auto"}}>
            <div style={{marginBottom:26}}>
              <h1 style={{fontSize:23,fontWeight:900,letterSpacing:"-0.5px",marginBottom:5}}>일정 신청</h1>
              <p style={{color:"#475569",fontSize:13}}>패키지는 중복 선택 가능 · 주말·공휴일 제외 영업일로 자동 선택됩니다</p>
            </div>

            {/* ① 패키지 */}
            <section style={{marginBottom:28}}>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:15}}>
                <div style={{width:24,height:24,borderRadius:"50%",background:"linear-gradient(135deg,#6366f1,#a78bfa)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff"}}>1</div>
                <h3 style={{fontSize:14,fontWeight:700}}>패키지 선택 <span style={{color:"#475569",fontWeight:400,fontSize:12}}>(중복 선택 가능 · {selectedPkgs.length}개 선택됨)</span></h3>
              </div>

              {/* 패키지별 기본일 안내 */}
              <div style={{marginBottom:12,background:"#141726",border:"1px solid #1a1d2e",borderRadius:9,padding:"9px 14px",fontSize:12,color:"#8892a4",lineHeight:1.8}}>
                ℹ️ <strong style={{color:"#a78bfa"}}>AI프리미어 화보</strong>, <strong style={{color:"#f97316"}}>숏폼영상 프로</strong> 선택 시 기본 <strong style={{color:"#60a5fa"}}>5영업일</strong> · 나머지는 <strong style={{color:"#60a5fa"}}>3영업일</strong> 자동 선택
              </div>

              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                {PACKAGE_GROUPS.map(grp=>(
                  <div key={grp.group}>
                    <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:9,paddingLeft:4}}>
                      <span style={{fontSize:14}}>{grp.icon}</span>
                      <span style={{fontSize:13,fontWeight:700,color:grp.color}}>{grp.group}</span>
                    </div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:9}}>
                      {grp.packages.map(pkg=>{
                        const sel = selectedPkgs.includes(pkg.id);
                        const is5day = pkg.defaultDays===5;
                        return(
                          <div key={pkg.id} className="pkg-card" onClick={()=>togglePkg(pkg.id)} style={{border:`2px solid ${sel?grp.color:"#1a1d2e"}`,borderRadius:11,padding:"14px 13px",cursor:"pointer",background:sel?`${grp.color}12`:"#141726",transform:sel?"translateY(-2px)":"none",position:"relative"}}>
                            {sel&&<div style={{position:"absolute",top:8,right:8,width:18,height:18,borderRadius:"50%",background:grp.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:"#fff"}}>✓</div>}
                            {is5day&&<div style={{position:"absolute",top:8,left:8,background:"#1e3a5f",border:"1px solid #3b82f6",color:"#60a5fa",fontSize:9,fontWeight:700,padding:"1px 6px",borderRadius:20}}>5일</div>}
                            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6,paddingRight:sel?20:0,paddingLeft:is5day?28:0}}>
                              <span style={{fontSize:11,fontWeight:700,color:sel?grp.color:"#e2e8f0"}}>{pkg.name}</span>
                              <span style={{fontSize:10,padding:"2px 7px",borderRadius:20,fontWeight:700,background:sel?grp.color:"#1a1d2e",color:sel?"#fff":grp.color}}>{pkg.badge}</span>
                            </div>
                            <div style={{fontSize:11,color:"#475569",lineHeight:1.5,paddingLeft:is5day?0:0}}>{pkg.desc}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {errors.pkg&&<div style={{color:"#f87171",fontSize:12,marginTop:8}}>⚠ {errors.pkg}</div>}
              {selectedPkgs.length>0&&(
                <div style={{marginTop:11,background:"#1e2235",borderRadius:9,padding:"10px 14px",display:"flex",flexWrap:"wrap",gap:7,alignItems:"center"}}>
                  <span style={{fontSize:11,color:"#475569",marginRight:4}}>선택됨:</span>
                  {selectedPkgs.map(id=>{
                    const p=ALL_PACKAGES.find(x=>x.id===id);
                    return <span key={id} onClick={()=>togglePkg(id)} style={{background:`${p.groupColor}18`,color:p.groupColor,border:`1px solid ${p.groupColor}44`,padding:"3px 10px",borderRadius:20,fontSize:11,fontWeight:700,cursor:"pointer"}}>{p.name} ✕</span>;
                  })}
                  <span style={{marginLeft:"auto",fontSize:11,color:"#60a5fa",fontWeight:700}}>→ {neededDays}영업일 자동 선택</span>
                </div>
              )}
            </section>

            {/* ② 날짜 */}
            <section style={{marginBottom:28}}>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:15}}>
                <div style={{width:24,height:24,borderRadius:"50%",background:"linear-gradient(135deg,#6366f1,#a78bfa)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff"}}>2</div>
                <h3 style={{fontSize:14,fontWeight:700}}>
                  날짜 선택
                  <span style={{color:"#475569",fontWeight:400,fontSize:12}}> ({selectedDays.length}일 선택됨 · 날짜 클릭 시 해당일부터 {neededDays}영업일 자동 선택)</span>
                </h3>
              </div>

              <div style={{background:"#141726",borderRadius:13,border:"1px solid #1a1d2e",overflow:"hidden"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 18px",borderBottom:"1px solid #1a1d2e"}}>
                  <button onClick={prevApply} style={{background:"#1a1d2e",border:"none",color:"#e2e8f0",width:29,height:29,borderRadius:6,cursor:"pointer"}}>‹</button>
                  <span style={{fontWeight:700,fontSize:13}}>{calViewY}년 {MONTH_KO[calViewM]}</span>
                  <button onClick={nextApply} style={{background:"#1a1d2e",border:"none",color:"#e2e8f0",width:29,height:29,borderRadius:6,cursor:"pointer"}}>›</button>
                </div>
                <div style={{padding:"13px 17px 17px"}}>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4,marginBottom:4}}>
                    {DAY_KO.map((d,i)=><div key={d} style={{textAlign:"center",fontSize:10,color:i===0?"#f87171":i===6?"#60a5fa":"#475569",padding:"3px 0"}}>{d}</div>)}
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4}}>
                    {applyCalendar.map((day,i)=>{
                      if(!day) return <div key={`e${i}`}/>;
                      const key       = dateKey(calViewY,calViewM,day);
                      const isPast    = key<=todayKey;
                      const isHoliday = !isWorkday(calViewY,calViewM,day);
                      const isStart   = confirmedStartDates.has(key);
                      const isSel     = !!selectedDays.find(d=>d.key===key);
                      const cCnt      = confirmedCount[key]||0;
                      const pCnt      = pendingCount[key]||0;
                      const isFull    = cCnt>=MAX_CONFIRMED_PER_DAY;
                      const dow = new Date(calViewY,calViewM,day).getDay();
                      const blocked   = isPast||isHoliday||isStart;
                      return(
                        <div key={key} className={blocked?"":"d-cell"} onClick={()=>!blocked&&toggleDay(day)} style={{
                          aspectRatio:"1",borderRadius:8,
                          display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2,
                          background:isSel?"#6366f1":isStart?"#3d1515":isFull?"#2a1a1a":cCnt>0?"#1a2538":pCnt>0?"#252010":"transparent",
                          border:`1px solid ${isSel?"#6366f1":isStart?"#f8717166":isFull?"#7f1d1d":cCnt>0?"#2d4060":pCnt>0?"#4a3a10":"transparent"}`,
                          cursor:blocked?"not-allowed":"pointer",
                          opacity:isPast?.25:isHoliday?.3:isStart?.6:1,
                          fontSize:12,fontWeight:isSel?700:400,
                          color:isSel?"#fff":isHoliday||dow===0?"#f87171":dow===6?"#60a5fa":"#e2e8f0",
                          transition:"all .15s"
                        }}>
                          {day}
                          {isHoliday&&!isPast&&<span style={{fontSize:7,color:"#f87171",lineHeight:1}}>휴일</span>}
                          {isStart&&<span style={{fontSize:7,color:"#f87171",lineHeight:1}}>시작일</span>}
                          {!isSel&&isFull&&!isStart&&<span style={{fontSize:7,color:"#f87171",fontWeight:700,lineHeight:1}}>마감</span>}
                          {!isSel&&!isFull&&cCnt>0&&<span style={{fontSize:7,color:"#60a5fa",lineHeight:1}}>확정{cCnt}/2</span>}
                          {!isSel&&pCnt>0&&<span style={{fontSize:7,color:"#f59e0b",lineHeight:1}}>대기{pCnt}</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 범례 */}
              <div style={{display:"flex",gap:14,fontSize:11,color:"#475569",marginTop:8,flexWrap:"wrap"}}>
                <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#6366f1",display:"inline-block"}}/>선택된 날짜</span>
                <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#3d1515",border:"1px solid #f8717166",display:"inline-block"}}/>시작일 (선택불가)</span>
                <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#2a1a1a",border:"1px solid #7f1d1d",display:"inline-block"}}/>마감 (확정 2건)</span>
                <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#1a2538",display:"inline-block"}}/>예약확정</span>
                <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#252010",display:"inline-block"}}/>신청대기</span>
                <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:"#1a1d2e",display:"inline-block",opacity:.3}}/>주말·공휴일</span>
              </div>

              {selectedDays.length>0&&(
                <div style={{marginTop:9,display:"flex",gap:6,flexWrap:"wrap"}}>
                  {selectedDays.sort((a,b)=>a.key.localeCompare(b.key)).map(d=>(
                    <span key={d.key} onClick={()=>{
                      const n = calcNeededDays(selectedPkgs);
                      setSelectedDays(pickWorkdays(n, bookedDates, {y:d.y,m:d.m,d:d.d}));
                      setCalViewY(d.y); setCalViewM(d.m);
                    }} style={{background:"#1e2a4a",border:"1px solid #3b4f82",color:"#60a5fa",padding:"3px 11px",borderRadius:20,fontSize:12,cursor:"pointer",userSelect:"none"}} title="클릭하면 이 날짜부터 재선택">📅 {d.key}</span>
                  ))}
                </div>
              )}
              {errors.days&&<div style={{color:"#f87171",fontSize:12,marginTop:8}}>⚠ {errors.days}</div>}
            </section>

            {/* ③ 담당자 정보 */}
            <section style={{marginBottom:28}}>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:15}}>
                <div style={{width:24,height:24,borderRadius:"50%",background:"linear-gradient(135deg,#6366f1,#a78bfa)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff"}}>3</div>
                <h3 style={{fontSize:14,fontWeight:700}}>담당자 정보 입력</h3>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                {[
                  {k:"name",label:"담당자 이름",placeholder:"홍길동",type:"text",full:false},
                  {k:"phone",label:"전화번호",placeholder:"010-1234-5678",type:"tel",full:false},
                  {k:"email",label:"이메일 주소",placeholder:"example@email.com",type:"email",full:true},
                ].map(f=>(
                  <div key={f.k} style={{gridColumn:f.full?"1/-1":"auto"}}>
                    <label style={{fontSize:12,color:"#475569",display:"block",marginBottom:6}}>{f.label}</label>
                    <input type={f.type} placeholder={f.placeholder} value={form[f.k]}
                      onChange={e=>setForm(v=>({...v,[f.k]:e.target.value}))}
                      style={{width:"100%",padding:"11px 13px",background:"#0d0f18",border:`1px solid ${errors[f.k]?"#f87171":"#1a1d2e"}`,borderRadius:9,color:"#e2e8f0",fontSize:13,transition:"border-color .2s"}}
                      onFocus={e=>e.target.style.borderColor="#6366f1"}
                      onBlur={e=>e.target.style.borderColor=errors[f.k]?"#f87171":"#1a1d2e"}
                    />
                    {errors[f.k]&&<div style={{color:"#f87171",fontSize:11,marginTop:4}}>⚠ {errors[f.k]}</div>}
                  </div>
                ))}
              </div>
              <div style={{marginTop:12,background:"#141726",border:"1px solid #1a1d2e",borderRadius:9,padding:"10px 14px",fontSize:12,color:"#475569",lineHeight:1.7}}>
                📧 신청 완료 시 <strong style={{color:"#a78bfa"}}>{ADMIN_EMAIL}</strong> 으로 신청 내용이 자동 발송됩니다
              </div>
            </section>

            <div style={{display:"flex",gap:10}}>
              <button onClick={()=>setView("calendar")} style={{flex:1,padding:"13px",border:"1px solid #1a1d2e",borderRadius:10,background:"transparent",color:"#475569",cursor:"pointer",fontSize:13}}>← 돌아가기</button>
              <button className="sub-btn" onClick={handleSubmit} disabled={sending} style={{flex:4,padding:"13px",background:sending?"#2d3048":"linear-gradient(135deg,#6366f1,#a78bfa)",border:"none",borderRadius:10,color:"#fff",fontWeight:700,cursor:sending?"not-allowed":"pointer",fontSize:15,boxShadow:"0 4px 18px rgba(99,102,241,.4)",transition:"all .2s",display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
                {sending
                  ?<><div style={{width:16,height:16,border:"2px solid #ffffff44",borderTopColor:"#fff",borderRadius:"50%",animation:"spin 1s linear infinite"}}/> 신청 중...</>
                  :"✓ 일정 신청 확인"}
              </button>
            </div>
          </div>
        )}

        {/* ════ 신청 완료 ════ */}
        {view==="apply"&&done&&(
          <div style={{animation:"fadeUp .4s ease",maxWidth:520,margin:"70px auto",textAlign:"center"}}>
            <div style={{fontSize:54,marginBottom:16}}>🎉</div>
            <h2 style={{fontSize:23,fontWeight:900,marginBottom:9}}>신청이 완료되었습니다!</h2>
            <p style={{color:"#475569",lineHeight:1.9,fontSize:13}}>담당자 확인 후 이메일 및 전화로 안내드립니다.<br/><strong style={{color:"#a78bfa"}}>상담 완료 후 예약이 최종 확정</strong>됩니다.</p>
            <div style={{margin:"14px 0",padding:"10px 16px",borderRadius:10,fontSize:13,fontWeight:600,background:emailStatus==="ok"?"#14532d":emailStatus==="fail"?"#451a03":"#1e2235",border:`1px solid ${emailStatus==="ok"?"#22c55e":emailStatus==="fail"?"#f59e0b":"#2d3048"}`,color:emailStatus==="ok"?"#22c55e":emailStatus==="fail"?"#f59e0b":"#64748b"}}>
              {emailStatus==="ok"&&`✓ ${ADMIN_EMAIL} 으로 발송 완료`}
              {emailStatus==="fail"&&"⚠ 이메일 자동 발송 실패 — EmailJS 설정 확인 필요"}
              {emailStatus===null&&"📧 이메일 발송 중..."}
            </div>
            <div style={{background:"#141726",borderRadius:13,padding:"18px",margin:"14px 0",border:"1px solid #1a1d2e",textAlign:"left"}}>
              {[["담당자",form.name],["이메일",form.email],["전화번호",form.phone],["신청 날짜",selectedDays.map(d=>d.key).sort().join(", ")],["상태","🟡 신청완료 (확정 대기중)"]].map(([k,v])=>(
                <div key={k} style={{display:"flex",gap:13,marginBottom:9}}><span style={{color:"#475569",fontSize:12,minWidth:78}}>{k}</span><span style={{fontSize:13,fontWeight:500}}>{v}</span></div>
              ))}
              <div style={{display:"flex",gap:13}}>
                <span style={{color:"#475569",fontSize:12,minWidth:78}}>패키지</span>
                <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                  {selectedPkgs.map(id=>{const p=ALL_PACKAGES.find(x=>x.id===id);return <span key={id} style={{background:`${p?.groupColor}18`,color:p?.groupColor,padding:"2px 9px",borderRadius:20,fontSize:11,fontWeight:700}}>{p?.name}</span>;})}
                </div>
              </div>
            </div>
            <button onClick={resetApply} style={{background:"linear-gradient(135deg,#6366f1,#a78bfa)",color:"#fff",border:"none",padding:"13px 36px",borderRadius:10,fontSize:14,fontWeight:700,cursor:"pointer"}}>← 메인으로 돌아가기</button>
          </div>
        )}

        {/* ════ 관리자 로그인 ════ */}
        {view==="admin"&&!adminOk&&(
          <div style={{animation:"fadeUp .4s ease",maxWidth:350,margin:"80px auto",textAlign:"center"}}>
            <div style={{fontSize:40,marginBottom:16}}>🔐</div>
            <h2 style={{fontSize:19,fontWeight:700,marginBottom:20}}>관리자 페이지</h2>
            <input type="password" placeholder="비밀번호 입력" value={adminPw} onChange={e=>{setAdminPw(e.target.value);setPwErr(false);}} onKeyDown={e=>{if(e.key==="Enter"){if(adminPw==="admin1234")setAdminOk(true);else setPwErr(true);}}}
              style={{width:"100%",padding:"12px 16px",marginBottom:9,textAlign:"center",background:"#141726",border:`1px solid ${pwErr?"#f87171":"#1a1d2e"}`,borderRadius:10,color:"#e2e8f0",fontSize:14}}/>
            {pwErr&&<div style={{color:"#f87171",fontSize:12,marginBottom:9}}>비밀번호가 틀렸습니다</div>}
            <button onClick={()=>{if(adminPw==="admin1234")setAdminOk(true);else setPwErr(true);}} style={{width:"100%",padding:"12px",background:"linear-gradient(135deg,#6366f1,#a78bfa)",border:"none",borderRadius:10,color:"#fff",fontWeight:700,cursor:"pointer",fontSize:14}}>입장하기</button>
            <p style={{color:"#1e2235",fontSize:11,marginTop:11}}>테스트용: admin1234</p>
          </div>
        )}

        {/* ════ 관리자 대시보드 ════ */}
        {view==="admin"&&adminOk&&(
          <div style={{animation:"fadeUp .4s ease"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24}}>
              <div>
                <h1 style={{fontSize:23,fontWeight:900,letterSpacing:"-0.5px",marginBottom:3}}>관리자 페이지</h1>
                <p style={{color:"#475569",fontSize:12}}>신청 목록을 확인하고 예약 상태를 관리하세요</p>
              </div>
              <button onClick={()=>{setAdminOk(false);setAdminPw("");}} style={{background:"#141726",border:"1px solid #1a1d2e",color:"#475569",padding:"7px 13px",borderRadius:8,cursor:"pointer",fontSize:12}}>로그아웃</button>
            </div>
            <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap"}}>
              <input placeholder="이름 / 이메일 / 전화번호 검색" value={searchQ} onChange={e=>setSearchQ(e.target.value)} style={{flex:1,minWidth:180,padding:"8px 12px",background:"#141726",border:"1px solid #1a1d2e",borderRadius:8,color:"#e2e8f0",fontSize:12}}/>
              {["all","pending","confirmed","cancelled"].map(s=>(
                <button key={s} onClick={()=>setFilterSt(s)} style={{padding:"8px 13px",borderRadius:8,border:"none",cursor:"pointer",fontSize:12,background:filterSt===s?ST_COLOR[s]||"#6366f1":"#141726",color:filterSt===s?"#fff":"#475569",fontWeight:filterSt===s?700:400,transition:"all .2s"}}>{{all:"전체",pending:"신청완료",confirmed:"예약확정",cancelled:"취소"}[s]}</button>
              ))}
              {["all",...PACKAGE_GROUPS.map(g=>g.group)].map(g=>(
                <button key={g} onClick={()=>setFilterGrp(g)} style={{padding:"8px 13px",borderRadius:8,border:"none",cursor:"pointer",fontSize:12,background:filterGrp===g?"#1a1d2e":"#141726",color:filterGrp===g?"#e2e8f0":"#475569",transition:"all .2s"}}>{g==="all"?"전체 그룹":g}</button>
              ))}
            </div>
            <div style={{fontSize:11,color:"#334155",marginBottom:9}}>총 {filteredBookings.length}건 · 행 클릭 시 상세/관리</div>
            {filteredBookings.length===0
              ?<div style={{textAlign:"center",padding:"68px 0",color:"#475569"}}><div style={{fontSize:38,marginBottom:11}}>📋</div><div style={{fontSize:14}}>신청 내역이 없습니다</div></div>
              :(
              <div style={{background:"#141726",borderRadius:15,border:"1px solid #1a1d2e",overflow:"hidden"}}>
                <table style={{width:"100%",borderCollapse:"collapse"}}>
                  <thead>
                    <tr style={{borderBottom:"1px solid #1a1d2e"}}>
                      {["신청자","연락처","패키지","날짜","상태","관리"].map(h=>(
                        <th key={h} style={{padding:"12px 15px",textAlign:"left",fontSize:11,color:"#334155",fontWeight:700,letterSpacing:"0.5px"}}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map(b=>(
                      <tr key={b.id} className="row-hover" onClick={()=>setDetailId(b.id)} style={{borderBottom:"1px solid #1a1d2e25",cursor:"pointer",transition:"background .15s"}}>
                        <td style={{padding:"12px 15px"}}><div style={{fontWeight:600,fontSize:13}}>{b.name}</div><div style={{fontSize:11,color:"#475569",marginTop:2}}>{b.email}</div></td>
                        <td style={{padding:"12px 15px",fontSize:12,color:"#475569"}}>{b.phone}</td>
                        <td style={{padding:"12px 15px"}}>
                          <div style={{display:"flex",flexDirection:"column",gap:4}}>
                            {b.pkgNames.map(n=>{const p=ALL_PACKAGES.find(x=>x.name===n);return <span key={n} style={{background:`${p?.groupColor||"#6366f1"}18`,color:p?.groupColor||"#6366f1",padding:"2px 8px",borderRadius:20,fontSize:10,fontWeight:700,display:"inline-block",width:"fit-content"}}>{n}</span>;})}
                          </div>
                        </td>
                        <td style={{padding:"12px 15px"}}>
                          <div style={{display:"flex",flexDirection:"column",gap:3}}>
                            {b.dates.map(d=><span key={d} style={{fontSize:11,color:"#60a5fa"}}>📅 {d}</span>)}
                          </div>
                        </td>
                        <td style={{padding:"12px 15px"}}><span style={{background:`${ST_COLOR[b.status]}18`,color:ST_COLOR[b.status],padding:"3px 9px",borderRadius:20,fontSize:11,fontWeight:700}}>{ST_LABEL[b.status]}</span></td>
                        <td style={{padding:"12px 15px"}} onClick={e=>e.stopPropagation()}>
                          <div style={{display:"flex",gap:5}}>
                            {b.status==="pending"&&<>
                              <button className="act-btn" onClick={()=>updateStatus(b.id,"confirmed")} style={{background:"#14532d",border:"1px solid #22c55e",color:"#22c55e",padding:"4px 9px",borderRadius:6,cursor:"pointer",fontSize:11,fontWeight:700,transition:"all .2s"}}>✓ 확정</button>
                              <button className="act-btn" onClick={()=>updateStatus(b.id,"cancelled")} style={{background:"#450a0a",border:"1px solid #ef4444",color:"#ef4444",padding:"4px 9px",borderRadius:6,cursor:"pointer",fontSize:11,transition:"all .2s"}}>✕</button>
                            </>}
                            {b.status==="confirmed"&&<button className="act-btn" onClick={()=>updateStatus(b.id,"cancelled")} style={{background:"#450a0a",border:"1px solid #ef4444",color:"#ef4444",padding:"4px 9px",borderRadius:6,cursor:"pointer",fontSize:11,transition:"all .2s"}}>✕ 취소</button>}
                            {b.status==="cancelled"&&<button className="act-btn" onClick={()=>updateStatus(b.id,"pending")} style={{background:"#451a03",border:"1px solid #f59e0b",color:"#f59e0b",padding:"4px 9px",borderRadius:6,cursor:"pointer",fontSize:11,transition:"all .2s"}}>↺</button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
