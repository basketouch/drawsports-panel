"use client";
import { Suspense, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { createClient } from "@/supabase/client";

function Invitation() {
  const en = useParams().locale === "en";
  const locale = en ? "en" : "es";
  const id = useSearchParams().get("invite") ?? "";
  const valid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id);
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  const unavailable = en ? "This invitation is no longer available for this account. Contact your club administrator." : "Esta invitación ya no está disponible para esta cuenta. Contacta con el administrador de tu club.";
  const retry = en ? "We couldn’t verify the invitation. Please try again." : "No se pudo comprobar la invitación. Vuelve a intentarlo.";
  const login = "/"+locale+"/login?invite="+encodeURIComponent(id);
  async function accept(){
    if(!valid||busy)return;
    setBusy(true);
    setProblem("");
    try{
      const client=createClient();
      const {data:{user}}=await client.auth.getUser();
      if(!user){location.replace(login);return}
      const {data,error}=await client.functions.invoke("invite-org-member",{body:{action:"accept",invite_id:id}});
      if(error||!data?.success){
        if(error?.context?.status===401){location.replace(login);return}
        setProblem(error?.context?.status===409?unavailable:retry);
        return;
      }
      location.replace("/"+locale+"/dashboard");
    }catch{setProblem(retry)}finally{setBusy(false)}
  }
  return <main className="mx-auto max-w-md px-5 py-16 text-white">
    <h1 className="text-2xl font-bold mb-4">{en?"Join your team on DrawSports":"Únete a tu equipo en DrawSports"}</h1>
    <p>{valid ? (en?"Accept to use the seat reserved by your club. You won’t be charged.":"Acepta para usar la plaza que te ha reservado tu club. No se realizará ningún cobro.") : unavailable}</p>
    {valid&&<button type="button" className="my-5 rounded-xl bg-drawsports-primary px-5 py-3 font-bold" disabled={busy} onClick={accept}>{en?"Accept invitation":"Aceptar invitación"}</button>}
    {problem&&<p role="alert">{problem}</p>}
    <a className="block my-4 underline" href={"/"+locale+"/dashboard"}>{en?"Return to dashboard":"Volver al panel"}</a>
  </main>
}

export default function InvitePage(){
  return <Suspense fallback={null}><Invitation/></Suspense>
}
