import {randomUUID} from 'node:crypto';
import {db,now,todayIST,publicUser} from './db.js';
export const DEMO=process.env.DEMO_MODE==='1';
const lifetime=Math.min(60*60*1000,Math.max(100,Number(process.env.DEMO_TTL_MS)||60*60*1000));
if(DEMO&&!process.env.STITCHFLOW_DB)throw Error('Demo mode requires a separate disposable STITCHFLOW_DB.');
export function installDemo(app,{validOrigin,rateLimitAuth,regenerate,fail}){
  app.get('/api/demo/config',(req,res)=>res.json({enabled:DEMO}));
  if(!DEMO)return;
  db.exec('CREATE TABLE IF NOT EXISTS demo_guests(shop_id INTEGER PRIMARY KEY REFERENCES shops(id) ON DELETE CASCADE, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS demo_requests(shop_id INTEGER REFERENCES shops(id) ON DELETE CASCADE, request_key TEXT, body TEXT, response TEXT, PRIMARY KEY(shop_id,request_key))');
  function cleanup(){db.prepare('DELETE FROM shops WHERE id IN (SELECT shop_id FROM demo_guests WHERE expires<=?)').run(Date.now());}
  cleanup();setInterval(cleanup,5*60*1000).unref();
  app.use('/api',(req,res,next)=>{
    cleanup();
    if(req.path.startsWith('/auth/')&&['register','login'].includes(req.path.split('/').at(-1)))return fail(res,403,'Guest demo: registration and password sign-in are disabled.');
    if(req.session.user){const guest=db.prepare('SELECT expires FROM demo_guests WHERE shop_id=?').get(req.session.user.shopId);if(!guest||guest.expires<=Date.now()){req.session.destroy(()=>{});return fail(res,401,'This demo expired. Start a fresh guest shop.');}}
    if(req.path.includes('/notifications'))return fail(res,403,'External messages are disabled in the guest demo.');
    if(req.method==='POST'&&req.session.user){const shop=req.session.user.shopId;const counts=db.prepare('SELECT (SELECT COUNT(*) FROM customers WHERE shop_id=?) + (SELECT COUNT(*) FROM orders WHERE shop_id=?) + (SELECT COUNT(*) FROM payments WHERE shop_id=?) n').get(shop,shop,shop);const measurements=db.prepare('SELECT COUNT(*) n FROM measurements m JOIN customers c ON c.id=m.customer_id WHERE c.shop_id=?').get(shop);if(counts.n+measurements.n>=100)return fail(res,429,'Demo storage limit reached. Reset your guest shop.');}
    if(req.method==='POST'&&/^\/orders\/\d+\/payments$/.test(req.path)){
      const key=req.get('Idempotency-Key');if(!key||key.length<8||key.length>100)return fail(res,400,'Payment requires a bounded idempotency key.');
      const shop=req.session.user?.shopId;if(!shop)return fail(res,401,'Start a guest shop first.');
      const body=JSON.stringify(req.body),old=db.prepare('SELECT * FROM demo_requests WHERE shop_id=? AND request_key=?').get(shop,key);
      if(old){if(old.body!==body)return fail(res,409,'This payment key was already used for a different request.');return res.status(200).json(JSON.parse(old.response));}
      const original=res.json.bind(res);res.json=data=>{if(res.statusCode>=200&&res.statusCode<300)db.prepare('INSERT INTO demo_requests VALUES (?,?,?,?)').run(shop,key,body,JSON.stringify(data));return original(data);};
    }
    next();
  });
  function start(req,res){
    cleanup();if(req.session.user){db.prepare('DELETE FROM shops WHERE id=? AND id IN (SELECT shop_id FROM demo_guests)').run(req.session.user.shopId);}
    if(db.prepare('SELECT COUNT(*) n FROM demo_guests').get().n>=30)return fail(res,429,'All guest slots are busy. Try again after expiry.');
    const user=db.transaction(()=>{
      const t=now(),id=randomUUID();const shop=db.prepare('INSERT INTO shops(name,phone,address,unit,timezone,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('Sample Thread Studio','0000000000','Fictional demo shop','cm','Asia/Kolkata',t,t).lastInsertRowid;
      db.prepare('INSERT INTO demo_guests VALUES (?,?)').run(shop,Date.now()+lifetime);
      const uid=db.prepare('INSERT INTO users(shop_id,name,email,password_hash,created_at) VALUES (?,?,?,?,?)').run(shop,'Guest tailor',`${id}@example.invalid`,'DISABLED-GUEST-LOGIN',t).lastInsertRowid;
      const customer=db.prepare('INSERT INTO customers(shop_id,name,phone,notes,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(shop,'Sample Customer','0000000000','Fictional sample; do not enter personal details.',t,t).lastInsertRowid;
      const snapshot=JSON.stringify({garmentType:'Blouse',unit:'cm',values:{chest_bust:92,waist:78}});
      db.prepare('INSERT INTO measurements(customer_id,garment_type,unit,values_json,notes,created_at) VALUES (?,?,?,?,?,?)').run(customer,'Blouse','cm',JSON.stringify({chest_bust:92,waist:78}),'Sample',t);
      for(const [i,status,due] of [[1,'Fitting Ready',todayIST()],[2,'Stitching','2020-01-01'],[3,'New Order',todayIST()]]){
        const order=db.prepare('INSERT INTO orders(shop_id,customer_id,reference,garment_type,quantity,measurement_snapshot_json,total_amount,created_at,due_date,fitting_date,status,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(shop,customer,`DEMO-${id.slice(0,8)}-${i}`,'Blouse',1,snapshot,1800,t,due,i===1?todayIST():'',status,t).lastInsertRowid;
        if(i===3)db.prepare('INSERT INTO payments(shop_id,order_id,amount_paise,method,notes,paid_at,created_by,created_at) VALUES (?,?,?,?,?,?,?,?)').run(shop,order,50000,'Cash','Simulated payment',t,uid,t);
      }
      return {id:uid,shop_id:shop,name:'Guest tailor',email:`${id}@example.invalid`};
    }).immediate();
    regenerate(req,user,res,201);
  }
  app.post('/api/demo/start',validOrigin,rateLimitAuth,start);
  app.post('/api/demo/reset',validOrigin,rateLimitAuth,start);
}
