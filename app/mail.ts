export function makeScript(secret:string){
 return `function instalar() {
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== 'admin@example.invalid') throw Error('Use a conta admin@example.invalid');
  const jobs = ScriptApp.getProjectTriggers();
  for (const j of jobs) if (j.getHandlerFunction() === 'enviarCodigos') ScriptApp.deleteTrigger(j);
  enviarCodigos();
  ScriptApp.newTrigger('enviarCodigos').timeBased().everyMinutes(1).create();
}
function enviarCodigos() {
  for (let i=0; i<5 && MailApp.getRemainingDailyQuota()>0; i++) {
    const r = UrlFetchApp.fetch('https://central.example.invalid/api', {
      method:'post',contentType:'application/json',followRedirects:false,
      headers:{'X-Central':'1'},payload:JSON.stringify({op:'pull',secret:'${secret}'})
    });
    const m = JSON.parse(r.getContentText());
    if (!m.email) break;
    let ok=false;
    try {
      MailApp.sendEmail({to:m.email,subject:m.subject,body:m.text,name:'MECTEC | Central de manuais'});
      ok=true;
    } finally {
      UrlFetchApp.fetch('https://central.example.invalid/api', {
        method:'post',contentType:'application/json',followRedirects:false,
        headers:{'X-Central':'1'},payload:JSON.stringify({op:'receipt',secret:'${secret}',id:m.id,issued:m.issued,ok:ok})
      });
    }
  }
}`
}
