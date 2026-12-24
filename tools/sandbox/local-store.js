// Used only in the isolated RC build. No production credentials or network.
const key = "jym-log-rc2:documents";
const session = "jym-log-rc2:active";
const guest = {uid:"rc2-local",displayName:"테스트 사용자",email:"이 브라우저에만 저장"};
const auth = {currentUser:localStorage.getItem(session) ? guest : null};
const listeners = new Set();
export const initializeApp = () => ({name:"sandbox"});
export const getFirestore = () => ({});
export const getAuth = () => auth;
export const browserLocalPersistence = {};
export const setPersistence = async () => {};
export class GoogleAuthProvider { setCustomParameters() {} }
export function onAuthStateChanged(_, callback) {
  listeners.add(callback);
  queueMicrotask(()=>callback(auth.currentUser));
  return ()=>listeners.delete(callback);
}
async function changeUser(user) {
  if (user) localStorage.setItem(session,"1");
  else localStorage.removeItem(session);
  auth.currentUser=user;
  await Promise.all([...listeners].map(fn=>fn(user)));
  return {user};
}
export const signInWithPopup=()=>changeUser(guest);
export const signOut=()=>changeUser(null);
export const Timestamp={fromMillis:n=>n};
export const serverTimestamp=()=>Date.now();
export class FieldPath { constructor(...parts) { this.parts=parts; } }
const remove=Symbol("remove");
export const deleteField=()=>remove;
export function doc(parent, ...parts) {
  if (parent.path) parts = [...parent.path.split("/"), ...parts];
  if(!auth.currentUser || parts[0]!=="users" || parts[1]!==guest.uid ||
     parts.some(x=>typeof x!=="string" || !x || x.includes("/"))) throw Error("테스트 경로를 확인하세요.");
  return {path:parts.join("/"),id:parts.at(-1)};
}
export const collection=doc;
export const orderBy=(field,dir)=>({field,dir});
export const limit=count=>({count});
export const startAfter=cursor=>({cursor});
export const query=(ref,...clauses)=>Object.assign({},ref,...clauses);
const read=()=>JSON.parse(localStorage.getItem(key)||"{}");
function snapshot(ref,store){
  const data=store[ref.path];
  return {ref,id:ref.id,exists:()=>data!==undefined,data:()=>structuredClone(data)};
}
export const getDoc=async ref=>snapshot(ref,read());
export async function getDocs(ref){
  const store=read(), prefix=ref.path+"/";
  const docs=Object.keys(store).filter(p=>p.startsWith(prefix)&&!p.slice(prefix.length).includes("/"))
    .map(path=>snapshot({path,id:path.split("/").at(-1)},store));
  if(ref.field) docs.sort((a,b)=>(store[a.ref.path][ref.field]-store[b.ref.path][ref.field])*(ref.dir==="desc"?-1:1));
  let sliced=docs;
  if(ref.cursor){
    const cursorIdx=docs.findIndex(d=>d.id===ref.cursor.id || (ref.cursor.ref?.path && d.ref?.path===ref.cursor.ref.path));
    sliced=cursorIdx>=0?docs.slice(cursorIdx+1):[];
  }
  return {docs:sliced.slice(0,ref.count)};
}
function merge(before,patch){
  const next={...before};
  for(const [k,v] of Object.entries(patch)){
    if(v===remove) delete next[k];
    else next[k]=v && typeof v==="object" && !Array.isArray(v) && Object.keys(v).length ?
      merge(before?.[k],v) : v;
  }
  return next;
}
async function change(fn){
  const run=async()=>{
    const store=read();
    const result=await fn({
      get:async ref=>snapshot(ref,store),
      delete:ref=>delete store[ref.path],
      set:(ref,data,options)=>{store[ref.path]=options?.merge?merge(store[ref.path],data):data}
    });
    if (!auth.currentUser) throw Error("테스트 세션이 종료됐습니다.");
    localStorage.setItem(key,JSON.stringify(store));
    return result;
  };
  return navigator.locks ? navigator.locks.request(key,run) : run();
}
export const runTransaction=(_,fn)=>change(fn);
export const setDoc=(...args)=>change(tx=>tx.set(...args));
export const deleteDoc=ref=>change(tx=>tx.delete(ref));
export function updateDoc(ref,...args){
  if(args.length===1) return setDoc(ref,args[0],{merge:true});
  return change(async tx=>{
    const data=(await tx.get(ref)).data();
    for(let i=0;i<args.length;i+=2){
      const parts=args[i].parts || [args[i]];
      let target=data;
      for(const part of parts.slice(0,-1)) target=target[part]??={};
      if(args[i+1]===remove) delete target[parts.at(-1)];
      else target[parts.at(-1)]=args[i+1];
    }
    tx.set(ref,data);
  });
}
export function writeBatch(){
  const ops=[];
  return {set:(...args)=>ops.push(tx=>tx.set(...args)),delete:ref=>ops.push(tx=>tx.delete(ref)),
    commit:()=>change(tx=>ops.forEach(op=>op(tx)))};
}
