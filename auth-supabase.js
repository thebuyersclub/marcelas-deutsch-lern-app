/* Supabase-Anmeldung. Kein Passwortspeicher; optionale Anmeldung für höchstens 30 Tage. */
(function () {
  'use strict';
  let session = null;
  let refreshing = null;
  let pendingLogin = null;
  let restoring = null;
  const rememberDuration = 30 * 24 * 60 * 60 * 1000;
  const store = window.marcelaSessionStore;
  let restoreUnavailable = false;
  const rejectedSession = () => Object.assign(new Error('Konto oder Sitzung nicht mehr gültig.'), {discardRemembered:true});
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('marcela-test-auth-' + window.MARCELA_CONFIG?.supabaseProjectId) : null;
  async function persist(current) {
    if (current !== session || !current.rememberUntil) return;
    await store.write({uid:current.uid, email:current.email, refreshToken:current.refreshToken,
      rememberUntil:current.rememberUntil, projectId:config().supabaseProjectId});
  }
  async function signOut(broadcast = true) {
    const previous=session;
    session = null;
    document.body.style.visibility='hidden';
    if(previous?.idToken){try{await authRequest('logout?scope=local',{},previous.idToken);}catch(_){/* Lokale Abmeldung bleibt möglich. */}}
    // Sperrt die sichtbare App sofort, auch wenn das Löschen des Speichers fehlschlägt.
    document.body.style.visibility = 'hidden';
    try {
      await store.clear();
      if (broadcast) channel?.postMessage('logout');
      window.location.reload();
    } catch (_) {
      document.body.style.visibility = 'visible';
      document.body.replaceChildren();
      const notice = document.createElement('p');
      notice.textContent = 'Abmeldung konnte nicht vollständig gespeichert werden. Bitte die Website-Daten für diese App im Browser löschen und das Fenster schließen.';
      document.body.append(notice);
    }
  }
  if(channel) channel.onmessage = event => {if(event.data === 'logout') void signOut(false);};
  function showAccountControls() {
    // The verified account's actual logout action belongs on the home screen.
    // No fixed-position duplicate, and no active control before sign-in.
    const button=document.getElementById('marcela-signout');
    if(!button||!session?.verified)return;
    button.hidden=false;
    if(button.dataset.bound==='true')return;
    button.dataset.bound='true';
    button.addEventListener('click',()=>void signOut());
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
        refreshToken:saved.refreshToken,rememberUntil:saved.rememberUntil,expiresAt:0};
      try {
        const data=await api('lookup',{idToken:await token()});
        const user=(data.users||[]).find(u=>u.localId===saved.uid);
        if(!user || user.disabled || roleFor(user.localId,user.email)!==session.role) throw rejectedSession();
        session.verified=user.emailVerified===true;
        await window.marcelaLegacyMigration.ensure();
      } catch (error) {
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
  async function authRequest(path,body,bearer) {
    const response=await fetch(config().supabaseUrl+'/auth/v1/'+path,{
      method:body===undefined?'GET':'POST',headers:{apikey:config().supabasePublishableKey,
        'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
    const result=response.status===204?{}:await response.json();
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
      const r=await fetch(config().supabaseUrl+'/rest/v1/account_roles?select=user_id,role&user_id=eq.'+encodeURIComponent(u.id),{
        headers:{apikey:config().supabasePublishableKey,Authorization:'Bearer '+body.idToken},signal:AbortSignal.timeout(15000)});
      const roles=await r.json();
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
    await store.clear();
    session = {rememberUntil:remember ? Date.now()+rememberDuration : 0, uid:data.localId, email:data.email, role, verified:user.emailVerified === true,
      idToken:data.idToken, refreshToken:data.refreshToken, expiresAt:Date.now() + Number(data.expiresIn) * 1000};
    await window.marcelaLegacyMigration.ensure(oldPassword||password);
    try {await persist(session);} catch (_) {session.rememberUntil=0;}
    return publicUser();
  }
  function publicUser() {
    return session ? Object.freeze({uid:session.uid, email:session.email, role:session.role, verified:session.verified}) : null;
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
        event.preventDefault(); submit.disabled=true; status.textContent='Anmeldung wird geprüft …';
        try {
          await signIn(form.elements.username.value.trim(), form.elements.password.value, form.elements.remember.checked, oldPassword?.value||'');
          form.elements.password.value=''; if(oldPassword)oldPassword.value='';
          if (session.verified) finish();
          else {status.textContent='Bitte bestätige zuerst deine E-Mail-Adresse. Du kannst dir hier eine Bestätigung senden lassen.'; form.querySelector('[data-verification]').hidden=false;}
        } catch (error) {session=null; await store.clear(); form.elements.password.value=''; if(oldPassword)oldPassword.value=''; status.textContent=error.message;}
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
      document.body.append(panel);
    }).finally(()=>{pendingLogin=null;});
    return pendingLogin;
  }
  window.marcelaAuth = Object.freeze({ensureUser, token, user:publicUser, roleFor,
    async headers() {return {Authorization:'Bearer ' + await token()};},
    signOut
  });
})();
