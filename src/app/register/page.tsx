"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const AVATARS = ["🙂","😎","🧑‍💻","👩‍🎨","🧑‍🚀","👩‍🔬","🧑‍🎤","👩‍💼","🦊","🐻","🌟","🔥","💎","🎯","🎭","🦄"];

function strength(p: string) {
  return [p.length>=8, /[A-Z]/.test(p), /[0-9]/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
}

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name:"", username:"", email:"", password:"", confirm:"" });
  const [avatar, setAvatar]   = useState("🙂");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]  = useState(false);
  const [error, setError]      = useState("");
  const [errors, setErrors]    = useState<Record<string,string>>({});

  const f = (k: string) => ({
    value: (form as any)[k],
    onChange: (e: any) => { setForm(prev => ({...prev,[k]:e.target.value})); setErrors(prev => ({...prev,[k]:""})); },
  });

  const validate = () => {
    const e: Record<string,string> = {};
    if (!form.name.trim())      e.name = "Required";
    if (!form.username.trim())  e.username = "Required";
    if (!/^[a-z0-9._]+$/i.test(form.username)) e.username = "Letters, numbers, . and _ only";
    if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = "Valid email required";
    if (form.password.length < 6) e.password = "Min 6 characters";
    if (form.password !== form.confirm) e.confirm = "Passwords don't match";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setError(""); setLoading(true);
    const { error: err } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          full_name: form.name,
          username:  form.username.toLowerCase(),
          avatar,
        },
      },
    });
    setLoading(false);
    if (err) { setError(err.message); return; }
    router.replace("/chat");
  };

  const sc = strength(form.password);
  const strengthColors = ["","#ef4444","#f59e0b","#84cc16","#22c55e"];
  const strengthLabels = ["","Weak","Fair","Good","Strong"];

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:20, position:"relative", overflow:"hidden" }}>
      <div style={{ position:"absolute", width:500, height:500, borderRadius:"50%", background:"radial-gradient(circle, rgba(108,99,255,.1) 0%, transparent 70%)", top:"5%", right:"0%", animation:"orb1 18s ease-in-out infinite", pointerEvents:"none" }} />

      <div style={{ width:"100%", maxWidth:460, position:"relative", zIndex:1 }}>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <div style={{ width:60, height:60, borderRadius:18, background:"linear-gradient(135deg, var(--accent), #06b6d4)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:30, margin:"0 auto 14px", boxShadow:"0 12px 40px rgba(108,99,255,.3)" }}>💬</div>
          <div style={{ fontWeight:900, fontSize:26, letterSpacing:"-0.5px" }}>Create your account</div>
          <div style={{ color:"var(--text-sec)", fontSize:14, marginTop:4 }}>Join Nexus Messenger</div>
        </div>

        <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:24, padding:"28px 26px", boxShadow:"0 32px 80px rgba(0,0,0,.4)" }}>
          <form onSubmit={handleRegister} style={{ display:"flex", flexDirection:"column", gap:12 }}>
            {/* Avatar picker */}
            <div>
              <div style={{ fontSize:12, fontWeight:600, color:"var(--text-muted)", marginBottom:8, textTransform:"uppercase", letterSpacing:1 }}>Choose Avatar</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {AVATARS.map(a => (
                  <button type="button" key={a} onClick={() => setAvatar(a)}
                    style={{ width:36, height:36, borderRadius:8, fontSize:20, background: avatar===a ? "var(--accent-dim)":"var(--elevated)", border:`2px solid ${avatar===a?"var(--accent)":"var(--border)"}`, cursor:"pointer", transition:"all .15s" }}>
                    {a}
                  </button>
                ))}
              </div>
            </div>

            {/* Fields */}
            {[
              { key:"name",     type:"text",     ph:"Full name *" },
              { key:"username", type:"text",     ph:"Username *" },
              { key:"email",    type:"email",    ph:"Email address *" },
            ].map(({ key, type, ph }) => (
              <div key={key}>
                <input type={type} placeholder={ph} {...f(key)}
                  style={{ width:"100%", background:"var(--elevated)", border:`1.5px solid ${errors[key]?"var(--danger)":"var(--border)"}`, borderRadius:14, padding:"12px 16px", fontSize:14, color:"var(--text)", transition:"border-color .2s" }}
                  onFocus={e => { if (!errors[key]) e.currentTarget.style.borderColor="var(--accent)"; }}
                  onBlur={e => { e.currentTarget.style.borderColor=errors[key]?"var(--danger)":"var(--border)"; }}
                />
                {errors[key] && <div style={{ fontSize:12, color:"var(--danger)", marginTop:4, paddingLeft:4 }}>⚠ {errors[key]}</div>}
              </div>
            ))}

            <div>
              <div style={{ position:"relative" }}>
                <input type={showPass ? "text":"password"} placeholder="Password *" {...f("password")}
                  style={{ width:"100%", background:"var(--elevated)", border:`1.5px solid ${errors.password?"var(--danger)":"var(--border)"}`, borderRadius:14, padding:"12px 46px 12px 16px", fontSize:14, color:"var(--text)", transition:"border-color .2s" }}
                  onFocus={e => { if (!errors.password) e.currentTarget.style.borderColor="var(--accent)"; }}
                  onBlur={e => { e.currentTarget.style.borderColor=errors.password?"var(--danger)":"var(--border)"; }}
                />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position:"absolute", right:14, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer" }}>
                  {showPass ? "🙈":"👁️"}
                </button>
              </div>
              {form.password && (
                <div style={{ marginTop:6 }}>
                  <div style={{ display:"flex", gap:4, marginBottom:4 }}>
                    {[1,2,3,4].map(i => (
                      <div key={i} style={{ flex:1, height:3, borderRadius:2, background: i<=sc ? strengthColors[sc] : "var(--border)", transition:"background .3s" }} />
                    ))}
                  </div>
                  <div style={{ fontSize:11, color: strengthColors[sc], fontWeight:600 }}>{strengthLabels[sc]}</div>
                </div>
              )}
              {errors.password && <div style={{ fontSize:12, color:"var(--danger)", marginTop:4, paddingLeft:4 }}>⚠ {errors.password}</div>}
            </div>

            <div>
              <input type={showPass ? "text":"password"} placeholder="Confirm password *" {...f("confirm")}
                style={{ width:"100%", background:"var(--elevated)", border:`1.5px solid ${errors.confirm?"var(--danger)":"var(--border)"}`, borderRadius:14, padding:"12px 16px", fontSize:14, color:"var(--text)", transition:"border-color .2s" }}
                onFocus={e => { if (!errors.confirm) e.currentTarget.style.borderColor="var(--accent)"; }}
                onBlur={e => { e.currentTarget.style.borderColor=errors.confirm?"var(--danger)":"var(--border)"; }}
              />
              {errors.confirm && <div style={{ fontSize:12, color:"var(--danger)", marginTop:4, paddingLeft:4 }}>⚠ {errors.confirm}</div>}
            </div>

            {error && <div style={{ color:"var(--danger)", fontSize:13, padding:"8px 12px", background:"rgba(239,68,68,.1)", borderRadius:10 }}>⚠ {error}</div>}

            <button type="submit" disabled={loading}
              style={{ background:"var(--accent)", color:"white", border:"none", borderRadius:14, padding:"14px", fontSize:15, fontWeight:700, cursor:"pointer", marginTop:4, transition:"opacity .2s", opacity:loading?.6:1 }}>
              {loading ? "Creating account..." : "Create account →"}
            </button>
          </form>

          <div style={{ textAlign:"center", fontSize:13, color:"var(--text-sec)", marginTop:16 }}>
            Already have an account?{" "}
            <Link href="/login" style={{ color:"var(--accent)", fontWeight:600, textDecoration:"none" }}>Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
