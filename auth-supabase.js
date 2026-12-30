/* Supabase-Anmeldung. Kein Passwortspeicher; optionale Anmeldung für höchstens 30 Tage. */
(function () {
  'use strict';
  let session = null;
  let refreshing = null,checking=null;
  function reconnect(){if(session?.offline&&navigator.onLine!==false)void token().catch(()=>{});}
  window.addEventListener('online',reconnect);
  setInterval(reconnect,15000);
  let pendingLogin = null;
  let restoring = null;
  const rememberDuration = 30 * 24 * 60 * 60 * 1000;
  const store = window.marcelaSessionStore;
  let restoreUnavailable = false;
  const rejectedSession = () => Object.assign(new Error('Konto oder Sitzung nicht mehr gültig.'), {discardRemembered:true});
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('marcela-test-auth-' + window.MARCELA_CONFIG?.supabaseProjectId) : null;
  async function persist(current) {
    if (current !== session || !current.rememberUntil) return;
    await store.write({offlineVerified:current.verified===true||current.offlineVerified===true,uid:current.uid, email:current.email, refreshToken:current.refreshToken,
      rememberUntil:current.rememberUntil, projectId:config().supabaseProjectId});
  }
  // Forced/expired-session logout must never erase a local learning journal.
  // Only the explicit, confirmed button path below may request fresh navigation.
  function freshLoginUrl(){
    const next=new URL(window.location.href);
    next.search='';next.hash='';
    next.searchParams.set('foxly_reload',String(Date.now())+'-'+(window.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)));
    return next.href;
  }
  async function signOut(broadcast = true, fresh = false, farewellReady = null) {
    const previous=session;
    session=null;
    document.body.style.visibility='hidden';
    if(previous?.idToken){try{await authRequest('logout?scope=local',{},previous.idToken);}catch(_){/* Lokale Abmeldung bleibt möglich. */}}
    try {
      await store.clear();
      if(broadcast)channel?.postMessage('logout');
      if(farewellReady)await farewellReady;
      if(fresh){
        try{window.location.replace(freshLoginUrl());}catch(_){window.location.reload();}
      }else window.location.reload();
      return true;
    } catch (_) {
      window.marcelaData?.cancelSignOut?.();
      if(farewellReady)await farewellReady;
      document.body.style.visibility='visible';
      document.body.replaceChildren();
      document.documentElement.removeAttribute('data-access');
      const notice=document.createElement('p');
      notice.textContent='Abmeldung konnte nicht vollständig gespeichert werden. Bitte erneut versuchen. Lösche keine ungesicherten Lerndaten. / Odhlášení se nepodařilo dokončit. Zkus to znovu; nemaž neuložené údaje.';
      const retry=document.createElement('button');retry.type='button';retry.textContent='Abmeldung erneut versuchen / Zkusit odhlášení znovu';retry.onclick=()=>void signOut(broadcast,fresh);
      document.body.append(notice,retry);
      return false;
    }
  }
  let signOutDialog=null;
  function requestSignOut(){
    if(signOutDialog)return;
    const owner=session;
    if(owner?.offline){if(!confirm('Offline abmelden? Für die nächste Anmeldung brauchst du Internet. Ungesendete Änderungen bleiben für dieses Profil gesichert.'))return;}
    else if(!owner?.verified){void signOut();return;}
    const source=document.getElementById('marcela-signout');
    if(source){source.disabled=true;source.setAttribute('aria-busy','true');}
    const dialog=document.createElement('dialog');dialog.id='ferilo-farewell';dialog.setAttribute('aria-labelledby','foxly-signout-title');signOutDialog=dialog;
    const panel=document.createElement('div');panel.className='foxly-loading-panel';
    panel.innerHTML=`<div class="l-ico" aria-hidden="true"><span class="foxly-loading-mascot"></span></div>
      <h2 id="foxly-signout-title">Bis zum nächsten Mal!<span lang="cs">Tak zase příště!</span></h2>`;
    dialog.append(panel);
    const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const actions=document.createElement('div');actions.style.cssText='display:grid;gap:8px;margin-top:12px';
    const retry=document.createElement('button');retry.type='button';retry.className='teacher-button';retry.textContent='Erneut versuchen / Zkusit znovu';retry.hidden=true;
    const cancel=document.createElement('button');cancel.type='button';cancel.className='teacher-button secondary';cancel.textContent='Abbrechen / Zrušit';cancel.hidden=true;
    actions.append(retry,cancel);panel.append(status,actions);document.body.append(dialog);
    let running=false,locked=[];
    function dismiss(){
      if(running)return;
      window.marcelaData?.cancelSignOut?.();
      try{dialog.close?.();}catch(_){}
      dialog.remove();signOutDialog=null;
      for(const node of locked)node.inert=false;
      if(source){source.disabled=false;source.setAttribute('aria-busy','false');}
    }
    cancel.onclick=dismiss;dialog.addEventListener('cancel',e=>{e.preventDefault();if(!running)dismiss();});
    try{if(typeof dialog.showModal!=='function')throw Error('Modal unavailable');dialog.showModal();}
    catch(_){dialog.setAttribute('open','');dialog.style.cssText+=';position:fixed;inset:0;z-index:25000;';for(const node of Array.from(document.body.children||[])){if(node!==dialog&&!node.inert){node.inert=true;locked.push(node);}}}
    const reasons=new Map([
      ['Bitte erneut anmelden.','Přihlas se prosím znovu.'],
      ['Abmeldung wird bereits vorbereitet.','Odhlášení už probíhá.'],
      ['Die lokale Sicherung ist nicht lesbar.','Místní zálohu nelze přečíst.'],
      ['Lokale Sicherung gehört nicht eindeutig zum aktuellen Konto.','Místní zálohu nelze jednoznačně přiřadit k účtu.'],
      ['Konto oder Sitzung hat sich geändert.','Účet nebo relace se změnily.'],
      ['Lernstand ist noch nicht sicher gespeichert.','Uložení pokroku zatím nebylo potvrzeno.'],
      ['Andere lokale Lernstände sind noch nicht abgeglichen.','Zbývá sladit pokrok z jiné relace.'],
      ['Es gibt noch nicht bestätigte lokale Änderungen.','Některé místní změny ještě nejsou potvrzené.'],
      ['Es gibt neue lokale Änderungen.','Na zařízení jsou nové změny.'],
      ['Lernstand hat sich während der Prüfung geändert.','Pokrok se během kontroly změnil.'],
      ['Cloud-Bestätigung des Lernstands fehlt.','Chybí potvrzení uloženého pokroku.'],
      ['Cloud-Lernstand fehlt.','Na serveru chybí uložený pokrok.'],
      ['Der lokale Speicher ist nicht verfügbar.','Místní úložiště není dostupné.'],
      ['Lernstand konnte nicht abschließend online bestätigt werden.','Pokrok se nepodařilo ověřit na serveru.'],
      ['Lernstand hat sich geändert. Bitte nochmals abgleichen.','Pokrok se změnil. Zkus to znovu.']
    ]);
    async function run(){
      if(running||signOutDialog!==dialog)return;
      running=true;retry.hidden=true;cancel.hidden=true;
      dialog.classList.remove('save-error');
      const minimum=new Promise(resolve=>{
        const start=()=>setTimeout(resolve,3000);
        if(document.hidden||!window.requestAnimationFrame)start();
        else window.requestAnimationFrame(start);
      });
      if(owner.offline){await signOut(true,false,minimum);return;}
      status.textContent='Lernstand wird mit dem Server abgeglichen … / Pokrok se synchronizuje se serverem …';
      try{
        if(session!==owner)throw Error('Konto gewechselt.');
        window.stopTimer?.();
        let result=await window.marcelaData?.prepareSignOut?.();
        if(session===owner&&!result?.ok&&['Es gibt neue lokale Änderungen.','Lernstand hat sich während der Prüfung geändert.','Lernstand ist noch nicht sicher gespeichert.','Lernstand konnte nicht abschließend online bestätigt werden.'].includes(result?.reason)){
          status.textContent='Ferilo prüft den Lernstand erneut … / Ferilo znovu kontroluje pokrok …';
          await new Promise(resolve=>setTimeout(resolve,750));
          if(session===owner)result=await window.marcelaData.prepareSignOut();
        }
        if(session!==owner||!result?.ok)throw Error(session===owner?result?.reason:'Konto oder Sitzung hat sich geändert.');
        // Synchronous cleanup: the data layer checks the same account, exact
        // revision, no newer pending journal, and only its confirmed snapshot.
        const cleared=window.marcelaData.clearSignOutCache();
        if(session!==owner||!cleared?.ok)throw Error(cleared?.reason);
        status.textContent='Lernstand gesichert. Ferilo wird aktuell neu geladen. / Pokrok uložen. Ferilo se načte znovu.';
        await signOut(true,true,minimum);
      }catch(error){
        window.marcelaData?.cancelSignOut?.();
        const reason=reasons.has(error?.message)?error.message:null;
        status.textContent=(reason||'Die Abmeldung konnte nicht abgeschlossen werden.')+' Du bleibst angemeldet. Bitte lösche keine App-Daten. / '+(reasons.get(reason)||'Odhlášení se nezdařilo.')+' Zůstáváš přihlášený. Nemaž data aplikace.';
        await minimum;
        dialog.classList.add('save-error');
        retry.hidden=false;cancel.hidden=false;
      }finally{running=false;}
    }
    retry.onclick=()=>void run();void run();
  }
  if(channel)channel.onmessage=event=>{if(event.data==='logout')void signOut(false);};
  function showAccountControls() {
    // The verified account's actual logout action belongs on the home screen.
    const button=document.getElementById('marcela-signout');
    if(!button||(!session?.verified&&!session?.offline))return;
    button.hidden=false;
    if(button.dataset.bound==='true')return;
    button.dataset.bound='true';
    button.addEventListener('click',requestSignOut);
  }
  async function restore() {
    if(session) return;
    if(!restoring) restoring=(async()=>{
      restoreUnavailable=false;
      let saved;
      try {saved=await store.read();} catch (_) {return;}
      if(!saved) return;
      if(saved.projectId!==config().supabaseProjectId || !roleFor(saved.uid,saved.email)
          || typeof saved.refreshToken!=='string' || !Number.isFinite(saved.rememberUntil)
          || saved.rememberUntil<=Date.now() || saved.rememberUntil>Date.now()+rememberDuration) {
        await store.clear(); return;
      }
      session={uid:saved.uid,email:saved.email,role:roleFor(saved.uid,saved.email),verified:false,
        refreshToken:saved.refreshToken,rememberUntil:saved.rememberUntil,expiresAt:0,offlineVerified:saved.offlineVerified===true};
      function localSession(){
        if(!session?.offlineVerified||session.uid!==saved.uid||Date.now()>=saved.rememberUntil)return false;
        try{
          const data=JSON.parse(localStorage.getItem('marcela_test_v1_'+saved.projectId+'_'+saved.uid));
          if(!Array.isArray(data?.chapters)||!data.chapters.length)return false;
        }catch{return false;}
        session.offline=true;
        return true;
      }
      if(navigator.onLine===false&&localSession())return;
      try {
        const data=await api('lookup',{idToken:await token()});
        const user=(data.users||[]).find(u=>u.localId===saved.uid);
        if(!user || user.disabled || roleFor(user.localId,user.email)!==session.role) throw rejectedSession();
        session.verified=user.emailVerified===true;
        await window.marcelaLegacyMigration.ensure();
        if(session.verified)await persist(session);
      } catch (error) {
        if(error.temporaryConnection&&localSession())return;
        session=null;
        if(error.discardRemembered)await store.clear();
        else restoreUnavailable=true;
      }
    })().finally(()=>{restoring=null;});
    await restoring;
  }
  const accounts = Object.freeze({
    'ab268c88-64e1-4bd9-ad76-764445c059e1': {email:'deutschadmin@thekoch.org', role:'admin'},
    'c67fe2c2-dfbf-461f-921f-496a52c8d465': {email:'lernen@thekoch.org', role:'learner'}
  });
  const config = () => window.MARCELA_CONFIG || {};
  function roleFor(uid, email) {
    const account = accounts[uid];
    return account && account.email === email ? account.role : null;
  }
  // Keep the timeout active through JSON transfer. Older iOS versions
  // support AbortController even when AbortSignal.timeout is unavailable.
  const connectionError=()=>Object.assign(new Error('Verbindung zur Datenbank unterbrochen. Bitte erneut versuchen. / Připojení k databázi bylo přerušeno. Zkus to znovu.'),{temporaryConnection:true});
  async function requestJSON(url,options={},retry=false){
    for(let attempt=0;;attempt++){
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),attempt?60000:30000);
      try{
        const response=await fetch(url,{...options,cache:'no-store',signal:controller.signal});
        if([408,502,503,504].includes(response.status))throw connectionError();
        let result;
        try{result=response.status===204?{}:await response.json();}
        catch(e){if(response.ok||controller.signal.aborted)throw connectionError();result={};}
        return {response,result};
      }catch(e){
        const transient=e?.temporaryConnection||controller.signal.aborted||['AbortError','TimeoutError','TypeError','NetworkError'].includes(e?.name);
        if(!transient)throw e;
        if(!retry||attempt>0)throw connectionError();
      }finally{clearTimeout(timer);}
      await new Promise(resolve=>setTimeout(resolve,750));
    }
  }
  async function authRequest(path,body,bearer) {
    const {response,result}=await requestJSON(config().supabaseUrl+'/auth/v1/'+path,{
      method:body===undefined?'GET':'POST',headers:{apikey:config().supabasePublishableKey,
        'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},
      ...(body===undefined?{}:{body:JSON.stringify(body)})},path==='user'||path==='token?grant_type=password');
    if(!response.ok){
      const code=result.error_code||result.code;
      if((path==='user'&&[401,403].includes(response.status))||
       (path==='token?grant_type=refresh_token'&&['refresh_token_not_found','refresh_token_already_used','session_not_found','user_banned','user_not_found','invalid_grant'].includes(code||result.error)))
       throw rejectedSession();
      throw new Error('Anmeldung fehlgeschlagen. Bitte Zugangsdaten und Verbindung prüfen.');
    }
    return result;
  }
  async function api(action,body) {
    if(!window.marcelaTestEnvironment.ready())throw new Error('Datenbank nicht eingerichtet.');
    if(action==='signInWithPassword'){
      const d=await authRequest('token?grant_type=password',{email:body.email,password:body.password});
      return {localId:d.user.id,email:d.user.email,idToken:d.access_token,refreshToken:d.refresh_token,expiresIn:d.expires_in};
    }
    if(action==='lookup'){
      const u=await authRequest('user',undefined,body.idToken);
      const {response:r,result:roles}=await requestJSON(config().supabaseUrl+'/rest/v1/account_roles?select=user_id,role&user_id=eq.'+encodeURIComponent(u.id),{
        headers:{apikey:config().supabasePublishableKey,Authorization:'Bearer '+body.idToken}},true);
      if(!r.ok||!Array.isArray(roles))throw new Error('Kontofreigabe konnte nicht geprüft werden.');
      if(roles.length!==1||roles[0].role!==roleFor(u.id,u.email))throw rejectedSession();
      return {users:[{localId:u.id,email:u.email,emailVerified:!!u.email_confirmed_at,disabled:!!u.banned_until&&Date.parse(u.banned_until)>Date.now()}]};
    }
    if(action==='sendOobCode')return authRequest('resend',{type:'signup',email:session.email});
    throw new Error('Unbekannte Anmeldung.');
  }
  async function token() {
    if (!session) throw new Error('Bitte zuerst anmelden.');
    if (session.rememberUntil && Date.now() >= session.rememberUntil) {
      await signOut();
      throw new Error('Die 30 Tage sind abgelaufen. Bitte erneut anmelden.');
    }
    if(session.offline){
      if(navigator.onLine===false)throw connectionError();
      if(!checking){
        const current=session;
        const resumeOffline=async()=>{
          const saved=await store.read();
          if(!saved||saved.uid!==current.uid||saved.projectId!==config().supabaseProjectId||saved.rememberUntil!==current.rememberUntil)throw rejectedSession();
          const restored=await authRequest('token?grant_type=refresh_token',{refresh_token:saved.refreshToken});
          if(session!==current||restored.user?.id!==current.uid)throw rejectedSession();
          current.refreshToken=restored.refresh_token;
          await persist(current);
          const data=await api('lookup',{idToken:restored.access_token});
          const u=data.users?.find(v=>v.localId===current.uid);
          if(!u||u.disabled||!u.emailVerified||roleFor(u.localId,u.email)!==current.role||session!==current)throw rejectedSession();
          current.idToken=restored.access_token;current.expiresAt=Date.now()+Number(restored.expires_in)*1000;
          current.offline=false;current.verified=true;
          window.dispatchEvent(new Event('ferilo-reconnected'));
          return current.idToken;
        };
        checking=(navigator.locks?navigator.locks.request('marcela-supabase-refresh',resumeOffline):resumeOffline()).catch(async e=>{
          if(e.discardRemembered&&current===session){session=null;await store.clear();location.reload();}
          throw e;
        }).finally(()=>{checking=null;});
      }
      return checking;
    }
    if (Date.now() < session.expiresAt - 60000) return session.idToken;
    if (!refreshing) {
      refreshing = (async () => {
        const current = session;
        const refresh=async()=>{
          if(current.rememberUntil){
            const saved=await store.read();
            if(saved?.uid===current.uid&&saved.projectId===config().supabaseProjectId)current.refreshToken=saved.refreshToken;
          }
          const data=await authRequest('token?grant_type=refresh_token',{refresh_token:current.refreshToken});
          if(data.user?.id!==current.uid)throw rejectedSession();
          if(session!==current)throw new Error('Sitzung abgelaufen.');
          current.idToken=data.access_token;current.refreshToken=data.refresh_token;
          current.expiresAt=Date.now()+Number(data.expires_in)*1000;
          await persist(current);
          return current.idToken;
        };
        if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request('marcela-supabase-refresh',refresh);
        return refresh();
      })().finally(() => {refreshing = null;});
    }
    return refreshing;
  }
  async function signIn(email, password, remember, oldPassword) {
    const data = await api('signInWithPassword', {email, password, returnSecureToken:true});
    const role = roleFor(data.localId, data.email);
    if (!role) throw new Error('Dieses Konto ist für die Lern-App nicht freigegeben.');
    const profile = await api('lookup', {idToken:data.idToken});
    const user = (profile.users || []).find(u => u.localId === data.localId);
    if (!user || user.disabled || roleFor(user.localId, user.email) !== role) throw new Error('Dieses Konto ist nicht freigegeben.');
    session = {rememberUntil:0, uid:data.localId, email:data.email, role, verified:user.emailVerified === true,
      idToken:data.idToken, refreshToken:data.refreshToken, expiresAt:Date.now() + Number(data.expiresIn) * 1000};
    await window.marcelaLegacyMigration.ensure(oldPassword||password);
    await store.clear();
    session.rememberUntil=remember ? Date.now()+rememberDuration : 0;
    try {await persist(session);} catch (_) {session.rememberUntil=0;}
    return publicUser();
  }
  function publicUser() {
    return session ? Object.freeze({uid:session.uid, email:session.email, role:session.role, offline:!!session.offline, verified:session.verified&&!session.offline}) : null;
  }
  async function confirmEmail() {
    if (!session) throw new Error('Bitte zuerst anmelden.');
    await api('sendOobCode', {requestType:'VERIFY_EMAIL', idToken:await token()});
  }
  async function refreshVerification() {
    if (!session) throw new Error('Bitte zuerst anmelden.');
    const current = session;
    const data = await api('lookup', {idToken:await token()});
    const user = (data.users || []).find(u => u.localId === current.uid);
    if (!user || !user.emailVerified || roleFor(user.localId, user.email) !== current.role) return false;
    current.expiresAt = 0;
    await token();
    current.verified = true;
    return true;
  }
  async function ensureUser() {
    await restore();
    if(session?.offline){
      const local=session;
      const expire=()=>{
        if(session!==local||!local.offline)return;
        const remaining=local.rememberUntil-Date.now();
        if(remaining<=0){void signOut();return;}
        setTimeout(expire,Math.min(remaining,86400000));
      };
      expire();showAccountControls();setTimeout(reconnect,1000);return publicUser();
    }
    if (session?.verified) {showAccountControls();return publicUser();}
    if (pendingLogin) return pendingLogin;
    pendingLogin = new Promise(resolve => {
      const panel = document.createElement('section');
      panel.id = 'marcela-login';
      panel.setAttribute('aria-label','Anmeldung zur Lern-App');
      panel.style.cssText = 'position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;overflow:auto;font-family:Nunito,system-ui,sans-serif';
      panel.innerHTML = `<form id="marcela-sign-in" name="login" method="post" autocomplete="on" class="foxly-loading-panel">
        <div class="l-ico" aria-hidden="true"><span class="foxly-mascot foxly-loading-mascot"></span></div>
        <div class="foxly-login-fields">
        <label for="username" style="display:block;min-width:0"><span style="position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap">E-Mail</span><input id="username" name="username" type="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="E-Mail" inputmode="email" required></label>
        <label for="password" style="display:block;min-width:0"><span style="position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap">Passwort</span><input id="password" name="password" type="password" autocomplete="current-password" placeholder="Passwort" required></label>
        <div class="foxly-login-actions">
        <details class="foxly-options"><summary aria-label="Anmeldeoptionen" title="Anmeldeoptionen">•••</summary>
        <details data-legacy-password><summary>Bisheriges Passwort (nur falls abweichend)</summary></details>
        <label class="foxly-remember"><input name="remember" type="checkbox">30 Tage angemeldet bleiben</label>
        </details>
        <button type="submit" title="Anmelden"><span style="position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap">Anmelden</span><svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
        </div>
        <p role="status" aria-live="polite"></p>
        <button type="button" data-retry-restore hidden>Gemerkte Anmeldung erneut versuchen</button>
        <div data-verification hidden><button type="button" data-send>Bestätigungs-E-Mail senden</button> <button type="button" data-check>Bestätigung prüfen</button></div>
        </div>
      </form>`;
      const form=panel.querySelector('form'), status=form.querySelector('[role=status]');
      const legacy=form.querySelector('[data-legacy-password]');
      let oldPassword;
      legacy.addEventListener('toggle',()=>{
        if(!legacy.open||oldPassword)return;
        oldPassword=document.createElement('input');
        oldPassword.type='password';
        oldPassword.autocomplete='off';
        oldPassword.setAttribute('aria-label','Bisheriges App-Passwort');
        legacy.append(oldPassword);
      });
      const submit=form.querySelector('[type=submit]');
      const finish=()=>{if(session?.verified){panel.remove();showAccountControls();resolve(publicUser());}};
      const retry=form.querySelector('[data-retry-restore]');
      if(restoreUnavailable){
        retry.hidden=false;
        status.textContent='Die Verbindung konnte nicht geprüft werden. Deine gemerkte Anmeldung bleibt gespeichert.';
      }
      retry.addEventListener('click',async()=>{
        retry.disabled=true;submit.disabled=true;
        try{
          await restore();
          if(session?.verified){finish();return;}
          retry.hidden=!restoreUnavailable;
          status.textContent=restoreUnavailable?'Die Verbindung ist noch nicht verfügbar.':'Bitte melde dich an.';
        }finally{retry.disabled=false;submit.disabled=false;}
      });
      form.addEventListener('submit', async event => {
        event.preventDefault(); if(submit.disabled)return; submit.disabled=true; status.textContent='Anmeldung wird geprüft …';
        try {
          await signIn(form.elements.username.value.trim(), form.elements.password.value, form.elements.remember.checked, oldPassword?.value||'');
          form.elements.password.value=''; if(oldPassword)oldPassword.value='';
          if (session.verified) finish();
          else {status.textContent='Bitte bestätige zuerst deine E-Mail-Adresse. Du kannst dir hier eine Bestätigung senden lassen.'; form.querySelector('[data-verification]').hidden=false;}
        } catch (error) {session=null; if(error?.discardRemembered){try{await store.clear();}catch(_){}} form.elements.password.value=''; if(oldPassword)oldPassword.value=''; status.textContent=error?.temporaryConnection||['AbortError','TimeoutError','TypeError','NetworkError'].includes(error?.name)?connectionError().message:error.message;}
        finally {submit.disabled=false;}
      });
      form.querySelector('[data-send]').addEventListener('click', async event => {
        event.target.disabled=true;
        try {await confirmEmail();status.textContent='Bestätigungs-E-Mail gesendet. Öffne den Link in deinem Postfach und klicke danach auf „Bestätigung prüfen“.';}
        catch(error) {status.textContent=error.message;}
        finally {event.target.disabled=false;}
      });
      form.querySelector('[data-check]').addEventListener('click', async event => {
        event.target.disabled=true;
        try {if(await refreshVerification())finish();else status.textContent='Die E-Mail-Adresse ist noch nicht bestätigt.';}
        catch(error) {status.textContent=error.message;}
        finally {event.target.disabled=false;}
      });
      document.documentElement.setAttribute('data-access','login');
      document.body.append(panel);
    }).finally(()=>{pendingLogin=null;});
    return pendingLogin;
  }
  window.marcelaAuth = Object.freeze({ensureUser, token, user:publicUser, roleFor,
    async headers() {return {Authorization:'Bearer ' + await token()};},
    signOut, requestJSON
  });
})();
