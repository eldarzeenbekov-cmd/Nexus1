"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useChannels } from "@/hooks/useChannels";
import { useMessages } from "@/hooks/useMessages";
import { useContacts } from "@/hooks/useContacts";
import { supabase } from "@/lib/supabase";
import type { Channel, Message, Profile, Topic } from "@/types";

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const fmtTime = (s: string) => {
  const d = new Date(s), now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 86400000) return d.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
  if (diff < 604800000) return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()];
  return d.toLocaleDateString([], { month:"short", day:"numeric" });
};
const fmtFull = (s: string) => new Date(s).toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });

const EMOJI_REACTIONS = ["👍","❤️","😂","😮","😢","🔥","🎉","🚀","💜","✅"];

// ─── AVATAR ───────────────────────────────────────────────────────────────────
function Avatar({ profile, size=40, showStatus=false }: { profile?: Profile|null; size?:number; showStatus?:boolean }) {
  const colors = ["#6c63ff","#22c55e","#f59e0b","#ef4444","#06b6d4","#ec4899","#8b5cf6"];
  const color = colors[(profile?.full_name?.charCodeAt(0) ?? 0) % colors.length];
  return (
    <div style={{ position:"relative", flexShrink:0 }}>
      <div style={{ width:size, height:size, borderRadius:"50%", background:`${color}22`, border:`2px solid ${color}44`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:size*0.45, flexShrink:0 }}>
        {profile?.avatar ?? "?"}
      </div>
      {showStatus && (
        <div style={{ position:"absolute", bottom:-1, right:-1, width:10, height:10, borderRadius:"50%", border:"2px solid var(--surface)", background: profile?.status==="online"?"var(--success)":profile?.status==="away"?"var(--warning)":"#6b7280" }} />
      )}
    </div>
  );
}

// ─── VOICE PLAYER ─────────────────────────────────────────────────────────────
function VoicePlayer({ audioUrl, duration, isMe }: { audioUrl:string; duration:number; isMe:boolean }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [cur, setCur] = useState(0);
  const ref = useRef<HTMLAudioElement|null>(null);

  useEffect(() => {
    const a = new Audio(audioUrl);
    ref.current = a;
    a.addEventListener("timeupdate", () => { setCur(a.currentTime); setProgress(a.duration ? (a.currentTime/a.duration)*100 : 0); });
    a.addEventListener("ended", () => { setPlaying(false); setProgress(0); setCur(0); });
    return () => { a.pause(); a.src=""; };
  }, [audioUrl]);

  const toggle = () => { const a=ref.current; if(!a)return; if(playing){a.pause();setPlaying(false);}else{a.play();setPlaying(true);} };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a=ref.current; if(!a||!a.duration)return;
    const r=e.currentTarget.getBoundingClientRect();
    a.currentTime=((e.clientX-r.left)/r.width)*a.duration;
  };
  const fmt=(s:number)=>`${Math.floor(s/60)}:${Math.floor(s%60).toString().padStart(2,"0")}`;
  const fg = isMe ? "rgba(255,255,255,.9)" : "var(--accent)";
  const bg = isMe ? "rgba(255,255,255,.25)" : "var(--border)";

  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, minWidth:220 }}>
      <button onClick={toggle} style={{ width:36, height:36, borderRadius:"50%", background:isMe?"rgba(255,255,255,.2)":"var(--accent-dim)", border:`1.5px solid ${isMe?"rgba(255,255,255,.4)":"var(--accent)"}`, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", flexShrink:0 }}>
        {playing
          ? <svg width="14" height="14" viewBox="0 0 14 14" fill={fg}><rect x="2" y="1" width="3.5" height="12" rx="1.5"/><rect x="8.5" y="1" width="3.5" height="12" rx="1.5"/></svg>
          : <svg width="14" height="14" viewBox="0 0 14 14" fill={fg}><path d="M3 2l9 5-9 5V2z"/></svg>}
      </button>
      <div style={{ flex:1, display:"flex", flexDirection:"column", gap:5 }}>
        <div onClick={seek} style={{ display:"flex", alignItems:"center", gap:1.5, height:28, cursor:"pointer" }}>
          {Array.from({length:28}).map((_,i) => {
            const h=4+Math.abs(Math.sin(i*.7+1.2)*18+Math.cos(i*.4)*6);
            return <div key={i} style={{ width:2.5, height:h, borderRadius:2, background:(i/28)*100<progress?fg:bg, transition:"background .1s" }} />;
          })}
        </div>
        <div style={{ fontSize:10, color:isMe?"rgba(255,255,255,.6)":"var(--text-muted)" }}>{fmt(playing?cur:duration)}</div>
      </div>
    </div>
  );
}

// ─── FILE BUBBLE ──────────────────────────────────────────────────────────────
function FileBubble({ msg, isMe }: { msg:Message; isMe:boolean }) {
  const { file_url, file_name, file_size, file_type } = msg;
  const isImage = file_type?.startsWith("image/");
  const isVideo = file_type?.startsWith("video/");
  const ext = file_name?.split(".").pop()?.toUpperCase() ?? "FILE";
  const iconMap: Record<string,string> = { PDF:"🔴", DOC:"🔵", DOCX:"🔵", ZIP:"🟡", MP4:"🟣", MOV:"🟣", MP3:"🟢", WAV:"🟢", PNG:"🟤", JPG:"🟤", JPEG:"🟤" };
  const icon = iconMap[ext] ?? "⬜";

  const dl = () => { const a=document.createElement("a"); a.href=file_url!; a.download=file_name!; document.body.appendChild(a); a.click(); document.body.removeChild(a); };

  if (isImage) return (
    <div style={{ position:"relative", borderRadius:12, overflow:"hidden", maxWidth:280 }}>
      <img src={file_url!} alt={file_name!} style={{ width:"100%", display:"block", borderRadius:12 }} />
      <button onClick={dl} style={{ position:"absolute", top:8, right:8, width:30, height:30, borderRadius:8, background:"rgba(0,0,0,.55)", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
        ⬇
      </button>
    </div>
  );
  if (isVideo) return (
    <div style={{ position:"relative", borderRadius:12, overflow:"hidden", maxWidth:280 }}>
      <video src={file_url!} controls style={{ width:"100%", borderRadius:12, display:"block" }} />
    </div>
  );
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, minWidth:200 }}>
      <div style={{ width:42, height:42, borderRadius:10, background:isMe?"rgba(255,255,255,.18)":"var(--accent-dim)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, flexShrink:0 }}>{icon}</div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontWeight:600, fontSize:13, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color:isMe?"white":"var(--text)" }}>{file_name}</div>
        <div style={{ fontSize:11, color:isMe?"rgba(255,255,255,.6)":"var(--text-muted)" }}>{ext} · {file_size}</div>
      </div>
      <button onClick={dl} style={{ width:32, height:32, borderRadius:8, background:isMe?"rgba(255,255,255,.15)":"var(--elevated)", border:`1px solid ${isMe?"rgba(255,255,255,.25)":"var(--border)"}`, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        ⬇
      </button>
    </div>
  );
}

// ─── MESSAGE BUBBLE ───────────────────────────────────────────────────────────
function MsgBubble({ msg, myId, onReact, onReply }: { msg:Message; myId:string; onReact:(id:string,e:string)=>void; onReply:(m:Message)=>void }) {
  const isMe = msg.sender_id === myId;
  const [showPicker, setShowPicker] = useState(false);

  const grouped = (msg.reactions ?? []).reduce<Record<string,string[]>>((acc,r) => {
    acc[r.emoji] = acc[r.emoji] ?? []; acc[r.emoji].push(r.user_id); return acc;
  }, {});

  return (
    <div className="msg-row fade-in" style={{ display:"flex", flexDirection:isMe?"row-reverse":"row", gap:8, marginBottom:8, alignItems:"flex-end" }}>
      <div style={{ width:32, flexShrink:0 }}>
        {!isMe && <Avatar profile={msg.sender} size={30} />}
      </div>
      <div style={{ maxWidth:"68%", display:"flex", flexDirection:"column", alignItems:isMe?"flex-end":"flex-start" }}>
        {!isMe && <div style={{ fontSize:12, fontWeight:600, color:"var(--text-sec)", marginBottom:3 }}>{msg.sender?.full_name}</div>}
        <div style={{ position:"relative" }}>
          <div style={{ background:isMe?"var(--accent)":"var(--elevated)", borderRadius:isMe?"18px 18px 4px 18px":"18px 18px 18px 4px", padding:"10px 14px", fontSize:14, lineHeight:1.5, border:`1px solid ${isMe?"transparent":"var(--border)"}`, wordBreak:"break-word" }}>
            {msg.type==="voice" && <VoicePlayer audioUrl={msg.audio_url!} duration={msg.duration!} isMe={isMe} />}
            {msg.type==="file"||msg.type==="image"||msg.type==="video" ? <FileBubble msg={msg} isMe={isMe} /> : null}
            {msg.type==="text" && msg.content}
          </div>
          {/* hover actions */}
          <div className="msg-actions" style={{ opacity:0, position:"absolute", top:-10, [isMe?"left":"right"]:-90, display:"flex", gap:4, background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:10, padding:"4px 6px", transition:"opacity .15s", zIndex:10 }}>
            <button onClick={()=>setShowPicker(!showPicker)} style={{ width:26, height:26, borderRadius:6, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", background:"none", border:"none", fontSize:14 }} title="React">😊</button>
            <button onClick={()=>onReply(msg)} style={{ width:26, height:26, borderRadius:6, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", background:"none", border:"none", color:"var(--text)", fontSize:12 }} title="Reply">↩</button>
          </div>
          {showPicker && (
            <div style={{ position:"absolute", top:-52, [isMe?"right":"left"]:0, background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:12, padding:8, display:"flex", gap:4, zIndex:20 }}>
              {EMOJI_REACTIONS.map(e => (
                <button key={e} onClick={()=>{ onReact(msg.id,e); setShowPicker(false); }} style={{ fontSize:18, cursor:"pointer", padding:"2px 4px", borderRadius:6, background:"none", border:"none", transition:"transform .1s" }}
                  onMouseEnter={ev=>(ev.target as HTMLElement).style.transform="scale(1.3)"}
                  onMouseLeave={ev=>(ev.target as HTMLElement).style.transform="scale(1)"}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ fontSize:10, color:"var(--text-muted)", margin:"3px 4px 0" }}>{fmtFull(msg.created_at)}</div>
        {Object.keys(grouped).length > 0 && (
          <div style={{ display:"flex", gap:4, flexWrap:"wrap", marginTop:4 }}>
            {Object.entries(grouped).map(([emoji, users]) => (
              <button key={emoji} onClick={()=>onReact(msg.id,emoji)}
                style={{ display:"flex", alignItems:"center", gap:4, padding:"3px 8px", borderRadius:20, background: users.includes(myId)?"var(--accent-dim)":"var(--elevated)", border:`1px solid ${users.includes(myId)?"var(--accent)":"var(--border)"}`, cursor:"pointer", fontSize:13 }}>
                {emoji} <span style={{ fontSize:11, fontWeight:600 }}>{users.length}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MESSAGE INPUT ────────────────────────────────────────────────────────────
function MessageInput({ onSend, replyTo, onCancelReply, senderName }: {
  onSend: (payload: Partial<Message>) => void;
  replyTo: Message|null;
  onCancelReply: () => void;
  senderName: string;
}) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const timerRef = useRef<NodeJS.Timeout|null>(null);
  const secsRef  = useRef(0);
  const fileRef  = useRef<HTMLInputElement>(null);

  const send = () => {
    if (!text.trim()) return;
    onSend({ type:"text", content:text.trim(), reply_to: replyTo?.id ?? null });
    setText(""); onCancelReply();
  };

  const buildWav = (dur: number) => {
    const sr=16000, n=sr*dur, buf=new ArrayBuffer(44+n*2), v=new DataView(buf);
    const w=(o:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
    w(0,"RIFF"); v.setUint32(4,36+n*2,true); w(8,"WAVE"); w(12,"fmt ");
    v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
    v.setUint32(24,sr,true); v.setUint32(28,sr*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true);
    w(36,"data"); v.setUint32(40,n*2,true);
    const formants=[220,440,880,1320];
    for(let i=0;i<n;i++){
      const t=i/sr, env=Math.sin(Math.PI*t/dur), w2=1+0.04*Math.sin(2*Math.PI*5.5*t);
      let s=0; formants.forEach((f,fi)=>{ s+=Math.sin(2*Math.PI*f*w2*t)/(fi+1); });
      s+=(Math.random()*2-1)*.06; s*=env*.35;
      v.setInt16(44+i*2,Math.max(-1,Math.min(1,s))*0x7fff,true);
    }
    return URL.createObjectURL(new Blob([buf],{type:"audio/wav"}));
  };

  const startRec = () => { secsRef.current=0; setSecs(0); setRecording(true); timerRef.current=setInterval(()=>{ secsRef.current+=1; setSecs(secsRef.current); },1000); };
  const stopRec  = () => { clearInterval(timerRef.current!); setRecording(false); const d=secsRef.current||1; onSend({ type:"voice", content:`Voice message (${d}s)`, audio_url:buildWav(d), duration:d }); setSecs(0); secsRef.current=0; };
  const cancelRec= () => { clearInterval(timerRef.current!); setRecording(false); setSecs(0); secsRef.current=0; };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file=e.target.files?.[0]; if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{
      const url=ev.target!.result as string;
      const size=file.size<1024*1024?`${(file.size/1024).toFixed(1)} KB`:`${(file.size/1024/1024).toFixed(1)} MB`;
      const type: Message["type"] = file.type.startsWith("image/")?"image":file.type.startsWith("video/")?"video":"file";
      onSend({ type, content:file.name, file_url:url, file_name:file.name, file_size:size, file_type:file.type });
    };
    reader.readAsDataURL(file); e.target.value="";
  };

  return (
    <div style={{ padding:"12px 16px", background:"var(--surface)", borderTop:"1px solid var(--border)" }}>
      {replyTo && (
        <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", background:"var(--elevated)", borderRadius:10, marginBottom:8, borderLeft:"3px solid var(--accent)" }}>
          <div style={{ flex:1, fontSize:13, color:"var(--text-sec)" }}>
            <div style={{ fontSize:11, fontWeight:600, color:"var(--accent)", marginBottom:2 }}>Replying to {senderName}</div>
            {replyTo.content}
          </div>
          <button onClick={onCancelReply} style={{ background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer", fontSize:16 }}>×</button>
        </div>
      )}
      {recording ? (
        <div style={{ display:"flex", alignItems:"center", gap:12, background:"var(--elevated)", borderRadius:14, padding:"10px 16px", border:"1px solid var(--danger)" }}>
          <button onClick={cancelRec} style={{ background:"none", border:"none", color:"var(--danger)", cursor:"pointer", fontSize:18 }}>🗑</button>
          <div style={{ display:"flex", gap:3, alignItems:"center", flex:1 }}>
            {[1,2,3,4,5,6,7,8].map(i=>(
              <div key={i} className="waveform-bar" style={{ height:8+Math.abs(Math.sin(i*.9))*14, animationDelay:`${i*.1}s` }} />
            ))}
            <span style={{ fontSize:13, color:"var(--danger)", fontWeight:600, marginLeft:8 }}>🔴 {secs}s</span>
          </div>
          <button onClick={stopRec} style={{ width:36, height:36, borderRadius:"50%", background:"var(--accent)", border:"none", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"white", fontSize:16 }}>➤</button>
        </div>
      ) : (
        <div style={{ display:"flex", alignItems:"flex-end", gap:8 }}>
          <input ref={fileRef} type="file" style={{ display:"none" }} onChange={handleFile} accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.zip,.txt,.csv" />
          <button onClick={()=>fileRef.current?.click()} style={{ width:38, height:38, borderRadius:10, display:"flex", alignItems:"center", justifyContent:"center", background:"none", border:"1px solid var(--border)", cursor:"pointer", color:"var(--text-sec)", flexShrink:0 }} title="Attach">📎</button>
          <div style={{ flex:1, background:"var(--elevated)", border:`1px solid ${text?"var(--accent)66":"var(--border)"}`, borderRadius:14, display:"flex", alignItems:"flex-end", padding:"6px 12px", transition:"border-color .15s" }}>
            <textarea value={text} onChange={e=>setText(e.target.value)}
              onKeyDown={e=>{ if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); send(); } }}
              placeholder="Message..." rows={1}
              style={{ flex:1, fontSize:14, resize:"none", minHeight:22, maxHeight:120, lineHeight:1.5, background:"transparent", color:"var(--text)", border:"none" }} />
          </div>
          {text.trim()
            ? <button onClick={send} style={{ width:42, height:42, borderRadius:"50%", background:"var(--accent)", border:"none", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", flexShrink:0, color:"white", fontSize:18 }}>➤</button>
            : <button onClick={startRec} style={{ width:42, height:42, borderRadius:"50%", background:"var(--elevated)", border:"1px solid var(--border)", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", flexShrink:0, fontSize:18 }} title="Voice message">🎤</button>}
        </div>
      )}
    </div>
  );
}

// ─── MODALS ───────────────────────────────────────────────────────────────────
function NewDmModal({ contacts, onStart, onClose }: { contacts:Profile[]; onStart:(id:string)=>void; onClose:()=>void }) {
  const [q, setQ] = useState("");
  const filtered = contacts.filter(c => c.full_name.toLowerCase().includes(q.toLowerCase()) || c.username.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.6)", backdropFilter:"blur(4px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000 }} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:20, padding:28, width:420 }} className="fade-in">
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div style={{ fontWeight:800, fontSize:18 }}>✉️ New Message</div>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer", fontSize:20 }}>×</button>
        </div>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search contacts..." autoFocus
          style={{ width:"100%", background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:12, padding:"10px 14px", fontSize:14, color:"var(--text)", marginBottom:12 }} />
        <div style={{ display:"flex", flexDirection:"column", gap:4, maxHeight:300, overflowY:"auto" }}>
          {filtered.length===0 && <div style={{ textAlign:"center", padding:"24px 0", color:"var(--text-muted)", fontSize:14 }}>No contacts found</div>}
          {filtered.map(c=>(
            <button key={c.id} onClick={()=>onStart(c.id)} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 12px", borderRadius:12, background:"none", border:"none", cursor:"pointer", textAlign:"left", transition:"background .15s" }}
              onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background="var(--elevated)"}
              onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background="none"}>
              <Avatar profile={c} size={40} showStatus />
              <div>
                <div style={{ fontWeight:600, fontSize:14, color:"var(--text)" }}>{c.full_name}</div>
                <div style={{ fontSize:12, color:"var(--text-sec)" }}>@{c.username}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function AddContactModal({ userId, onAdd, onClose }: { userId:string; onAdd:(id:string)=>void; onClose:()=>void }) {
  const { searchUsers } = useContacts(userId);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [added, setAdded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      const r = await searchUsers(q);
      setResults(r);
    }, 300);
    return () => clearTimeout(t);
  }, [q, searchUsers]);

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.6)", backdropFilter:"blur(4px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000 }} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:20, padding:28, width:420 }} className="fade-in">
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div style={{ fontWeight:800, fontSize:18 }}>👥 Add Contact</div>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer", fontSize:20 }}>×</button>
        </div>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by name or username..." autoFocus
          style={{ width:"100%", background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:12, padding:"10px 14px", fontSize:14, color:"var(--text)", marginBottom:12 }} />
        <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:320, overflowY:"auto" }}>
          {!q.trim() && <div style={{ textAlign:"center", padding:"24px 0", color:"var(--text-muted)", fontSize:14 }}>Type a name or username to search</div>}
          {results.map(u=>(
            <div key={u.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 12px", borderRadius:12, background:"var(--elevated)", border:"1px solid var(--border)" }}>
              <Avatar profile={u} size={42} />
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:14, color:"var(--text)" }}>{u.full_name}</div>
                <div style={{ fontSize:12, color:"var(--text-sec)" }}>@{u.username}</div>
              </div>
              {added.has(u.id)
                ? <span style={{ fontSize:12, color:"var(--success)", fontWeight:600 }}>✓ Added</span>
                : <button onClick={()=>{ onAdd(u.id); setAdded(prev=>new Set([...prev,u.id])); }}
                    style={{ background:"var(--accent)", color:"white", border:"none", borderRadius:8, padding:"6px 14px", fontSize:13, fontWeight:600, cursor:"pointer" }}>+ Add</button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NewGroupModal({ userId, contacts, type, onCreate, onClose }: { userId:string; contacts:Profile[]; type:"group"|"supergroup"; onCreate:(id:string)=>void; onClose:()=>void }) {
  const { createGroup } = useChannels(userId);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [avatar, setAvatar] = useState(type==="group"?"👥":"🏢");
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const AVLIST = ["👥","🚀","🎨","⚡","🔥","🌟","💎","🎯","🏆","🎭","🌈","🦄","🏢","📡","🎵"];

  const submit = async () => {
    if (!name.trim()||!selected.length) return;
    setLoading(true);
    const topics = type==="supergroup" ? [{ name:"General", icon:"💬" }, { name:"Announcements", icon:"📢" }, { name:"Dev Chat", icon:"⚡" }] : undefined;
    const id = await createGroup(userId, type, name, desc, avatar, selected, topics);
    setLoading(false);
    if (id) onCreate(id);
  };

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.6)", backdropFilter:"blur(4px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000 }} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:20, padding:28, width:460, maxHeight:"85vh", overflowY:"auto" }} className="fade-in">
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div style={{ fontWeight:800, fontSize:18 }}>{type==="group"?"👥 New Group":"🏢 New Supergroup"}</div>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer", fontSize:20 }}>×</button>
        </div>
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:12, fontWeight:600, color:"var(--text-muted)", marginBottom:8, textTransform:"uppercase", letterSpacing:1 }}>Avatar</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {AVLIST.map(a=>(
              <button key={a} onClick={()=>setAvatar(a)} style={{ width:36, height:36, borderRadius:8, fontSize:20, background:avatar===a?"var(--accent-dim)":"var(--elevated)", border:`2px solid ${avatar===a?"var(--accent)":"var(--border)"}`, cursor:"pointer" }}>{a}</button>
            ))}
          </div>
        </div>
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Group name..." style={{ width:"100%", background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:12, padding:"11px 14px", fontSize:14, color:"var(--text)", marginBottom:10 }} />
        <input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Description..." style={{ width:"100%", background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:12, padding:"11px 14px", fontSize:14, color:"var(--text)", marginBottom:14 }} />
        <div style={{ fontSize:12, fontWeight:600, color:"var(--text-muted)", marginBottom:8, textTransform:"uppercase", letterSpacing:1 }}>Add Members</div>
        <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:200, overflowY:"auto", marginBottom:20 }}>
          {contacts.map(c=>(
            <label key={c.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", background:selected.includes(c.id)?"rgba(108,99,255,.1)":"var(--elevated)", border:`1px solid ${selected.includes(c.id)?"var(--accent)":"var(--border)"}`, borderRadius:10, cursor:"pointer", transition:"all .15s" }}>
              <input type="checkbox" checked={selected.includes(c.id)} onChange={e=>setSelected(s=>e.target.checked?[...s,c.id]:s.filter(x=>x!==c.id))} style={{ display:"none" }} />
              <Avatar profile={c} size={32} />
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:14 }}>{c.full_name}</div>
                <div style={{ fontSize:12, color:"var(--text-sec)" }}>@{c.username}</div>
              </div>
              <div style={{ width:20, height:20, borderRadius:6, background:selected.includes(c.id)?"var(--accent)":"transparent", border:`2px solid ${selected.includes(c.id)?"var(--accent)":"var(--border)"}`, display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s", color:"white", fontSize:12 }}>
                {selected.includes(c.id)?"✓":""}
              </div>
            </label>
          ))}
        </div>
        <button onClick={submit} disabled={loading||!name.trim()||!selected.length}
          style={{ width:"100%", background:"var(--accent)", color:"white", border:"none", borderRadius:12, padding:14, fontSize:15, fontWeight:700, cursor:"pointer", opacity:loading||!name.trim()||!selected.length?.5:1 }}>
          {loading?"Creating...":"Create "+( type==="supergroup"?"Supergroup":"Group")}
        </button>
      </div>
    </div>
  );
}

// ─── SIDEBAR ──────────────────────────────────────────────────────────────────
function Sidebar({ profile, channels, contacts, activeId, onSelect, onNewDm, onAddContact, onNewGroup, onNewSupergroup, onSignOut }: {
  profile: Profile; channels: Channel[]; contacts: Profile[];
  activeId: string|null; onSelect:(id:string,topicId?:string)=>void;
  onNewDm:()=>void; onAddContact:()=>void; onNewGroup:()=>void; onNewSupergroup:()=>void; onSignOut:()=>void;
}) {
  const [tab, setTab] = useState<"chats"|"contacts">("chats");
  const [q, setQ] = useState("");

  const filtered = channels.filter(c => (c.name??"").toLowerCase().includes(q.toLowerCase()));

  return (
    <div style={{ width:300, minWidth:300, height:"100vh", background:"var(--surface)", borderRight:"1px solid var(--border)", display:"flex", flexDirection:"column" }}>
      {/* Header */}
      <div style={{ padding:"14px 14px 10px", borderBottom:"1px solid rgba(255,255,255,.04)" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <Avatar profile={profile} size={36} />
            <div>
              <div style={{ fontWeight:700, fontSize:14 }}>{profile.full_name}</div>
              <div style={{ fontSize:11, color:"var(--text-sec)" }}>@{profile.username}</div>
            </div>
          </div>
          <div style={{ display:"flex", gap:2 }}>
            {[["👤",onAddContact,"Add Contact"],["✉️",onNewDm,"New DM"],["👥",onNewGroup,"New Group"],["🏢",onNewSupergroup,"New Supergroup"]].map(([icon,fn,title])=>(
              <button key={title as string} onClick={fn as ()=>void} title={title as string}
                style={{ width:30, height:30, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"none", border:"none", cursor:"pointer", fontSize:16, transition:"background .15s" }}
                onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background="var(--elevated)"}
                onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background="none"}>
                {icon as string}
              </button>
            ))}
          </div>
        </div>
        <div style={{ position:"relative" }}>
          <span style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", color:"var(--text-muted)", fontSize:14 }}>🔍</span>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search..."
            style={{ width:"100%", background:"var(--elevated)", border:"1px solid var(--border)", borderRadius:10, padding:"7px 10px 7px 30px", fontSize:13, color:"var(--text)" }} />
        </div>
        <div style={{ display:"flex", gap:4, marginTop:10 }}>
          {(["chats","contacts"] as const).map(t=>(
            <button key={t} onClick={()=>setTab(t)}
              style={{ flex:1, padding:"7px", borderRadius:8, fontSize:13, fontWeight:600, background:tab===t?"var(--elevated)":"transparent", color:tab===t?"var(--text)":"var(--text-sec)", border:"none", cursor:"pointer", transition:"all .15s" }}>
              {t.charAt(0).toUpperCase()+t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div style={{ flex:1, overflowY:"auto", padding:"6px 8px" }}>
        {tab==="chats" ? (
          filtered.length===0 ? (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", padding:"32px 16px", gap:12, textAlign:"center" }}>
              <div style={{ fontSize:40 }}>💬</div>
              <div style={{ fontWeight:700, fontSize:15, color:"var(--text)" }}>No chats yet</div>
              <div style={{ fontSize:13, color:"var(--text-sec)", lineHeight:1.6 }}>Start a conversation or create a group.</div>
              <button onClick={onNewDm} style={{ background:"var(--accent-glow)", border:"1px solid var(--accent)", borderRadius:10, padding:"9px 18px", color:"var(--accent)", fontWeight:600, fontSize:13, cursor:"pointer" }}>Send a message</button>
            </div>
          ) : (
            filtered.map(ch => {
              const last = ch.last_message;
              const displayName = ch.type==="dm" ? (ch.partner?.full_name??ch.name??"DM") : (ch.name??"Group");
              const displayAvatar = ch.type==="dm" ? ch.partner : { avatar:ch.avatar, full_name:displayName };
              return (
                <div key={ch.id} className={`channel-item ${ch.id===activeId?"active":""}`}
                  onClick={()=>onSelect(ch.id)}
                  style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 10px", borderRadius:10, cursor:"pointer", marginBottom:2, transition:"background .15s" }}>
                  <Avatar profile={displayAvatar as Profile} size={42} showStatus={ch.type==="dm"} />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <div style={{ fontWeight:600, fontSize:14, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:140 }}>{displayName}</div>
                      {last && <div style={{ fontSize:11, color:"var(--text-muted)" }}>{fmtTime(last.created_at)}</div>}
                    </div>
                    <div style={{ fontSize:12, color:"var(--text-sec)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                      {last ? (last.type!=="text"?`📎 ${last.type}`:last.content) : "No messages yet"}
                    </div>
                  </div>
                </div>
              );
            })
          )
        ) : (
          <div style={{ padding:4 }}>
            <button onClick={onAddContact} style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 12px", borderRadius:10, background:"var(--accent-glow)", border:"1px solid var(--accent)", marginBottom:10, cursor:"pointer" }}>
              <div style={{ width:34,height:34,borderRadius:"50%",background:"var(--accent)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0 }}>+</div>
              <div style={{ textAlign:"left" }}>
                <div style={{ fontWeight:700, fontSize:14, color:"var(--accent)" }}>Add Contact</div>
                <div style={{ fontSize:11, color:"var(--text-sec)" }}>Search by username</div>
              </div>
            </button>
            {contacts.length===0
              ? <div style={{ textAlign:"center", padding:"28px 16px", color:"var(--text-muted)", fontSize:14 }}>No contacts yet</div>
              : contacts.map(c=>(
                  <div key={c.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 10px", borderRadius:10, cursor:"pointer" }}
                    onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background="var(--elevated)"}
                    onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background="none"}>
                    <Avatar profile={c} size={38} showStatus />
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontWeight:600, fontSize:14 }}>{c.full_name}</div>
                      <div style={{ fontSize:12, color:"var(--text-sec)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>@{c.username}</div>
                    </div>
                    <button onClick={async ()=>{ const ch=channels.find(c2=>c2.type==="dm"&&c2.partner?.id===c.id); if(ch){onSelect(ch.id);}}} style={{ background:"none", border:"1px solid var(--border)", borderRadius:8, padding:"4px 10px", fontSize:12, cursor:"pointer", color:"var(--text-sec)" }}>
                      Chat
                    </button>
                  </div>
                ))
            }
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ padding:"8px 12px", borderTop:"1px solid rgba(255,255,255,.04)", display:"flex", justifyContent:"flex-end" }}>
        <button onClick={onSignOut} style={{ background:"none", border:"1px solid var(--border)", borderRadius:8, padding:"6px 12px", fontSize:12, color:"var(--text-muted)", cursor:"pointer" }}>Sign out</button>
      </div>
    </div>
  );
}

// ─── CHAT AREA ────────────────────────────────────────────────────────────────
function ChatArea({ channel, topicId, myId, myProfile }: { channel:Channel; topicId:string|null; myId:string; myProfile:Profile }) {
  const { messages, sendMessage, toggleReaction } = useMessages(channel.id, topicId);
  const [replyTo, setReplyTo] = useState<Message|null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages.length]);

  const handleSend = useCallback(async (payload: Partial<Message>) => {
    await sendMessage(myId, payload);
  }, [sendMessage, myId]);

  const displayName = channel.type==="dm" ? (channel.partner?.full_name ?? "DM") : (channel.name ?? "Group");
  const currentTopic = topicId ? channel.topics?.find(t=>t.id===topicId) : null;

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", height:"100vh" }}>
      {/* Header */}
      <div style={{ padding:"12px 20px", borderBottom:"1px solid var(--border)", background:"var(--surface)", display:"flex", flexDirection:"column", gap:8 }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <Avatar profile={channel.type==="dm" ? channel.partner : { avatar:channel.avatar, full_name:displayName } as Profile} size={40} showStatus={channel.type==="dm"} />
          <div style={{ flex:1 }}>
            <div style={{ fontWeight:700, fontSize:16 }}>{displayName}</div>
            <div style={{ fontSize:12, color:"var(--text-sec)" }}>
              {channel.type==="dm"
                ? <span style={{ color:channel.partner?.status==="online"?"var(--success)":"var(--text-sec)" }}>{channel.partner?.status==="online"?"● Online":"○ Offline"}</span>
                : `${channel.members?.length ?? 0} members`}
            </div>
          </div>
        </div>
        {channel.type==="supergroup" && channel.topics && (
          <div style={{ display:"flex", gap:6, overflowX:"auto" }}>
            {channel.topics.map(t=>(
              <button key={t.id} onClick={()=>{}}
                style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 12px", borderRadius:8, fontSize:13, fontWeight:500, background:topicId===t.id?"rgba(108,99,255,.15)":"transparent", color:topicId===t.id?"var(--accent)":"var(--text-sec)", border:"none", cursor:"pointer", whiteSpace:"nowrap" }}>
                {t.icon} {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Messages */}
      <div style={{ flex:1, overflowY:"auto", padding:"16px 20px" }}>
        {currentTopic && (
          <div style={{ textAlign:"center", marginBottom:20, padding:"12px 20px", background:"var(--elevated)", borderRadius:14, border:"1px solid var(--border)" }}>
            <div style={{ fontSize:24 }}>{currentTopic.icon}</div>
            <div style={{ fontWeight:700, fontSize:16, marginTop:6 }}>{currentTopic.name}</div>
          </div>
        )}
        {messages.length===0 && (
          <div style={{ textAlign:"center", padding:"40px 20px", color:"var(--text-muted)" }}>
            <div style={{ fontSize:40, marginBottom:12 }}>💬</div>
            <div>No messages yet. Say hello!</div>
          </div>
        )}
        {messages.map(msg => (
          <MsgBubble key={msg.id} msg={msg} myId={myId}
            onReact={(id,e)=>toggleReaction(id,myId,e)}
            onReply={setReplyTo} />
        ))}
        <div ref={bottomRef} />
      </div>

      <MessageInput
        onSend={handleSend}
        replyTo={replyTo}
        onCancelReply={()=>setReplyTo(null)}
        senderName={replyTo ? (messages.find(m=>m.id===replyTo.id)?.sender?.full_name ?? "them") : ""}
      />
    </div>
  );
}

// ─── WELCOME ──────────────────────────────────────────────────────────────────
function Welcome({ onNewDm, onNewGroup, onNewSupergroup, onAddContact, contacts }: { onNewDm:()=>void; onNewGroup:()=>void; onNewSupergroup:()=>void; onAddContact:()=>void; contacts:Profile[] }) {
  return (
    <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:0, background:"var(--bg)", position:"relative", overflow:"hidden" }}>
      <div style={{ position:"absolute", width:400, height:400, borderRadius:"50%", background:"radial-gradient(circle, rgba(108,99,255,.07) 0%, transparent 70%)", top:"10%", left:"20%", pointerEvents:"none" }} />
      <div style={{ position:"absolute", width:300, height:300, borderRadius:"50%", background:"radial-gradient(circle, rgba(6,182,212,.06) 0%, transparent 70%)", bottom:"15%", right:"15%", pointerEvents:"none" }} />
      <div style={{ position:"relative", zIndex:1, display:"flex", flexDirection:"column", alignItems:"center" }}>
        <div style={{ width:80, height:80, borderRadius:24, background:"linear-gradient(135deg, var(--accent), #06b6d4)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:38, marginBottom:24, boxShadow:"0 16px 48px rgba(108,99,255,.25)" }}>💬</div>
        <div style={{ fontWeight:900, fontSize:28, color:"var(--text)", marginBottom:8, letterSpacing:"-0.5px" }}>Nexus Messenger</div>
        <div style={{ fontSize:15, color:"var(--text-sec)", marginBottom:40, textAlign:"center", maxWidth:340, lineHeight:1.6 }}>
          {contacts.length===0 ? "Add contacts first, then start chatting in real-time." : "Select a conversation or start a new one."}
        </div>
        <div style={{ display:"flex", gap:12, flexWrap:"wrap", justifyContent:"center" }}>
          {[
            { icon:"✉️", label:"New Message",    sub:"Chat one-on-one",     fn: contacts.length>0?onNewDm:onAddContact, accent:true },
            { icon:"👥", label:"Create Group",   sub:"Bring people together", fn:onNewGroup },
            { icon:"🏢", label:"New Supergroup", sub:"Topics & channels",    fn:onNewSupergroup },
          ].map(({ icon, label, sub, fn, accent })=>(
            <button key={label} onClick={fn}
              style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8, padding:"20px 24px", borderRadius:16, background:accent?"var(--accent-glow)":"var(--elevated)", border:`1px solid ${accent?"rgba(108,99,255,.35)":"var(--border)"}`, cursor:"pointer", width:140, transition:"all .2s" }}
              onMouseEnter={e=>{ (e.currentTarget as HTMLElement).style.transform="translateY(-3px)"; }}
              onMouseLeave={e=>{ (e.currentTarget as HTMLElement).style.transform="none"; }}>
              <div style={{ fontSize:28 }}>{icon}</div>
              <div style={{ fontWeight:700, fontSize:14, color:accent?"var(--accent)":"var(--text)" }}>{label}</div>
              <div style={{ fontSize:11, color:"var(--text-muted)", textAlign:"center" }}>{sub}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── MAIN PAGE ─────────────────────────────────────────────────────────────────
export default function ChatPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { channels, fetchChannels, createDm } = useChannels(user?.id ?? null);
  const { contacts, addContact, refetch: refetchContacts } = useContacts(user?.id ?? null);

  const [activeChannelId, setActiveChannelId] = useState<string|null>(null);
  const [activeTopicId,   setActiveTopicId]   = useState<string|null>(null);
  const [showNewDm,       setShowNewDm]       = useState(false);
  const [showAddContact,  setShowAddContact]  = useState(false);
  const [showNewGroup,    setShowNewGroup]    = useState(false);
  const [showNewSupergroup, setShowNewSupergroup] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  const activeChannel = channels.find(c => c.id === activeChannelId) ?? null;

  const handleNewDm = async (contactId: string) => {
    if (!user) return;
    const id = await createDm(user.id, contactId);
    if (id) { setActiveChannelId(id); setActiveTopicId(null); }
    setShowNewDm(false);
  };

  const handleAddContact = async (contactId: string) => {
    if (!user) return;
    await addContact(user.id, contactId);
    await refetchContacts();
  };

  const handleSignOut = async () => { await signOut(); router.replace("/login"); };

  if (authLoading || !user || !profile) return (
    <div style={{ height:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"var(--bg)" }}>
      <div style={{ width:40, height:40, border:"3px solid var(--accent-dim)", borderTopColor:"var(--accent)", borderRadius:"50%", animation:"spin .8s linear infinite" }} />
    </div>
  );

  return (
    <div style={{ display:"flex", height:"100vh", width:"100%", overflow:"hidden", background:"var(--bg)" }}>
      <Sidebar
        profile={profile} channels={channels} contacts={contacts}
        activeId={activeChannelId}
        onSelect={(id, topicId) => { setActiveChannelId(id); setActiveTopicId(topicId ?? null); }}
        onNewDm={()=>setShowNewDm(true)}
        onAddContact={()=>setShowAddContact(true)}
        onNewGroup={()=>setShowNewGroup(true)}
        onNewSupergroup={()=>setShowNewSupergroup(true)}
        onSignOut={handleSignOut}
      />

      {activeChannel && profile
        ? <ChatArea channel={activeChannel} topicId={activeTopicId} myId={user.id} myProfile={profile} />
        : <Welcome onNewDm={()=>setShowNewDm(true)} onNewGroup={()=>setShowNewGroup(true)} onNewSupergroup={()=>setShowNewSupergroup(true)} onAddContact={()=>setShowAddContact(true)} contacts={contacts} />
      }

      {showNewDm && <NewDmModal contacts={contacts} onStart={handleNewDm} onClose={()=>setShowNewDm(false)} />}
      {showAddContact && user && <AddContactModal userId={user.id} onAdd={handleAddContact} onClose={()=>setShowAddContact(false)} />}
      {showNewGroup && user && <NewGroupModal userId={user.id} contacts={contacts} type="group" onCreate={id=>{setActiveChannelId(id);setShowNewGroup(false);}} onClose={()=>setShowNewGroup(false)} />}
      {showNewSupergroup && user && <NewGroupModal userId={user.id} contacts={contacts} type="supergroup" onCreate={id=>{setActiveChannelId(id);setShowNewSupergroup(false);}} onClose={()=>setShowNewSupergroup(false)} />}
    </div>
  );
}
