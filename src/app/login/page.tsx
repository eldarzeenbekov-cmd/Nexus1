"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (err) { setError(err.message); return; }
    router.replace("/chat");
  };

  const handleGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/chat` },
    });
  };

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:20, position:"relative", overflow:"hidden" }}>
      {/* Orbs */}
      <div style={{ position:"absolute", width:500, height:500, borderRadius:"50%", background:"radial-gradient(circle, rgba(108,99,255,.1) 0%, transparent 70%)", top:"5%", left:"0%", animation:"orb1 18s ease-in-out infinite", pointerEvents:"none" }} />
      <div style={{ position:"absolute", width:400, height:400, borderRadius:"50%", background:"radial-gradient(circle, rgba(6,182,212,.08) 0%, transparent 70%)", bottom:"10%", right:"5%", animation:"orb2 22s ease-in-out infinite", pointerEvents:"none" }} />

      <div style={{ width:"100%", maxWidth:440, position:"relative", zIndex:1 }}>
        {/* Logo */}
        <div style={{ textAlign:"center", marginBottom:32 }}>
          <div style={{ width:64, height:64, borderRadius:20, background:"linear-gradient(135deg, var(--accent), #06b6d4)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:32, margin:"0 auto 16px", boxShadow:"0 16px 48px rgba(108,99,255,.3)" }}>💬</div>
          <div style={{ fontWeight:900, fontSize:28, letterSpacing:"-0.5px" }}>Welcome back</div>
          <div style={{ color:"var(--text-sec)", fontSize:14, marginTop:4 }}>Sign in to Nexus Messenger</div>
        </div>

        <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:24, padding:"32px 28px", boxShadow:"0 32px 80px rgba(0,0,0,.4)" }}>
          {/* Google */}
          <button onClick={handleGoogle}
            style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"center", gap:10, padding:"13px", background:"var(--elevated)", border:"1.5px solid var(--border)", borderRadius:14, fontSize:15, fontWeight:600, cursor:"pointer", marginBottom:20, transition:"all .2s", color:"var(--text)" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--accent)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; }}>
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </button>

          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20 }}>
            <div style={{ flex:1, height:1, background:"var(--border)" }} />
            <span style={{ fontSize:12, color:"var(--text-muted)", fontWeight:500 }}>or with email</span>
            <div style={{ flex:1, height:1, background:"var(--border)" }} />
          </div>

          <form onSubmit={handleLogin} style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <input type="email" placeholder="Email address" required value={email} onChange={e => setEmail(e.target.value)}
              style={{ width:"100%", background:"var(--elevated)", border:"1.5px solid var(--border)", borderRadius:14, padding:"13px 16px", fontSize:15, color:"var(--text)", transition:"border-color .2s" }}
              onFocus={e => e.currentTarget.style.borderColor = "var(--accent)"}
              onBlur={e => e.currentTarget.style.borderColor = "var(--border)"}
            />
            <div style={{ position:"relative" }}>
              <input type={showPass ? "text" : "password"} placeholder="Password" required value={password} onChange={e => setPassword(e.target.value)}
                style={{ width:"100%", background:"var(--elevated)", border:"1.5px solid var(--border)", borderRadius:14, padding:"13px 46px 13px 16px", fontSize:15, color:"var(--text)", transition:"border-color .2s" }}
                onFocus={e => e.currentTarget.style.borderColor = "var(--accent)"}
                onBlur={e => e.currentTarget.style.borderColor = "var(--border)"}
              />
              <button type="button" onClick={() => setShowPass(!showPass)}
                style={{ position:"absolute", right:14, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer", padding:0 }}>
                {showPass ? "🙈" : "👁️"}
              </button>
            </div>

            {error && <div style={{ color:"var(--danger)", fontSize:13, padding:"8px 12px", background:"rgba(239,68,68,.1)", borderRadius:10 }}>⚠ {error}</div>}

            <button type="submit" disabled={loading}
              style={{ background:"var(--accent)", color:"white", border:"none", borderRadius:14, padding:"14px", fontSize:15, fontWeight:700, cursor:"pointer", transition:"opacity .2s", opacity: loading ? .6 : 1 }}>
              {loading ? "Signing in..." : "Sign in →"}
            </button>
          </form>

          <div style={{ textAlign:"center", fontSize:13, color:"var(--text-sec)", marginTop:20 }}>
            Don't have an account?{" "}
            <Link href="/register" style={{ color:"var(--accent)", fontWeight:600, textDecoration:"none" }}>Create one free</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
